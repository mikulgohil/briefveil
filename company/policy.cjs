'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const T=require('../team/trust.js'),Review=require('../team/review.js');
const Masking=require('../src/mask.js'),Names=require('../team/language.js');
const {must}=T;
const tokens=/\[(?:ORG|PERSON|PROJECT|AMOUNT|RATE|PERIOD|NUMBER|CONTACT|PLACE|PRIVATE)_(?:\d{2,4}|P[A-F0-9]{24})\]/g;
const limit=1024*1024;
const normalize=s=>s.normalize('NFKC').toLowerCase().replace(/\s+/gu,' ').trim();
const digest=s=>crypto.createHash('sha256').update(s).digest('hex');
const hashPrompt=(channel,text)=>digest(channel+'\n'+text);
const privateFile={flag:'wx',mode:0o600};
function read(file,max=limit){
  const info=fs.lstatSync(file);
  must(info.isFile()&&info.size>0&&info.size<=max,'Invalid input.');
  return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(fs.readFileSync(file)))
}
function write(file,record){fs.writeFileSync(file,JSON.stringify(record)+'\n',privateFile)}
function replace(file,data){
  const tmp=file+'.'+crypto.randomUUID()+'.tmp';write(tmp,data);
  try{fs.renameSync(tmp,file)}finally{fs.rmSync(tmp,{force:true})}
}
function ensureHome(home){
  fs.mkdirSync(home,{mode:0o700,recursive:true});
  const st=fs.lstatSync(home);
  must(st.isDirectory()&&(process.platform==='win32'||!(st.mode&0o077)),'Use a restricted policy folder.')
}
// The certificate carries salted comparisons instead of literal project terms.
// Match normalized substrings, including terms inside identifiers. Bound work per event.
function filter(text,body,budget){
  const normalized=normalize(text),{items,salt}=body.filters;
  const lengths=new Set(items.map(i=>i.length)),values=new Set(items.map(i=>i.hash));
  for(const n of lengths){
    const count=Math.max(0,normalized.length-n+1);
    budget.ops-=count;budget.units-=n*count;
    if(budget.ops<0||budget.units<0)return 'limit';
    for(let i=0;i<count;i++){
      if(values.has(digest(JSON.stringify([salt,normalized.slice(i,i+n)]))))return 'client'
    }
  }
}
function quota(){return {chars:160000,ops:160000,units:4000000}}
const secret=/(?:-----BEGIN (?:[A-Z0-9 ]+ )?PRIVATE KEY|(?:gh[pousr]_|github_pat_|sk-(?:ant-|proj-)?|AKIA|xox[baprs]-|AIza)[\w-]{6,}|eyJ[\w-]{8,}\.[\w-]{5,}\.|(?:password|passcode|authorization|bearer|api[ _-]?key|client[ _-]?secret|private[ _-]?key|account[ _-]?key|access[ _-]?token|connectionstring|secret[ _-]?key)|(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|rediss?):\/\/)/iu;
const restricted=/confidential|internal[ _-]?only|embargo|unpublished|restricted|do not (?:share|distribute)|no[ -]?ai|bank account|credit card|passport|iban|emirates id|سري|गोपनीय|ગોપનીય/iu;
const paths=/(?:^|[\s/\\'"=:])(?:\.env(?:\b|\.)|\.git\b|\.ssh\b|\.aws\b|\.npmrc\b|\.kube\b|\.codex\b|\.claude\b|id_rsa\b|credentials?\b)|\.(?:bv(?:ault|key|policy|pass|pub|cert|request)|pem|p12|pfx|key|sql|dmp|kdbx|sqlite|db|log)\b/iu;
function scan(text,body,kind='prompt',budget=quota()){
  if(typeof text!=='string'||!text.trim())return 'empty';
  if((budget.chars-=text.length)<0||text.length>100000)return 'limit';
  if(/[\p{Cf}\p{Cs}\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffd]/u.test(text))return 'control';
  const clean=text.normalize('NFKC').replace(tokens,' | ');
  if(secret.test(clean))return 'credential';
  if(restricted.test(clean))return 'restricted';
  if(paths.test(clean))return 'private-file';
  if(/[\w.+%-]+@[\w.-]+\.[\p{L}]{2,}|(?:https?:\/\/|www\.)[^\s]+/iu.test(clean))return 'contact';
  const match=filter(clean,body,budget);if(match)return match;
  if(kind==='code'){
    if(/(?:\p{Nd}[\s-]?){10,}|(?:\p{Sc}|\b(?:AED|USD|INR|EUR|GBP)\b)\s*[-+]?\p{Nd}|\p{Nd}[\p{Nd},.]*\s*(?:%|٪|million|billion|crore|lakh|درهم)|\b(?:revenue|sales|profit|budget|salary|costs?)\b[^\n]{0,28}\p{Nd}/iu.test(clean))return 'financial';
    if(/(?:\b\p{Lu}[\p{L}'-]*\s+){1,4}(?:Bank|Capital|Holdings|LLC|Group|Corporation)\b/u.test(clean))return 'identity';
    if(/(?:(?:name|client|customer|contact|email|phone|address)\s*["']?\s*[:=]\s*["'])[\p{L}\p{M}]+(?: +[\p{L}\p{M}]+)+/iu.test(clean))return 'identity';
    return null
  }
  if(/[\p{N}[\]]/u.test(clean))return 'figure';
  if(kind==='approved')return null;
  if(!clean.replaceAll('|','').trim())return 'approval';
  try{
    const parsed=Masking.scan(clean,[],false,Names.detect(clean));
    if(parsed.alert||parsed.rows.length)return 'identity'
  }catch{return 'restricted'}
  return null
}
const reasonCodes=new Set(['ok','client','limit','empty','control','credential','restricted','private-file','contact','financial','figure','approval','identity','policy','tool','workspace','upload','input','signature','tenant','replay','group','format','revoked','unavailable']);
const names=new Set(['claude','claudeCode','codex','enterprise','policy']);
const events=new Set(['UserPromptSubmit','PreToolUse','PostToolUse','prompt','tool_call','file','register','stage','desktopApproval','desktopRelease','desktopReturn','enroll','revoke','unknown']);
function audit(home,channel,event,reason,version){
  const entry={time:new Date().toISOString(),channel:names.has(channel)?channel:'policy',event:events.has(event)?event:'unknown',decision:reason?'deny':'allow',reason:reasonCodes.has(reason)?reason:reason?'policy':'ok',revision:Number.isSafeInteger(version)?version:0};
  const log=path.join(home,'decisions.jsonl');
  if(fs.existsSync(log))must(fs.lstatSync(log).isFile(),'Invalid audit file.');
  fs.appendFileSync(log,JSON.stringify(entry)+'\n',{mode:0o600})
}
function report(files){
  const totals={events:0,allowed:0,denied:0,byReason:{},byChannel:{},byDay:{}};
  for(const f of files){
    const st=fs.lstatSync(f);must(st.isFile()&&st.size<=32000000,'Invalid audit log.');
    for(const line of fs.readFileSync(f,'utf8').split('\n')){
      if(!line)continue;
      const a=JSON.parse(line);
      must(names.has(a.channel)&&events.has(a.event)&&reasonCodes.has(a.reason)&&['allow','deny'].includes(a.decision)&&new Date(a.time).toISOString()===a.time,'Invalid audit entry.');
      totals.events++;totals[a.decision==='allow'?'allowed':'denied']++;
      for(const [k,v] of [['byReason',a.reason],['byChannel',a.channel],['byDay',a.time.slice(0,10)]])totals[k][v]=(totals[k][v]||0)+1
    }
  }
  return totals
}
async function verifyCert(cert,pin){
  must(/^[0-9a-f]{64}$/.test(pin)&&await T.digest(cert.pub)===pin,'Untrusted administrator.');
  const b=await T.verify(cert,'admin',cert.pub);T.policyFields(b);
  must(b.access&&b.reviewer.point!==cert.pub.point,'A signed company policy is required.');
  return b
}
async function enroll(home,cert,pin){
  const body=await verifyCert(cert,pin);ensureHome(home);
  const file=path.join(home,'enrollment.json');
  if(fs.existsSync(file)){
    const prev=read(file);
    must(prev.pin===pin&&prev.cert.body.code===body.code&&prev.cert.body.department===body.department&&prev.cert.body.version<body.version,'Use a higher revision for this project and department.')
  }
  replace(file,{pin,cert,enabled:true});audit(home,'policy','enroll',null,body.version)
}
function revoke(home){
  const f=path.join(home,'enrollment.json'),prev=read(f);
  replace(f,{...prev,enabled:false});audit(home,'policy','revoke',null,prev.cert.body.version)
}
async function current(home,pin){
  const st=fs.lstatSync(home);
  must(st.isDirectory()&&(process.platform==='win32'||!(st.mode&0o077)),'Invalid enrollment directory.');
  const rec=read(path.join(home,'enrollment.json'));
  must(rec.enabled&&pin===rec.pin,'Inactive deployment.');
  const b=await verifyCert(rec.cert,pin);
  return {home,cert:rec.cert,body:b,pin}
}
async function verifyPass(ctx,packet){
  const {release:r,cert,approval}=packet;
  must(T.stable(cert)===T.stable(ctx.cert)&&Object.hasOwn(T.channels,r.provider)&&Object.hasOwn(Review.tasks,r.task)&&r.instruction===Review.tasks[r.task][1],'Wrong policy, application or task.');
  await T.validateRelease(cert,r,approval,ctx.cert.pub);
  must(typeof r.text==='string'&&r.text.length<=30000&&r.text.match(tokens)?.length&&!scan(r.text,ctx.body,'approved'),'Sensitive text or unsupported content.');
  return Review.prompt(r)
}
async function register(ctx,packet){
  const text=await verifyPass(ctx,packet),{release,approval}=packet;
  const h=hashPrompt(release.provider,text),{text:omitted,...metadata}=release;
  replace(path.join(ctx.home,h+'.grant'),{metadata,approval});
  audit(ctx.home,release.provider,'register',null,ctx.body.version);
  return text
}
function normalizePrompt(s){return s.replace(/\r\n/g,'\n').replace(/\n$/,'')}
async function prompt(ctx,channel,input,budget=quota()){
  if(typeof input!=='string'||input.length>100000||!input.trim())return 'input';
  const mode=T.access(ctx.body,channel);
  if(mode==='blocked')return 'policy';
  for(const value of new Set([input,input.replace(/\r\n/g,'\n'),normalizePrompt(input)])){
    const file=path.join(ctx.home,hashPrompt(channel,value)+'.grant');
    if(!fs.existsSync(file))continue;
    const {metadata,approval}=read(file);
    if(metadata.provider!==channel||!value.startsWith(metadata.instruction+'\n\n'))return 'approval';
    const release={...metadata,text:value.slice(metadata.instruction.length+2)};
    try{await verifyPass(ctx,{cert:ctx.cert,release,approval});return null}catch{return 'approval'}
  }
  if(mode!=='public'||input.match(tokens))return 'approval';
  return scan(input,ctx.body,'prompt',budget)
}
module.exports={T,Review,privateFile,read,write,replace,quota,digest,hashPrompt,scan,audit,report,verifyCert,enroll,revoke,current,verifyPass,register,prompt,normalizePrompt};
