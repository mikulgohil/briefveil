'use strict';
const {test,before,after}=require('node:test'),assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs'),os=require('node:os'),crypto=require('node:crypto'),{Readable}=require('node:stream');
const {workflow,demoText}=require('../claude/workflow.cjs');
const {handler,launcher}=require('../claude/bridge.cjs');
const P=require('../company/policy.cjs'),{T,Review}=P;
const root=fs.mkdtempSync(path.join(os.tmpdir(),'bv-extension-'));
const pass=crypto.randomUUID(),text='[ORG_PABCD1234ABCD1234ABCD1234] reported revenue of [AMOUNT_PDDDD1234ABCD1234ABCD1234], up [RATE_PAAAA1234ABCD1234ABCD1234].';
let pm,admin,policy,pin,packet;
const state=()=>path.join(root,crypto.randomUUID());
async function task(provider='claude',mode='polish',content=text){
 const release={purpose:'briefveil-copy-v2',id:crypto.randomUUID(),source:await T.digest({}),provider,model:'',mode:'masked',task:mode,instruction:Review.tasks[mode][1],text:content};
 return {cert:policy.cert,release,approval:await T.approve(policy,pin,release,pm.secret,pass)}
}
before(async()=>{
 [pm,admin]=await Promise.all(['reviewer','admin'].map(r=>T.makeIdentity(r,pass)));pin=await T.digest(admin.pub);
 policy=await T.issue({code:'APP',department:'WEB',version:1,until:Date.now()+3600000,reviewer:pm.pub,project:T.newProject(),access:{claude:'masked',claudeCode:'blocked',codex:'masked'},models:{}},{label:'Sample',terms:['frostlake'],blocked:[],allowRestore:true},admin.secret,pass);
 packet=await task()
});
after(()=>fs.rmSync(root,{recursive:true,force:true}));
async function device(){
 const home=state();await P.enroll(home,policy.cert,pin);
 const w=workflow({home,pin});const ticket=await w.open();return {home,w,ticket}
}
test('extension transfers only the signed task, releases it once and returns a one-use reply to the local reviewer',async()=>{
 const {w,ticket,home}=await device();
 const waiting=w.collect(ticket,2000);
 await w.browser('approve',packet);
 const sent=await waiting;
 assert.equal(sent.masked_text,text);assert.deepEqual(Object.keys(sent).sort(),['instruction','masked_text','next','status','task']);
 assert.ok(!JSON.stringify(sent).includes(policy.project));
 await assert.rejects(w.collect(ticket));await assert.rejects(w.submit('0'.repeat(32),text));
 await assert.rejects(w.submit(ticket,text.replace('up','down')));await assert.rejects(w.submit(ticket,text+' frostlake'));
 await assert.rejects(w.submit(ticket,text.replace('ABCD','DCBA')));
 await w.submit(ticket,text);await assert.rejects(w.submit(ticket,text));
 assert.deepEqual(await w.browser('poll'),{status:'reply',draft:text});
 await assert.rejects(w.browser('poll'));
 const log=path.join(home,'decisions.jsonl');assert.ok(P.report([log]).denied>0);
 assert.doesNotMatch(fs.readFileSync(log,'utf8'),/frostlake|AMOUNT|reported|\.bvpass|[0-9a-f]{32}/)
});
test('unconfigured mode accepts only the built-in sample, missing or invalid enrollments fail closed',async()=>{
 const w=workflow(),id=await w.open();assert.equal(w.trial,true);
 await assert.rejects(w.browser('approve',packet));await assert.rejects(w.browser('approve',{sample:true,text:'other'}));
 await w.browser('approve',{sample:true});assert.equal((await w.collect(id)).masked_text,demoText);
 for(const args of [{pin},{home:state()},{home:root,pin:'0'.repeat(64)}])await assert.rejects(workflow(args).open())
});
test('cross-task replay, wrong channel, extra fields, tampering or legacy batch tokens stop handoff',async()=>{
 const {w,ticket}=await device();
 await assert.rejects(w.open());await assert.rejects(w.collect(crypto.randomUUID()));
 const changed=structuredClone(packet);changed.release.text+=' other';
 for(const f of [changed,await task('codex'),await task('claude','email','[ORG_01]'),{...packet,path:'/not-accepted'}])await assert.rejects(w.browser('approve',f));
 assert.equal((await w.collect(ticket)).status,'waiting');await w.browser('cancel');
 const next=await w.open();assert.notEqual(next,ticket);await assert.rejects(w.collect(ticket))
});
test('revocation before collection or before return denies even previously approved sessions',async()=>{
 for(const sent of [true,false]){
  const {w,home,ticket}=await device();await w.browser('approve',packet);
  if(sent)await w.collect(ticket);P.revoke(home);
  await assert.rejects(sent?w.submit(ticket,text):w.collect(ticket))
 }
});
test('aborted waits, deadline and competing calls never disclose a draft twice',async()=>{
 const home=state();await P.enroll(home,policy.cert,pin);
 let now=Date.now();const w=workflow({home,pin,now:()=>now}),ticket=await w.open();
 const controller=new AbortController(),job=w.collect(ticket,1000,controller.signal);
 await assert.rejects(w.collect(ticket));controller.abort();await job;
 await w.browser('approve',packet);
 const attempts=await Promise.allSettled([w.collect(ticket),w.collect(ticket)]);
 assert.equal(attempts.filter(a=>a.status==='fulfilled').length,1);
 now+=21*60000;await assert.rejects(w.submit(ticket,text));assert.equal(w.active(),false)
});
test('loopback bridge rejects forged hosts, cross-origin requests, missing capability, unknown routes and oversized messages',async()=>{
 const key='a'.repeat(64),origin='http://127.0.0.1:45234';
 const opts={origin,key,html:'offline',workflow:workflow()};await opts.workflow.open();
 async function post(change={}){
  const req=Object.assign(Readable.from([Buffer.from(change.payload||'{}')]),{url:change.url||'/info',method:'POST',socket:{remoteAddress:change.remote||'127.0.0.1'},headers:{host:'127.0.0.1:45234',origin,'x-briefveil':key,'content-type':'application/json',...change.headers}});
  let code;await handler(opts)(req,{writeHead:v=>code=v,end(){}});return code
 }
 assert.equal(await post(),200);
 for(const change of [{headers:{host:'elsewhere'}},{headers:{origin:'https://example.org'}},{headers:{'x-briefveil':'x'}},{url:'/read'},{remote:'192.0.2.1'}])assert.equal(await post(change),403);
 assert.equal(await post({payload:'a'.repeat(400001)}),413);
 assert.equal(await post({payload:'invalid'}),409)
});
test('macOS and Windows launch only approved browser binaries with fixed arguments',()=>{
 const u='http://127.0.0.1:45678/#'+'f'.repeat(64);
 assert.deepEqual(launcher(u,'darwin'),['/usr/bin/open',['-b','com.apple.Safari',u]]);
 const launch=launcher(u,'win32',{'ProgramFiles(x86)':'C:\\Program Files (x86)'},()=>true);
 assert.equal(launch[0],'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe');
 assert.deepEqual(launch[1],['--inprivate','--new-window',u]);assert.throws(()=>launcher('http://other','darwin'));assert.throws(()=>launcher(u,'win32',{},()=>false))
});
