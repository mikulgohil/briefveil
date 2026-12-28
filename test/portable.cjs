'use strict';
// Standalone Chromium aborts during app registration in macOS Codex sessions.
if (process.platform === 'darwin' &&
    (process.env.CODEX_THREAD_ID || process.env.CODEX_SANDBOX || process.env.CODEX_SANDBOX_NETWORK_DISABLED)) {
  console.error('Browser check not run. Use the offline BriefVeil engine tests. Do not retry Chrome from Codex.');
  process.exit(2);
}
const {chromium}=require('playwright');
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url');
const fixtures=process.argv[2]||'.build/fixtures',dst='.build/portable';
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.BV_CHROME || undefined});
 try{
 const page=await browser.newPage({viewport:{width:1360,height:850},offline:true});
 const errors=[],requests=[];
 page.on('pageerror',e=>{errors.push(e.message);console.log('error',e.message.slice(0,320))});
 page.on('console',m=>{if(m.type()==='error'||m.type()==='warning')console.log(m.type(),m.text().slice(0,330))});
 page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url())});
 await page.goto(pathToFileURL(path.resolve(dst,'BriefVeil.html')).href);
 for(const name of ['finance.docx','finance.xlsx','finance.pdf','scan.pdf','macro.docx','entity.docx','bad.docx']){
   const data=fs.readFileSync(path.join(fixtures,name)).toString('base64');
   let r=await page.evaluate(async({name,data})=>{
    try{
    const file=new File([Uint8Array.from(atob(data),c=>c.charCodeAt(0))],name);
    const d=await Docs.read(file);
    const s=Masking.scan(d.text,[],false,[]);
    const ext=name.split('.').pop();
    const result=await Docs.output(s.masked,ext);
    let b64='';for(let j=0;j<result.length;j+=8192)b64+=String.fromCharCode(...result.subarray(j,j+8192));
    return {t:d.text,m:s.masked,n:d.note,ok:s.restore(s.masked).text===d.text,data:btoa(b64)}
    }catch(e){return {error:(e.stack||String(e)).slice(0,440)}}
   },{data,name});
   if(!/^(finance|scan)\./.test(name)){assert.ok(r.error);console.log('PASS reject',name);continue}
   if(r.error){console.error(name,r.error);errors.push(name);continue}
   assert.ok(r.ok);assert.doesNotMatch(r.t,/Canary|=B2/);assert.doesNotMatch(r.m,/Canary|Juniper|Sara Example|850|1800|Cedar|sara@example.com|3\.2 billion|14\.3 million|28%/);
   if(name==='scan.pdf'){assert.match(r.t,/850/);assert.match(r.m,/\[ORG_01\]/)}
   if(name==='finance.xlsx'){assert.match(r.m,/Client\tPrior\tCurrent\tRate/);assert.match(r.m,/\[RATE_01\]/);assert.match(r.t,/50%/)}
   if(name==='finance.docx')assert.match(r.t,/14\.3 million/);
   if(name==='finance.pdf')assert.match(r.t,/28%/);
   fs.writeFileSync(path.join(dst,'masked-'+name),Buffer.from(r.data,'base64'));console.log('PASS',name,r.n)
 }
 assert.deepEqual(requests,[]);assert.deepEqual(errors,[]);
 console.log('PASS offline imports, masking, restore and export');
 } finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
