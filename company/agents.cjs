'use strict';
const fs=require('node:fs'),path=require('node:path');
const P=require('./policy.cjs'),{T}=P;
const agentNames=['claudeCode','codex'];
const events=['UserPromptSubmit','PreToolUse','PostToolUse'];
const notice='BriefVeil stopped this step. Check the assigned workspace, signed request and client policy. Do not paste original data.';
const inside=(root,file)=>{
  const rel=path.relative(root,file);
  return rel===''||(!path.isAbsolute(rel)&&rel!=='..'&&!rel.startsWith('..'+path.sep))
};
const filePattern=/^(?:(?:src|tests)\/(?:[a-zA-Z0-9_-]+\/){0,5}[a-zA-Z0-9_-]+(?:\.[a-zA-Z0-9_-]+)*\.(?:tsx?|jsx?|html|s?css|vue|cs|cshtml|json|md)|PROMPT\.txt|fixtures\/cms\.json)$/;
function safeFile(root,raw,write=false){
  if(typeof raw!=='string'||raw.length>450||raw.includes('\0')||raw.split(/[\\/]/).includes('..'))return false;
  const full=path.resolve(root,raw),rel=path.relative(root,full).split(path.sep).join('/');
  if(!inside(root,full)||!filePattern.test(rel)||(write&&!/^(src|tests)\//.test(rel)))return false;
  if(/(?:^|\/)(?:package(?:-lock)?|tsconfig|jsconfig|credentials|secrets|appsettings)(?:[.]|$)/i.test(rel))return false;
  let p=root;
  for(const segment of rel.split('/')){
    p=path.join(p,segment);
    const st=fs.lstatSync(p,{throwIfNoEntry:false});
    if(!st)return write;
    if(st.isSymbolicLink()||!inside(root,fs.realpathSync(p)))return false;
    if(p===full){if(!st.isFile()||st.nlink!==1||st.size>100000)return false}
    else if(!st.isDirectory())return false
  }
  return true
}
function workspaceId(root){return P.digest(root)+'.workspace'}
function checkParent(target,home){
  T.must(!inside(home,target)&&!inside(target,home),'Separate the working folder and policy store.');
  for(let p=path.dirname(target);;p=path.dirname(p)){
    const checks=p===require('node:os').homedir()?['.git','CLAUDE.md','AGENTS.md']:['.git','.claude','.codex','CLAUDE.md','AGENTS.md'];
    for(const file of checks)T.must(!fs.existsSync(path.join(p,file)),'Use an isolated parent outside existing repositories or agent configurations.');
    if(p===path.dirname(p))break
  }
}
async function stage(ctx,packet,destination){
  const channel=packet.release.provider;
  T.must(agentNames.includes(channel),'Choose a developer pass.');
  const dir=path.resolve(destination);
  const root=path.join(fs.realpathSync(path.dirname(dir)),path.basename(dir));
  checkParent(root,fs.realpathSync(ctx.home));
  const text=await P.verifyPass(ctx,packet);
  T.must(!fs.existsSync(root),'Choose a new workspace name.');
  fs.mkdirSync(root,{mode:0o700});
  for(const folder of ['src','tests','fixtures'])fs.mkdirSync(path.join(root,folder),{mode:0o700});
  const fixture={page:{title:'Sample services',language:'en'},components:[{type:'hero',title:'Welcome',cta:'Learn more',href:'/services'},{type:'card',title:'Support',body:'A fictional example for accessibility testing.'}]};
  P.write(path.join(root,'fixtures','cms.json'),fixture);
  fs.writeFileSync(path.join(root,'PROMPT.txt'),text,P.privateFile);
  await P.register(ctx,packet);
  const key=P.hashPrompt(channel,text);
  P.replace(path.join(ctx.home,workspaceId(root)),{hash:key,channel,policy:await T.digest(ctx.cert),until:packet.approval.body.until});
  P.audit(ctx.home,channel,'stage',null,ctx.body.version);
  return root
}
async function verifyRoot(ctx,channel,cwd){
  if(!agentNames.includes(channel)||T.access(ctx.body,channel)==='blocked'||!path.isAbsolute(cwd))return null;
  const root=fs.realpathSync(cwd),marker=P.read(path.join(ctx.home,workspaceId(root)));
  if(marker.channel!==channel||marker.policy!==await T.digest(ctx.cert)||marker.until<=Date.now()||!safeFile(root,'PROMPT.txt'))return null;
  checkParent(root,fs.realpathSync(ctx.home));
  for(const name of fs.readdirSync(root))if(!['src','tests','fixtures','PROMPT.txt'].includes(name))return null;
  for(const folder of ['src','tests','fixtures'])if(!fs.lstatSync(path.join(root,folder)).isDirectory())return null;
  const task=fs.readFileSync(path.join(root,'PROMPT.txt'),'utf8');
  if(P.hashPrompt(channel,task)!==marker.hash||await P.prompt(ctx,channel,task))return null;
  return {root,hash:marker.hash}
}
function patchFiles(input){
  const lines=input.replace(/\r\n/g,'\n').trim().split('\n');
  if(lines.shift()!=='*** Begin Patch'||lines.pop()!=='*** End Patch')return [];
  const names=[];
  for(const line of lines){
    if(!line.startsWith('***'))continue;
    const m=/^\*\*\* (?:Add|Update) File: ([a-zA-Z0-9._/-]+)$/.exec(line);
    if(!m)return [];
    names.push(m[1])
  }
  return names
}
// Only a small, explicit set of tool inputs is supported. Never parse or execute arbitrary shell.
function vetTool(name,input,ctx,root=null,budget=P.quota()){
  if(!input||typeof input!=='object'||Array.isArray(input))return 'tool';
  const raw=JSON.stringify(input);
  const flag=P.scan(raw,ctx.body,'code',budget);if(flag)return flag;
  const check=(s,edit=false)=>root?safeFile(root,s,edit):typeof s==='string'&&filePattern.test(s)&&(!edit||/^(src|tests)\//.test(s));
  let files=[],edit=false;
  if(name==='Read'){files=[input.file_path]}
  else if(name==='Edit'||name==='Write'){
    const text=name==='Edit'?input.new_string:input.content;
    if(typeof text!=='string'||(text.trim()&&P.scan(text,ctx.body,'code',budget)))return 'input';
    files=[input.file_path];edit=true
  }else if(name==='apply_patch'){
    if(typeof input.command!=='string'||P.scan(input.command,ctx.body,'code',budget))return 'input';
    files=patchFiles(input.command);edit=true
  }else if(name==='Bash'){
    if(input.run_in_background||input.tty||input.workdir||input.cwd||input.login||input.shell||input.sandbox_permissions==='require_escalated')return 'tool';
    const command=input.command;
    if(typeof command!=='string'||/[\r\n]/.test(command))return 'tool';
    if(/^ls(?: (?:src|tests|fixtures))?$/.test(command))return null;
    const m=/^cat ([a-zA-Z0-9._/-]+)$/.exec(command);if(!m)return 'tool';files=[m[1]]
  }else return 'tool';
  if(!files.length||files.some(f=>!check(f,edit)))return 'private-file';
  if(root)for(const f of files){
    const full=path.resolve(root,f);
    if(!fs.existsSync(full)||full===path.join(root,'PROMPT.txt'))continue;
    const text=new TextDecoder('utf-8',{fatal:true}).decode(fs.readFileSync(full));
    if(text.trim()&&P.scan(text,ctx.body,'code',budget))return 'input'
  }
  return null
}
async function evaluate(ctx,channel,event){
  if(!events.includes(event?.hook_event_name)||!agentNames.includes(channel))return 'input';
  if(T.access(ctx.body,channel)==='blocked')return 'policy';
  let work;
  try{work=await verifyRoot(ctx,channel,event.cwd)}catch{return 'workspace'}
  if(!work)return 'workspace';
  if(event.hook_event_name==='UserPromptSubmit'){
    if(typeof event.prompt!=='string'||event.prompt.length>100000)return 'input';
    const exact=[event.prompt,event.prompt.replace(/\r\n/g,'\n'),P.normalizePrompt(event.prompt)].some(v=>P.hashPrompt(channel,v)===work.hash);
    if(!exact&&T.access(ctx.body,channel)!=='public')return 'approval';
    return P.prompt(ctx,channel,event.prompt)
  }
  const budget=P.quota(),flag=vetTool(event.tool_name,event.tool_input,ctx,work.root,budget);
  if(flag)return flag;
  if(event.hook_event_name==='PostToolUse'){
    if(event.tool_response===undefined||event.tool_response===null)return 'input';
    let out=typeof event.tool_response==='string'?event.tool_response:JSON.stringify(event.tool_response);
    if(out.trim())return P.scan(out,ctx.body,'code',budget)
  }
  return null
}
function decision(event,reason){
  if(!reason)return {};
  if(event==='PreToolUse')return {hookSpecificOutput:{hookEventName:event,permissionDecision:'deny',permissionDecisionReason:notice}};
  return {decision:'block',reason:notice}
}
module.exports={agentNames,events,stage,verifyRoot,vetTool,evaluate,decision,notice};
