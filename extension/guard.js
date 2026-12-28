'use strict';
// Only inspect user-initiated paste/drop events in supported origins. No
// clipboard API, host messages, page scraping, network or persistent data.
(()=>{
 function check(s){
   if(!s.trim())return false;
   if(s.length>12000)return true;
   try{
     const clean=s.replace(/\[(?:PERSON|ORG|PLACE|PROJECT|NUMBER|CONTACT|AMOUNT|RATE|PERIOD|PRIVATE)_\d{2,4}\]/g,' ');
     if(!clean.trim())return false;
     const result=Masking.scan(clean,[],false,LocalNames.detect(clean));
     return !!(result.alert || result.rows.length) || /confidential|embargo|unpublished|internal only|سري|गोपनीय|ગોપનીય/i.test(clean)
   }catch{return true}
 }
 function warn(){
   const root=document.createElement('div');root.setAttribute('role','alert');
   root.style.cssText='position:fixed!important;z-index:2147483647!important;top:16px!important;right:16px!important;max-width:390px!important;background:#103344!important;color:white!important;font:16px/1.5 system-ui!important;border:2px solid #8de9c9!important;border-radius:12px!important;padding:18px!important;box-shadow:0 6px 28px #0004!important';
   root.textContent='BriefVeil blocked this paste or drop. Review the original in BriefVeil and use an approved masked copy. Click to dismiss.';
   root.addEventListener('click',()=>root.remove());document.documentElement.append(root);setTimeout(()=>root.remove(),11000)
 }
 function intercept(e){
   const t=e.clipboardData||e.dataTransfer;
   if(!t || t.files?.length || t.types?.includes('Files') || (!t.getData('text/plain') && t.types?.length) || check(t.getData('text/plain'))){
     e.preventDefault();e.stopImmediatePropagation();warn()
   }
 }
 for(const name of ['paste','drop'])window.addEventListener(name,intercept,{capture:true})
})();
