'use strict';
(()=>{
 const $=id=>document.getElementById(id),on=(id,fn)=>$(id).addEventListener('click',fn);
 const E=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n};
 const ok=Trust.must,readLines=s=>s.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
 const T=WorkspaceReview;
 const starter=()=>({label:'Local pilot',terms:[],blocked:[],allowRestore:false});
 let rows=[],idx=0,profile=starter(),extra=[],policy=null,pin='',preparer='',editing=false;
 let sample=false,epoch=0,abort,action,previous='',prepared='',timeout;
 const row=()=>rows[idx];
 const input=(value='',type='text')=>{const n=E('input');n.type=type;n.value=value;n.autocomplete='off';n.spellcheck=false;return n};
 const area=value=>{const n=E('textarea');n.value=value;n.spellcheck=false;return n};
 const file=accept=>{const n=input('','file');n.accept=accept;return n};
 const field=(title,n)=>{const l=E('label',title,'field');l.append(n);return l};
 const checkbox=(title,n)=>{const l=E('label',null,'check');l.append(n,title);return l};
 const duo=(a,b)=>{const n=E('div',null,'wide');n.append(a,b);return n};
 const option=(n,v,t)=>{const o=E('option',t);o.value=v;n.append(o)};
 const select=a=>{const n=E('select');for(const [v,t] of a)option(n,v,t);return n};
 const button=(title,fn)=>{const b=E('button',title);b.onclick=async()=>{try{await fn()}catch(e){problem(e)}};return b};
 const info=s=>E('p',s),warn=s=>E('p',s,'message');
 function status(t,bad=false){$('status').textContent=t;$('status').classList.toggle('warn',bad)}
 function problem(e){if($('dialog').open)$('problem').textContent=e.message||String(e);else status(e.message||String(e),true)}
 function expire(){
   clearTimeout(timeout);
   if(rows.length||policy||extra.length||profile.label!=='Local pilot'||profile.terms.length||profile.blocked.length||$('dialog').open)timeout=setTimeout(()=>clear('Session cleared after 20 minutes without activity. Reopen a saved project if needed.'),1200000)
 }
 for(const ev of ['pointerdown','keydown','input'])window.addEventListener(ev,expire,{passive:true});
 function close(){
   action=null;$('dialog').close();$('panel').replaceChildren();$('problem').textContent='';
   $('apply').disabled=false
 }
 function modal(title,nodes,yes,fn){
   $('modalTitle').textContent=title;$('panel').replaceChildren(...nodes);$('panel').scrollTop=0;
   $('problem').textContent='';$('apply').textContent=yes||'';$('apply').hidden=!yes;$('apply').disabled=false;
   action=fn||null;if(!$('dialog').open)$('dialog').showModal();expire()
 }
 const dismiss=()=>{if(link?.sent&&!link.closed)retire();abort?.abort();close()};
 on('cancel',dismiss);$('dialog').oncancel=e=>{e.preventDefault();dismiss()};
 on('apply',async()=>{
   if(!action)return;
   const current=action;$('apply').disabled=true;
   try{await current()}catch(e){problem(e)}finally{if(action===current)$('apply').disabled=false}
 });
 async function json(f,max=45000000){
   const item=f.files?.[0];ok(item&&item.size<=max,'Choose a supported file of the expected type.');
   try{return JSON.parse(await item.text())}catch{throw Error('The selected file is not a valid BriefVeil record.')}
 }
 function saveFile(name,data){
   const link=E('a'),url=URL.createObjectURL(new Blob([data],{type:'application/octet-stream'}));
   link.href=url;link.download=name;document.body.append(link);link.click();link.remove();
   setTimeout(()=>URL.revokeObjectURL(url),2000)
 }
 const saveJSON=(name,obj)=>saveFile(name,JSON.stringify(obj));
 const stamp=()=>{const n=epoch,a=action;return ()=>ok(n===epoch&&a===action,'Session changed. Please start again.')};
 function reset(){
   epoch++;abort?.abort();abort=new AbortController();editing=false;previous='';prepared='';
   $('receipt').hidden=true;$('draft').value='';$('checkFile').value='';$('pick').value='';$('alert').textContent='';
   close()
 }
 function clear(message){
   if(link?.sent)retire();
   reset();sample=false;rows=[];idx=0;profile=starter();policy=null;pin='';preparer='';extra=[];clearTimeout(timeout);
   render();status(typeof message==='string'?message:'Workspace cleared. Previously saved files and system clipboard are separate.')
 }
 async function rebuild(docs,terms=extra,rule=profile){
   const valid=stamp();
   const next=policy?.project?await ProjectTokens.prepare(docs,policy,pin,terms):T.group(docs,rule,terms);valid();reset();rows=next;extra=terms;profile=rule;idx=Math.max(0,Math.min(idx,rows.length-1));
   render();expire()
 }
 const originals=()=>rows.map(r=>r.doc);
 function invalidate(){
   epoch++;prepared='';previous='';$('receipt').hidden=true;if(row())row().checked=false
 }
 function paint(node,masked){
   node.replaceChildren();
   for(const part of row().scan.parts){
     if(!part.item){node.append(part.raw);continue}
     const t=part.item,mark=E('mark',masked?t.token:t.value,/NUMBER|AMOUNT|RATE|PERIOD/.test(t.type)?'num':/PROJECT|ORG/.test(t.type)?'org':t.type==='PRIVATE'?'private':'');
     mark.dataset.ref=t.token;
     mark.onmouseenter=()=>document.querySelectorAll('mark[data-ref="'+t.token+'"]').forEach(x=>x.classList.add('focus'));
     mark.onmouseleave=()=>document.querySelectorAll('mark.focus').forEach(x=>x.classList.remove('focus'));
     node.append(mark)
   }
 }
 function metrics(){
   $('client').textContent=profile.label+(policy?' · v'+policy.cert.body.version:' · pilot');
   $('projectTypes').firstChild.textContent=policy?.project?'Shared tokens · '+policy.cert.body.projectHash.slice(0,8):'Project tokens';
   $('files').replaceChildren();
   rows.forEach((r,i)=>{
     const b=button('',()=>{idx=i;editing=false;render()});
     b.append(E('span',String(i+1).padStart(2,'0'),'number'),E('span',r.doc.ext.toUpperCase()),E('span',r.checked?'✓':'','flag'));
     b.classList.toggle('active',i===idx);$('files').append(b)
   });
   const count=rows.filter(r=>r.checked).length;
   $('subtitle').textContent=rows.length?count+' of '+rows.length+' checked · '+(policy?'Signed rules · PM key required':'Local pilot · named review'):'No documents loaded';
   $('release').disabled=!rows.length||count!==rows.length;
   $('next').disabled=!rows.length||!row()?.checked;
   $('next').textContent=count===rows.length?'PM review →':'Next file →';
   $('save').disabled=!rows.length;
   $('writer').disabled=!rows.length||policy?.cert.body.localWriter===false;
   $('reply').disabled=!rows.length;
   if(row())$('checked').checked=row().checked
 }
 function assess(){
   const r=row();if(!r)return;
   try{
     ok(r.scan.rows.length,'No values detected. Add a private phrase before approving.');
     T.inspect(r);$('alert').textContent='';$('checked').disabled=false
   }catch(e){$('alert').textContent=e.message;$('checked').disabled=true;r.checked=false}
   metrics()
 }
 function render(){
   metrics();const r=row();
   $('review').hidden=!r;$('empty').hidden=!!r;$('source').replaceChildren();$('preview').replaceChildren();$('checks').replaceChildren();
   $('draft').value='';$('count').textContent='';$('title').textContent=r?'Review document '+(idx+1):'Review documents';
   if(!r)return;
   status(r.doc.note);paint($('source'),false);
   $('source').scrollTop=$('preview').scrollTop=0;
   if(r.draft===r.scan.masked)paint($('preview'),true);else $('preview').textContent=r.draft;
   $('draft').value=r.draft;$('preview').hidden=editing;$('draft').hidden=!editing;
   $('rightTitle').textContent=editing?'Edit masked draft':r.draft===r.scan.masked?'Masked text':'Masked draft';
   $('previewToggle').textContent=editing?'View preview':'Edit draft';
   $('format').value=r.format;$('retain').hidden=r.doc.layout?.kind!==r.format;$('layout').checked=r.layout;
   $('count').textContent=r.scan.tokens.length+' matches · '+r.modelHits+' model hints';
   const counts=new Map();
   for(const t of r.scan.tokens)counts.set(t.type,(counts.get(t.type)||0)+1);
   for(const [k,v] of counts){const n=E('span',Masking.types[k]||k);n.append(E('b',String(v)));$('checks').append(n)}
   $('math').disabled=r.scan.tokens.filter(t=>['NUMBER','AMOUNT'].includes(t.type)).length<2;
   assess()
 }
 function chooseDemo(){
   clear();sample=true;profile={label:'Fictional client',terms:['monsoon'],blocked:['embargoed acquisition'],allowRestore:false};
   rebuild([{ext:'txt',note:'Fictional memo · The client rule masks “monsoon”. Compare the bank and manager in both documents.',text:'Amina Patel confirmed that Cedar Bay Bank reported AED 3.2 billion in revenue, up 12.4% from last year.\n\nThe board will review Project Lantern on 15 March 2027. Please send the draft to Amina Patel at amina@example.com.\n\nThe internal code word is monsoon.'},
     {ext:'xlsx',note:'Fictional worksheet · Select Check figures and compare 1,200 with 1,800. The client shares a placeholder with the memo.',text:'Client\tPrior\tCurrent\tRate\nCedar Bay Bank\t1,200\t1,800\t50%\nContact\tAmina Patel\tamina@example.com',layout:{kind:'xlsx',widths:[[32,19,28,17]]}}])
 }
 function replaceSession(fn){
   if(!rows.length&&!policy&&!profile.terms.length&&!profile.blocked.length&&!extra.length&&profile.label==='Local pilot'){fn();return}
   modal('Replace this workspace?',[info('Save an encrypted project first if you need these drafts. This action discards the working copies and current rules.')],'Replace workspace',fn)
 }
 on('demo',()=>replaceSession(chooseDemo));on('clear',()=>replaceSession(()=>clear()));window.addEventListener('pagehide',()=>clear());
 on('checked',()=>{row().checked=$('checked').checked;assess()});
 on('previewToggle',()=>{editing=!editing;render();if(editing)$('draft').focus()});
 $('draft').oninput=()=>{invalidate();row().draft=$('draft').value;assess()};
 on('reset',()=>{invalidate();row().draft=row().scan.masked;editing=false;render()});
 $('format').onchange=()=>{invalidate();row().format=$('format').value;render()};
 $('layout').onchange=()=>{invalidate();row().layout=$('layout').checked;render()};
 on('next',()=>{
   const n=rows.findIndex(r=>!r.checked);
   if(n<0)$('release').click();else{editing=false;idx=n;render()}
 });
 function editModal(kind,selected=''){
   const add=kind==='add',fresh=kind==='new',box=area(add?[...extra,...(selected?[selected]:[])].join('\n'):fresh?'':row().doc.text);
   box.maxLength=add?12000:100000;
   const message=add?'One private phrase per line. Terms apply to every file for this client.':'Use fictional data. Editing replaces the source with plain text.';
   modal(add?'Mask phrases across this batch':fresh?(sample?'Replace sample with your text':'Add text'):'Edit extracted text',[info(message),box,warn('This rebuilds the shared mapping and clears every draft and review check in this batch.')],'Run review',async()=>{
     const docs=fresh&&sample?[]:originals();
     if(add)await rebuild(docs,readLines(box.value));
     else{
       const item={text:box.value,ext:'txt',note:'Entered text · Verify the new wording.'};
       if(fresh)docs.push(item);else docs[idx]=item;
       if(fresh&&sample){await rebuild(docs,[],starter());sample=false}else await rebuild(docs);if(fresh){idx=rows.length-1;render()}
     }
   });box.focus()
 }
 on('add',()=>editModal('add'));on('enter',()=>editModal('new'));on('edit',()=>editModal('edit'));
 function maskSelection(){
   const selection=window.getSelection(),s=selection?.toString().trim();
   if(selection&&$('source').contains(selection.anchorNode)&&$('source').contains(selection.focusNode)&&s&&s.length<=200&&!/[\r\n\t]/.test(s))editModal('add',s)
 }
 $('source').onmouseup=maskSelection;
 $('source').onkeydown=e=>{if(e.altKey&&e.code==='KeyM'){e.preventDefault();maskSelection()}};
 on('remove',()=>modal('Remove this file?',[info('All drafts and coverage checks will reset when the remaining documents are rescanned.')],'Remove and rescan',()=>rebuild(originals().filter((_,i)=>i!==idx))));
 let force=false;
 for(const key of ['new','open','scan'])on(key,()=>{force=key==='scan';$('pick').accept=force?'.pdf':'.docx,.xlsx,.pptx,.png,.jpg,.jpeg,.pdf,.txt,.csv';$('pick').click()});
 async function load(files,full=false){
   const list=[...files];$('pick').value='';
   if(!list.length)return;
   if(list.length+(sample?0:rows.length)>20 || list.reduce((n,f)=>n+f.size,0)>64000000){status('Use up to 20 files and 64 MB per import.',true);return}
   const proceed=async()=>{
     close();const docs=sample?[]:originals();const start=docs.length;
     const seq=++epoch;abort?.abort();abort=new AbortController();
     const sig=abort.signal;const progress=info('Checking files on this device…');
     modal('Opening documents',[progress,info('All files must open successfully. You can cancel without changing the current batch.')]);
     const cancel=()=>{if(seq===epoch)abort.abort()};$('cancel').addEventListener('click',cancel,{once:true});
     const timer=setTimeout(cancel,180000);
     try{
       for(let i=0;i<list.length;i++){
         sig.throwIfAborted();progress.textContent='Checking file '+(i+1)+' of '+list.length;
         docs.push(await Docs.read(list[i],full,m=>{progress.textContent=m},sig))
       }
       sig.throwIfAborted();if(seq!==epoch||!progress.isConnected)return;
       if(sample){await rebuild(docs,[],starter());sample=false}else await rebuild(docs);idx=start;render()
     }catch(e){if(seq===epoch&&progress.isConnected){close();status('Batch unchanged. '+(sig.aborted?'Import cancelled or timed out.':e.message),true)}}
     finally{clearTimeout(timer);$('cancel').removeEventListener('click',cancel)}
   };
   if(sample)modal('Replace sample batch?',[info('The sample documents and their rules will be replaced with a fresh local workspace.')],'Open documents',proceed);
   else if(rows.length)modal('Add files to this client?',[info('Confirm that every file belongs to '+profile.label+'. Adding files resets all current draft edits and checks.'),warn('For a different client, clear the workspace first.')],'Add and rescan',proceed);
   else await proceed()
 }
 $('pick').onchange=()=>load($('pick').files,force);
 window.addEventListener('dragover',e=>e.preventDefault());
 window.addEventListener('drop',e=>{e.preventDefault();if(!$('dialog').open)load(e.dataTransfer.files)});
 on('map',()=>{
   const search=input('','search'),table=E('table');
   function jump(token){
     close();
     const hits=[...$('source').querySelectorAll('mark')].filter(m=>m.dataset.ref===token);
     const first=hits[0];if(!first)return;
     first.tabIndex=-1;first.focus();first.scrollIntoView({block:'center'});
     for(const m of hits){m.classList.add('focus');setTimeout(()=>m.classList.remove('focus'),3500)}
   }
search.placeholder='Search values or placeholders';
   const update=()=>{
     const head=E('tr');for(const s of ['Original','Placeholder','Uses','Locate'])head.append(E('th',s));table.replaceChildren(head);
     for(const r of row().scan.rows)if((r.value+' '+r.token).toLowerCase().includes(search.value.toLowerCase())){
       const tr=E('tr');for(const x of [r.value,r.token,r.uses])tr.append(E('td',x));const cell=E('td'),go=button('Show',()=>jump(r.token));go.className='jump';cell.append(go);tr.append(cell);table.append(tr)
     }
   };search.oninput=update;update();modal('Replacements in this file',[search,table])
 });
 on('omit',()=>{
   const doc=row().doc,excel=doc.ext==='xlsx',data=doc.text.split(T.sheetBreak);
   const kind=select([['line','Text lines'],...(excel?[['column','Worksheet column']]:[])]),sheet=select(data.map((s,i)=>[String(i),'Sheet '+(i+1)]));
   const first=input('1','number'),end=input('1','number'),context=E('pre'),notice=info(''),endField=field('Last line',end);
   const sheetField=field('Worksheet',sheet);sheetField.hidden=true;
   const preview=()=>{
     const col=kind.value==='column';sheetField.hidden=!col;endField.hidden=col;
     const raw=col?data[+sheet.value]:doc.text;
     context.textContent=raw.split('\n').map((s,i)=>(i+1)+'  '+(col?s.split('\t').map((v,n)=>(n+1)+' · '+v).join('   |   '):s)).join('\n');
     notice.textContent=col?'Choose a column number for this worksheet. Nonempty entries in that column, including its header, will be replaced.':'Choose the first and last line. The selected text will be replaced in the working copy. File layout may require plain export.'
   };
   kind.onchange=sheet.onchange=preview;preview();
   modal('Omit content from the working copy',[duo(field('Selection',kind),sheetField),notice,context,duo(field('First line or column number',first),endField),warn('This cannot be restored from the working copy. All drafts and checks reset. The original file and previously saved projects are unchanged.')],'Omit and rescan',async()=>{
     const docs=originals();docs[idx]=T.omit(doc,kind.value,+first.value,+end.value,+sheet.value);await rebuild(docs)
   })
 });
 function figures(){return row().scan.rows.filter(t=>['NUMBER','AMOUNT'].includes(t.type))}
 on('math',()=>{
   const items=figures(),opts=[['','Choose a figure'],...items.map(t=>[t.token,t.token+'   '+t.value])];
   const a=select(opts),b=select(opts),result=E('strong','Select two values.');
   a.onchange=b.onchange=()=>{try{result.textContent=Masking.compare(items.find(t=>t.token===a.value),items.find(t=>t.token===b.value))}catch(e){result.textContent=e.message}};
   const itemsByOccurrence=row().scan.tokens.filter(t=>['NUMBER','AMOUNT'].includes(t.type));
   const sum=()=>{
     const total=select([['','Select a reported total'],...itemsByOccurrence.map((v,i)=>[String(i),(i+1)+' · '+v.value+' '+v.token])]);
     const list=E('div',null,'sum'),checks=itemsByOccurrence.map((v,i)=>{
       const box=input('','checkbox');list.append(checkbox((i+1)+' · '+v.value+' '+v.token,box));return box
     });
     const answer=E('strong','Select a total and two or more entries.');
     const update=()=>{
       checks.forEach((box,i)=>{box.disabled=String(i)===total.value;if(box.disabled)box.checked=false});
       try{answer.textContent=T.total(itemsByOccurrence.filter((v,i)=>checks[i].checked),itemsByOccurrence[total.value])}catch(e){answer.textContent=e.message}
     };
     checks.forEach(box=>box.onchange=update);total.onchange=update;
     modal('Reconcile a reported total',[info('Select individual entries in source order. Repeated amounts appear separately. Verify signs, time periods and units against the original. Parentheses require manual review.'),field('Reported total',total),list,answer])
   };
   modal('Check percentage change',[info('Use matching measures and units with a positive prior value. A comma separates thousands and a dot marks the decimal point. Check the signs.'),duo(field('Prior',a),field('Current',b)),result,button('Check a reported total',sum),info('This result stays outside the draft and AI request.')])
 });
 function rulesForm(r){
   const label=input(r.label),terms=area(r.terms.join('\n')),blocked=area(r.blocked.join('\n')),restore=input('','checkbox');restore.checked=r.allowRestore;
   const nodes=[field('Client label · stays private',label),duo(field('Always mask · one per line',terms),field('Block file · one per line',blocked)),checkbox('Allow a separately approved export containing original values',restore)];
   return {nodes,value:()=>T.rules({label:label.value.trim(),terms:readLines(terms.value),blocked:readLines(blocked.value),allowRestore:restore.checked})}
 }
 on('project',()=>{
   if(policy){
     modal('Managed client rules',[E('p','Signed policy '+policy.cert.body.code+' · revision '+policy.cert.body.version,'stamp'),info('Locked to the assigned PM key. Clear the workspace to change clients.'),info('Administrator fingerprint'),E('pre',pin),info('Masked phrases'),E('pre',profile.terms.join('\n')||'None'),info('Restricted phrases'),E('pre',profile.blocked.join('\n')||'None'),info('Allowed APIs · '+(Object.keys(policy.cert.body.models).join(', ')||'None'))]);return
   }
   const form=rulesForm(sample?starter():profile);
   modal('Client rules',[info('Local pilot rules. No external API is permitted. Start a separate workspace for each client.'),...form.nodes,warn(sample?'Applying rules replaces the fictional sample with an empty project.':'Changing rules clears all draft edits and review checks.'),button('Load a signed policy instead',loadPolicy)],'Apply rules',async()=>{const r=form.value();if(sample){await rebuild([],[],r);sample=false}else await rebuild(originals(),extra,r)})
 });
 function secrets(){
   const a=input('','password'),b=input('','password');
   a.autocomplete=b.autocomplete='new-password';
   return {nodes:[duo(field('Passphrase · 14+ characters',a),field('Confirm passphrase',b))],
     get:()=>{ok(a.value===b.value,'Passphrases do not match.');return a.value}}
 }
 function loadPolicy(){
   const f=file('.bvpolicy'),pass=input('','password'),fp=input();
   modal('Open signed client rules',[warn('This starts an empty client workspace and discards current drafts. Save the encrypted project first.'),field('Encrypted policy file',f),field('Policy passphrase',pass),field('Trusted administrator fingerprint · verify through a different channel',fp)],'Verify and start',async()=>{
     const valid=stamp(),v=await Trust.unlock('policy',await json(f,1000000),pass.value);
     const trusted=fp.value.trim().toLowerCase();await Trust.verifyPolicy(v,trusted);
     T.rules(v.rules);valid();clear();policy=v;profile=v.rules;pin=trusted;render();expire();status('Signed rules loaded. Add documents belonging to this client.')
   })
 }
 function makeKey(){
   const role=select([['reviewer','Project manager'],['admin','Administrator']]),password=secrets();
   modal('Create a signing identity',[info('Generate the key on the device of the person who owns it. The PM and administrator must have different keys.'),field('Role',role),...password.nodes,warn('Keep the encrypted private key and passphrase separate. Losing either prevents signing. No recovery service is available.')],'Generate locally',async()=>{
     const check=stamp(),key=await Trust.makeIdentity(role.value,password.get()),id=await Trust.digest(key.pub);
     check();modal('Save both key files',[info('Public fingerprint · confirm independently'),E('pre',id),button('Save public key for distribution',()=>saveJSON(key.pub.role+'.bvpub',key.pub)),button('Save encrypted private key',()=>saveJSON(key.pub.role+'.bvkey',key.secret)),warn('Keep the private key on its owner’s device. Share only the public key and fingerprint.')])
   })
 }
 function employeeCopy(project){
   const pw=secrets();
   modal('Employee policy copy',[info('Use a separate passphrase for this recipient. The project key and signed rules stay the same. Keep the encrypted copy in a restricted location.'),...pw.nodes,warn('Recipients can derive all project labels. Revoking a distributed copy requires rotating the key.')],'Protect employee copy',async()=>{
     const valid=stamp(),locked=await Trust.lock('policy',project,pw.get());
     valid();modal('Employee copy ready',[info('Deliver the policy and passphrase separately. Confirm this administrator fingerprint through a trusted channel.'),E('pre',await Trust.digest(project.cert.pub)),button('Save employee policy',()=>saveJSON('Employee.bvpolicy',locked)),button('Create another copy',()=>employeeCopy(project))])
   })
 }
 async function projectSample(){
   modal('Two employees, one project',[info('Generating temporary keys and fictional project labels on this device…')]);
   const valid=stamp(),pw=crypto.randomUUID();
   const [admin,pm]=await Promise.all(['admin','reviewer'].map(role=>Trust.makeIdentity(role,pw)));
   const fingerprint=await Trust.digest(admin.pub);
   const options={code:'DEMO',department:'WEB',version:1,until:Date.now()+3600000,reviewer:pm.pub,access:{claude:'blocked',claudeCode:'blocked',codex:'blocked'},models:{}};
   const client={...starter(),aliases:[['Cedar Bay Bank','Cedar Bay']]};
   const create=()=>Trust.issue({...options,project:Trust.newProject()},client,admin.secret,pw);
   const [a,b]=await Promise.all([create(),create()]);
   const names=['Cedar Bay Bank','CEDAR BAY','Cedar Bay Bank'];
   const items=await Promise.all(names.map(async(name,i)=>{
     const text=name+' reported AED 340 million.';
     const [r]=await ProjectTokens.prepare([{text,ext:'txt'}],i===2?b:a,fingerprint);
     return r
   }));
   valid();
   const nodes=[info('Fictional documents only. These temporary project keys are discarded when you leave the exercise.')];
   for(const [i,title] of ['Employee A · website','Employee B · website','Employee A · another project'].entries()){
     nodes.push(E('h3',title),info(items[i].doc.text),E('pre',items[i].draft))
   }
   nodes.push(E('p','The first two labels match because both spellings belong to the same company. A separate project changes both labels.','stamp'));
   modal('Two employees, one project',nodes)
 }
 on('projectTypes',()=>{
   if(!policy?.project){
     modal('Project tokens',[info('A signed version 3 policy lets employees use the same labels across documents and devices. Each project has an independent key. The local sample uses temporary numbers.'),button('Try two employees',projectSample),button('Open signed policy',loadPolicy),button('Issue a project policy',()=>issue())]);return
   }
   const b=policy.cert.body;
   modal('Project tokens',[E('p',b.code+' · '+b.department+' · revision '+b.version,'stamp'),info('Compare this project identifier with your teammate. Matching identifiers use the same project key.'),E('pre',b.projectHash),info('Organization spellings linked by the administrator'),E('pre',(profile.aliases||[]).map(x=>x.join('  ·  ')).join('\n')||'No linked spellings'),info('Only the encrypted policy and saved project contain the project key. Every restored occurrence uses its original spelling.'),button('Administrator · update or rotate project',()=>issue(policy))])
 });
 function issue(previous=null){
   const form=rulesForm(previous?.rules||starter()),code=input('PILOT'),revision=input('1','number'),days=input('30','number'),reviewer=file('.bvpub'),admin=file('.bvkey'),pw=input('','password'),secret=secrets();
   const department=input('GENERAL'),localWriter=input('','checkbox'),orgs=area(''),rotate=input('','checkbox');
   orgs.placeholder='Cedar Bay Bank | Cedar Bay\nExample Industries | Example Inc.';
   if(previous){
     const b=previous.cert.body;
     code.value=b.code;department.value=b.department;code.disabled=department.disabled=true;
     revision.value=String(b.version+1);localWriter.checked=b.localWriter;
     orgs.value=(previous.rules.aliases||[]).map(a=>a.join(' | ')).join('\n')
   }
   const routes=Object.entries(Trust.channels).map(([k,label])=>[k,label,select(Object.entries(Trust.modes))]);
   if(previous)for(const [k,,box] of routes)box.value=Trust.access(previous.cert.body,k);
   const destinations=Trust.allowedNames.map(name=>[name,input()]);
   modal('Issue client policy',[info('Use an opaque project code. The code appears in the signed policy certificate. Never put the real client name in it.'),
     field('Project code',code),duo(field('Revision',revision),field('Valid for days · 1 to 365',days)),...form.nodes,
     E('h3','Project tokens'),info('One organization per line. Put its preferred name first, then separate alternative spellings with |. These names are masked even when the detector misses them.'),
     field('Organization names and aliases',orgs),
     ...(previous?[checkbox('Rotate the project key. All tokens will change. Use this when access changes.',rotate),warn('A higher revision is required. Check all permissions again. Separate API fields start empty.')]:[info('Creates a new key. To keep existing labels, open the assigned policy and choose Shared tokens → Administrator.')]),
     E('h3','Company applications'),field('Department code · one policy per project and team',department),
     info('Signed masked requests require PM approval of the exact text. Screened public prompts are for non-client work. Separate device and service controls are required.'),
     ...routes.map(([,label,box])=>field(label,box)),checkbox('Permit the optional local writing model',localWriter),
     E('h3','Separate API models'),info('Leave fields empty to block external requests. Enter one model ID per permitted provider only with written approval. Requests need a separate administrator tool.'),
     ...destinations.map(([n,box])=>field(n,box)),
     E('h3','Sign and protect the rules'),field('PM public key file',reviewer),field('Administrator private key file',admin),field('Administrator key passphrase',pw),
     info('Use a different passphrase to distribute the encrypted rules.'),...secret.nodes],'Sign policy',async()=>{
     const valid=stamp();
     ok(Number.isInteger(+days.value)&&+days.value>0&&+days.value<=365,'Choose a validity between 1 and 365 days.');
     const models=Object.fromEntries(destinations.map(([n,b])=>[n,b.value.trim()]).filter(([,v])=>v));
     const options={department:department.value.trim(),access:Object.fromEntries(routes.map(([k,,box])=>[k,box.value])),localWriter:localWriter.checked,code:code.value.trim(),version:+revision.value,until:Date.now()+(+days.value*86400000),reviewer:await json(reviewer,12000),models};
     ok(pw.value!==secret.get(),'Use a separate passphrase for distributing client rules.');
     const settings=form.value();settings.aliases=ProjectTokens.parse(orgs.value,settings.terms);
     if(previous)ok(options.version>previous.cert.body.version,'Increase the revision before updating.');
     options.project=previous&&!rotate.checked?previous.project:Trust.newProject();
     const signed=await Trust.issue(options,settings,await json(admin,15000),pw.value);
     if(previous)ok(Trust.stable(previous.cert.pub)===Trust.stable(signed.cert.pub),'Use the original administrator key.');
     const locked=await Trust.lock('policy',signed,secret.get()),fp=await Trust.digest(signed.cert.pub);
     const pmfp=await Trust.digest(signed.cert.body.reviewer);
     valid();modal('Policy issued',[info('Administrator fingerprint'),E('pre',fp),info('Assigned PM fingerprint · confirm independently before distributing'),E('pre',pmfp),info('Give staff the encrypted policy. Communicate the passphrase and trusted fingerprint separately. Keep the certificate with the administration tool for version enforcement.'),
     info('Project token identifier'),E('pre',signed.cert.body.projectHash),button('Create a separate employee copy',()=>employeeCopy(signed)),button('Save encrypted policy for staff',()=>saveJSON('Rules.bvpolicy',locked)),button('Save signed certificate for administration',()=>saveJSON('Release.bvcert',signed.cert))])
   })
 }
 on('admin',()=>modal('Policy desk',[info('Manage one signed policy per project and department. Staff can add extra private phrases but cannot remove signed rules.'),button('Open signed policy',loadPolicy),button('Create a PM or administrator identity',makeKey),button('Issue or update a client policy',()=>issue(policy?.project?policy:null)),warn('Local pilot reviews use named attestations. Only a signed policy can authorize company handoffs or API requests.')]));
 async function verifyLocalPass(packet,current,records,terms){
   ok(current?.project&&Trust.stable(current.cert)===Trust.stable(packet.cert),'Use the correct signed version 3 project.');
   await Trust.validateRelease(current.cert,packet.release,packet.approval,current.cert.pub);
   await ProjectTokens.verifyBatch(records,current.rules,terms,packet)
 }
 function saveVault(approved){
   const pass=secrets();
   modal(approved?'Protect approved handoff':'Save encrypted workspace',[info('Includes extracted originals, the project token mapping, client rules, phrases, draft edits and check marks. Source binaries and private signing keys are excluded.'),...(approved?[info('The signed Claude request is included. Transfer this encrypted file through an approved channel. Deliver the passphrase separately.')]:[]),...pass.nodes,warn('Save outside synced folders. Losing the passphrase means losing access.')],'Encrypt project',async()=>{
     const valid=stamp();
     if(approved)await verifyLocalPass(approved,policy,rows,extra);
     valid();
     const data=await Trust.lock('workspace',{policy,profile,extra,preparer,...(approved?{approved}:{}),...(policy?.project?{tokenMap:ProjectTokens.inventory(rows)}:{}),files:rows.map(r=>({doc:r.doc,draft:r.draft,checked:r.checked,layout:r.layout,format:r.format}))},pass.get());
     valid();modal('Encrypted workspace ready',[info('Use the trusted administrator fingerprint and passphrase to reopen this file.'),...(approved?[info('Open it in the local Claude review window before the approval expires.')]:[])],'Save .bvault',()=>{saveJSON(approved?'Claude-Review.bvault':'Review.bvault',data);close()})
   })
 }
 on('save',()=>saveVault(null));
 on('resume',()=>{
   const f=file('.bvault'),pw=input('','password'),fp=input();
   modal('Resume encrypted project',[field('Project file',f),field('Passphrase',pw),field('Trusted admin fingerprint · required for managed projects',fp),warn('Opening a project replaces the current session. An embedded Claude approval requires a fresh signature and expiry check.')],'Unlock',async()=>{
     const valid=stamp(),v=await Trust.unlock('workspace',await json(f),pw.value);
     if(v.policy)await Trust.verifyPolicy(v.policy,fp.value.trim().toLowerCase());
     const client=v.policy?v.policy.rules:v.profile;
     const loaded=v.policy?.project?await ProjectTokens.prepare(v.files.map(d=>d.doc),v.policy,fp.value.trim().toLowerCase(),v.extra):T.group(v.files.map(d=>d.doc),client,v.extra);
     if(v.policy?.project)ok(Trust.stable(v.tokenMap)===Trust.stable(ProjectTokens.inventory(loaded)),'The protected mapping differs from the saved review.');
     loaded.forEach((r,i)=>{
       const a=v.files[i];ok(typeof a.draft==='string'&&a.draft.length<=220000 && ['txt','pdf','docx','xlsx','pptx'].includes(a.format),'Invalid saved file.');
       r.layout=!!a.layout;r.format=a.format;r.draft=a.draft;
       try{T.inspect(r);r.checked=!!a.checked}catch{r.checked=false}
     });
     let approved=false;
     if(v.approved)try{await verifyLocalPass(v.approved,v.policy,loaded,v.extra);approved=true}catch{}
     valid();clear();profile=client;extra=v.extra;preparer=v.preparer||'';rows=loaded;policy=v.policy;pin=v.policy?fp.value.trim().toLowerCase():'';
     render();expire();
     if(approved)signedCopy(v.approved);
     else if(v.approved)status('The embedded approval is invalid or expired. Ask for a new PM review.',true)
   })
 });
 function copyPreview(mode){
   return rows.map((r,i)=>'Document '+(i+1)+' · '+r.format.toUpperCase()+'\n'+r.doc.note+'\n\n'+T.rendered(r,mode)).join('\n\n————————\n\n')
 }
 const permittedChannels=()=>Object.entries(Trust.channels).filter(([k])=>policy&&Trust.access(policy.cert.body,k)!=='blocked');
 // briefveil-v3-local. Standalone file builds have connect-src 'none'.
 let link=null;
 function connected(){
   return link&&!link.closed
 }
 function note(text){
   $('channelStatus').textContent=text;
   $('localClaude').hidden=!connected()||link.sent
 }
 function retire(){
   const c=link;
   if(!c||c.closed)return;
   c.closed=true;clearTimeout(c.timer);
   c.post('cancel').catch(()=>{});
   note('Review closed. Start a fresh task from Claude Desktop.')
 }
 async function attach(){
   const key=location.hash.slice(1);
   history.replaceState(null,'','/');
   const post=async(route,data={})=>{
     const response=await fetch('/'+route,{method:'POST',cache:'no-store',credentials:'omit',redirect:'error',
       headers:{'Content-Type':'application/json','X-BriefVeil':key},body:JSON.stringify(data)});
     if(!response.ok)throw Error('Check the signed project, approval and local review session.');
     return response.json()
   };
   const config=await post('info');
   link={post,config};$('connection').hidden=false;
   $('localClaude').onclick=connectionPanel;
   window.addEventListener('pagehide',retire);
   note('Local review · '+config.ticket+' · '+(config.trial?'Fictional example only':'Enrolled project '+config.project.slice(0,8)));
   connectionPanel()
 }
 function connectionPanel(){
   if(!connected()||link.sent)return;
   const {ticket,project,trial}=link.config;
   const confirm=info('Match this code in Claude · '+ticket+'. If you did not request this task, close the review.');
   const stop=button('End Claude review',()=>{retire();close()});
   if(trial){
     modal('Try a private handoff',[confirm,info('Only this built-in fictional sentence can be shared in sample mode. Nothing from your own workspace is included.'),
       E('pre','[ORG] reported revenue of [AMOUNT], up [RATE].'),warn('This sends the masked example to the current Claude conversation. It uses your existing account.'),stop],
       'Send fictional example',()=>transfer(null));return
   }
   modal('Review on this device',[confirm,E('p','Enrolled project '+project.slice(0,8)+' · revision '+link.config.version,'stamp'),
     info('Open the encrypted Claude handoff from your PM for a one-file review, or load your project policy. Choose documents here, never in the Claude chat. Check every file. Under Use with AI, open the signed pass from your PM or request a new Claude Enterprise approval.'),
     duo(button('Open project',()=>$('resume').click()),button('Open signed policy',loadPolicy)),
     ...(policy?[button('Use with AI',handoff)]:[]),stop])
 }
 async function transfer(packet){
   const c=link;
   ok(connected()&&!c.sent,'Start a fresh review from Claude.');
   const valid=stamp();
   if(packet){
     ok(!c.config.trial&&policy?.project&&policy.cert.body.projectHash===c.config.project&&policy.cert.body.version===c.config.version,'The enrolled project and revision must match.');
     await Trust.verifyPolicy(policy,pin);
     await verifyLocalPass(packet,policy,rows,extra)
   }else ok(c.config.trial,'Signed PM review required.');
   valid();ok(connected()&&!c.sent,'This review is closed.');
   c.sent=true;
   try{await c.post('approve',packet||{sample:true})}
   catch(e){c.sent=false;throw e}
   if(c.closed)return;
   try{valid()}catch(e){retire();throw e}
   note('Waiting for the masked response · '+c.config.ticket);
   modal('Ready for Claude',[info('Keep this window open. Claude can now collect the approved text. If Claude paused, ask it to continue the BriefVeil review in the same conversation.'),
     warn('Closing this dialog cancels the local handoff. Text already collected by Claude cannot be recalled.')]);
   const current=stamp();
   c.waiting=true;
   async function poll(){
     if(c.closed)return;
     try{
       current();
       const result=await c.post('poll');
       if(c.closed)return;
       current();c.failures=0;
       if(result.status!=='reply'){
         if(result.status==='delivered')note('Claude collected the approved text. Waiting for the draft.');
         c.timer=setTimeout(poll,1500);return
       }
       c.closed=true;c.waiting=false;
       const reply=result.draft;
       note('Response received. The local review connection has ended.');
       if(!packet){
         modal('Fictional result',[info('This local example replaces the three approved sample labels with fictional values.'),E('pre',reply.replaceAll('[ORG_P000000000000000000000001]','Cedar Bay Bank').replaceAll('[AMOUNT_P000000000000000000000002]','AED 120 million').replaceAll('[RATE_P000000000000000000000003]','8%'),'privateResult'),info('The real workflow requires an enrolled project and signed review.')]);return
       }
       if(!['polish','email'].includes(packet.release.task)){
         modal('Review masked output',[warn('This task produces a new document. Automatic restoration is off. Check the content and do not execute returned code.'),E('pre',reply),button('Save masked result',()=>saveFile('Masked-draft.txt',reply))]);return
       }
       ok(packet.approval.body.until>Date.now(),'Approval expired.');
       const next=ProjectTokens.response(rows,reply);
       invalidate();rows=next;idx=0;editing=true;render();
       const out=[info('The draft passed the automated checks. Read each document again and obtain a new PM approval before exporting.')];
       if(profile.allowRestore)out.push(warn('Private preview on this device. These original values stay outside Claude.'),E('pre',copyPreview('restored'),'privateResult'));
       else out.push(info('This policy permits a masked preview only.'),E('pre',copyPreview('masked')));
       modal('Check the returned draft',out)
     }catch{
       if(c.closed){modal('Draft held',[warn('The reply did not pass local validation. Original documents have been kept. Review the terms, financial meaning and approval, then start a new task.')]);return}
       if((c.failures=(c.failures||0)+1)<3){c.timer=setTimeout(poll,1800);return}
       retire();modal('Handoff stopped',[warn('The local connection ended. Check enrollment, expiry and Claude Desktop before retrying.')])
     }
   }
   await poll()
 }
 function signedCopy(packet){
   const r=packet.release,box=area(T.prompt(r)),notice=info('No data has been sent.');
   box.readOnly=true;box.className='outbound';box.dir='auto';
   const valid=()=>ok(packet.approval.body.until>Date.now(),'Approval expired. Repeat the PM review.');
   const instructions=r.provider==='claude'&&policy?.project?'Save the encrypted Claude handoff. Open that file in the local window launched from Claude Desktop. Use the plain pass only for a separate authorized workflow.':r.provider==='claude'?'Register this pass with the approved company checker before using the prompt. Paste into a new approved conversation only.':'Give the pass to the developer tool to generate a separate working folder. Start the coding tool in that folder only.';
   const copy=button('Copy exact prompt',async()=>{
     valid();
     if(navigator.clipboard?.writeText){
       try{await navigator.clipboard.writeText(T.prompt(r));notice.textContent='Copied to the system clipboard. Clear it after use.';return}catch{}
     }
     box.focus();box.select();notice.textContent='Press Command+C or Ctrl+C to copy the selection.'
   });
   if(connected()&&!link.config.trial&&r.provider==='claude'){
     const send=button('Send to Claude Desktop',async()=>{send.disabled=true;try{await transfer(packet)}finally{send.disabled=false}});send.className='primary';
     modal('Approved for Claude Enterprise',[info('Review code · '+link.config.ticket+' · '+T.tasks[r.task][0]),box,
       warn('Only the exact approved text below can be collected by Claude. Keep original files and keys here.'),send,button('Save signed .bvpass',()=>{valid();saveJSON('Approved-claude.bvpass',packet)})]);return
   }
   modal('Approved for '+Trust.channels[r.provider],[E('p',T.tasks[r.task][0]+' · Expires '+new Date(packet.approval.body.until).toLocaleString(),'stamp'),info(instructions),
     warn('This pass and the clipboard contain unencrypted masked content. Never share a pass with the AI service. Only use the approved text.'),box,
     ...(r.provider==='claude'&&policy?.project?[button('Save encrypted Claude handoff',()=>saveVault(packet))]:[]),
     duo(button('Save signed .bvpass',()=>{valid();saveJSON('Approved-'+r.provider+'.bvpass',packet)}),copy),...(r.provider==='claude'?[button('Save exact text as approved.txt',()=>{valid();saveFile('approved.txt',T.prompt(r))})]:[]),notice,
     info(['polish','email'].includes(r.task)?'Use Import AI reply to check the masked response and confirm any local restoration.':'Review generated code, requirements and test plans separately. These outputs cannot be automatically restored.')])
 }
 function tour(k){
   const office=k==='claude',dev=k==='claudeCode';
   const text=office?'Amina Patel confirmed that Cedar Bay Bank reported AED 3.2 billion in revenue, up 12.4% from last year.':
     dev?'Cedar Bay Bank needs a service card with an optional link. Show a clear focus indicator when a visitor uses the keyboard.':
     'Cedar Bay Bank needs a branch finder. Show a useful message when a search returns no branches.';
   const [example]=T.group([{ext:'txt',text}],starter(),[]);
   const task=office?'email':dev?'component':'qa';
   const step=office?'Copy only the approved text into an authorized new chat once IT has registered the pass.':
     'Stage the signed pass in a new folder. Only the reviewed prompt and a fictional CMS example go into that folder.';
   const reply=office?example.draft.replace('from last year','compared with last year'):
     dev?'Render a heading and description. Add a link only when both its label and destination are available. Give the link a visible focus outline.':
     'Search for a fictional town with no branches. Check that the results list is empty, the status is announced to a screen reader and the search field remains editable.';
   const nodes=[info('Fictional walkthrough. The response is an example. Nothing is signed or sent.'),
     E('h3','Original on this device'),E('pre',example.doc.text),
     E('h3','What the PM would approve'),E('pre',T.prompt({instruction:T.tasks[task][1],text:example.draft})),
     info(step),E('h3','Example response'),E('pre',reply)];
   if(office){
     T.inspect({...example,draft:reply});
     const restored=example.scan.restore(reply).text;
     nodes.push(E('h3','Local review with original values'),E('pre',restored),warn('Compare every amount and statement with the original before a PM approves any private export.'))
   }else nodes.push(info('Review the work in isolation. Do not run generated code or move it into a client project until a developer has checked it.'));
   nodes.push(button('Back to applications',handoff));
   modal('Try '+Trust.channels[k],nodes)
 }
 function handoff(){
   const body=policy?.cert.body;
   const ready=rows.length>0&&rows.every(r=>r.checked);
   const nodes=[info(body?'Signed policy · '+body.code+' / '+(body.department||'Legacy')+' · revision '+body.version:'Try a fictional sample without an account. Real handoffs require a signed client policy from the Policy desk.')];
   if(!ready)nodes.push(warn('Review each document and check its wording and omissions before preparing a request.'));
   for(const [k,label] of Object.entries(Trust.channels)){
     const mode=body?Trust.access(body,k):'blocked',enabled=mode!=='blocked'&&body.until>Date.now();
     const card=E('div',null,'route');
     card.append(E('strong',label),E('small',body?.until<=Date.now()?'Policy expired':Trust.modes[mode],enabled?'enabled':''));
     if(enabled&&ready)card.append(button('Prepare for '+label,()=>confirmRelease(k)));
     if(!body)card.append(button('Try a sample',()=>tour(k)));
     nodes.push(card)
   }
   if(body)nodes.push(button('Open an approved pass',()=>{
     const f=file('.bvpass');
     modal('Verify the approved copy',[field('Pass for the current policy',f)],'Verify and open',async()=>{
       const valid=stamp(),packet=await json(f,400000);
       ok(Trust.stable(policy.cert)===Trust.stable(packet.cert),'This pass is for a different policy.');
       await Trust.validateRelease(packet.cert,packet.release,packet.approval,policy.cert.pub);
       const r=packet.release;
       ok(Object.hasOwn(Trust.channels,r.provider)&&Object.hasOwn(T.tasks,r.task)&&r.instruction===T.tasks[r.task][1],'Unknown task.');valid();signedCopy(packet)
     })
   }));
   nodes.push(info('Claude and Codex use external services. This workspace never sends automatically. Keep unpublished results local.'));
   modal('Use with AI',nodes)
 }
 on('handoff',handoff);
 function confirmRelease(selected='local'){
   try{T.ruleCheck(rows)}catch(e){problem(e);return}
   const mode=select([['masked','Masked documents'],['removed','Remove values · generic labels'],...(profile.allowRestore?[['restored','Restored private documents']]:[])]);
   const dest=select([['local','Local files only'],...permittedChannels(),...Object.entries(policy?.cert.body.models||{}).map(([p,m])=>[p,'API · '+p+' · '+m])]);
   dest.value=selected;
   const task=select(Object.entries(T.tasks).map(([k,v])=>[k,v[0]])),taskField=field('Task',task);
   if(['codex','claudeCode'].includes(selected))task.value='component';
   const author=input(preparer),pm=input(),key=file('.bvkey'),pw=input('','password'),consent=input('','checkbox'),view=E('pre'),alert=warn('');
   const refresh=()=>{
     const channel=Object.hasOwn(Trust.channels,dest.value);
     taskField.hidden=!channel;if(!channel)task.value='polish';
     if(dest.value!=='local')mode.value='masked';
     mode.disabled=dest.value!=='local';consent.checked=false;
     view.textContent=dest.value==='local'?copyPreview(mode.value):T.tasks[task.value][1]+'\n\n'+rows.map(r=>r.draft).join('\n\n--- NEXT DOCUMENT ---\n\n');
     alert.textContent=channel?'Approve the exact masked prompt below. This creates a signed pass. No AI service is contacted.':dest.value!=='local'?'Creates a signed, unencrypted request file. Only the separate gateway can send it.':mode.value==='restored'?'This output contains real values. Keep it on a restricted device.':'Review all text and omitted content. Output files are unencrypted. The ZIP contains a verification receipt.'
   };
   task.onchange=dest.onchange=mode.onchange=refresh;refresh();
   const nodes=[duo(field('Destination',dest),field('Content',mode)),taskField,alert,view,
     info('The calculator, original filenames and lookup table stay out of the release. Formatting is rebuilt. Check every file visually.'),
     duo(field('Prepared by',author),field('Reviewed by',pm))];
   if(policy)nodes.push(duo(field('PM private key',key),field('Key passphrase',pw)));
   else nodes.push(warn('Local demonstration only. Typed names are not authenticated. Use a signed policy for independent verification.'));
   nodes.push(checkbox('As reviewer, I checked all documents, omissions, figures and the selected destination.',consent));
   modal('PM approval',nodes,policy?'Sign and prepare':'Approve and prepare',async()=>{
     ok(consent.checked,'The PM must confirm the review.');
     ok(author.value.trim() && pm.value.trim() && author.value.normalize('NFKC').trim().toLowerCase()!==pm.value.normalize('NFKC').trim().toLowerCase(),'Enter different preparer and reviewer names.');
     const valid=stamp(),p=dest.value,m=mode.value,taskId=task.value,activePolicy=policy;
     const reviewer=pm.value.trim(),authorName=author.value.trim();
     const nonce=crypto.randomUUID();
     const release=await T.release(rows,profile,extra,m,p,activePolicy?.cert.body.models[p]||'',nonce,taskId);
     let signature;
     const sign=async()=>{
       valid();ok(task.value===taskId&&dest.value===p&&mode.value===m&&consent.checked&&pm.value.trim()===reviewer&&author.value.trim()===authorName,'Review changed. Approve the current copy.');
       signature=await Trust.approve(activePolicy,pin,release,await json(key,15000),pw.value);
       valid();return signature
     };
     valid();ok(task.value===taskId&&dest.value===p&&mode.value===m&&consent.checked&&pm.value.trim()===reviewer&&author.value.trim()===authorName,'Review changed. Approve the current copy.');
     preparer=author.value.trim();
     if(p!=='local'){
       await sign();ok(activePolicy&&signature,'A signed policy is required.');
       const packet={cert:activePolicy.cert,release,approval:signature};
       if(Object.hasOwn(Trust.channels,p)){signedCopy(packet);return}
       modal('Signed request prepared',[warn('This is a masked, unencrypted handoff file. No request has been sent.'),info('Destination · '+p+' / '+release.model),E('pre',release.text)],'Save .bvrequest',()=>{saveJSON('Approved.bvrequest',packet);close()});return
     }
     const result=await T.build(rows,m,activePolicy?.cert,async inventory=>{
       release.inventory=inventory;
       return {release,approval:await sign()}
     });valid();
     ok(task.value===taskId&&dest.value===p&&mode.value===m&&consent.checked&&pm.value.trim()===reviewer&&author.value.trim()===authorName,'Review changed. Approve the current copy.');
     if(signature)await Trust.validateRelease(activePolicy.cert,release,signature,activePolicy.cert.pub);
     valid();previous=result.hash;prepared=nonce;$('receipt').hidden=false;
     const checks=result.report.counts.map(x=>'Document '+x.position+' · '+x.format.toUpperCase()+' · '+x.check);
     modal('Verified release ready',[E('p','Every generated document passed readback.','stamp'),...checks.map(info),warn('Save the ZIP in an unsynced location. On browsers without a save picker, use Verify saved ZIP after the download.'),E('pre',previous)],'Save verified ZIP',async()=>{
       ok(nonce===prepared && result.hash===previous,'Review expired.');
       if(signature)ok(Date.now()<signature.body.until,'Approval expired. Repeat PM review.');
       const name=m==='restored'?'Private-restored.zip':'BriefVeil-review.zip';
       if(!window.showSaveFilePicker){
         saveFile(name,result.data);close();status('Download requested. Select Verify saved ZIP to confirm the file on disk.',true);return
       }
       const handle=await window.showSaveFilePicker({suggestedName:name,types:[{description:'Reviewed archive',accept:{'application/zip':['.zip']}}]});
       ok(!(await handle.getFile()).size,'Choose a new filename.');
       ok(nonce===prepared && (!signature||Date.now()<signature.body.until),'Approval expired.');
       const stream=await handle.createWritable();
       try{await stream.write(result.data);await stream.close()}catch(e){await stream.abort().catch(()=>{});throw e}
       const disk=new Uint8Array(await (await handle.getFile()).arrayBuffer());
       ok(await Trust.digest(disk)===previous,'Saved copy verification failed. Do not release the ZIP.');
       close();status('Saved ZIP matches the verified bytes. Keep it private until the final visual check.')
     })
   })
 }
 on('release',()=>confirmRelease());on('receipt',()=>$('checkFile').click());
 $('checkFile').onchange=async()=>{
   const f=$('checkFile').files[0];$('checkFile').value='';if(!f)return;
   const good=f.size<100000000&&previous&&await Trust.digest(new Uint8Array(await f.arrayBuffer()))===previous;
   status(good?'Saved ZIP matches the verified release.':'ZIP does not match the verified release. Do not share it.',!good)
 };
 on('writer',()=>{
   const r=row();
   const consent=input('','checkbox');
   if(policy?.cert.body.localWriter===false)return;
   modal('Local writing model',[info('Uses the browser’s built-in model only when already available. Review the masked input first. Keep editing manually if your device has no model.'),E('pre',r.draft),checkbox('I checked this masked copy and approve local editing.',consent)],'Polish locally',async()=>{
     const valid=stamp();if(policy){const b=await Trust.verifyPolicy(policy,pin);valid();ok(b.localWriter!==false,'Local writing is disabled.')}ok(consent.checked,'Review and confirm the input first.');T.inspect(r);
     ok(r.scan.tokens.length&&r.draft.length<=6000,'Use a shorter masked draft with at least one match.');
     abort?.abort();abort=new AbortController();
     const signal=abort.signal;
     const stop=setTimeout(()=>abort?.signal===signal&&abort.abort(),90000);
     let session;
     try{
       ok(globalThis.LanguageModel && await LanguageModel.availability()==='available','No ready local model. Edit the draft manually. Nothing was sent.');
       valid();
       session=await LanguageModel.create({signal,initialPrompts:[{role:'system',content:T.guide}]});
       valid();const draft=await session.prompt(r.draft,{signal});
       valid();T.inspect({...r,draft});invalidate();r.draft=draft;close();editing=true;render()
     }finally{clearTimeout(stop);session?.destroy()}
   })
 });
 on('reply',()=>{
   const box=area('');
   modal('Check a returned draft',[info('Paste only the returned masked text. Keep the original order and document separators. All checks reset and a PM must approve the result.'),box],'Validate and import',()=>{
     const next=ProjectTokens.response(rows,box.value);invalidate();rows=next;idx=0;close();editing=true;render()
   })
 });
 on('help',()=>modal('Working privately',[
   info('This pilot processes files locally. Use fictional examples. Do not use real confidential data without approval. Browser services and synced folders are separate.'),
   info('Review each source and the remaining context. Select a missed phrase in the left panel to mask it across the batch. Corrections to the source reset every review.'),
   info('The small multilingual model was trained with synthetic names and cues. It can miss people and organizations. OCR reads English. Check financial meaning, units, negative signs and cached formula values manually.'),
   info('Keep layout preserves selected structural properties. Graphics, macros, comments and source notes are omitted. Charts and hidden data require separate review.'),
   info('Use with AI prepares a signed handoff for an approved company service. Never paste a pass, client source or key into AI. Starting a local coding tool can still send content to a provider.'),
   info('Local rules use a named PM attestation. Use Policy desk to issue signed rules and require an authorized PM key. External requests are disabled unless a signed policy lists a model.'),
   info('Save an encrypted project to resume. This workspace clears after 20 minutes of inactivity. Exports, browser records and system clipboard are separate.')
 ]));
 if(!globalThis.crypto?.subtle){status('This browser lacks local cryptography. Open the workspace in a supported browser.',true);$('release').disabled=true}
 else if(typeof location!=='undefined'&&location.protocol==='http:'&&location.hostname==='127.0.0.1'&&/^#[a-f0-9]{64}$/.test(location.hash)){
   render();attach().catch(()=>status('This Claude review is unavailable. Start a new task from Claude Desktop.',true))
 }
 else chooseDemo();
})();
