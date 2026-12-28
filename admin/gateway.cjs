'use strict';
// Offline registry. Only the explicit "send" command can create an HTTP request.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const Trust=require('../team/trust.js'),{must,digest}=Trust;
const guide=require('../team/review.js').guide;
const tokens=/\[(?:ORG|PERSON|PROJECT|AMOUNT|RATE|PERIOD|NUMBER|CONTACT|PLACE|PRIVATE)_(?:\d{2,4}|P[A-F0-9]{24})\]/g;
const codeValid=s=>typeof s==='string'&&/^[A-Za-z0-9_-]{2,40}$/.test(s);
const read=name=>{
 must(typeof name==='string'&&fs.statSync(name).size<=400000,'Expected a small certificate or request.');
 return JSON.parse(fs.readFileSync(name,'utf8'))
};
const write=(file,obj)=>fs.writeFileSync(file,JSON.stringify(obj),{mode:0o600,flag:'wx'});
function inspect(text){
 must(typeof text==='string'&&text.length<=30000&&text.match(tokens)?.length,'A masked copy is required.');
 const plain=text.normalize('NFKC').replace(tokens,' ');
 must(!/[\[\]\p{N}\p{Cf}\p{Cs}@\u0000-\u0008\u000b-\u001f\u007f-\u009f]|(?:https?:|www\.|password|bearer |secret key|private key|api.key|access.token|confidential|do not share|restricted|no[ -]?ai|iban|passport|bank account|embargo|سري للغاية|गोपनीय|ગોપનીય)/iu.test(plain),'The gateway detected visible sensitive text, numbers or unexpected markers.');
}
function transport(r,key){
 const common={'content-type':'application/json'};
 if(r.provider==='openai')return ['https://api.openai.com/v1/responses',{...common,Authorization:'Bearer '+key},{model:r.model,store:false,instructions:r.instruction,input:r.text},v=>v.status==='completed'&&v.output?.filter(o=>o.type==='message').flatMap(o=>o.content.filter(c=>c.type==='output_text').map(c=>c.text)).join('')];
 if(r.provider==='anthropic')return ['https://api.anthropic.com/v1/messages',{...common,'anthropic-version':'2023-06-01','x-api-key':key},{model:r.model,max_tokens:4096,system:r.instruction,messages:[{role:'user',content:r.text}]},v=>v.stop_reason==='end_turn'&&v.content?.filter(c=>c.type==='text').map(c=>c.text).join('')];
 if(r.provider==='gemini')return ['https://generativelanguage.googleapis.com/v1beta/models/'+r.model+':generateContent',{...common,'x-goog-api-key':key},{systemInstruction:{parts:[{text:r.instruction}]},contents:[{role:'user',parts:[{text:r.text}]}]},v=>v.candidates?.[0]?.finishReason==='STOP'&&v.candidates[0].content.parts.filter(p=>!p.thought).map(p=>p.text).join('')];
 throw Error('Destination not implemented.')
}
function registry(home=process.env.BRIEFVEIL_HOME||path.join(os.homedir(),'.briefveil-admin')){
 const file=path.join(home,'registry.json'),lock=path.join(home,'registry.lock');
 function get(){return read(file)}
 async function exclusive(action){
   fs.mkdirSync(home,{recursive:true,mode:0o700});
   write(lock,{pid:process.pid});
   try{return await action()}finally{fs.unlinkSync(lock)}
 }
 async function edit(fn){
   return exclusive(async()=>{
     const data=get();await fn(data);
     const next=path.join(home,crypto.randomUUID()+'.tmp');
     write(next,data);fs.renameSync(next,file);
   })
 }
 async function init(pub,pin){
   must(pub.role==='admin' && pub.version===2 && pin===await digest(pub),'Verify the administrator fingerprint independently.');
   await crypto.subtle.importKey('raw',Trust.bytes(pub.point),{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
   return exclusive(()=>write(file,{admin:pub,active:{}}))
 }
 const id=code=>{must(codeValid(code),'Invalid project code.');return 'project-'+code.toUpperCase()};
 async function activate(cert){
   await edit(async data=>{
     const b=await Trust.verify(cert,'admin',data.admin);
     Trust.policyFields(b);
     const name=id(b.code),current=data.active[name];
     must(!current||b.version>current.version,'Increase the policy revision to activate it.');
     data.active[name]={version:b.version,until:b.until,hash:await digest(cert),enabled:true}
   })
 }
 async function revoke(code){
   await edit(async data=>{
     const item=data.active[id(code)];must(item,'Unknown policy.');item.enabled=false
   })
 }
 async function check(packet){
   const state=get(),{release:r,approval,cert}=packet;
   const b=await Trust.validateRelease(cert,r,approval,state.admin);
   must(r.purpose==='briefveil-copy-v2'&&r.mode==='masked'&&Trust.allowedNames.includes(r.provider)&&
    r.instruction===guide&&/^[0-9a-f-]{36}$/.test(r.id)&&/^[0-9a-f]{64}$/.test(r.source),'Unexpected request. Only approved masked revisions can be sent.');
   const record=state.active[id(b.code)];
   must(record?.enabled&&record.hash===await digest(cert),'Certificate is inactive, revoked or superseded.');
   inspect(r.text);
   const hash=await digest(r);
   must(!fs.existsSync(path.join(home,hash+'.used')),'This approved copy was already attempted.');
   return {provider:r.provider,model:r.model,code:b.code,version:b.version,characters:r.text.length,hash}
 }
 async function verifyFiles(reportFile,cert){
   const {proof,...report}=read(reportFile),state=get(),dir=path.resolve(path.dirname(reportFile));
   must(report.approval==='signed'&&proof?.release?.provider==='local'&&proof.release.inventory===await digest(report),'Receipt differs from the signed review.');
   const b=await Trust.validateRelease(cert,proof.release,proof.approval,state.admin);
   const record=state.active[id(b.code)];
   must(record?.enabled&&record.hash===await digest(cert),'Inactive policy.');
   must(report.documents===report.counts.length&&report.documents<=20,'Invalid count.');
   for(const [i,r] of report.counts.entries()){
     must(r.position===i+1&&['docx','xlsx','pptx','pdf','txt'].includes(r.format),'Check file order and format.');
     const name='Reviewed-'+String(i+1).padStart(2,'0')+'.'+r.format;
     const file=path.join(dir,name),stat=fs.lstatSync(file);
     must(stat.isFile()&&stat.size<100000000&&await digest(fs.readFileSync(file))===r.sha256,'File verification failed.');
   }
   return {verified:report.documents,mode:report.mode,policyRevision:b.version}
 }
 async function send(packet,confirmation,settings,post=globalThis.fetch){
   must(settings.BRIEFVEIL_ENABLE_SEND==='YES','External sending disabled.');
   return exclusive(async()=>{
     const info=await check(packet),r=packet.release;
     must(info.hash===confirmation,'Perform check first and confirm the exact release digest.');
     const key=settings[r.provider.toUpperCase()+'_API_KEY'];
     must(key&&key.trim(),'No provider credential configured.');
     const [url,headers,body,decode]=transport(r,key);
     must(Date.now()<packet.approval.body.until,'Approval expired.');
     // Reserve before any network operation. Failure requires a new PM signature.
     write(path.join(home,info.hash+'.used'),{at:Date.now()});
     const response=await post(url,{method:'POST',headers,body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(60000)});
     must(response.ok,'Provider request failed.');
     const result=decode(await response.json());
     inspect(result);
     must(JSON.stringify(result.match(tokens))===JSON.stringify(r.text.match(tokens)),'Returned markers changed.');
     const reply=path.join(home,'Reply-'+info.hash+'.txt');
     fs.writeFileSync(reply,result,{flag:'wx',mode:0o600});
     return {message:'Reply saved for local review. Import into the original workspace.',file:path.basename(reply)}
   })
 }
 return {init,activate,revoke,check,verifyFiles,send,status:()=>get().active}
}
module.exports={registry};
if(require.main===module)(async()=>{
 const [action,file,value]=process.argv.slice(2),r=registry();
 switch(action){
 case 'init':await r.init(read(file),value);break;
 case 'activate':await r.activate(read(file));break;
 case 'revoke':await r.revoke(file);break;
 case 'status':return r.status();
 case 'check':return r.check(read(file));
 case 'verify':return r.verifyFiles(file,read(value));
 case 'send':return r.send(read(file),value,process.env);
 default:throw Error('Use init, activate, revoke, status, check or send.')
 }
 return {message:'Registry updated.'}
})().then(result=>console.log(JSON.stringify(result,null,2))).catch(e=>{
 // Suppress file names, malformed JSON, transport errors and provider responses.
 console.error('Action stopped. Check registry, signed files, permissions and approval. No automatic retry.');
 process.exitCode=1
})
