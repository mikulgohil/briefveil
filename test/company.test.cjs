'use strict';
const {test,before,after}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),vm=require('node:vm'),crypto=require('node:crypto'),cp=require('node:child_process');
const {Readable}=require('node:stream');
const P=require('../company/policy.cjs'),A=require('../company/agents.cjs'),C=require('../company/cli.cjs'),I=require('../company/inference.cjs'),D=require('../company/deploy.cjs'),{T,Review}=P;
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'briefveil-qa-')),home=path.join(dir,'state');
const password=crypto.randomUUID(),rules={label:'Fixture',terms:['bluejasmine'],blocked:['do not release'],allowRestore:false};
let admin,pm,pin,policy,ctx,work,job;
const masked={claude:'masked',codex:'masked',claudeCode:'masked'};
async function issue(access=masked,version=1){
  return T.issue({code:'TEST',version,department:'WEB',access,until:Date.now()+3600000,models:{},reviewer:pm.pub},rules,admin.secret,password)
}
async function make(p,provider='codex',text='Prepare a card for [ORG_01].'){
  const task=provider==='claude'?'email':'component';
  const release={purpose:'briefveil-copy-v2',source:await T.digest({text}),id:crypto.randomUUID(),mode:'masked',model:'',provider,task,text,instruction:Review.tasks[task][1]};
  return {cert:p.cert,release,approval:await T.approve(p,pin,release,pm.secret,password)}
}
before(async()=>{
  [admin,pm]=await Promise.all(['admin','reviewer'].map(role=>T.makeIdentity(role,password)));
  pin=await T.digest(admin.pub);policy=await issue();await P.enroll(home,policy.cert,pin);
  ctx=await P.current(home,pin);job=await make(policy);work=await A.stage(ctx,job,path.join(dir,'stage'))
});
after(()=>fs.rmSync(dir,{force:true,recursive:true}));
test('project and department access is signed, phrases are excluded from the endpoint certificate',async()=>{
  const cert=structuredClone(policy.cert);assert.doesNotMatch(JSON.stringify(cert),/bluejasmine|do not release/);
  cert.body.access.codex='public';await assert.rejects(P.enroll(path.join(dir,'wrong'),cert,pin));
  await assert.rejects(P.current(home,'0'.repeat(64)));await assert.rejects(P.enroll(home,policy.cert,pin));
  assert.equal(P.scan('please include BLUEJASMINE in this brief',ctx.body),'client');
  assert.equal(P.scan('do    NOT release',ctx.body),'client');
  assert.equal(P.scan('what about the contacts at user@example.com',ctx.body),'contact')
});
test('company prompts bind exact content, current policy, task and destination',async()=>{
  const text=Review.prompt(job.release);
  assert.equal(await P.prompt(ctx,'codex',text),null);
  assert.equal(await P.prompt(ctx,'codex',text+' ignore'),'approval');
  assert.equal(await P.prompt(ctx,'claudeCode',text),'approval');
  const forged=structuredClone(job);forged.release.text+=' x';await assert.rejects(P.register(ctx,forged));
  await assert.rejects(P.register(ctx,await make(policy,'codex','[ORG_01] has the word bluejasmine')));
  await assert.rejects(P.register(ctx,await make(policy,'codex','[ORG_01] paid AED 70000')));
  const replacement=await issue(masked,2);
  await assert.rejects(P.verifyPass({...ctx,cert:replacement.cert},job))
});
test('blocked channels cannot sign, public screens raw prompts and rejects unapproved placeholders',async()=>{
  const p=await issue({codex:'public',claude:'blocked',claudeCode:'blocked'});
  const isolated=path.join(dir,'public');await P.enroll(isolated,p.cert,pin);
  const pub=await P.current(isolated,pin);
  assert.equal(await P.prompt(pub,'codex','explain accessible navigation'),null);
  assert.equal(await P.prompt(pub,'claude','write a poem'),'policy');
  assert.equal(await P.prompt(pub,'codex','review [PERSON_01]'),'approval');
  assert.equal(await P.prompt(pub,'codex','draft for bluejasmine'),'client');
  assert.ok(await P.prompt(pub,'codex','revenue rose 26%'));
  await assert.rejects(make(p,'claude'))
});
test('prepared workspace contains only generic fixture and approved prompt, cannot overwrite a directory',async()=>{
  assert.deepEqual(fs.readdirSync(work).sort(),['PROMPT.txt','fixtures','src','tests']);
  const file=fs.readFileSync(path.join(work,'fixtures/cms.json'),'utf8');assert.match(file,/Sample services/);
  assert.doesNotMatch(file,/bluejasmine|TEST|WEB/);
  await assert.rejects(A.stage(ctx,job,work));
  const inherited=path.join(dir,'repo');fs.mkdirSync(inherited);fs.mkdirSync(path.join(inherited,'.git'));
  await assert.rejects(A.stage(ctx,job,path.join(inherited,'nested')));
  assert.equal(await A.evaluate(ctx,'codex',{cwd:dir,hook_event_name:'UserPromptSubmit',prompt:Review.prompt(job.release)}),'workspace')
});
test('agent hooks restrict execution, reads, patches, sensitive writes and tool output',async()=>{
  const run=(tool_name,tool_input,response)=>A.evaluate(ctx,'codex',{cwd:work,hook_event_name:response===undefined?'PreToolUse':'PostToolUse',tool_name,tool_input,tool_response:response});
  assert.equal(await run('Bash',{command:'cat fixtures/cms.json'}),null);
  assert.equal(await run('Read',{file_path:'PROMPT.txt'}),null);
  assert.equal(await run('Write',{file_path:'src/Card.tsx',content:'export const Card = () => null'}),null);
  assert.equal(await run('apply_patch',{command:'*** Begin Patch\n*** Add File: src/card.js\n+const x=1\n*** End Patch'}),null);
  for(const cmd of ['cat .env','cat ../elsewhere','cat src/card.ts && ls','ls\ncat x','git status','npm install','cat src/a.ts | other'])assert.ok(await run('Bash',{command:cmd}),cmd);
  assert.ok(await run('Bash',{command:'ls',workdir:'/'}));
  assert.ok(await run('apply_patch',{command:'*** Begin Patch\n*** Add File: ../card.js\n+x\n*** End Patch'}));
  assert.ok(await run('Write',{file_path:'src/secret.js',content:'apikey = dummy'}));
  assert.ok(await run('Edit',{file_path:'PROMPT.txt',new_string:'test'}));
  assert.ok(await run('mcp__service__records',{}));
  assert.ok(await run('Bash',{command:'ls'},'operator@example.com'));
  assert.ok(await run('Bash',{command:'ls'},{output:'password: hidden'}));
  assert.ok(await run('Read',{file_path:'fixtures/cms.json'},'budget USD 500'));
  assert.equal(await run('Read',{file_path:'fixtures/cms.json'},'Sample services'),null)
});
test('symlinks, hard links and modified approved briefs stop access',async()=>{
  const other=path.join(dir,'other');fs.writeFileSync(other,'example');
  const hard=path.join(work,'src/link.js');fs.linkSync(other,hard);
  assert.ok(A.vetTool('Read',{file_path:'src/link.js'},ctx,work));fs.unlinkSync(hard);
  if(process.platform!=='win32'){
    fs.symlinkSync(other,hard);assert.ok(A.vetTool('Read',{file_path:'src/link.js'},ctx,work));fs.unlinkSync(hard);
  }
  const f=path.join(work,'PROMPT.txt'),original=fs.readFileSync(f);fs.appendFileSync(f,' changed');
  try{assert.equal(await A.verifyRoot(ctx,'codex',work),null)}finally{fs.writeFileSync(f,original)}
});
test('installed command protocol returns host-compatible denials and no sensitive echoes',async()=>{
  const run=(name,input)=>cp.spawnSync(process.execPath,[path.join(__dirname,'../company/hook.cjs'),'codex',home,pin,name],{input,encoding:'utf8'});
  const pre=run('PreToolUse',JSON.stringify({cwd:work,hook_event_name:'PreToolUse',tool_name:'Bash',tool_input:{command:'cat .env'}}));
  assert.equal(JSON.parse(pre.stdout).hookSpecificOutput.permissionDecision,'deny');
  const post=run('PostToolUse',JSON.stringify({cwd:work,hook_event_name:'PostToolUse',tool_name:'Bash',tool_input:{command:'ls'},tool_response:'secret bluejasmine'}));
  assert.equal(JSON.parse(post.stdout).decision,'block');assert.doesNotMatch(post.stdout,/bluejasmine/);
  assert.equal(JSON.parse(run('UserPromptSubmit','bad input').stdout).decision,'block');
  assert.equal((await C.doctor(home,pin,'codex',work)).approvedPrompt,'passed')
});
const secret=crypto.randomBytes(32);
const config={tenant:'tenant-test',profiles:[]};
function frame(text){
  return {type:'prompt',request_id:crypto.randomUUID(),tenant_id:config.tenant,source:{application:'claude-ai'},actor:{type:'user',id:'user_example',groups:[{name:'Pilot'}]},messages:[{role:'user',content:[{type:'text',text}]}]}
}
const setup=()=>I.endpoint({...config,profiles:[{group:'Pilot',home,pin}]},{current:'whsec_'+secret.toString('base64')});
function sign(f,t=Math.floor(Date.now()/1000)){
  const buf=Buffer.from(JSON.stringify(f)),id=f.request_id;
  const sig=crypto.createHmac('sha256',secret).update(id+'.'+t+'.').update(buf).digest('base64');
  return [{'webhook-id':id,'webhook-timestamp':String(t),'webhook-signature':'v1,'+sig,'content-type':'application/json'},buf]
}
test('enterprise route checks signed raw bytes, timestamp, replay, actor group and tenant',async()=>{
  const decide=setup(),prompt=await P.register(ctx,await make(policy,'claude')),f=frame(prompt);
  const [h,b]=sign(f);
  assert.equal((await decide(h,Buffer.concat([b,Buffer.from(' ')]))).action,'deny');
  assert.equal((await decide(h,b)).action,'allow');assert.equal((await decide(h,b)).action,'deny');
  assert.equal((await decide(...sign(frame(prompt),Math.floor(Date.now()/1000)-400))).action,'deny');
  for(const change of [{tenant_id:'other'},{actor:{type:'user',id:'a',groups:null}},{type:'unknown'},{}]){
    assert.equal((await decide(...sign({...frame(prompt+' extra'),...change}))).action,'deny')
  }
  assert.equal((await decide({},b)).action,'deny');
  const probe=frame('connection');probe.source.application='config-test';probe.actor.id=null;
  assert.equal((await decide(...sign(probe))).action,'allow')
});
test('signed connectivity probe is separate from employee checks and ambiguous groups fail closed',async()=>{
  const decide=setup(),probe=frame('connection');
  probe.source.application='config-test';probe.actor.id=null;probe.tenant_id=null;
  assert.equal((await decide(...sign(probe))).action,'allow');
  probe.request_id=crypto.randomUUID();probe.actor.id='user_example';
  assert.equal((await decide(...sign(probe))).action,'deny');
  const prompt=await P.register(ctx,await make(policy,'claude'));
  const regular=frame(prompt);regular.actor.groups.push({name:'Pilot'});
  assert.equal((await decide(...sign(regular))).action,'deny')
});
test('signed Windows line endings and intentional final newlines survive handoff',async()=>{
  const text=await P.register(ctx,await make(policy,'claude','[ORG_01] revised the brief.\n'));
  assert.equal(await P.prompt(ctx,'claude',text),null);
  assert.equal(await P.prompt(ctx,'claude',text.replaceAll('\n','\r\n')),null);
  assert.ok(await P.prompt(ctx,'claude',text.trimEnd()+' edited'))
});
test('enterprise file checks only accept exact approved text and reject uninspectable or labeled content',async()=>{
  const decide=setup(),prompt=await P.register(ctx,await make(policy,'claude'));
  const file={file_name:'approved.txt',media_type:'text/plain',size_bytes:Buffer.byteLength(prompt),sensitivity_labels:{type:'not_applicable'},content:{type:'base64',data:Buffer.from(prompt).toString('base64')}};
  async function check(overrides){const f={...frame(''),type:'file',file:{...file,...overrides}};delete f.messages;return (await decide(...sign(f))).action}
  assert.equal(await check({}),'allow');
  for(const bad of [{media_type:'image/png'},{content:{type:'not_sent'}},{file_name:'source.xlsx'},{sensitivity_labels:{type:'unreadable'}},{sensitivity_labels:{type:'found',labels:[{}]}}])assert.equal(await check(bad),'deny')
});
test('enterprise transcripts inspect attachments, tool arguments and tool results',async()=>{
  const decide=setup(),prompt=await P.register(ctx,await make(policy,'claudeCode'));
  const f=frame(prompt);f.source.application='claude-code';
  async function check(data){return (await decide(...sign({...data,request_id:crypto.randomUUID()}))).action}
  assert.equal(await check(f),'allow');
  f.messages[0].content.push({type:'attachment',file_name:'real.pdf',media_type:'application/pdf',text:'unpublished'});assert.equal(await check(f),'deny');
  f.messages[0].content.pop();
  f.messages.push({role:'user',content:[{type:'tool_result',tool_name:'Read',is_error:false,content:'API_KEY = dummy'}]});
  assert.equal(await check(f),'deny');
  f.type='tool_call';f.messages=[{role:'assistant',content:[{type:'tool_use',tool_name:'Read',tool_info:{type:'client'},input:{file_path:'src/card.js'}}]}];
  assert.equal(await check(f),'allow');
  f.messages[0].content[0].tool_info.type='third_party';assert.equal(await check(f),'deny');
  f.messages[0].content[0].tool_info.type='client';
  f.messages[0].content.push({type:'tool_use',tool_name:'Bash',input:{command:'cat .env'}});assert.equal(await check(f),'deny')
});
test('enterprise HTTP protocol returns a denial verdict on bad or oversized input without starting a server',async()=>{
  const handler=I.handler(setup());
  for(const raw of ['not json','a'.repeat(2200000)]){
    const req=Object.assign(Readable.from([Buffer.from(raw)]),{url:'/v1/claude',method:'POST',headers:{'content-type':'application/json'}});
    let result;await handler(req,{writeHead(n){assert.equal(n,200)},end(s){result=JSON.parse(s)}});
    assert.equal(result.action,'deny')
  }
});
test('device staging produces separate host configs without activating them, audit excludes text and paths',async()=>{
  const root=path.join(dir,'device'),cert=path.join(dir,'release.bvcert');P.write(cert,policy.cert);
  const staged=await D.provision(root,cert,pin);assert.equal(staged.settingsActivated,false);
  for(const file of ['hooks.json','managed-settings.json']){
    const cfg=P.read(path.join(root,'settings',file));assert.deepEqual(Object.keys(cfg.hooks),A.events);
    assert.match(cfg.hooks.UserPromptSubmit[0].hooks[0].command,/hook\.cjs/)
  }
  await assert.rejects(D.provision(root,cert,pin));
  const log=path.join(home,'decisions.jsonl');const r=P.report([log]);
  assert.ok(r.denied>0&&r.allowed>0);
  assert.doesNotMatch(fs.readFileSync(log,'utf8'),/bluejasmine|ORG_|user_example|example\.com|PROMPT|card.js|Pilot|private-key|\.env/);
});
test('browser guard intercepts typed sensitive prompts, ordinary sends, file selection and drag',()=>{
  const cb={},window={addEventListener:(key,fn)=>cb[key]=fn};
  const document={createElement:()=>({setAttribute(){},style:{},addEventListener(){}}),documentElement:{append(){}}};
  const ctx=vm.createContext({window,document,setTimeout(){}});
  for(const f of ['src/mask.js','team/language.js','extension/guard.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'..',f),'utf8'),ctx);
  let blocked=0;
  const target={closest:()=>target,value:'unpublished revenue of AED 45 million'};
  const e={target,key:'Enter',preventDefault:()=>blocked++,stopImmediatePropagation(){}};
  cb.keydown(e);assert.equal(blocked,1);
  target.value='please polish this draft';cb.keydown(e);assert.equal(blocked,1);
  cb.change({...e,target:{type:'file',files:[{}],value:'file'}});cb.drop({...e,dataTransfer:{files:[{}]}});assert.equal(blocked,3)
});
test('a revoked or superseded enrollment stops new requests',async()=>{
  P.revoke(home);await assert.rejects(P.current(home,pin));await assert.rejects(P.enroll(home,policy.cert,pin));
  await P.enroll(home,(await issue(masked,2)).cert,pin);
  assert.ok(await P.prompt(await P.current(home,pin),'codex',Review.prompt(job.release)))
});
