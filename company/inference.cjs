'use strict';
// Claude Enterprise signing endpoint. No outbound requests. A company-operated
// TLS proxy is required for production use. Never start on import.
const crypto=require('node:crypto'),http=require('node:http'),path=require('node:path');
const P=require('./policy.cjs'),A=require('./agents.cjs');
const maxBody=2*1024*1024;
const deny=()=>({action:'deny',deny_reason:'Company policy holds this request. Review it in BriefVeil or contact your project reviewer. Do not resubmit originals.'});
function from64(s){
  if(typeof s!=='string'||!s||s.length%4||!/^[A-Za-z0-9+/]+={0,2}$/.test(s))return null;
  const buf=Buffer.from(s,'base64');return buf.toString('base64')===s?buf:null
}
function verifier(secret,previous){
  const keys=[secret,...(previous?[previous]:[])].map(v=>{
    const k=from64(v?.replace(/^whsec_/,''));if(!k||k.length<16)throw Error('Missing signing secret.');return k
  });
  const seen=new Map();
  return (headers,raw)=>{
    const id=headers['webhook-id'],ts=headers['webhook-timestamp'],sigs=headers['webhook-signature'];
    const now=Math.floor(Date.now()/1000);
    if(typeof id!=='string'||!/^[!-~]{1,250}$/.test(id)||typeof ts!=='string'||!/^\d{10}$/.test(ts)||Math.abs(now-Number(ts))>300||typeof sigs!=='string'||sigs.length>2048)return 'signature';
    const signatures=sigs.split(/\s+/).filter(s=>s.startsWith('v1,')).map(s=>from64(s.slice(3))).filter(Boolean);
    const verified=keys.some(k=>{
      const mac=crypto.createHmac('sha256',k).update(id+'.'+ts+'.').update(raw).digest();
      return signatures.some(s=>s.length===mac.length&&crypto.timingSafeEqual(s,mac))
    });
    if(!verified)return 'signature';
    for(const [key,expires] of seen){if(expires<now)seen.delete(key);else break}
    if(seen.has(id))return 'replay';
    if(seen.size>=50000)return 'limit';
    seen.set(id,now+601);return null
  }
}
async function checkFrame(ctx,channel,frame){
  if(P.T.access(ctx.body,channel)==='blocked')return 'policy';
  const budget=P.quota();
  if(frame.type==='file'){
    // No raw Office/PDF/image upload. Only an exact signed text handoff.
    const f=frame.file,l=f?.sensitivity_labels;
    if(f?.file_name!=='approved.txt'||f.media_type!=='text/plain'||f.content?.type!=='base64'||
       !(l?.type==='not_applicable'||(l?.type==='found'&&Array.isArray(l.labels)&&!l.labels.length)))return 'upload';
    const file=from64(f.content.data);
    if(!file||file.length>160000||(f.size_bytes!=null&&file.length!==f.size_bytes))return 'upload';
    const content=new TextDecoder('utf-8',{fatal:true}).decode(file);
    if(!content.match(/\[[A-Z]+_(?:\d{2,4}|P[A-F0-9]{24})\]/))return 'approval';
    return P.prompt(ctx,channel,content,budget)
  }
  if(!['prompt','tool_call'].includes(frame.type)||!Array.isArray(frame.messages)||!frame.messages.length||frame.messages.length>2048)return 'format';
  let meaningful=0,seenTool=false,seenUser=false,blocks=0;
  for(const msg of frame.messages){
    if(!['assistant','user'].includes(msg?.role))return 'format';
    if(!Array.isArray(msg.content))return 'format';
    for(const b of msg.content){
      if(!b||++blocks>4096)return 'limit';
      let issue;
      switch(b.type){
        case 'text':
          if(typeof b.text!=='string')return 'format';
          if(!b.text.trim())continue;
          if(msg.role==='user'){
            seenUser=true;issue=await P.prompt(ctx,channel,b.text,budget)
          }else issue=P.scan(b.text,ctx.body,'code',budget);
          break;
        case 'attachment':
          if(b.file_name!=='approved.txt'||b.media_type!=='text/plain'||typeof b.text!=='string'||!b.text.match(/\[[A-Z]+_(?:\d{2,4}|P[A-F0-9]{24})\]/))return 'upload';
          issue=await P.prompt(ctx,channel,b.text,budget);seenUser=true;break;
        case 'tool_use':
          if(channel!=='claudeCode'||msg.role!=='assistant')return 'tool';
          if(frame.type==='tool_call'&&b.tool_info?.type!=='client')return 'tool';
          seenTool=true;issue=A.vetTool(b.tool_name,b.input,ctx,null,budget);break;
        case 'tool_result':
          if(channel!=='claudeCode'||msg.role!=='user'||!['Bash','Read','Write','Edit'].includes(b.tool_name)||typeof b.content!=='string'||b.is_error!==false)return 'tool';
          issue=P.scan(b.content,ctx.body,'code',budget);break;
        default:continue
      }
      if(issue)return issue;
      meaningful++
    }
  }
  if(!meaningful||(frame.type==='tool_call'?!seenTool:!seenUser))return 'format';
  return null
}
function endpoint(config,secrets){
  const verify=verifier(secrets.current,secrets.previous);
  const {tenant,profiles}=config;
  P.T.must(typeof tenant==='string'&&tenant.trim()&&Array.isArray(profiles)&&profiles.length>0&&profiles.length<=100,'Select an enterprise tenant and profiles.');
  for(const r of profiles){
    P.T.must(typeof r.group==='string'&&r.group.trim()&&path.isAbsolute(r.home)&&/^[a-f0-9]{64}$/.test(r.pin),'Specify each group, absolute policy directory and fingerprint.')
  }
  return async (headers,raw)=>{
    let ctx,channel='enterprise',event='unknown',logHome=profiles[0].home;
    try{
      let reason=raw.length>maxBody?'limit':verify(headers,raw);
      if(!reason){
        const f=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw));
        event=f.type;
        if(!f.request_id||f.request_id!==headers['webhook-id'])reason='signature';
        else if(f.tenant_id!==tenant&&!(f.tenant_id===null&&f.source?.application==='config-test'))reason='tenant';
        else if(f.source?.application==='config-test'){
          // The vendor's signed connectivity check has no employee group.
          await P.current(profiles[0].home,profiles[0].pin);
          reason=f.type==='prompt'&&f.actor?.id===null?null:'format'
        }else{
          const groups=f.actor?.type==='user'&&f.actor.id&&Array.isArray(f.actor.groups)?f.actor.groups:[];
          const matches=groups.flatMap(g=>profiles.filter(p=>p.group===g.name));
          if(matches.length!==1)reason='group';
          else{
            const selected=matches[0];logHome=selected.home;
            ctx=await P.current(logHome,selected.pin);
            channel=f.source?.application==='claude-code'?'claudeCode':'claude';
            reason=await checkFrame(ctx,channel,f)
          }
        }
      }
      P.audit(logHome,channel,event,reason,ctx?.body.version);
      return reason?deny():{action:'allow'}
    }catch{
      try{P.audit(logHome,channel,event,'unavailable',ctx?.body.version)}catch{}
      return deny()
    }
  }
}
function handler(decide){
  return async(req,res)=>{
    const reply=value=>{
      res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store','Connection':'close'});res.end(JSON.stringify(value))
    };
    try{
      if(req.method!=='POST'||req.url!=='/v1/claude'||!/^application\/json(?:;|$)/i.test(req.headers['content-type']||'')||
         (req.headers['content-encoding']||'identity')!=='identity'||Number(req.headers['content-length'])>maxBody)return reply(deny());
      const parts=[];let count=0;
      for await(const chunk of req){count+=chunk.length;if(count>maxBody)return reply(deny());parts.push(chunk)}
      reply(await decide(req.headers,Buffer.concat(parts)))
    }catch{if(!res.headersSent)reply(deny())}
  }
}
if(require.main===module){
  try{
    const config=P.read(process.argv[2]);
    const decide=endpoint(config,{current:process.env.BV_WEBHOOK_SECRET,previous:process.env.BV_PREVIOUS_SECRET});
    const app=http.createServer({requestTimeout:5000,headersTimeout:4000},handler(decide));
    app.maxConnections=32;
    app.on('error',()=>{console.error('Listener could not start.');process.exitCode=1});
    app.listen(8791,'127.0.0.1',()=>console.log('BriefVeil verifier on loopback port 8791. Protect with a managed HTTPS proxy.'))
  }catch{console.error('Check enterprise configuration and signing credentials.');process.exitCode=1}
}
module.exports={endpoint,checkFrame,handler};
