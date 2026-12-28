'use strict';
// Shared employee project. Only the encrypted policy or vault carries the key.
// Recompute local labels from exact source values on each workstation.
const ProjectTokens=(()=>{
 const norm=s=>s.normalize('NFKC').toLowerCase().replace(/\s+/gu,' ').trim();
 function aliases(groups=[]){
   const names=new Map();
   Trust.must(Array.isArray(groups)&&groups.length<=45,'Choose up to 45 organizations.');
   for(const group of groups){
     Trust.must(Array.isArray(group)&&group.length>0,'Enter one organization per line.');
     for(const text of group){
       Trust.must(typeof text==='string'&&norm(text)&&text.length<=200&&!/[\n\r\t|\[\]\p{Cf}]/u.test(text),'Check organization aliases.');
       const name=norm(text),canonical=norm(group[0]);
       Trust.must(!names.has(name)||names.get(name)===canonical,'An alias belongs to more than one organization.');
       names.set(name,canonical)
     }
   }
   return names
 }
 function parse(text,terms){
   const groups=text.split(/\r?\n/).filter(s=>s.trim()).map(line=>line.split('|').map(s=>s.trim()));
   aliases(groups);
   Trust.must(groups.flat().length+terms.length<=50,'Use up to 50 aliases and private phrases combined.');
   return groups
 }
 async function prepare(docs,policy,pin,extra=[]){
   const b=await Trust.verifyPolicy(policy,pin);
   if(!b.projectHash)return WorkspaceReview.group(docs,policy.rules,extra);
   const names=aliases(policy.rules.aliases);
   const fields=WorkspaceReview.group(docs,policy.rules,extra,{names});
   const bytes=Trust.bytes(policy.project);
   const key=await crypto.subtle.importKey('raw',bytes,{name:'HMAC',hash:'SHA-256'},false,['sign']);
   bytes.fill(0);
   const encoder=new TextEncoder(),pending=new Map(),labels=new Map(),checked=new Map();
   for(const {scan} of fields)for(const {type,value} of scan.rows){
     // Only explicit organization aliases merge different spellings. Preserve
     // punctuation, currency and scale for numbers, case for contact addresses.
     const input=type==='ORG'?names.get(norm(value))||norm(value):
       ['PERSON','PROJECT','PLACE','PRIVATE'].includes(type)?norm(value):value.normalize('NFC');
     const identity=JSON.stringify(['briefveil-label-v3',b.code,b.department,type,input]);
     pending.set(type+'\n'+value,identity)
   }
   const list=[...pending];
   for(let i=0;i<list.length;i+=64){
     await Promise.all(list.slice(i,i+64).map(async ([field,id])=>{
       const mac=await crypto.subtle.sign('HMAC',key,encoder.encode(id));
       const suffix='P'+[...new Uint8Array(mac,0,12)].map(n=>n.toString(16).padStart(2,'0')).join('').toUpperCase();
       Trust.must(!checked.has(suffix)||checked.get(suffix)===id,'Token collision. Stop the review and rotate this project.');
       checked.set(suffix,id);labels.set(field,suffix)
     }))
   }
   const rows=WorkspaceReview.group(docs,policy.rules,extra,{names,labels});
   Trust.must(rows.every(r=>r.draft.length<=220000),'Split the batch into smaller documents.');
   return rows
 }
 function inventory(rows){
   return rows.map(r=>r.scan.rows.map(v=>[v.token,v.value]))
 }
 async function verifyBatch(rows,profile,extra,packet){
   const r=packet.release;
   Trust.must(r.provider==='claude'&&r.mode==='masked'&&['polish','email','requirements','qa','component'].includes(r.task),'This pass cannot go to Claude.');
   const draft=await WorkspaceReview.release(rows,profile,extra,'masked','claude','',r.id,r.task);
   Trust.must(Trust.stable(draft)===Trust.stable(r),'Open the exact reviewed project, including the approved wording, formats and omissions.')
 }
 function response(rows,text){
   const parts=text.replace(/\r\n/g,'\n').split('\n\n--- NEXT DOCUMENT ---\n\n');
   Trust.must(parts.length===rows.length,'The number of documents changed. Check every separator.');
   const next=rows.map((r,i)=>({...r,draft:parts[i],checked:false}));
   next.forEach(WorkspaceReview.inspect);
   return next
 }
 return {prepare,aliases,parse,inventory,verifyBatch,response}
})();
if(typeof module!=='undefined'&&module.exports)module.exports=ProjectTokens;
