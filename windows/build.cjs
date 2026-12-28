'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),zlib=require('node:zlib');
const out=path.resolve('.build/portable');fs.mkdirSync(out,{recursive:true});
const mod=process.env.BV_MODULES||path.resolve(fs.existsSync('runtime-inputs')?'runtime-inputs':'node_modules');
const eng=process.env.BV_ENG||path.join(mod,'@tesseract.js-data/eng');
// Verify each code, OCR and license asset against the reviewed pilot inputs.
for(const [name,expected] of Object.entries(require('../scripts/runtime-sha256.json'))){
  const prefix='@tesseract.js-data/eng/';
  const file=name.startsWith(prefix)?path.join(eng,name.slice(prefix.length)):path.join(mod,name);
  const actual=crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
  if(actual!==expected)throw Error('Unexpected build input '+name+'. Review the dependency version and contents.');
}
const read=file=>fs.readFileSync(file,'utf8').replace(/\r\n/g,'\n');
const vendor=file=>read(path.join(mod,file));
const binary=file=>fs.readFileSync(path.join(mod,file)).toString('base64');
const base=s=>Buffer.from(s).toString('base64');
let licenses='BriefVeil · local dependencies\n\n';
for(const [pkg,v,l] of [['pptxgenjs','4.0.1','LICENSE'],['pdfjs-dist','5.6.205','LICENSE'],['jszip','3.10.1','LICENSE.markdown'],['pdf-lib','1.17.1','LICENSE.md'],['tesseract.js','7.0.0','LICENSE.md'],['tesseract.js-core','7.0.0','LICENSE']]){
  if(JSON.parse(vendor(pkg+'/package.json')).version!==v)throw Error('Expected '+pkg+' '+v);
  licenses+=pkg+' '+v+'\n'+vendor(pkg+'/'+l)+'\n\n'
}
licenses+='Tesseract English traineddata (Apache 2.0, see above). Packaging by @tesseract.js-data/eng 1.0.0 (MIT, Balearica and contributors).\n';
for(const file of ['worker.min.js.LICENSE.txt','tesseract.min.js.LICENSE.txt'])licenses+=vendor('tesseract.js/dist/'+file)+'\n';
fs.writeFileSync(path.join(out,'Notices.txt'),licenses);
const clean=s=>s.replace(/^\/\/# sourceMappingURL=.*$/gm,'');
// With a bundled language object, Tesseract 7 initializes using the data array
// as a path. Forward only the language code at initialization, after loading it.
const initLanguage="self.addEventListener('message',e=>{if(e.data?.action==='initialize')e.data.payload.langs='eng'});";
const ocrWorker=initLanguage+clean(vendor('tesseract.js-core/tesseract-core-lstm.js'))+
  '\n;const localOCR=TesseractCore;self.TesseractCore=opts=>localOCR({...opts,wasmBinary:Uint8Array.from(atob("'+binary('tesseract.js-core/tesseract-core-lstm.wasm')+'"),c=>c.charCodeAt(0))});\n'+
  clean(vendor('tesseract.js/dist/worker.min.js'));
const assets={pdf:base(clean(vendor('pdfjs-dist/legacy/build/pdf.min.mjs'))),pdfWorker:base(clean(vendor('pdfjs-dist/legacy/build/pdf.worker.min.mjs'))),eng:fs.readFileSync(path.join(eng,'4.0.0_best_int/eng.traineddata.gz')).toString('base64'),ocrWorker:base(ocrWorker)};
const scripts=['jszip/dist/jszip.min.js','pdf-lib/dist/pdf-lib.min.js','tesseract.js/dist/tesseract.min.js'].map(f=>clean(vendor(f)));
scripts.push('const Assets='+JSON.stringify(assets)+';',read('src/mask.js'),read('windows/files.js'),read('windows/studio.js'));
function write(folder,blocks,filename,gz){
const all=blocks.map(s=>s.replace(/<\/script/gi,'<\\/script'));
const hash=s=>"'sha256-"+crypto.createHash('sha256').update(s).digest('base64')+"'";
const css=read('windows/studio.css')+(folder==='team'?'\n'+read('team/studio.css'):'');
const policy="default-src 'none'; connect-src 'none'; script-src blob: 'wasm-unsafe-eval' "+all.map(hash).join(' ')+"; worker-src blob:; style-src "+hash(css)+"; img-src data: blob:; base-uri 'none'; form-action 'none'; object-src 'none'; frame-src 'none'";
let html=read(folder+'/studio.html').replace('@@POLICY@@',()=>policy).replace('@@CSS@@',()=>css).replace('@@JS@@',()=>all.map(s=>'<script>'+s+'</script>').join('\n'));
fs.writeFileSync(path.join(out,filename),html);
fs.writeFileSync(path.join(out,gz),zlib.gzipSync(html,{level:9}));

console.log('Built',filename,html.length,'characters');
}
write('windows',scripts,'BriefVeil.html','quick.gz');
write('team',[...scripts.slice(0,6),clean(vendor('pptxgenjs/dist/pptxgen.min.js')),...['trust','language','formats','review','project','studio'].map(s=>read('team/'+s+'.js'))],'BriefVeil-Team.html','app.gz');
fs.copyFileSync('windows/main.go',path.join(out,'main.go'));
