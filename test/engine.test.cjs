'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
const {scan}=require('../src/mask.js');
const fs=require('node:fs'),crypto=require('node:crypto'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'..','Project-Brain-Masking.html'),'utf8');
const sample='Sara Example said Juniper Example Bank profit fell 28% to AED 3.2 billion. Project Lantern closes in Q4.';
test('finance sentence covers the regression from the pilot',()=>{
  const s=scan(sample);
  assert.equal(s.masked,'[PERSON_01] said [ORG_01] profit fell [RATE_01] to [AMOUNT_01]. [PROJECT_01] closes in [PERIOD_01].');
  assert.equal(s.restore(s.masked).text,sample);
});
test('simple labelled fields propagate throughout the note',()=>{
  const s=scan('Client: Alder\nContact: Sample Person\nBudget: AED 12 billion\nAlder agreed.');
  assert.equal(s.masked,'Client: [ORG_01]\nContact: [PERSON_01]\nBudget: [AMOUNT_01]\n[ORG_01] agreed.');
});
test('repeated names share one mapping, excluding punctuation',()=>{
  const s=scan('Amina Patel asked Amina Patel.');
  assert.equal(s.rows.length,1);
  assert.equal(s.rows[0].uses,2);
  assert.equal(s.masked,'[PERSON_01] asked [PERSON_01].');
});
test('Arabic, Indian and decimal figures',()=>{
  for(const val of ['٣٫٢ مليار درهم','AED 1.25bn','₹१२ लाख','INR 1,25,000','SAR 2,800','૮ લાખ રૂપિયા','three million dirhams','$3.25','£400','AED -1.5 million'])
    assert.equal(scan(val).masked,'[AMOUNT_01]',val);
  for(const val of ['٢٨٪','12.4%','-5 bps','૧૨ ટકા','६ प्रतिशत','45 basis points'])assert.equal(scan(val).masked,'[RATE_01]',val);
});
test('unlabelled figures in pasted table',()=>{
  const s=scan('Revenue (AED millions)\nFY25 | FY26\n3,210 | 4,180');
  assert.equal(s.masked,'Revenue (AED millions)\n[PERIOD_01] | [PERIOD_02]\n[NUMBER_01] | [NUMBER_02]');
});
test('CSV fields do not merge across commas',()=>{
  const s=scan('Value,100,130,"1,340"\r\nOther,100,150,190',[],true);
  assert.equal(s.masked,'Value,[NUMBER_01],[NUMBER_02],"[NUMBER_03]"\nOther,[NUMBER_01],[NUMBER_04],[NUMBER_05]');
  assert.throws(()=>scan('a,"b',[],true),/quote/);
});
test('dates and electronic contacts',()=>{
  assert.equal(scan('15 March 2027 and amina@example.com').masked,'[PERIOD_01] and [CONTACT_01]');
  assert.equal(scan('12/01/2026 or 2026-01-12').masked,'[PERIOD_01] or [PERIOD_02]');
});
test('manual matching is literal and case-insensitive, with exact restoration',()=>{
  const s=scan('a.b+ is not a0b+. A.B+',['a.b+']);
  assert.equal(s.masked,'[PRIVATE_01] is not a[NUMBER_01]b+. [PRIVATE_02]');
  assert.equal(s.restore(s.masked).text,s.text);
});
test('partial manual phrases never uncover a previously masked span',()=>{
  const s=scan('Cedar Bay Bank and AED 4 million',['Bay','4']);
  assert.equal(s.masked,'[PRIVATE_01] and [PRIVATE_02]');
});
test('unsupported, restricted and ambiguous input is withheld',()=>{
  for(const v of ['','x'.repeat(12001),'[PERSON_01]', '［AMOUNT_07］','password: demo','No AI','strictly confidential','1234567890123456','test\u202eamount','a\u0000b','api-key: synthetic','1\n'.repeat(351)])assert.throws(()=>scan(v),undefined,v.slice(0,24));
  assert.throws(()=>scan('example',Array(51).fill('a')));
});
test('restore accepts only an unchanged token sequence and refuses new figures',()=>{
  const s=scan('Amina Patel reports AED 25 million.');
  const ok='Please ask [PERSON_01] to verify [AMOUNT_01].';
  assert.equal(s.restore(ok).text,'Please ask Amina Patel to verify AED 25 million.');
  for(const bad of ['[PERSON_01]', '[AMOUNT_01] [PERSON_01]',ok+' [PERSON_01]',ok+' ٤',ok+' [OTHER]',ok+' ［new］',ok+' 100',ok+' \u200d',ok+' api_key',ok.replace('01','02')])assert.throws(()=>s.restore(bad));
});
test('token-only view does not need surrounding prose for restoration',()=>{
  const s=scan('Amina Patel asked about the deal worth AED 75.');
  assert.equal(s.restore(s.tokens.map(x=>x.token).join(' ')).text,'Amina Patel AED 75');
});
test('unrecognized private words require review',()=>{
  assert.equal(scan('code is monsoon').masked,'code is monsoon');
  assert.equal(scan('code is monsoon',['monsoon']).masked,'code is [PRIVATE_01]');
});
test('two hundred generated cases round trip without stray digits',()=>{
  for(let i=0;i<200;i++){
    const s=scan('Zoya Example at Alder Group reported AED '+(i+1)+'.9 million in Q3 and '+i+'% on '+i.toLocaleString('ar-EG')+' items.');
    assert.equal(s.text,s.restore(s.masked).text);
    assert.equal(/\p{N}/u.test(s.masked.replace(/\[[A-Z]+_\d+\]/g,'')),false);
  }
});
test('one self-contained script matches its policy, with no app network or persistent storage APIs',()=>{
  const blocks=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.equal(blocks.length,1);
  const code=blocks[0][1], hash=crypto.createHash('sha256').update(code).digest('base64');
  assert.ok(html.includes("script-src 'sha256-"+hash+"'"));
  assert.ok(html.includes("connect-src 'none'"));
  assert.doesNotMatch(code,/\b(fetch|XMLHttpRequest|WebSocket|sendBeacon|localStorage|sessionStorage|indexedDB|innerHTML|eval|document\.cookie)\b/);
  assert.doesNotMatch(html,/(src|href)=["']https?:|@import\b/);
});
test('table columns keep their boundaries and their column labels',()=>{
  const s=scan('Client\tPrior\tCurrent\tRate\nJuniper Sample Bank\t1200\t1800\t50%\nContact\tSara Example\tsara@example.com',[],false,[]);
  assert.equal(s.masked,'Client\tPrior\tCurrent\tRate\n[ORG_01]\t[NUMBER_01]\t[NUMBER_02]\t[RATE_01]\nContact\t[PERSON_01]\t[CONTACT_01]');
});
test('local model spans combine with rules and work with a Unicode prefix',()=>{
  const s=scan('🍃 Sam confirms AED 124 and 26%.',[],false,[{start:3,end:6,type:'PERSON'}]);
  assert.equal(s.masked,'🍃 [PERSON_01] confirms [AMOUNT_01] and [RATE_01].');
  assert.equal(s.restore(s.masked).text,s.text);
});
test('extended mode blocks malformed local model positions',()=>{
  assert.throws(()=>scan('Sam',[],false,[{start:3,end:8,type:'ORG'}]));
});
test('newly disclosed originals, contacts and reversed trends stop a draft',()=>{
 const s=scan('Amina Patel said profit rose 12%. Use monsoon.', ['monsoon'],false,[]);
 assert.equal(s.alert,'');s.validate(s.masked);
 for(const suffix of [' Amina Patel',' AMINA   PATEL',' Monsoon',' mail@example.com',' https://example.com'])assert.throws(()=>s.validate(s.masked+suffix));
 assert.throws(()=>s.restore(s.masked.replace('rose','fell')),/direction/);
 s.validate(s.masked.replace('rose','increased'));
 assert.throws(()=>s.validate('Use MONSOON.',true));
});
test('residual check detects a repeated full name with changed case',()=>{
 const s=scan('Amina Patel met amina patel.',[],false,[]);
 assert.ok(s.alert);
 const reviewed=scan(s.text,['Amina Patel'],false,[]);assert.equal(reviewed.alert,'');
});
test('same-unit comparisons use exact decimals and handle sign, precision and incompatible units',()=>{
 const {compare}=require('../src/mask.js');
 const n=value=>({value,type:'NUMBER'}),a=value=>({value,type:'AMOUNT'});
 assert.equal(compare(n('1,200'),n('1800')),'Increase · 50.00%');
 assert.equal(compare(a('AED 3.20 billion'),a('AED 2.4 billion')),'Decrease · 25.00%');
 assert.equal(compare(n('3'),n('4')),'Increase · 33.33%');
 assert.equal(compare(n('9007199254740992'),n('9007199254740993')),'Increase · less than 0.01%');
 assert.equal(compare(n('20'),n('-10')),'Decrease · 150.00%');
 assert.equal(compare(n('20'),n('20.00')),'No change · 0.00%');
 for(const pair of [[a('USD 5'),a('AED 6')],[a('AED 1 million'),a('AED 1 billion')],[n('0'),n('1')],[n('-1'),n('2')],[n('1,2'),n('4')],[a('AED 33'),n('42')]])assert.throws(()=>compare(...pair));
});
