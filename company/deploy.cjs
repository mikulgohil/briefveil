'use strict';
// Noninteractive device staging for MDM. No downloads and no changes to
// existing agent settings. Keep generated policy state outside AI workspaces.
const fs=require('node:fs'),path=require('node:path');
const P=require('./policy.cjs');
const assets=['company/policy.cjs','company/agents.cjs','company/cli.cjs','company/hook.cjs',
  'team/trust.js','team/review.js','src/mask.js','team/language.js',
  'extension/guard.js','extension/manifest.json'];
async function provision(dest,certificate,pin){
  const root=path.resolve(dest);
  const cert=P.read(certificate);
  P.T.must(!fs.existsSync(root),'Use a fresh private deployment path.');
  fs.mkdirSync(root,{mode:0o700});
  const state=path.join(root,'state');
  await P.enroll(state,cert,pin);
  const manifest={};
  for(const key of assets){
    const target=path.join(root,key);
    fs.mkdirSync(path.dirname(target),{mode:0o700,recursive:true});
    const bytes=fs.readFileSync(path.join(__dirname,'..',key));
    fs.writeFileSync(target,bytes,P.privateFile);manifest[key]=P.digest(bytes)
  }
  for(const input of ['src/mask.js','team/language.js']){
    const file='extension/'+path.basename(input);
    fs.copyFileSync(path.join(root,input),path.join(root,file),fs.constants.COPYFILE_EXCL);
    manifest[file]=manifest[input]
  }
  // Generate host-specific absolute commands at their final location.
  require(path.join(root,'company/cli.cjs')).configs(state,pin,path.join(root,'settings'));
  for(const name of ['settings/hooks.json','settings/managed-settings.json'])manifest[name]=P.digest(fs.readFileSync(path.join(root,name)));
  P.write(path.join(root,'manifest.json'),manifest);
  return {staged:true,settingsActivated:false,files:Object.keys(manifest).length}
}
if(require.main===module)provision(...process.argv.slice(2)).then(console.log).catch(()=>{
  console.error('Staging stopped. Keep the existing deployment. Check the target folder and policy.');process.exitCode=1
});
module.exports={provision};
