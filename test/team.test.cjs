'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),vm=require('node:vm');
global.Trust=require('../team/trust.js');
global.Masking=require('../src/mask.js');
global.LocalNames=require('../team/language.js');
const T=require('../team/review.js'),{registry}=require('../admin/gateway.cjs');
const rules={label:'Synthetic only',terms:['sunbeam'],blocked:['hold release'],allowRestore:false};
const pass='fictional passphrase for testing';
const base='Juniper Sample Bank reported a profit of AED 850 million, up 10%.';
const group=(...data)=>T.group(data.map(text=>({text,ext:'txt',note:'Sample'})),rules);
test('shared tokens reset per client, aliases and blocked language travel across a batch',()=>{
 const rows=group(base+' Sunbeam.', 'Cedar Sample Bank and Juniper Sample Bank met for sunbeam.');
 assert.match(rows[0].draft,/ORG_01/);assert.match(rows[1].draft,/ORG_02.*ORG_01/);
 assert.ok(rows.every(r=>T.inspect(r)&&!r.draft.toLowerCase().includes('sunbeam')));
 assert.match(group('Cedar Sample Bank')[0].draft,/ORG_01/);
 assert.throws(()=>group(base,'HOLD   release'),/restricted/);
 assert.throws(()=>T.inspect({...rows[0],draft:rows[0].draft+' hold release'}),/restricted/);
 assert.throws(()=>group(...Array(21).fill(base)),/20/);
 assert.throws(()=>T.ruleCheck(rows),/review/);
});
test('English, Arabic, Hindi and Gujarati names and financial indicators',()=>{
 for(const [text,name] of [
  ['met Maya Patel today. Revenue fell 19%.','Maya Patel'],
  ['التقى أحمد منصور اليوم. انخفض الربح ٢٨٪.','أحمد منصور'],
  ['श्री राहुल मेहता ने कहा। लाभ ₹१२ लाख है।','राहुल मेहता'],
  ['શ્રી મયંક દવે સાથે વાત કરી. ખર્ચ ૮ લાખ છે.','મયંક દવે']
 ]){
   const [r]=group(text);assert.ok(r.modelHits>0);
   assert.ok(!r.draft.includes(name.split(' ')[0])&&!r.draft.includes(name.split(' ')[1]),r.draft);
   assert.ok(!/\p{N}/u.test(r.draft.replace(/\[[A-Z]+_\d+\]/g,'')));
   assert.equal(r.scan.restore(r.draft).text,text)
 }
});
test('financial checks reject metric, trend, sign, negation and scale shifts',()=>{
 for(const [source,old,replacement] of [[base,'profit','loss'],[base,'up','down'],[base,'profit','not profit'],[base,'[AMOUNT_01]','-[AMOUNT_01]'],[base,'[AMOUNT_01]','[AMOUNT_01] billion'],['انخفض الربح ٢٨٪','انخفض','ارتفع'],['लाभ १२ प्रतिशत बढ़ा','बढ़ा','गिरा'],['નફો ૧૨ ટકા વધ્યો','વધ્યો','ઘટ્યો']]){
   const [r]=group(source);assert.ok(r.draft.includes(old),r.draft);
   assert.throws(()=>T.inspect({...r,draft:r.draft.replace(old,replacement)}),/financial/i)
 }
});
test('release mode restrictions, restoration, removed labels and batch integrity',async()=>{
 const rows=group(base,base);rows.forEach(r=>r.checked=true);
 const local=await T.release(rows,rules,[],'masked','local','',crypto.randomUUID());
 assert.equal(local.text,'');
 assert.ok(!T.rendered(rows[0],'removed').includes('850'));
 assert.match(T.rendered(rows[0],'removed'),/\[REMOVED\]/);
 assert.equal(T.rendered(rows[0],'restored'),base);
 await assert.rejects(T.release(rows,rules,[],'restored','local','','a'),/prohibits/);
 await assert.rejects(T.release(rows,rules,[],'restored','openai','a','b'),/masked/);
 const r=await T.release(rows,rules,[],'masked','openai','a','b');
 assert.match(r.text,/NEXT DOCUMENT/);assert.doesNotMatch(r.text,/850|Juniper|sunbeam/i)
});
test('vault is randomized, authenticated and purpose-specific',async()=>{
 const v=await Trust.lock('workspace',{text:base},pass);
 assert.doesNotMatch(JSON.stringify(v),/Juniper/);
 assert.notEqual((await Trust.lock('workspace',{text:base},pass)).data,v.data);
 assert.equal((await Trust.unlock('workspace',v,pass)).text,base);
 await assert.rejects(Trust.unlock('workspace',v,'wrong password here'));
 await assert.rejects(Trust.unlock('policy',v,pass));
 await assert.rejects(Trust.unlock('workspace',{...v,data:(v.data[0]==='a'?'b':'a')+v.data.slice(1)},pass))
});
test('signed PM handoff, offline policy registry and three isolated simulated transports',async t=>{
 const home=fs.mkdtempSync(path.join(os.tmpdir(),'bv-fixture-'));t.after(()=>fs.rmSync(home,{recursive:true,force:true}));
 const reg=registry(home);
 const [admin,pm,wrong]=await Promise.all(['admin','reviewer','reviewer'].map(role=>Trust.makeIdentity(role,pass)));
 const pin=await Trust.digest(admin.pub);
 const options={code:'XAMPLE',version:1,until:Date.now()+86400000,reviewer:pm.pub,models:{openai:'model-a',anthropic:'model-b',gemini:'model-c'}};
 const policy=await Trust.issue(options,rules,admin.secret,pass);
 await assert.rejects(Trust.verifyPolicy(policy,'0000'));
 await assert.rejects(Trust.verifyPolicy({...policy,rules:{...rules,terms:[]}},pin));
 await assert.rejects(reg.init(admin.pub,'nope'));
 await reg.init(admin.pub,pin);
 await assert.rejects(reg.init(admin.pub,pin));
 const rows=group(base);rows[0].checked=true;
 async function packet(provider,model=options.models[provider]||''){
   const release=await T.release(rows,rules,[],'masked',provider,model,crypto.randomUUID());
   return {cert:policy.cert,release,approval:await Trust.approve(policy,pin,release,pm.secret,pass)}
 }
 const pre=await packet('openai');
 await assert.rejects(reg.check(pre),/inactive/);
 await reg.activate(policy.cert);
 await assert.rejects(reg.activate(policy.cert),/revision/);
 await assert.rejects(Trust.approve(policy,pin,pre.release,wrong.secret,pass));
 await assert.rejects(packet('anthropic','unlisted'));
 await assert.rejects(reg.check({...pre,release:{...pre.release,text:'modified'}}));
 await assert.rejects(reg.check({...pre,approval:{...pre.approval,sig:'AA=='}}));
 const expired=await Trust.sign(pm.secret,pass,'reviewer',{...pre.approval.body,until:Date.now()-1000});
 await assert.rejects(reg.check({...pre,approval:expired}),/stale/);
 const bad={...pre.release,text:pre.release.text+' secret 123'};
 await assert.rejects(reg.check({...pre,release:bad,approval:await Trust.approve(policy,pin,bad,pm.secret,pass)}),/sensitive/);
 let calls=0;
 for(const provider of Object.keys(options.models)){
   const job=await packet(provider),{hash}=await reg.check(job);
   const mock=async(url,options)=>{
     calls++;
     assert.equal(new URL(url).hostname,{openai:'api.openai.com',anthropic:'api.anthropic.com',gemini:'generativelanguage.googleapis.com'}[provider]);
     assert.equal(options.redirect,'error');assert.doesNotMatch(options.body,/Juniper|850|XAMPLE|approval|sunbeam|dummy/);
     const text=job.release.text;assert.ok(options.body.includes(text));
     return {ok:true,json:async()=>({status:'completed',output:[{type:'message',content:[{type:'output_text',text}]}],stop_reason:'end_turn',content:[{type:'text',text}],candidates:[{finishReason:'STOP',content:{parts:[{text}]}}]})}
   };
   const settings={BRIEFVEIL_ENABLE_SEND:'YES',[provider.toUpperCase()+'_API_KEY']:'dummy'};
   await assert.rejects(reg.send(job,hash,{},mock),/disabled/);
   await assert.rejects(reg.send(job,'wrong',settings,mock),/digest/);
   const result=await reg.send(job,hash,settings,mock);
   assert.equal(fs.readFileSync(path.join(home,result.file),'utf8'),job.release.text);
   await assert.rejects(reg.send(job,hash,settings,mock),/attempted/)
 }
 assert.equal(calls,3);
 const file=path.join(home,'Reviewed-01.txt'),report=path.join(home,'Review-receipt.json');
 fs.writeFileSync(file,rows[0].draft);
 const receipt={approval:'signed',documents:1,mode:'masked',counts:[{format:'txt',position:1,sha256:await Trust.digest(fs.readFileSync(file))}]};
 const local={...(await packet('local')).release,inventory:await Trust.digest(receipt)};
 const proof={release:local,approval:await Trust.approve(policy,pin,local,pm.secret,pass)};
 fs.writeFileSync(report,JSON.stringify({...receipt,proof}));
 assert.equal((await reg.verifyFiles(report,policy.cert)).verified,1);
 fs.appendFileSync(file,'changed');await assert.rejects(reg.verifyFiles(report,policy.cert),/verification/);
 await reg.revoke('xample');await assert.rejects(reg.check(pre),/inactive/);
 await reg.activate((await Trust.issue({...options,version:2},rules,admin.secret,pass)).cert);
 await assert.rejects(reg.check(pre),/inactive/);
});
test('paste guard stops sensitive clipboard and dropped files on matched pages',()=>{
 const cb={},window={addEventListener:(name,fn)=>cb[name]=fn};
 const document={createElement:()=>({setAttribute(){},style:{},addEventListener(){}}),documentElement:{append(){}}};
 const ctx=vm.createContext({window,document,setTimeout(){}});
 for(const p of ['src/mask.js','team/language.js','extension/guard.js'])vm.runInContext(fs.readFileSync(p,'utf8'),ctx);
 function blocked(text,files=[],name='paste'){
   let flag=false;cb[name]({clipboardData:{getData:()=>text,files},preventDefault:()=>flag=true,stopImmediatePropagation(){}});
   return flag
 }
 assert.ok(blocked(base));assert.ok(blocked('',[{}],'drop'));assert.ok(blocked('unpublished results'));
 assert.ok(!blocked('please rewrite this sentence'));assert.ok(!blocked('[ORG_01] reported [AMOUNT_01]'))
});
test('worksheet column and line omissions remove only the requested cells, totals use exact decimals',()=>{
 const doc={ext:'xlsx',text:'label\tperson\nprofit\tSara Example'+T.sheetBreak+'value\tprivate\n500\tAmina Patel',note:'sheet'};
 const first=T.omit(doc,'column',2,0,0);
 assert.doesNotMatch(first.text,/Sara/);assert.match(first.text,/Amina/);assert.match(doc.text,/Sara/);
 assert.match(T.omit(first,'line',1,1,0).text,/omitted/);
 assert.throws(()=>T.omit(doc,'column',6,0,0));
 const amount=value=>({type:'AMOUNT',value});
 assert.match(T.total([amount('AED 0.1'),amount('AED 0.2')],amount('AED 0.3')),/Exact match/);
 assert.match(T.total([amount('AED -0.1'),amount('AED 0.2')],amount('AED 0.3')),/0.2 below/);
 assert.throws(()=>T.total([amount('AED 1'),amount('USD 2')],amount('AED 3')),/currency/);
});
