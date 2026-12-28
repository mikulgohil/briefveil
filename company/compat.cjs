'use strict';
// Independent, synthetic reference vector. No employee files or settings needed.
// Expected values were calculated with Python's hmac and hashlib.
const assert=require('node:assert/strict'),crypto=require('node:crypto');
global.Trust=require('../team/trust.js');global.Masking=require('../src/mask.js');
global.LocalNames=require('../team/language.js');global.WorkspaceReview=require('../team/review.js');
const Project=require('../team/project.js');
async function verify(){
 const pass=crypto.randomUUID();
 const [a,p]=await Promise.all(['admin','reviewer'].map(role=>Trust.makeIdentity(role,pass)));
 const pin=await Trust.digest(a.pub);
 const options={code:'VECTOR',version:1,department:'WEB',until:Date.now()+3600000,reviewer:p.pub,models:{},
   project:Trust.bin(Uint8Array.from({length:32},(_,i)=>i)),access:{claude:'masked',claudeCode:'blocked',codex:'blocked'}};
 const rules={label:'Fictional only',aliases:[['Cedar Bay Bank','Cedar Bay']],terms:[],blocked:[],allowRestore:false};
 const policy=await Trust.issue(options,rules,a.secret,pass);
 const expected=['[ORG_PA62712E7DA09AF9F91DE254E]','[AMOUNT_PF8FAECC58BFE3A0F835A02D3]','[RATE_P90699588A05BD931E715E940]'];
 for(const [name,eol] of [['Cedar Bay Bank','\n'],['CEDAR BAY','\r\n']]){
   const pw=crypto.randomUUID(),local=await Trust.unlock('policy',await Trust.lock('policy',policy,pw),pw);
   const original=name+' reported AED 340 million,'+eol+'up 12%.';
   const [r]=await Project.prepare([{ext:'txt',text:original}],local,pin);
   assert.deepEqual(r.scan.tokens.map(v=>v.token),expected);
   assert.equal(r.scan.restore(r.draft).text,original.replace(/\r\n/g,'\n'));
   WorkspaceReview.inspect(r)
 }
 return {runtime:process.version,platform:process.platform,architecture:process.arch,tokenVector:'passed',employeeCopies:2,liveAI:false}
}
if(require.main===module)verify().then(result=>console.log(JSON.stringify(result,null,2))).catch(()=>{console.error('Compatibility check failed. Verify Node and the kit on this device.');process.exitCode=1});
module.exports={verify};
