const fs=require('node:fs'), crypto=require('node:crypto'), path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,'src',name),'utf8').replace(/\r\n/g,'\n');
const code=[read('mask.js'),read('studio.js')].join('\n');
const hash=crypto.createHash('sha256').update(code).digest('base64');
if(/<\/script/i.test(code))throw Error('Embedded script terminator');
const html=read('page.html').replace('/*STYLE*/',()=>read('studio.css')).replace('/*CODE*/',()=>code).replace('__HASH__',hash);
fs.writeFileSync(path.join(__dirname,'Project-Brain-Masking.html'),html);
console.log('Built '+Buffer.byteLength(html)+' bytes, script sha256-'+hash);
