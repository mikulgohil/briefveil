'use strict';
// Inspect paste, drop and common send events in supported editors only. No
// clipboard API, host messages, network or persistent data.
(()=>{
 function check(s){
   if(!s.trim())return false;
   if(s.length>32000)return true;
   if(/(?:-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE|gh[opurs]_|github_pat_|sk-ant-|AKIA[A-Z0-9]|xox[baps]-|\.bv(?:key|ault|pass|policy|request)|\.env\b|client.secret|api.key|unpublished|embargo|internal only|confidential)/iu.test(s.normalize('NFKC')))return true;
   try{
     const clean=s.replace(/\[(?:PERSON|ORG|PLACE|PROJECT|NUMBER|CONTACT|AMOUNT|RATE|PERIOD|PRIVATE)_(?:\d{2,4}|P[A-F0-9]{24})\]/g,' ');
     if(!clean.trim())return false;
     const result=Masking.scan(clean,[],false,LocalNames.detect(clean));
     return !!(result.alert || result.rows.length) || /confidential|embargo|unpublished|internal only|سري|गोपनीय|ગોપનીય/i.test(clean)
   }catch{return true}
 }
 function warn(){
   const root=document.createElement('div');root.setAttribute('role','alert');
   root.style.cssText='position:fixed!important;z-index:2147483647!important;top:16px!important;right:16px!important;max-width:390px!important;background:#103344!important;color:white!important;font:16px/1.5 system-ui!important;border:2px solid #8de9c9!important;border-radius:12px!important;padding:18px!important;box-shadow:0 6px 28px #0004!important';
   root.textContent='BriefVeil stopped this action. Review the original in BriefVeil and use an approved masked copy. Click to dismiss.';
   root.addEventListener('click',()=>root.remove());document.documentElement.append(root);setTimeout(()=>root.remove(),11000)
 }
 function intercept(e){
   const t=e.clipboardData||e.dataTransfer;
   if(!t || t.files?.length || t.types?.includes('Files') || (!t.getData('text/plain') && t.types?.length) || check(t.getData('text/plain'))){
     e.preventDefault();e.stopImmediatePropagation();warn()
   }
 }
 const selector='textarea,[contenteditable="true"],[role="textbox"]';
 function stop(e){e.preventDefault();e.stopImmediatePropagation();warn()}
 function examine(e,root){
   const field=root?.closest?.(selector)||root?.querySelector?.(selector);
   if(field&&check(field.value??field.innerText??field.textContent??''))stop(e)
 }
 window.addEventListener('keydown',e=>{
   if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing)examine(e,e.target)
 },{capture:true});
 window.addEventListener('submit',e=>examine(e,e.target),{capture:true});
 window.addEventListener('click',e=>{
   const b=e.target?.closest?.('button,[role="button"]');
   if(b&&(/send|submit/i.test((b.getAttribute('aria-label')||'')+' '+(b.getAttribute('data-testid')||''))||b.type==='submit')){
     examine(e,b.closest('form')||document)
   }
 },{capture:true});
 for(const type of ['input','change'])window.addEventListener(type,e=>{
   if(e.target?.type==='file'&&e.target.files?.length){e.target.value='';stop(e)}
 },{capture:true});
 for(const name of ['paste','drop'])window.addEventListener(name,intercept,{capture:true})
})();
