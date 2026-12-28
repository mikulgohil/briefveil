'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const esbuild=require('esbuild'),Zip=require('jszip');
const root=path.resolve(__dirname,'..'),out=path.join(root,'.build/claude');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const sha=data=>crypto.createHash('sha256').update(data).digest('hex');
const stamp=new Date('2026-01-01T00:00:00Z');
async function build(){
 fs.mkdirSync(out,{recursive:true});
 const banner='"use strict";';
 const source=esbuild.buildSync({stdin:{contents:"require('./claude/server.cjs').run().catch(()=>{process.stderr.write('BriefVeil startup failed. Check the desktop runtime.\\n');process.exitCode=1})",resolveDir:root},write:false,platform:'node',target:'node20',bundle:true,format:'cjs',banner:{js:banner},nodePaths:require.resolve.paths('esbuild').filter(p=>p.endsWith('node_modules')),legalComments:'inline'}).outputFiles[0].text;
 const html=read('.build/portable/BriefVeil-Team.html');
 if(!html.includes("connect-src 'none'")||!html.includes('briefveil-v3-local'))throw Error('Build the desktop review first.');
 const page=html.replace("connect-src 'none'","connect-src 'self'");
 const manifest=JSON.parse(read('claude/manifest.json'));
 let notices=read('.build/portable/Notices.txt');
 for(const lib of ['@modelcontextprotocol/server','@modelcontextprotocol/core','zod']){
   let folder=path.dirname(require.resolve(lib));
   while(!fs.existsSync(path.join(folder,'LICENSE'))&&path.dirname(folder)!==folder)folder=path.dirname(folder);
   const info=JSON.parse(fs.readFileSync(path.join(folder,'package.json'),'utf8'));
   if(info.name!==lib||info.version!==require('../package.json').devDependencies[lib])throw Error('Check SDK versions.');
   notices+='\n\n'+lib+' '+info.version+'\n'+fs.readFileSync(path.join(folder,'LICENSE'),'utf8')
 }
 const files={'manifest.json':JSON.stringify(manifest,null,2),'server/index.cjs':source,'server/review.html':page,'NOTICES.txt':notices};
 const zip=new Zip();
 for(const [name,body] of Object.entries(files)){
   const target=path.join(out,name);fs.mkdirSync(path.dirname(target),{recursive:true});
   fs.writeFileSync(target,body);zip.file(name,body,{date:stamp,createFolders:false})
 }
 const data=await zip.generateAsync({type:'nodebuffer',compression:'DEFLATE',compressionOptions:{level:9}});
 const copy=await Zip.loadAsync(data,{checkCRC32:true});
 for(const [name,body] of Object.entries(files))if(sha(await copy.file(name).async('nodebuffer'))!==sha(body))throw Error('Bundle verification failed');
 fs.writeFileSync(path.join(out,'BriefVeil-3.mcpb'),data);
 console.log('Verified desktop extension',data.length,sha(data))
}
build().catch(e=>{console.error(e.message);process.exitCode=1});
