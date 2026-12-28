'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
module.exports=async ({blocks,env,run,w,d,$,out,fixtures,canvas})=>{
 Object.assign(env,{navigator:w.navigator,crypto:globalThis.crypto,File,setTimeout:(fn,t,...v)=>{const id=setTimeout(fn,t,...v);if(t>=1200000)id.unref();return id},
  createImageBitmap:async blob=>{const img=await canvas.loadImage(Buffer.from(await blob.arrayBuffer()));img.close=()=>{};return img}});
 for(const script of blocks.slice(6))vm.runInContext(script,run);
 vm.runInContext('globalThis.review=WorkspaceReview;globalThis.formats=Formats;globalThis.trust=Trust;',run);
 const T=env.review;
 const error=()=>$('problem').textContent||$('alert').textContent||$('status').textContent;
 const wait=async title=>{for(let n=0;n<200&&$('modalTitle').textContent!==title;n++)await new Promise(r=>setTimeout(r,25));assert.equal($('modalTitle').textContent,title,error())};
 assert.equal($('files').children.length,2);
 assert.match($('preview').textContent,/PRIVATE_01/);
 assert.equal($('checked').disabled,false,error());$('checked').click();$('next').click();
 assert.equal($('checked').disabled,false,error());$('checked').click();$('release').click();await wait('PM approval');
 const fields=$('panel').querySelectorAll('input');fields[0].value='Author';fields[1].value='Reviewer';fields[2].checked=true;
 $('apply').click();await wait('Verified release ready');$('cancel').click();
 console.log('PASS fictional batch to PM approval and verified ZIP');
 $('handoff').click();await wait('Use with AI');
 for(const [index,label] of Object.values(env.trust.channels).entries()){
   const cards=$('panel').querySelectorAll('.route');
   assert.equal(cards.length,3);cards[index].querySelector('button').click();await wait('Try '+label);
   const examples=$('panel').querySelectorAll('pre');
   assert.match(examples[0].textContent,/Cedar Bay Bank/);
   assert.match(examples[1].textContent,/\[ORG_01\]/);
   assert.doesNotMatch(examples[1].textContent,/Cedar|Amina|3\.2 billion|12\.4%/);
   if(index===0)assert.match(examples[3].textContent,/AED 3\.2 billion/);
   $('panel').querySelector('button').click();await wait('Use with AI');
 }
 $('cancel').click();console.log('PASS all three offline staff walkthroughs and local restoration');
 $('projectTypes').click();Array.from($('panel').querySelectorAll('button')).find(b=>b.textContent==='Try two employees').click();
 for(let i=0;i<150&&$('panel').querySelectorAll('pre').length!==3;i++)await new Promise(resolve=>setTimeout(resolve,25));
 const labels=Array.from($('panel').querySelectorAll('pre'),el=>el.textContent);
 assert.equal(labels.length,3,error());assert.equal(labels[0],labels[1]);assert.notEqual(labels[1],labels[2]);$('cancel').click();
 console.log('PASS staff token comparison example');
 $('writer').click();$('panel').querySelector('input').checked=true;$('apply').click();
 await new Promise(resolve=>setTimeout(resolve,20));assert.match(error(),/No ready local model/);$('cancel').click();
 $('omit').click();assert.ok($('panel').querySelector('pre').textContent.includes('Cedar Bay'));$('cancel').click();
 $('save').click();const pass='example for automated tests only';
 for(const input of $('panel').querySelectorAll('input'))input.value=pass;
 $('apply').click();await wait('Encrypted workspace ready');$('cancel').click();
 $('previewToggle').click();$('draft').value+=' 105%;';$('draft').oninput();assert.ok($('checked').disabled&&$('release').disabled);
 $('clear').click();$('apply').click();assert.equal($('source').textContent,'');assert.equal($('files').children.length,0);
 const docs=[];
 for(const name of ['finance.docx','finance.xlsx','finance.pptx','finance.pdf','scan.pdf','screen.png','screen.jpg']){
   const file=new File([fs.readFileSync(path.join(fixtures,name))],name);
   const doc=await env.docs.read(file);
   console.log(name,doc.note);
   assert.doesNotMatch(doc.text,/Canary|=B2/);
   if(name.endsWith('pptx')){assert.equal(doc.layout.slides.length,2);assert.match(doc.text,/850/)}
   if(name.startsWith('screen'))assert.match(doc.text,/850/);
   docs.push(doc);
 }
 const rules={label:'Fiction',terms:[],blocked:[],allowRestore:false};
 const rows=T.group(docs,rules);
 for(const r of rows){
   assert.doesNotMatch(r.draft,/Juniper|Cedar|Sara Example|850|1800|3\.2 billion|14\.3 million|sara@example|28%/);
   assert.equal(r.scan.restore(r.draft).text,r.doc.text);
   T.inspect(r);r.checked=true;
   const item=await env.formats.produce(r.draft,r.format,r.doc.layout);
   console.log('PASS generated',r.format,item.check,item.payload.length);
   if(r.format==='pdf')await assert.rejects(env.formats.verify(item.payload,r.format,r.draft,['bad']));
   else await assert.rejects(env.formats.verify(item.payload,r.format,r.draft+' altered'));
 }
 const result=await T.build(rows,'masked',null);
 fs.writeFileSync(path.join(out,'team-test.zip'),result.data);
 assert.equal(result.report.documents,docs.length);
 console.log('PASS verified batch readback, rejected changed text or PDF image');
 const trust=env.trust;
 const admin=await trust.makeIdentity('admin',pass),pm=await trust.makeIdentity('reviewer',pass);
 const pin=await trust.digest(admin.pub);
 const policy=await trust.issue({code:'DEMO',version:2,until:Date.now()+86400000,reviewer:pm.pub,models:{},access:{claude:'masked',claudeCode:'blocked',codex:'masked'},department:'WEB',localWriter:false},rules,admin.secret,pass);
 const release=await T.release(rows,rules,[],'masked','local','',crypto.randomUUID());
 const signed=await T.build(rows,'masked',policy.cert,async inventory=>{
   release.inventory=inventory;
   return {release,approval:await trust.approve(policy,pin,release,pm.secret,pass)}
 });
 const {proof,...report}=signed.report;
 assert.equal(await trust.digest(report),proof.release.inventory);
 assert.doesNotMatch(JSON.stringify(signed.report),/Juniper|Amina|Sara Example|screen.png|finance.docx|Canary/);
 await trust.validateRelease(policy.cert,proof.release,proof.approval,admin.pub);
 const workspace=await trust.lock('workspace',{policy,profile:rules,preparer:'author',extra:[],files:rows.map(r=>({doc:r.doc,draft:r.draft,checked:r.checked,format:r.format,layout:r.layout}))},pass);
 $('resume').click();
 const loadInputs=$('panel').querySelectorAll('input');
 const mockFile=(input,record)=>Object.defineProperty(input,'files',{value:[new File([JSON.stringify(record)],'sample')]});
 mockFile(loadInputs[0],workspace);loadInputs[1].value=pass;loadInputs[2].value=pin;$('apply').click();
 for(let i=0;i<100&&$('dialog').open;i++)await new Promise(resolve=>setTimeout(resolve,25));
 assert.equal($('files').children.length,7,error());assert.match($('subtitle').textContent,/Signed rules/);
 $('release').click();await wait('PM approval');
 const signedInputs=$('panel').querySelectorAll('input');signedInputs[1].value='reviewer';
 mockFile(signedInputs[2],pm.secret);signedInputs[3].value=pass;signedInputs[4].checked=true;
 $('apply').click();await wait('Verified release ready');$('cancel').click();
 console.log('PASS signed policy, encrypted handoff, seven-file PM approval and inventory signature');
 const action=name=>Array.from($('panel').querySelectorAll('button')).find(b=>b.textContent===name);
 $('handoff').click();await wait('Use with AI');
 assert.equal(action('Prepare for Claude Code'),undefined);
 assert.ok(action('Prepare for Claude Enterprise'));
 action('Prepare for Codex').click();await wait('PM approval');
 const selectors=$('panel').querySelectorAll('select');
 assert.equal(selectors[0].value,'codex');assert.equal(selectors[1].value,'masked');
 assert.ok(selectors[1].disabled);assert.equal(selectors[2].value,'component');
 const sign=$('panel').querySelectorAll('input');sign[1].value='reviewer';
 mockFile(sign[2],pm.secret);sign[3].value=pass;sign[4].checked=true;
 $('apply').click();await wait('Approved for Codex');
 const text=$('panel').querySelector('textarea').value;
 assert.match(text,/Implement an accessible component/);assert.match(text,/\[ORG_01\]/);
 assert.doesNotMatch(text,/Juniper|Cedar|Sara Example|850|1800|3\.2 billion|14\.3 million|sara@example|28%|screen.png|finance.docx/);
 assert.ok(action('Save signed .bvpass'));
 let packetBlob;
 env.URL={createObjectURL:b=>{packetBlob=b;return 'blob:offline'},revokeObjectURL(){}};
 w.HTMLAnchorElement.prototype.click=()=>{};
 action('Save signed .bvpass').click();
 const passPacket=JSON.parse(await packetBlob.text());
 const company=require('../company/policy.cjs');
 const body=await company.verifyCert(passPacket.cert,pin);
 assert.equal(await company.verifyPass({cert:passPacket.cert,pin,body},passPacket),text);
 console.log('PASS downloaded seven-document pass accepted by device checker');
 Object.defineProperty(w.navigator,'clipboard',{configurable:true,value:{writeText:async()=>{throw Error('offline')}}});
 action('Copy exact prompt').click();await new Promise(r=>setTimeout(r,25));
 assert.match($('panel').textContent,/Ctrl\+C/);
 console.log('PASS signed Codex handoff, blocked Claude Code, masked PM preview and manual copy fallback');
 await w.happyDOM.close()
};
