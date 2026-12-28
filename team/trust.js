'use strict';
// Authenticated project storage and offline role signatures. No dependency on the UI.
const Trust=(()=>{
 const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true});
 const rounds=600000,scheme={name:'ECDSA',namedCurve:'P-256'},signing={name:'ECDSA',hash:'SHA-256'};
 const must=(value,msg)=>{if(!value)throw Error(msg)};
 function bin(bytes){
   let str='';for(let i=0;i<bytes.length;i+=16384)str+=String.fromCharCode(...bytes.subarray(i,i+16384));
   return btoa(str)
 }
 function bytes(s){return Uint8Array.from(atob(s),c=>c.charCodeAt(0))}
 function stable(x){
   if(Array.isArray(x))return '['+Array.from(x,v=>stable(v===undefined?null:v)).join(',')+']';
   if(x && typeof x==='object')return '{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+stable(x[k])).join(',')+'}';
   must(['string','number','boolean'].includes(typeof x)||x===null,'Invalid signed data.');
   return JSON.stringify(x)
 }
 async function digest(value){
   const a=value instanceof Uint8Array?value:enc.encode(stable(value));
   return [...new Uint8Array(await crypto.subtle.digest('SHA-256',a))].map(n=>n.toString(16).padStart(2,'0')).join('')
 }
 const rand=n=>crypto.getRandomValues(new Uint8Array(n));
 async function key(pass,salt){
   must(typeof pass==='string' && pass.trim().length>=14 && pass.length<=1024,'Use a passphrase between 14 and 1,024 characters.');
   const material=await crypto.subtle.importKey('raw',enc.encode(pass),'PBKDF2',false,['deriveKey']);
   return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:rounds,hash:'SHA-256'},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
 }
 const aad=kind=>enc.encode('BriefVeil/2/'+kind+'/'+rounds);
 async function lock(kind,obj,pass){
   const salt=rand(16),iv=rand(12),k=await key(pass,salt);
   const plaintext=enc.encode(JSON.stringify(obj));
   must(plaintext.length<32000000,'Split this workspace into smaller batches.');
   try{
     const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad(kind)},k,plaintext);
     return {version:2,kind,rounds,salt:bin(salt),iv:bin(iv),data:bin(new Uint8Array(encrypted))}
   }finally{plaintext.fill(0)}
 }
 async function unlock(kind,file,pass){
   must(file?.kind===kind && file.version===2 && file.rounds===rounds && typeof file.data==='string' && file.data.length<=43000000,'Unexpected or unsupported encrypted file.');
   try{
     const salt=bytes(file.salt),iv=bytes(file.iv);
     must(salt.length===16 && iv.length===12,'Invalid envelope.');
     const raw=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:aad(kind)},await key(pass,salt),bytes(file.data)));
     try{return JSON.parse(dec.decode(raw))}finally{raw.fill(0)}
   }catch{throw Error('Could not unlock. Check the passphrase and file integrity.')}
 }
 async function makeIdentity(role,pass){
   must(['admin','reviewer'].includes(role),'Invalid role.');
   const pair=await crypto.subtle.generateKey(scheme,true,['sign','verify']);
   const pub={version:2,role,point:bin(new Uint8Array(await crypto.subtle.exportKey('raw',pair.publicKey)))};
   const secret=await lock('signer',{pub,privateKey:bin(new Uint8Array(await crypto.subtle.exportKey('pkcs8',pair.privateKey)))},pass);
   return {pub,secret}
 }
 async function sign(envelope,pass,role,body){
   const {pub,privateKey}=await unlock('signer',envelope,pass);
   must(pub.role===role,'This action needs a '+role+' key.');
   const k=await crypto.subtle.importKey('pkcs8',bytes(privateKey),scheme,false,['sign']);
   const sig=bin(new Uint8Array(await crypto.subtle.sign(signing,k,enc.encode(stable({pub,body})))));
   const signed={pub,body,sig};
   await verify(signed,role,pub);
   return signed
 }
 async function verify(s,role,pinned){
   must(s?.pub?.role===role && pinned && stable(s.pub)===stable(pinned),'The signer does not match the trusted '+role+' key.');
   const k=await crypto.subtle.importKey('raw',bytes(pinned.point),scheme,false,['verify']);
   must(await crypto.subtle.verify(signing,k,bytes(s.sig),enc.encode(stable({pub:pinned,body:s.body}))),'Invalid signature.');
   return s.body
 }
 const allowedNames=['openai','anthropic','gemini'];
 function policyFields(b){
   must(b?.purpose==='briefveil-policy-v2' && typeof b.code==='string' && /^[A-Z0-9_-]{2,40}$/i.test(b.code) && Number.isSafeInteger(b.version) && b.version>0,'Provide a short project code and a positive policy revision.');
   must(Number.isSafeInteger(b.until) && b.until>Date.now(),'The client policy has expired.');
   must(b.reviewer?.role==='reviewer' && b.reviewer.version===2 && bytes(b.reviewer.point).length===65,'Choose the PM public key.');
   must(b.models && Object.entries(b.models).every(([p,m])=>allowedNames.includes(p) && typeof m==='string' && /^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/.test(m)),'Enter an allowed API model ID or leave the field blank.');
 }
 async function issue(options,rules,secret,pass){
   const body={purpose:'briefveil-policy-v2',code:options.code,version:options.version,until:options.until,reviewer:options.reviewer,models:options.models,rulesHash:await digest(rules)};
   policyFields(body);
   const cert=await sign(secret,pass,'admin',body);
   must(cert.pub.point!==body.reviewer.point,'Admin and reviewer must have separate keys.');
   return {cert,rules}
 }
 async function verifyPolicy(policy,pin){
   must(pin && pin.toLowerCase()===await digest(policy.cert.pub),'The administrator fingerprint is different. Confirm it independently.');
   const body=await verify(policy.cert,'admin',policy.cert.pub);
   policyFields(body);
   must(body.rulesHash===await digest(policy.rules),'Client rules changed since signing.');
   must(body.reviewer.point!==policy.cert.pub.point,'Reviewer must be distinct.');
   return body
 }
 async function approve(policy,pin,release,secret,pass){
   const b=await verifyPolicy(policy,pin);
   must(release.provider==='local' || (Object.hasOwn(b.models,release.provider) && b.models[release.provider]===release.model),'Provider or model is not approved.');
   const signed=await sign(secret,pass,'reviewer',{purpose:'briefveil-release-v2',policy:await digest(policy.cert),release:await digest(release),until:Math.min(b.until,Date.now()+8*3600000)});
   await validateRelease(policy.cert,release,signed,policy.cert.pub);
   return signed
 }
 async function validateRelease(cert,release,approval,admin){
   const b=await verify(cert,'admin',admin);policyFields(b);
   must(b.reviewer.point!==admin.point,'Independent reviewer required.');
   const proof=await verify(approval,'reviewer',b.reviewer);
   must(proof.purpose==='briefveil-release-v2' && proof.policy===await digest(cert) && proof.release===await digest(release) && Number.isSafeInteger(proof.until) && proof.until>Date.now() && proof.until<=b.until,'Approval is stale or does not cover this release.');
   must(release.provider==='local' || (Object.hasOwn(b.models,release.provider) && b.models[release.provider]===release.model),'Destination not authorized.');
   return b
 }
 return {stable,digest,bin,bytes,lock,unlock,makeIdentity,sign,verify,issue,verifyPolicy,approve,validateRelease,must,policyFields,allowedNames}
})();
if(typeof module!=='undefined'&&module.exports)module.exports=Trust;
