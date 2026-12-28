// Offline fixture tests. Adapt the browser APIs to Node without executing user content.
const {Window}=require('happy-dom'), canvas=require('@napi-rs/canvas'), path=require('node:path'),fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const w=new Window({settings:{disableJavaScriptEvaluation:true,disableJavaScriptFileLoading:true,disableCSSFileLoading:true}}),d=w.document;
const out=path.resolve('.build/portable'),fixtures=process.argv[2]||'.build/fixtures';
const team=process.argv.includes('--team');
const source=fs.readFileSync(out+(team?'/BriefVeil-Team.html':'/BriefVeil.html'),'utf8'),blocks=Array.from(source.matchAll(/<script>([\s\S]*?)<\/script>/g),m=>m[1]);
assert.equal(blocks.length,team?12:7);
for(const block of blocks)assert.ok(source.includes('sha256-'+crypto.createHash('sha256').update(block).digest('base64')));
assert.ok(source.includes("connect-src 'none'"));
d.write(source.slice(0,source.indexOf('<script>'))+'</body></html>');
const $=id=>d.getElementById(id);
const nativeCreate=d.createElement.bind(d);
d.createElement=(tag,...args)=>tag==='canvas'?canvas.createCanvas(300,300):nativeCreate(tag,...args);
class Parser{
 parseFromString(xml){
  // Use a namespace-aware XML adapter for the fixtures. Happy DOM's HTML
  // parser does not handle Office namespace queries and XML declarations.
  function adapt(obj,parent){
   const attrs=obj.attributes||{},kids=obj.elements||[];
   const n={parentNode:parent,localName:obj.name?.split(':').pop(),getAttribute:k=>attrs[k]??null,attributes:Object.entries(attrs).map(([k,v])=>({localName:k.split(':').pop(),value:v}))};
   n.children=kids.filter(k=>k.type==='element').map(k=>adapt(k,n));
   n.textContent=kids.map(k=>k.text||'').join('')+n.children.map(k=>k.textContent).join('');
   n.getElementsByTagName=(t)=>n.children.flatMap(k=>[...(t==='*'||k.localName===t?[k]:[]),...k.getElementsByTagName(t)]);
   n.getElementsByTagNameNS=(_,t)=>n.getElementsByTagName(t);
   return n;
  }
  return adapt(require('xml-js').xml2js(xml))
 }
}
const env={window:w,document:d,DOMParser:Parser,JSZip:require('jszip'),PDFLib:require('pdf-lib'),Uint8Array,ArrayBuffer,DataView,TextDecoder,TextEncoder,Blob,URL,atob,btoa,AbortController,Intl,console,setTimeout,clearTimeout};
Object.assign(globalThis,{DOMMatrix:canvas.DOMMatrix,ImageData:canvas.ImageData,Path2D:canvas.Path2D});
const run=vm.createContext(env);vm.runInContext(blocks[1],run);
vm.runInContext(blocks.slice(3,5).join('\n')+'\nglobalThis.A=Assets;globalThis.mask=Masking;',run);
const js=blocks[5].replace('await import(u)','await loadAsset(b)');
env.loadAsset=async b=>{const worker=b===env.A.pdfWorker;
 const f=out+'/'+(worker?'pdf.worker.mjs':'pdf.mjs');
 fs.writeFileSync(f,Buffer.from(b,'base64'));
 const mod=await import(require('node:url').pathToFileURL(f).href);
 if(worker)globalThis.pdfjsWorker=mod;
 return mod
};
// Exercise the embedded OCR worker script with the same messages as a browser worker.
env.Tesseract={createWorker:async langs=>{
 const context={TextDecoder,TextEncoder,atob,btoa,WebAssembly,console,Uint8Array,ArrayBuffer,URL,Blob,performance,setTimeout,clearTimeout,queueMicrotask,crypto:globalThis.crypto,location:{href:'blob:null/test'},navigator:{userAgent:'Local test'},importScripts(){throw Error('Unexpected external script')}};
 context.self=context;const listeners=[];context.addEventListener=(_,handler)=>{listeners.push(handler)};
 vm.runInNewContext(Buffer.from(env.A.ocrWorker,'base64').toString(),context);
 let i=0;
 function dispatch(action,payload){
  return new Promise((resolve,reject)=>{
    context.postMessage=m=>{if(m.status==='resolve')resolve(m.data);if(m.status==='reject')reject(Error(String(m.data)))};
    const e={data:{action,payload,jobId:String(++i),workerId:'a'}};listeners.forEach(f=>f(e))
  })
 }
 await dispatch('load',{options:{lstmOnly:true}});
 await dispatch('loadLanguage',{langs,options:{cacheMethod:'none',gzip:true,lstmOnly:true}});
 await dispatch('initialize',{langs,oem:1,config:{}});
 return {recognize:async c=>({data:await dispatch('recognize',{image:new Uint8Array(c.toBuffer('image/png')),options:{},output:{text:true}})}),terminate(){}}
}};
vm.runInContext(js+'\nglobalThis.docs=Docs;',run);
if(team){
 require('./team-flow.cjs')({blocks,env,run,w,d,$,out,fixtures,canvas}).catch(e=>{console.error(String(e),String(e.stack).slice(-900));process.exit(1)})
}else{
vm.runInContext(blocks[6],run);
(async()=>{
 assert.match($('count').textContent,/8 matches/);
 $('add').click();$('panel').querySelector('textarea').value='monsoon';$('apply').click();
 assert.match($('preview').textContent,/PRIVATE_01/);
 $('approved').checked=true;$('approved').onchange();$('run').click();$('restore').click();
 assert.match($('restored').textContent,/Amina Patel/);
 $('export').click();assert.equal($('panel').querySelector('select').value,'draft');$('cancel').click();
 $('draft').value+=' monsoon';$('draft').oninput();assert.ok($('restore').disabled && $('export').disabled);
 $('clear').click();assert.equal($('source').textContent,'');assert.equal($('draft').value,'');
 console.log('PASS review, phrases, restore, masked default export, leak block, clear');
 for(const name of ['finance.docx','finance.xlsx','finance.pdf','scan.pdf','bad.docx','macro.docx','entity.docx']){
  const data=fs.readFileSync(path.join(fixtures,name)),file=new File([data],name);
  if(!name.match(/^(finance|scan)/)){await assert.rejects(env.docs.read(file));console.log('PASS rejected',name);continue}
  const doc=await env.docs.read(file,false,console.log);
  const s=env.mask.scan(doc.text,[],false,[]);
  console.log(name,doc.note,s.masked.slice(0,205));assert.equal(s.restore(s.masked).text,doc.text);
  assert.doesNotMatch(doc.text,/Canary|=B2/);
  assert.doesNotMatch(s.masked,/Juniper|Cedar|Sara Example|850|1800|3\.2 billion|14\.3 million|sara@example|28%/);
  if(name==='finance.xlsx'){assert.match(s.masked,/Client\tPrior\tCurrent\tRate/);assert.match(doc.text,/50%/);assert.match(s.masked,/PERSON_01/)}
  if(name==='finance.docx')assert.match(doc.text,/14\.3 million/);
  if(name==='finance.pdf')assert.match(doc.text,/28%/);
  if(name==='scan.pdf'){assert.match(doc.text,/850/);assert.match(s.masked,/ORG_01/)}
  const output=await env.docs.output(s.masked,name.split('.')[1]);
  fs.writeFileSync(path.join(out,'masked-'+name),output);console.log('PASS export',name,output.length)
 }
 await w.happyDOM.close(); console.log('PASS all offline engine checks')
})().catch(e=>{console.error(String(e),String(e.stack).slice(0,650));process.exit(1)})
}
