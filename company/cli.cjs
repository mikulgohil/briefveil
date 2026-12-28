'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),cp=require('node:child_process');
const P=require('./policy.cjs'),A=require('./agents.cjs'),{T}=P;
const hook=path.resolve(__dirname,'hook.cjs');
function quote(arg){
  T.must(typeof arg==='string'&&/^[a-zA-Z0-9 _./:\\@+-]+$/.test(arg),'Use a simple deployment path.');
  return '"'+arg+'"'
}
function settings(channel,home,pin){
  T.must(A.agentNames.includes(channel)&&path.isAbsolute(home)&&/^[0-9a-f]{64}$/.test(pin),'Invalid deployment.');
  const hooks={};
  for(const event of A.events){
    const args=[process.execPath,hook,channel,home,pin,event];
    const command=args.map(quote).join(' ');
    const handler={type:'command',command,timeout:10};
    hooks[event]=[{hooks:[handler]}]
  }
  const config={hooks};
  if(channel==='claudeCode'){
    config.allowManagedHooksOnly=true;
    config.permissions={deny:['Read(**/.env*)','Read(**/*.bvault)','Read(**/*.bvkey)','Read(**/*.bvpolicy)','Read(**/*.bvpass)','Read(**/.ssh/**)','Read(**/.aws/**)','WebFetch','WebSearch']};
  }
  return config
}
function configs(home,pin,out){
  fs.mkdirSync(out,{mode:0o700});
  for(const [channel,file] of [['claudeCode','managed-settings.json'],['codex','hooks.json']]){
    const config=settings(channel,home,pin);
    fs.writeFileSync(path.join(out,file),JSON.stringify(config,null,2)+'\n',P.privateFile)
  }
}
function probe(home,pin,channel,cwd,prompt){
  const input=JSON.stringify({hook_event_name:'UserPromptSubmit',cwd,prompt});
  const r=cp.spawnSync(process.execPath,[hook,channel,home,pin,'UserPromptSubmit'],{input,encoding:'utf8',timeout:5000,windowsHide:true});
  T.must(r.status===0,'Hook failed.');
  return JSON.parse(r.stdout)
}
async function doctor(home,pin,channel,workspace){
  const ctx=await P.current(home,pin);
  const target=fs.realpathSync(workspace);
  T.must(await A.verifyRoot(ctx,channel,target),'Invalid stage.');
  const prompt=fs.readFileSync(path.join(target,'PROMPT.txt'),'utf8');
  const ok=probe(home,pin,channel,target,prompt);
  const bad=probe(home,pin,channel,target,'unpublished revenue: AED 200 million');
  T.must(Object.keys(ok).length===0&&bad.decision==='block','Unexpected decision.');
  return {channel,approvedPrompt:'passed',fictionalSensitivePrompt:'blocked',liveAI:false}
}
async function sample(root){
  const home=path.join(root,'state');
  fs.mkdirSync(root,{mode:0o700});
  const pass=crypto.randomBytes(32).toString('hex');
  const [admin,pm]=await Promise.all(['admin','reviewer'].map(role=>T.makeIdentity(role,pass)));
  const pin=await T.digest(admin.pub);
  const policy=await T.issue({code:'SYNTHETIC',version:1,until:Date.now()+86400000,department:'PILOT',models:{},reviewer:pm.pub,
    access:{claude:'masked',claudeCode:'masked',codex:'masked'}},{label:'Fictional',allowRestore:false,terms:['rainstone'],blocked:['hold release']},admin.secret,pass);
  P.write(path.join(root,'Release.bvcert'),policy.cert);
  await P.enroll(home,policy.cert,pin);
  const ctx=await P.current(home,pin);
  configs(home,pin,path.join(root,'settings'));
  const checks=[];
  for(const provider of Object.keys(T.channels)){
    const task=provider==='claude'?'email':'component';
    const text=provider==='claude'?'[PERSON_01] confirmed that [ORG_01] reported revenue of [AMOUNT_01], up [RATE_01].':'Build a responsive service card for [ORG_01] with a heading, summary and optional action. Include keyboard focus and an empty state.';
    const release={purpose:'briefveil-copy-v2',source:await T.digest({text,task}),id:crypto.randomUUID(),mode:'masked',model:'',provider,task,text,instruction:P.Review.tasks[task][1]};
    const packet={release,cert:policy.cert,approval:await T.approve(policy,pin,release,pm.secret,pass)};
    P.write(path.join(root,provider+'.bvpass'),packet);
    if(provider==='claude'){
      const prompt=await P.register(ctx,packet);
      fs.writeFileSync(path.join(root,'approved.txt'),prompt,P.privateFile);
      T.must(!await P.prompt(ctx,provider,prompt)&&await P.prompt(ctx,provider,prompt+'!')==='approval','Approval test failed.');
      checks.push({channel:provider,approvedPrompt:'passed',editedPrompt:'blocked',liveAI:false})
    }else{
      const work=await A.stage(ctx,packet,path.join(root,provider));
      checks.push(await doctor(home,pin,provider,work))
    }
  }
  P.write(path.join(root,'routes.example.json'),{tenant:'example-tenant',profiles:[{group:'Example pilot',home,pin}]});
  P.write(path.join(root,'results.json'),{checks,counts:P.report([path.join(home,'decisions.jsonl')])});
  return {fictional:true,settingsInstalled:false,checks}
}
async function main(argv){
  const [cmd,target,pin,file,extra]=argv;
  if(cmd==='report'&&target)return P.report(argv.slice(1));
  if(!target)throw Error();
  const home=path.resolve(target);
  if(cmd==='demo')return sample(home);
  if(cmd==='enroll'){await P.enroll(home,P.read(file),pin);return {enrolled:true}}
  if(cmd==='revoke'){P.revoke(home);return {revoked:true}}
  const ctx=await P.current(home,pin);
  switch(cmd){
    case 'settings':configs(home,pin,path.resolve(file));return {settingsPrepared:true,installed:false};
    case 'status':return {projectCode:ctx.body.code,department:ctx.body.department,revision:ctx.body.version,expires:new Date(ctx.body.until).toISOString(),access:ctx.body.access};
    case 'register':await P.register(ctx,P.read(file));return {registered:true};
    case 'stage':await A.stage(ctx,P.read(file),extra);return {staged:true};
    case 'doctor':return doctor(home,pin,file,extra);
    default:throw Error()
  }
}
if(require.main===module)main(process.argv.slice(2)).then(x=>console.log(JSON.stringify(x,null,2))).catch(()=>{
  console.error('BriefVeil stopped. Check the signed policy, trusted fingerprint, expiry, local paths, permissions and available disk space. Use new folders for demo, settings and stage.');
  process.exitCode=1
});
module.exports={sample,configs,settings,doctor,main};
