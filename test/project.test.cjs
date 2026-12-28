'use strict';
const {test,before}=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto');
global.Trust=require('../team/trust.js');global.Masking=require('../src/mask.js');global.LocalNames=require('../team/language.js');global.WorkspaceReview=require('../team/review.js');
const Project=require('../team/project.js'),P=require('../company/policy.cjs');
const pass=crypto.randomUUID(),rules={label:'Synthetic',terms:[],blocked:[],aliases:Project.parse('Acorn | Acorn.com Inc.\nLarch Bank',[]),allowRestore:true};
let admin,pm,pin,policy,options;
const file=text=>({text,ext:'txt',note:'Fictional test'});
const docs=[file('Acorn reported AED 40 million, up 15%.'),file('Larch Bank and ACORN met Acorn.com Inc. for AED 40 million.')];
before(async()=>{
  admin=await Trust.makeIdentity('admin',pass);pm=await Trust.makeIdentity('reviewer',pass);pin=await Trust.digest(admin.pub);
  options={project:Trust.newProject(),code:'P1',department:'QA',version:1,until:Date.now()+3600000,reviewer:pm.pub,models:{},access:{claude:'masked',claudeCode:'blocked',codex:'masked'}};
  policy=await Trust.issue(options,rules,admin.secret,pass)
});
test('independent encrypted employee copies match despite ordering, case, aliases and Windows newlines',async()=>{
 const employee=async password=>Trust.unlock('policy',JSON.parse(JSON.stringify(await Trust.lock('policy',policy,password))),password);
 const [a,b]=await Promise.all([employee(crypto.randomUUID()),employee(crypto.randomUUID())]);
 const [left,right]=await Promise.all([Project.prepare(docs,a,pin),Project.prepare([file('Extra text.\r\n'+docs[1].text),docs[0]],b,pin)]);
 const find=(r,x)=>r.scan.rows.find(t=>t.value===x).token;
 const id=find(left[0],'Acorn');assert.match(id,/^\[ORG_P[A-F0-9]{24}\]$/);
 for(const v of ['ACORN','Acorn.com Inc.'])assert.equal(id,find(right[0],v));
 assert.notEqual(id,find(right[0],'Larch Bank'));
 assert.equal(find(left[0],'AED 40 million'),find(right[0],'AED 40 million'));
 assert.equal(left[0].draft,right[1].draft);
 for(const r of [...left,...right]){WorkspaceReview.inspect(r);assert.equal(r.scan.restore(r.draft).text,r.doc.text.replace(/\r\n/g,'\n'))}
});
test('different projects and rotations unlink values, revision keeps project tokens',async()=>{
 const label=async p=>(await Project.prepare(docs,p,pin))[0].draft;
 const base=await label(policy);
 for(const change of [{code:'P2'},{department:'PM'},{project:Trust.newProject()}]){
   const p=await Trust.issue({...options,...change},rules,admin.secret,pass);
   assert.notEqual(await label(p),base)
 }
 assert.equal(await label(await Trust.issue({...options,version:2},rules,admin.secret,pass)),base)
});
test('secret substitution, alias conflicts and policy edits fail',async()=>{
 assert.throws(()=>Project.parse('A | acorn\nB | Acorn',[]));
 await assert.rejects(Project.prepare(docs,{...policy,project:Trust.newProject()},pin));
 await assert.rejects(Project.prepare(docs,{...policy,rules:{...rules,aliases:[]}},pin));
 await assert.rejects(Project.prepare(docs,{...policy,project:undefined},pin));
 assert.ok(!JSON.stringify(policy.cert).includes(policy.project));
 assert.doesNotMatch(JSON.stringify(policy.cert),/Acorn|Larch/i)
});
test('vault carries encrypted mappings and exact occurrence restoration, rejected drafts preserve originals',async()=>{
 const rows=await Project.prepare(docs,policy,pin);
 const map=Project.inventory(rows);
 const saved=await Trust.lock('workspace',{map,policy},pass);
 assert.doesNotMatch(JSON.stringify(saved),/Acorn|Larch/i);
 assert.deepEqual((await Trust.unlock('workspace',saved,pass)).map,map);
 const text=rows.map(r=>r.draft).join('\n\n--- NEXT DOCUMENT ---\n\n');
 const imported=Project.response(rows,text);
 assert.ok(imported.every(r=>!r.checked));
 assert.equal(imported[1].scan.restore(imported[1].draft).text,docs[1].text);
 for(const changed of [text.replace('up','down'),text.replace(/\[ORG_P\w+\]/,'[ORG_01]'),text+' 600',text+' Acorn'])assert.throws(()=>Project.response(rows,changed))
});
test('PM approval binds exact project and protected tokens accepted by Claude and Codex checker',async()=>{
 const rows=await Project.prepare(docs,policy,pin);for(const r of rows)r.checked=true;
 for(const channel of ['claude','codex']){
  const release=await WorkspaceReview.release(rows,rules,[],'masked',channel,'',crypto.randomUUID(),'polish');
  const approval=await Trust.approve(policy,pin,release,pm.secret,pass);
  const packet={cert:policy.cert,release,approval};
  const prompt=await P.verifyPass({cert:policy.cert,body:policy.cert.body},packet);
  assert.doesNotMatch(prompt,/acorn|larch|AED 40|15%/i);
  assert.ok(!JSON.stringify(packet).includes(policy.project));
  if(channel==='claude'){
    await Project.verifyBatch(rows,rules,[],packet);
    await assert.rejects(Project.verifyBatch(rows.slice().reverse(),rules,[],packet))
  }
 }
});
test('portable cross-platform compatibility check matches independent reference values',async()=>{
 const result=await require('../company/compat.cjs').verify();
 assert.equal(result.tokenVector,'passed')
});
