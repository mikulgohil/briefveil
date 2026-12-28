'use strict';
// Execute the real packaged MCP process over stdio. Replace ONLY OS browser
// launching and HTTP binding with IPC. No ports, AI accounts or browsers.
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),cp=require('node:child_process'),crypto=require('node:crypto');
const {Window}=require('happy-dom'),Zip=require('jszip'),P=require('../company/policy.cjs');
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'briefveil-flow-'));
const pause=n=>new Promise(done=>setTimeout(done,n));
const loopback=process.argv.includes('--loopback');
const preload=String.raw`const http=require('node:http'),cp=require('node:child_process'),{Readable}=require('node:stream'),{EventEmitter}=require('node:events');
let server;
if(!process.env.BV_REAL_HTTP){
http.Server.prototype.listen=function(port,address,cb){
 if(port!==0||address!=='127.0.0.1')throw Error();
 server=this;this.address=()=>({port:49872});queueMicrotask(cb);return this
};
http.Server.prototype.close=function(){};
}
cp.spawn=(command,args)=>{
 const child=new EventEmitter();child.unref=()=>{};process.send({open:args.at(-1)});
 queueMicrotask(()=>child.emit('spawn'));return child
};
process.on('message',({channel,url,opts})=>{
 const req=Object.assign(Readable.from([Buffer.from(opts.body)]),{method:opts.method,url,headers:{...Object.fromEntries(Object.entries(opts.headers).map(([k,v])=>[k.toLowerCase(),v])),origin:'http://127.0.0.1:49872',host:'127.0.0.1:49872'},socket:{remoteAddress:'127.0.0.1'}});
 const res=new EventEmitter();let code;
 res.writeHead=c=>code=c;res.end=body=>{process.send({channel,code,body});res.emit('finish')};
 server.emit('request',req,res)
});`;
const procs=[];
async function client(state,pin){
 const env={...process.env,BV_REAL_HTTP:loopback?'yes':'',BV_STATE:state||'',BV_PIN:pin||''};
 const child=cp.fork(path.join(temp,'server/index.cjs'),[],{silent:true,env,execArgv:['--require',path.join(temp,'mock.cjs')]});procs.push(child);
 const pending=new Map(),responses=[],errors=[];let serial=0,url;
 child.on('message',v=>{if(v.open)url=new URL(v.open);else{pending.get(v.channel)({ok:v.code===200,json:async()=>JSON.parse(v.body)});pending.delete(v.channel)}});
 child.stderr.on('data',b=>errors.push(b.toString().slice(-200)));
 require('node:readline').createInterface({input:child.stdout}).on('line',line=>{
  const r=JSON.parse(line);responses.push(line);
  if(pending.has(r.id)){pending.get(r.id)(r.result||r.error);pending.delete(r.id)}
 });
 function rpc(method,params){
   return new Promise((resolve,reject)=>{
     const id=++serial;const timer=setTimeout(()=>reject(Error(method+' timed out '+errors.join(''))),12000);
     pending.set(id,x=>{clearTimeout(timer);resolve(x)});
     child.stdin.write(JSON.stringify({jsonrpc:'2.0',method,id,params})+'\n')
   })
 }
 const call=async(name,args={})=>{
  const v=await rpc('tools/call',{name:'briefveil_'+name,arguments:args});
  if(v.isError||!v.content)throw Error('Tool failed '+name+' '+JSON.stringify(v).slice(0,260));
  return JSON.parse(v.content[0].text)
 };
 const handshake=await rpc('initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'offline',version:'1'}});
 assert.equal(handshake.serverInfo.version,'3.0.0');
 child.stdin.write(JSON.stringify({jsonrpc:'2.0',method:'notifications/initialized'})+'\n');
 const {tools}=await rpc('tools/list',{});
 assert.deepEqual(tools.map(i=>i.name).sort(),['briefveil_collect','briefveil_return','briefveil_start']);
 const task=await call('start');
 for(let i=0;!url&&i<40;i++)await pause(10);
 assert.equal(url.hostname,'127.0.0.1');assert.equal(task.sampleOnly,!state);
 const fetch=loopback?(route,opts)=>globalThis.fetch(url.origin+route,{...opts,headers:{...opts.headers,Origin:url.origin}}):(url,opts)=>new Promise(resolve=>{
   const channel='test'+(++serial);pending.set(channel,resolve);
   if(url==='/approve')assert.doesNotMatch(opts.body,/Acorn|AED 470|reviewer-key|\.bvault|29%/i);
   child.send({channel,url,opts})
 });
 return {url,fetch,call,responses,ticket:task.ticket,stop:()=>child.kill()}
}
let html;
async function ui(host){
 const w=new Window({settings:{disableJavaScriptEvaluation:true,disableJavaScriptFileLoading:true,disableCSSFileLoading:true}}),d=w.document;
 const $=id=>d.getElementById(id);
 d.write(html.slice(0,html.indexOf('<script>'))+'</body></html>');
 let blob;
 const env={crypto:globalThis.crypto,window:w,document:d,TextEncoder,TextDecoder,File,Blob,URL:{createObjectURL:b=>{blob=b;return 'blob:test'},revokeObjectURL(){}},Uint8Array,ArrayBuffer,atob,btoa,Intl,AbortController,clearTimeout,setTimeout:(fn,t,...v)=>{const tid=setTimeout(fn,t===1500?50:t,...v);tid.unref();return tid},location:host?.url,fetch:host?.fetch,history:{replaceState(){}},navigator:w.navigator};
 w.HTMLAnchorElement.prototype.click=()=>{};
 const blocks=Array.from(html.matchAll(/<script>([\s\S]*?)<\/script>/g),m=>m[1]);
 assert.equal(blocks.length,13);
 const run=vm.createContext(env);
 for(const n of [4,7,8,10,11,12])vm.runInContext(blocks[n],run);
 async function wait(label){
  for(let i=0;i<200;i++){
   if(label?$('modalTitle').textContent===label&&$('dialog').open:!$('dialog').open)return;
   await pause(20)
  }
  throw Error('Expected '+label+', found '+$('modalTitle').textContent+' · '+$('problem').textContent+' · '+$('status').textContent)
 }
 const btn=name=>{
   const b=[...$('panel').querySelectorAll('button')].find(b=>b.textContent===name);
   assert.ok(b,'missing button '+name);b.click()
 };
 const fields=()=>$('panel').querySelectorAll('input');
 const file=(input,data)=>Object.defineProperty(input,'files',{value:[new File([JSON.stringify(data)],'local')]});
 const approve=label=>{$('apply').click();return wait(label)};
 const saved=async name=>{blob=null;if($('apply').textContent===name)$('apply').click();else btn(name);assert.ok(blob);return JSON.parse(await blob.text())};
 return {w,$,wait,btn,fields,file,approve,saved,close:()=>w.happyDOM.close()}
}
async function main(){
 const zip=await Zip.loadAsync(fs.readFileSync('.build/claude/BriefVeil-3.mcpb'),{checkCRC32:true});
 for(const name of ['server/index.cjs','server/review.html','manifest.json']){
   const f=path.join(temp,name);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,await zip.file(name).async('nodebuffer'))
 }
 html=fs.readFileSync(path.join(temp,'server/review.html'),'utf8');
 assert.ok(html.includes("connect-src 'self'")&&fs.readFileSync('.build/portable/BriefVeil-Team.html','utf8').includes("connect-src 'none'"));
 const manifest=require(path.join(temp,'manifest.json'));assert.equal(manifest.server.entry_point,'server/index.cjs');
 fs.writeFileSync(path.join(temp,'mock.cjs'),preload);
 const demo=await client(),sample=await ui(demo);
 await sample.wait('Try a private handoff');await sample.approve('Ready for Claude');
 const preview=await demo.call('collect',{ticket:demo.ticket});
 await demo.call('return',{ticket:demo.ticket,draft:preview.masked_text});await sample.wait('Fictional result');
 assert.match(sample.$('panel').textContent,/Cedar Bay Bank/);assert.doesNotMatch(demo.responses.join(''),/Cedar Bay Bank/);
 await sample.close();demo.stop();
 console.log('PASS packaged MCPB via real stdio, synthetic local window, sample-only release, private sample restoration');
 const pass=crypto.randomUUID(),admin=await P.T.makeIdentity('admin',pass),pm=await P.T.makeIdentity('reviewer',pass),pin=await P.T.digest(admin.pub);
 const staffPass=crypto.randomUUID(),vaultPass=crypto.randomUUID(),otherPass=crypto.randomUUID();
 const adminUI=await ui();
 adminUI.$('admin').click();adminUI.btn('Issue or update a client policy');await adminUI.wait('Issue client policy');
 const panel=adminUI.$('panel');
 const lookup=(tag,label)=>{
  const field=[...panel.querySelectorAll('label')].find(el=>el.textContent.startsWith(label));assert.ok(field,'field '+label);return field.querySelector(tag)
 };
 lookup('textarea','Organization names').value='Acorn | Acorn.com Inc.';
 lookup('input','Allow a separately').checked=true;lookup('select','Claude Enterprise').value='masked';
 adminUI.file(lookup('input','PM public key'),pm.pub);adminUI.file(lookup('input','Administrator private'),admin.secret);
 lookup('input','Administrator key passphrase').value=pass;
 lookup('input','Passphrase ·').value=staffPass;lookup('input','Confirm passphrase').value=staffPass;
 await adminUI.approve('Policy issued');
 const cert=await adminUI.saved('Save signed certificate for administration');
 const emp1=await adminUI.saved('Save encrypted policy for staff');
 adminUI.btn('Create a separate employee copy');
 for(const f of adminUI.fields())f.value=otherPass;
 await adminUI.approve('Employee copy ready');
 const emp2=await adminUI.saved('Save employee policy');
 assert.equal((await P.T.unlock('policy',emp1,staffPass)).project,(await P.T.unlock('policy',emp2,otherPass)).project);
 await adminUI.close();
 const author=await ui();author.$('admin').click();author.btn('Open signed policy');const p=author.fields();
 author.file(p[0],emp1);p[1].value=staffPass;p[2].value=pin;await author.approve();
 author.$('enter').click();
 author.$('panel').querySelector('textarea').value='Acorn reported AED 470 million, up 29%.';
 await author.approve();assert.match(author.$('preview').textContent,/\[ORG_P/);author.$('checked').click();author.$('save').click();
 for(const f of author.fields())f.value=vaultPass;await author.approve('Encrypted workspace ready');
 const vault=await author.saved('Save .bvault');await author.close();
 console.log('PASS policy desk, independent employee encryption, author local masking and encrypted project');
 async function resume(a,record=vault){
   a.$('resume').click();const f=a.fields();a.file(f[0],record);f[1].value=vaultPass;f[2].value=pin;await a.approve(record===vault?undefined:'Approved for Claude Enterprise')
 }
 const reviewer=await ui();await resume(reviewer);
 reviewer.$('handoff').click();reviewer.btn('Prepare for Claude Enterprise');await reviewer.wait('PM approval');
 const signer=reviewer.fields();signer[0].value='Preparer';signer[1].value='Reviewer';reviewer.file(signer[2],pm.secret);signer[3].value=pass;signer[4].checked=true;
 await reviewer.approve('Approved for Claude Enterprise');
 const packet=await reviewer.saved('Save signed .bvpass');
 reviewer.btn('Save encrypted Claude handoff');
 for(const f of reviewer.fields())f.value=vaultPass;
 await reviewer.approve('Encrypted workspace ready');
 const handoff=await reviewer.saved('Save .bvault');await reviewer.close();
 assert.doesNotMatch(JSON.stringify(handoff),/Acorn|bvpass|approval|ORG_P|AMOUNT_P/);
 const home=path.join(temp,'state');await P.enroll(home,cert,pin);
 const live=await client(home,pin),local=await ui(live);
 await local.wait('Review on this device');await resume(local,handoff);
 const ready=live.call('collect',{ticket:live.ticket});local.btn('Send to Claude Desktop');
 await local.wait('Ready for Claude');
 const result=await ready;
 assert.equal(result.masked_text,packet.release.text);
 const reply=result.masked_text.replace('reported','has reported');
 await live.call('return',{ticket:live.ticket,draft:reply});
 await local.wait('Check the returned draft');
 assert.match(local.$('panel').textContent,/Acorn has reported AED 470 million, up 29%/);
 assert.ok(!local.$('checked').checked&&local.$('release').disabled);
 for(const s of [pin,vaultPass,staffPass,'Acorn','AED 470','29%','local.bvault',admin.pub.point,pm.pub.point])assert.ok(!live.responses.join('').includes(s));
 await local.close();live.stop();
 console.log('PASS one encrypted PM handoff on a separate workstation, real MCP exchange, no clipboard, automatic local checks and restored preview')
}
main().catch(e=>{console.error(String(e),String(e.stack).slice(-500));process.exitCode=1}).finally(()=>{
 for(const p of procs)p.kill();fs.rmSync(temp,{force:true,recursive:true})
});
