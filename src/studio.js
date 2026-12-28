'use strict';
(() => {
  const $=id=>document.getElementById(id);
  const samples={
    finance:'Amina Patel confirmed that Cedar Bay Bank reported AED 3.2 billion in revenue, up 12.4% from last year.\n\nThe board will review Project Lantern on 15 March 2027. Please send the draft to Amina Patel at amina@example.com.',
    bilingual:'الشركة: بنك الأفق التجريبي\nالاسم: ليلى مثال\n\nانخفض صافي الربح بنسبة ٢٨٪ إلى ٣٫٢ مليار درهم.\n\nProject Lantern will be reviewed in Q4.',
    table:'Client: Juniper Example Bank\n\nMetric, FY25, FY26\nRevenue (AED millions), 3210, 4180\nProfit (AED millions), 480, 532\nChange, -2.5%, 10.8%\n\nContact: Sara Example',
    mixed:'नाम: रीना उदाहरण\nकुल बजट ₹१२ लाख है।\n\nનામ: નીલ ઉદાહરણ\nકુલ ખર્ચ ૮ લાખ રૂપિયા અને વૃદ્ધિ ૧૫ ટકા છે.\n\nThe internal code word is monsoon.',
    restricted:'Project Lantern\nStrictly confidential\nPassword: fictional-example-only',
    custom:''
  };
  let session=null, phrases=[], editing=false, rev=0, pendingFile=0, csv=false;
  const source=$('source'), draft=$('draft'), only=$('only');
  const editIcon=$('editBtn').firstElementChild;
  function message(id,s=''){
    $(id).textContent=s;
    $(id).hidden=!s;
  }
  function mark(row,masked) {
    const elem=document.createElement('bdi');
    elem.className='mark '+row.type+(masked?' token':'');
    elem.dataset.key=row.token;
    elem.title=Masking.types[row.type];
    elem.textContent=masked?row.token:row.value;
    return elem;
  }
  function render(el,parts,masked=false) {
    const output=document.createDocumentFragment();
    for(const p of parts) output.append(p.item?mark(p.item,masked):document.createTextNode(p.raw));
    el.replaceChildren(output);
  }
  function projection(){
    if(!only.checked)return session.parts;
    return session.tokens.flatMap((item,i)=>i?[{raw:' '},{item}]:[{item}]);
  }
  function clearDraft() {
    draft.value='';
    $('restored').replaceChildren();
    $('map').replaceChildren();
    $('phrases').value='';
    $('resultStatus').textContent='Waiting';
    $('check').textContent='';
    message('reject');
    message('phraseError');
  }
  function setEditing(value) {
    editing=value;
    $('inputbox').hidden=!editing;
    $('original').hidden=editing;
    $('editBtn').replaceChildren(editIcon,editing?'Review':'Edit');
    if(editing)$('original').replaceChildren();
    else if(session)render($('original'),session.parts);
    else $('original').textContent=source.value;
  }
  function review() {
    rev++;
    session=null;
    clearDraft();
    $('masked').replaceChildren();
    $('original').replaceChildren();
    $('count').replaceChildren();
    $('mapping').disabled=true;
    $('next').disabled=true;
    $('add').disabled=!source.value.trim();
    $('phraseLabel').textContent=phrases.length?'Custom phrases ('+phrases.length+')':'Mask a phrase';
    $('length').textContent=source.value.length.toLocaleString()+' / 12,000';
    message('error');
    $('masked').hidden=false;
    $('only').disabled=true;
    $('tipTitle').textContent='Check the story, too.';
    $('tip').textContent='A unique event can identify a client. Use Hide context to remove the surrounding words.';
    if(!source.value.trim()){
      csv=false;
      $('masked').textContent='A preview will appear here as you type.';
      $('count').textContent='Waiting for an example';
      setEditing(true);
      return;
    }
    try{session=Masking.scan(source.value,phrases,csv);}
    catch(err){
      $('masked').hidden=true;
      message('error',err.message);
      $('count').textContent='Preview blocked · Nothing sent';
      $('add').disabled=true;
      setEditing(editing);
      return;
    }
    setEditing(editing);
    const n=session.tokens.length;
    $('only').disabled=!n;
    if(only.checked){
      $('tipTitle').textContent='Only placeholders remain.';
      $('tip').textContent='The order, number and types of fields can still provide clues. The simulation cannot recover removed context.';
    }else if($('sample').value==='mixed'){
      $('tipTitle').textContent='Try a manual mask.';
      $('tip').textContent='The scanner missed the word “monsoon”. Add it with Mask a phrase and check the preview again.';
    }
    if(n||!only.checked)render($('masked'),projection(),true);
    else $('masked').textContent='No placeholders found.';
    $('mapping').disabled=!n;
    $('next').disabled=!n;
    const bold=document.createElement('b');
    bold.textContent=n? n+' match'+(n===1?'':'es'):'No matches';
    $('count').append(bold,n?' · '+session.rows.length+' unique · Review required':' · Check manually for private details');
  }
  function changeExample(key,t=samples[key],isCSV=key==='table'){
    csv=isCSV;
    pendingFile++;
    $('sample').value=key;
    source.value=t;
    phrases=[];
    $('file').value='';
    only.checked=false;
    $('maskView').hidden=false;
    $('replyView').hidden=true;
    $('title').textContent='Mask sensitive details';
    $('description').textContent='Use fictional data only. Review every highlighted value and look for details the rules missed.';
    editing=!t;
    review();
  }
  function discard(){
    for(const el of document.querySelectorAll('dialog[open]'))el.close();
    changeExample('custom');
  }
  $('clear').onclick=()=>{discard();source.focus();};
  $('sample').onchange=e=>{changeExample(e.target.value); if(editing)source.focus();};
  $('editBtn').onclick=()=>{if(!source.value.trim()||!editing){setEditing(true);source.focus();}else setEditing(false);};
  source.oninput=()=>{
    pendingFile++;
    $('sample').value='custom';
    review();
  };
  only.onchange=review;
  $('import').onclick=()=>$('file').click();
  $('file').onchange=async e=>{
    const f=e.target.files[0];
    if(!f)return;
    changeExample('custom');
    const stamp=pendingFile;
    try{
      if(!/\.(txt|csv)$/i.test(f.name)||f.size>48000)throw Error();
      const s=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer());
      if(stamp!==pendingFile)return;
      if(s.length>Masking.max||!s.trim())throw Error();
      changeExample('custom',s,/\.csv$/i.test(f.name));
    }catch{
      if(stamp!==pendingFile)return;
      message('error','Open a non-empty UTF-8 TXT or CSV file with up to 12,000 characters. Binary documents are unsupported.');
      $('masked').hidden=true;
    }
  };
  $('helpBtn').onclick=()=>$('guide').showModal();
  $('mapping').onclick=()=>{
    if(!session)return;
    $('map').replaceChildren();
    for(const row of session.rows){
      const tr=document.createElement('tr');
      for(const value of [row.value,mark(row,true),String(row.uses)]){
        const cell=document.createElement('td');cell.dir='auto';
        cell.append(value);tr.append(cell);
      }
      $('map').append(tr);
    }
    $('mapDialog').showModal();
  };
  $('mapDialog').onclose=()=>$('map').replaceChildren();
  $('add').onclick=()=>{
    $('phrases').value=phrases.join('\n');
    message('phraseError');
    $('phraseDialog').showModal();
    $('phrases').focus();
  };
  $('phraseDialog').onclose=()=>{$('phrases').value='';};
  $('apply').onclick=()=>{
    const list=[...new Set($('phrases').value.split('\n').map(v=>v.trim()).filter(Boolean))];
    try{
      const next=Masking.scan(source.value,list,csv);
      for(const item of list)if(!next.rows.some(r=>r.type==='PRIVATE'&&r.value.toLowerCase().includes(item.toLowerCase())))throw Error('A phrase was not fully matched. Check the spelling or combine overlapping phrases.');
    }catch(err){message('phraseError',err.message);return;}
    phrases=list;
    $('phraseDialog').close();
    editing=false;
    review();
  };
  document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
  function waitForRestore(){
    $('restored').classList.add('muted');
    $('restored').textContent='Select Restore locally to replace the placeholders on this device.';
    $('resultStatus').textContent='Waiting';
    message('reject');
    $('check').textContent='Keep the placeholders in their original order.';
  }
  function simulate(){
    if(!session)return;
    const contents=projection().map(p=>p.raw??p.item.token).join('');
    draft.value=only.checked?'Please verify the following fields before publication.\n\n'+contents:
      'Hello team,\n\n'+contents+'\n\nPlease confirm the details before publication.';
    draft.dataset.rev=String(rev);
    waitForRestore();
  }
  function showReply(on){
    $('maskView').hidden=on;
    $('replyView').hidden=!on;
    $('title').textContent=on?'Restore a local draft':'Mask sensitive details';
    $('description').textContent=on?'This reply uses a built-in template. Edit the words to try a different draft. No AI service is connected.':'Use fictional data only. Review every highlighted value and look for details the rules missed.';
    $('title').focus();
    window.scrollTo(0,0);
  }
  $('next').onclick=()=>{if(!session||!session.tokens.length)return; setEditing(false);simulate();showReply(true);};
  $('back').onclick=()=>{clearDraft();showReply(false);};
  $('reset').onclick=simulate;
  draft.oninput=waitForRestore;
  $('restore').onclick=()=>{
    if(!session||draft.dataset.rev!==String(rev))return;
    $('restored').replaceChildren();
    try{
      const result=session.restore(draft.value);
      $('restored').classList.remove('muted');
      render($('restored'),result.parts);
      message('reject');
      $('resultStatus').textContent='Restored';
      $('check').textContent='All '+session.tokens.length+' matches restored · Check the meaning';
    }catch(err){
      $('resultStatus').textContent='Blocked';
      $('check').textContent='Draft withheld · Reset or correct the placeholders';
      message('reject',err.message);
    }
  };
  for(const type of ['pointerover','pointerout']){
    document.addEventListener(type,e=>{
      if(!e.target.dataset?.key)return;
      for(const node of document.querySelectorAll('.mark')){
        if(node.dataset.key===e.target.dataset.key)node.classList.toggle('active',type==='pointerover');
      }
    });
  }
  document.addEventListener('drop',e=>e.preventDefault());
  document.addEventListener('dragover',e=>e.preventDefault());
  window.addEventListener('pagehide',discard);
  window.addEventListener('pageshow',e=>{if(e.persisted)discard();});
  changeExample('finance');
})();
