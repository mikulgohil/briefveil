'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),out=path.join(root,'.build','company-kit');
const files=['company/agents.cjs','company/compat.cjs','company/cli.cjs','company/deploy.cjs','company/hook.cjs',
  'company/inference.cjs','company/policy.cjs','admin/gateway.cjs','team/language.js',
  'team/trust.js','team/project.js','team/review.js','src/mask.js','extension/manifest.json','extension/guard.js',
  'docs/CLAUDE.md','docs/COMPANY.md','docs/PILOT.md','TEAM-GUIDE.md','SECURITY.md'];
const manifest={};
for(const f of files){
  const target=path.join(out,f);
  fs.mkdirSync(path.dirname(target),{recursive:true});
  fs.copyFileSync(path.join(root,f),target);manifest[f]=crypto.createHash('sha256').update(fs.readFileSync(target)).digest('hex')
}
for(const f of ['src/mask.js','team/language.js']){
  const target='extension/'+path.basename(f);fs.copyFileSync(path.join(out,f),path.join(out,target));manifest[target]=manifest[f]
}
const inventory=fs.readdirSync(out,{recursive:true,withFileTypes:true});
for(const entry of inventory){
  const name=path.relative(out,path.join(entry.parentPath,entry.name)).split(path.sep).join('/');
  if(entry.isSymbolicLink()||(!entry.isDirectory()&&!Object.hasOwn(manifest,name)&&name!=='manifest.json'))throw Error('Unexpected kit file. Use a clean build directory.');
}
fs.writeFileSync(path.join(out,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
console.log('Company pilot kit built. No agents, extensions or webhooks were enabled.');
