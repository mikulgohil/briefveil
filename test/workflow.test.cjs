'use strict';
// Script-level tests against the generated page. These stubs do not test rendering.
const test=require('node:test'), assert=require('node:assert/strict');
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'..','Project-Brain-Masking.html'),'utf8');
const code=html.match(/<script>([\s\S]*?)<\/script>/)[1];
class Element {
  constructor(id=''){this.id=id;this.value='';this.hidden=false;this.checked=false;this.disabled=false;this.dataset={};this.children=[];this.classList={add(){},remove(){},toggle(){}};}
  get firstElementChild(){return this.children[0]||new Element();}
  set textContent(v){this.children=[v];}
  get textContent(){return this.children.map(x=>typeof x==='string'?x:x.textContent).join('');}
  append(...a){this.children.push(...a);}
  replaceChildren(...a){this.children=a;}
  focus(){}
  showModal(){this.open=true;}
  close(){this.open=false;this.onclose?.();}
  click(){if(!this.disabled)this.onclick?.({target:this});}
  input(v){this.value=v;this.oninput?.({target:this});}
  change(v){this.value=v;this.onchange?.({target:this});}
}
function load(){
  const els={}, events={};
  for(const [,id] of html.matchAll(/\bid="([^"]+)"/g)){
    assert.ok(!els[id],'Duplicate id '+id);
    els[id]=new Element(id);
  }
  const document={
    getElementById(id){assert.ok(els[id],id+' missing');return els[id];},
    createElement:()=>new Element(),createTextNode:s=>s,createDocumentFragment:()=>new Element(),
    querySelectorAll:sel=>sel==='dialog[open]'?Object.values(els).filter(el=>el.open):[],
    addEventListener(){}
  };
  const window={scrollTo(){},addEventListener(event,fn){events[event]=fn;}};
  vm.runInNewContext(code,{document,window,TextDecoder},{timeout:3000});
  return {...els,events};
}
test('offline example, map, edited simulated reply and clearing',()=>{
  const ui=load();
  assert.match(ui.original.textContent,/Amina Patel/);
  assert.doesNotMatch(ui.masked.textContent,/Amina|Cedar|example.com|12\.4%|Lantern/);
  assert.match(ui.count.textContent,/8 matches.*7 unique/);
  ui.mapping.click();
  assert.equal(ui.map.children.length,7);
  ui.mapDialog.close();
  assert.equal(ui.map.textContent,'');
  ui.next.click();
  assert.equal(ui.maskView.hidden,true);
  ui.draft.input(ui.draft.value.replace('Hello team','Hello everyone'));
  ui.restore.click();
  assert.match(ui.restored.textContent,/Hello everyone,\n\nAmina Patel/);
  ui.clear.click();
  for(const key of ['source','draft','phrases','restored','map','original'])assert.equal(ui[key].value+ui[key].textContent,'',key);
  assert.equal(ui.next.disabled,true);
});
test('missing token removes stale results and withholds draft',()=>{
  const ui=load();
  ui.next.click();ui.restore.click();
  ui.draft.input(ui.draft.value.replace('[RATE_01]',''));
  assert.doesNotMatch(ui.restored.textContent,/Amina/);
  ui.restore.click();
  assert.equal(ui.restored.textContent,'');
  assert.equal(ui.reject.hidden,false);
  ui.reset.click();ui.restore.click();
  assert.match(ui.restored.textContent,/12\.4%/);
  ui.back.click();
  assert.equal(ui.draft.value,'');
});
test('context suppression and sample switching',()=>{
  const ui=load();
  ui.only.checked=true; ui.only.onchange();
  assert.doesNotMatch(ui.masked.textContent,/board|reported|review/);
  ui.next.click();ui.restore.click();
  assert.match(ui.restored.textContent,/AED 3\.2 billion/);
  assert.doesNotMatch(ui.restored.textContent,/board|reported/);
  ui.back.click();
  ui.sample.change('restricted');
  assert.equal(ui.next.disabled,true);
  assert.equal(ui.masked.textContent,'');
  assert.equal(ui.error.hidden,false);
  ui.sample.change('bilingual');
  assert.match(ui.masked.textContent,/\[RATE_01\]/);
  assert.doesNotMatch(ui.masked.textContent,/[٠-٩]/);
});
test('missed phrase can be added, edited and discarded',()=>{
  const ui=load();
  ui.sample.change('mixed');
  assert.match(ui.masked.textContent,/monsoon/);
  ui.add.click();ui.phrases.value='monsoon';ui.apply.click();
  assert.doesNotMatch(ui.masked.textContent,/monsoon/);
  ui.editBtn.click();
  ui.source.input('monsoon in 2027');
  assert.equal(ui.masked.textContent,'[PRIVATE_01] in [NUMBER_01]');
  ui.events.pagehide();
  ui.source.input('monsoon');
  assert.equal(ui.masked.textContent,'monsoon');
  assert.equal(ui.next.disabled,true);
});
test('local CSV read, blocked binary input and stale import after clear',async()=>{
  const ui=load();
  const read=(name,bytes)=>ui.file.onchange({target:{files:[{name,size:9,arrayBuffer:async()=>bytes}]}});
  await read('fiction.csv',Buffer.from('revenue,210,330'));
  assert.equal(ui.masked.textContent,'revenue,[NUMBER_01],[NUMBER_02]');
  await read('sample.pdf',Buffer.from('test'));
  assert.equal(ui.error.hidden,false);
  assert.equal(ui.next.disabled,true);
  await read('sample.txt',Buffer.from([0xff,0xfe]));
  assert.equal(ui.error.hidden,false);
  const pending=read('fiction.txt',Buffer.from('Amina Patel'));
  ui.clear.click();await pending;
  assert.equal(ui.source.value,'');
  assert.equal(ui.original.textContent,'');
});
