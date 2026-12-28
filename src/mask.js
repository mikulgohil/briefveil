'use strict';
// No storage or transport. A lookup lives as long as the caller keeps this session.
const Masking = (() => {
  const types = {ORG:'Company', PERSON:'Person', PROJECT:'Project', AMOUNT:'Amount',
    RATE:'Rate', PERIOD:'Period', NUMBER:'Number', CONTACT:'Contact', PLACE:'Place', PRIVATE:'Custom'};
  const max=12000;
  const invalid=/[\p{Cf}\p{Cs}\u0000-\u0008\u000b-\u001f\u007f-\u009f\ufffd]/u;
  const restricted=/(?:\b(?:password|passcode|private[\s_-]*key|api[\s_-]*key|access[\s_-]*token|bearer\s+\S|secret[\s_-]*key|strictly confidential|do not share|no[ -]?ai|iban|passport|restricted|bank account|emirates id|credit card)\b|(?:\p{Nd}[ -]?){13,19}|(?:sk-|ghp_|github_pat_|AKIA)[\w-]{8}|سري للغاية|كلمة المرور|ممنوع النشر)/iu;
  function inspect(text,large=false) {
    if(!text.trim()) throw Error('Start with a fictional example.');
    if(large && text.length>100000) throw Error("Split the document into smaller sections.");
    if(!large && text.length>max) throw Error('Use a shorter example. The limit is 12,000 characters.');
    if(invalid.test(text)) throw Error('Remove hidden control characters or unsupported text.');
    const norm=text.normalize('NFKC');
    if(/[\[\]]/.test(norm)) throw Error('Square brackets are reserved for placeholders. Remove them from the original.');
    if(restricted.test(norm)) throw Error('Possible credential, restricted document or account detail. Remove it before continuing.');
  }
  const labels = {
    'company':'ORG','client':'ORG','organization':'ORG','organisation':'ORG','العميل':'ORG','الشركة':'ORG',
    'contact':'PERSON','name':'PERSON','الاسم':'PERSON','person':'PERSON','नाम':'PERSON','નામ':'PERSON',
    'project':'PROJECT','codename':'PROJECT','المشروع':'PROJECT','location':'PLACE','city':'PLACE','address':'PLACE',
    'email':'CONTACT','phone':'CONTACT','budget':'AMOUNT','الميزانية':'AMOUNT'
  };
  const field=new RegExp('^[ \\t]*('+Object.keys(labels).join('|')+')[ \\t]*[:=：][ \\t]*([^\\n;|\\t]+)','gimu');
  const numeral='(?:[+\\-−]?\\p{Nd}+(?:[,.\\u066b\\u066c’]\\p{Nd}+)*(?:[ \\u00a0\\u202f]\\p{Nd}{3})*)';
  const money='(?:\\p{Sc}|AED|USD|EUR|GBP|SAR|QAR|INR|KWD|OMR|BHD|CAD|AUD|JPY|CNY|CHF|Rs\\.?|د\\.?إ\\.?|درهم(?:اً|ا)?|ريال|دولار|rupees?|dirhams?|dollars?|रुपये|रुपए|રૂપિયા)';
  const scale='(?:thousand|million|billion|trillion|crores?|lakhs?|mn|bn|[kmbt]|مليون|مليار|ألف|लाख|करोड़|करोड़|લાખ|કરોડ)(?!\\p{L})';
  const gap='[ \\t\\u00a0\\u202f]*';
  const curr='(?<![\\p{L}\\p{N}])'+money+gap+numeral+'(?:'+gap+scale+')?';
  const amount='(?<![\\p{L}\\p{N}])'+numeral+gap+'(?:'+scale+'(?:'+gap+money+')?|'+money+'(?!\\p{L}))';
  const math=[
    ['RATE',new RegExp(numeral+gap+'(?:[%٪‰]|per[ \\t]?cent(?:age points?)?\\b|basis points?\\b|bps\\b|بالمئة|بالمائة|प्रतिशत|ટકા)','giu')],
    ['AMOUNT',new RegExp('(?:'+curr+'|'+amount+')','giu')],
    ['AMOUNT',/\b(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|twenty|fifty|hundred)(?:[ -](?:hundred|and|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|one|two|three|four|five|six|seven|eight|nine)){0,5}[ -](?:thousand|million|billion|trillion|crore|lakh)(?:[ -](?:dirhams|rupees|dollars))?\b/giu],
    ['PERIOD',/\b(?:Q[1-4]|H[12])(?:[ -]?(?:FY)?\d{2,4})?\b|\bFY[ -]?\d{2,4}(?:[-/]\d{2,4})?\b|\b\d{1,2}[ -](?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*[ ,/-]+\d{2,4}\b|\p{Nd}{1,4}[-/.]\p{Nd}{1,2}[-/.]\p{Nd}{2,4}/giu],
    ['NUMBER',new RegExp(numeral,'gu')]
  ];
  const cap='\\p{Lu}[\\p{L}\\p{M}’\\x27-]{0,43}';
  const organization=new RegExp('(?<!\\p{L})(?:'+cap+'[ \\t]+){1,5}(?:Bank|Group|Capital|Holdings|Technologies|Labs|Systems|Partners|Ventures|Industries|Hospital|Hotel|Limited|Ltd|PJSC|PLC|Corporation|Corp|LLC|Inc|Banking)(?!\\p{L})','gu');
  const names=new RegExp('(?<!\\p{L})'+cap+'(?:[ \\t]+(?:al[ -]|bin )?'+cap+'){1,3}(?!\\p{L})','gu');
  const known=[
    ['CONTACT',/(?:https?:\/\/|www\.)[^\s<>"']+|[\p{L}\p{N}._%+-]{1,128}@[\p{L}\p{N}.-]+\.[\p{L}]{2,}/giu],
    ['CONTACT',/\+\p{Nd}{1,3}[ ()-]?(?:\p{Nd}[ ()-]?){6,11}\p{Nd}/gu],
    ['PROJECT',/\b(?:Project|Initiative|Operation)[ \t]+\p{Lu}[\p{L}\p{M}\p{N}-]*/gu],
    ['ORG',organization],
    ['ORG',/(?:شركة|بنك|مجموعة)[ \t]+[\u0621-\u063a\u0641-\u064a]+(?:[ \t]+ال[\u0621-\u063a\u0641-\u064a]+)?/gu]
  ];
  // Preserve positions in the original. Marker characters only separate CSV
  // fields during matching. No spreadsheet formulas or macros are executed.
  function boundaries(text) {
    let quoted=false, output='';
    for(const ch of text){
      if(ch==='"')quoted=!quoted;
      output+=ch===','&&!quoted?'|':ch;
    }
    if(quoted)throw Error('Unclosed CSV quote. Check the example file.');
    return output;
  }
  function scan(input, phrases=[], csv=false, local=null, batch=null) {
    if(typeof input!=='string') throw Error('Only plain text is supported.');
    const text=input.replace(/\r\n?/g,'\n');
    inspect(text,!!local);
    const limit=local ? 5000:350;
    const matchText=(csv?boundaries(text):text).replace(/\t/g,'|');
    if(!Array.isArray(phrases)||phrases.length>50) throw Error('Use up to 50 private phrases.');
    const spans=[], busy=new Uint8Array(text.length), dictionary=new Map();
    function add(start,value,type) {
      const end=start+value.length;
      if(!value.trim()||busy.subarray(start,end).includes(1))return false;
      busy.fill(1,start,end);
      spans.push({start,end,value,type});
      return true;
    }
    function findAll(items) {
      for(const [type,pattern] of items) {
        for(const match of matchText.matchAll(pattern)){
          const value=text.slice(match.index,match.index+match[0].length);
          add(match.index,value,type);
        }
      }
    }
    const custom=phrases.map(item=>{
      if(typeof item!=='string'||!item.trim()||item.length>240||/[\n\r]/.test(item))throw Error('Use one short phrase per line, up to 240 characters.');
      return item.trim();
    }).sort((a,b)=>b.length-a.length);
    for(const m of matchText.matchAll(field)) {
      const value=m[2].trim(), type=labels[m[1].toLowerCase()];
      if(add(m.index+m[0].lastIndexOf(value),value,type)&&value.length>2)dictionary.set(value,type);
    }
    for(const [val,label] of dictionary) {
      for(let i=text.indexOf(val);i!==-1;i=text.indexOf(val,i+val.length))add(i,val,label);
    }
    findAll(known);
    findAll(math);
    // Capitalized pairs are only candidates. Ambiguous names still need review.
    findAll([['PERSON',names]]);
    // Account for partial overlaps, including non-ASCII numerals in tables.
    for(const m of text.matchAll(/\p{N}/gu))if(!busy[m.index])add(m.index,m[0],'NUMBER');
    if(local) {
      for(const item of local) {
        if(!['PERSON','ORG','PLACE'].includes(item.type) || item.start<0 || item.end>text.length || item.start>=item.end) throw Error('Invalid model range.');
        spans.push({...item,value:text.slice(item.start,item.end)});
      }
      spans.sort((a,b)=>a.start-b.start||b.end-a.end);
      const union=[];
      for(const s of spans) {
        const last=union[union.length-1];
        if(!last || last.end<=s.start)union.push(s);
        else if(s.end>last.end){
          last.end=s.end;
          last.value=text.slice(last.start,last.end);
        }
      }
      spans.length=0;
      for(const s of union)spans.push(s);
    }
    spans.sort((a,b)=>a.start-b.start);
    if(spans.length>limit) throw Error('Too many matches. Split the example into shorter sections.');
    // Adding a manual phrase cannot unmask any previously recognized text.
    // Merge overlaps with the whole original match, retaining its boundaries.
    for(const term of custom) {
      const re=new RegExp(term.replace(/[.*+?^{}$()|[\]\\]/g,'\\$&'),'giu');
      const combined=spans.slice();
      for(const m of text.matchAll(re))combined.push({start:m.index,end:m.index+m[0].length,type:'PRIVATE',value:m[0]});
      combined.sort((a,b)=>a.start-b.start);
      spans.length=0;
      for(const next of combined) {
        const last=spans[spans.length-1];
        if(!last || last.end<=next.start)spans.push(next);
        else {
          last.type='PRIVATE';
          last.end=Math.max(last.end,next.end);
          last.value=text.slice(last.start,last.end);
        }
      }
      if(spans.length>limit)throw Error('Too many matches. Use a longer phrase.');
    }
    const values=new Map(), counts=new Map(), rows=[], parts=[];
    let pos=0;
    for(const span of spans) {
      const override=batch?.names?.get(span.value.normalize('NFKC').toLowerCase().replace(/\s+/gu,' ').trim());
      if(override)span.type='ORG';
      const key=span.type+'\n'+span.value;
      if(!values.has(key)){
        const pool=batch||{counts,ids:new Map()};
        let n=pool.ids.get(key);
        if(!n){
          n=(pool.counts.get(span.type)||0)+1;
          if(n>9999)throw Error('Too many distinct values for this batch.');
          pool.counts.set(span.type,n);pool.ids.set(key,n);
        }
        const label=pool.labels?pool.labels.get(key):String(n).padStart(2,'0');
        if(!label)throw Error('Project token unavailable. Rescan the document.');
        const row={value:span.value,type:span.type,token:'['+span.type+'_'+label+']',uses:0};
        values.set(key,row);
        rows.push(row);
      }
      const item=values.get(key);
      item.uses++;
      if(span.start>pos)parts.push({raw:text.slice(pos,span.start)});
      parts.push({item});
      pos=span.end;
    }
    if(pos<text.length)parts.push({raw:text.slice(pos)});
    if(parts.some(p=>p.raw&&/\p{N}/u.test(p.raw)))throw Error('Unresolved digit in preview.');
    const tokens=parts.filter(p=>p.item).map(p=>p.item);
    const masked=parts.map(p=>p.raw??p.item.token).join('');
    // Fail closed on edits that bring known originals back into plain text.
    // Compare whole phrases to avoid matching a short code inside an ordinary word.
    const normalize=s=>s.normalize('NFKC').toLowerCase().replace(/\s+/gu,' ').trim();
    const literals=[...new Set([...rows.map(r=>r.value), ...custom].map(normalize))]
      .filter(v=>v && !/\p{N}/u.test(v));
    const bare=s=>normalize(s.replace(/\[[A-Z]+_(?:\d{2,4}|P[A-F0-9]{24})\]/g,'\u0000'));
    const word=c=>!!c && /[\p{L}\p{M}\p{N}]/u.test(c);
    function checkLeaks(reply) {
      const raw=bare(reply);
      if(/(?:https?:\/\/|www\.|[\p{L}._%+-]+@[\p{L}.-]+\.[\p{L}]{2,})/iu.test(raw))
        throw Error('Contact details appeared in the draft. Mask them before continuing.');
      for(const v of literals){
        let i=raw.indexOf(v);
        while(i>=0){
          if(!(word(v[0])&&word(raw[i-1])) && !(word(v.at(-1))&&word(raw[i+v.length])))
            throw Error('A known original is visible. Add aliases under Mask a phrase or remove the exposed value from the draft.');
          i=raw.indexOf(v,i+1);
        }
      }
    }
    const trend=s=>[...bare(s).matchAll(/\b(rose|increased|grew|gained|up|fell|dropped|declined|decreased|down)\b/gu)]
      .map(m=>/^(rose|increased|grew|gained|up)$/.test(m[0])?'+':'-').join('');
    function checkTrend(reply) {
      const a=trend(masked), b=trend(reply);
      if(a && b && a.length===b.length && a!==b)
        throw Error('A financial direction may have reversed. Check words such as rose and fell against the source.');
    }
    function validate(reply,summary=false){
      if(!summary){ restore(reply);return; }
      if(!reply.trim() || invalid.test(reply))throw Error('Invalid summary.');
      const rest=reply.replace(/\[[A-Z]+_(?:\d{2,4}|P[A-F0-9]{24})\]/g,'');
      if(/[\[\]\p{N}]/u.test(rest.normalize('NFKC')) || restricted.test(rest))
        throw Error('The summary contains an unexpected number or restricted content.');
      checkLeaks(reply);
    }
    const restore=(reply)=>{
      if(typeof reply!=='string'||!reply.trim()||reply.length>(local?220000:35000)||invalid.test(reply))throw Error('Check the draft for empty text, length or hidden controls.');
      const parsed=[];
      let cursor=0,index=0;
      function plain(s) {
        if(!s)return;
        if(/[\[\]\p{N}]/u.test(s.normalize('NFKC'))||restricted.test(s.normalize('NFKC')))throw Error('Unexpected brackets, numbers or restricted content. Keep the original placeholders.');
        parsed.push({raw:s});
      }
      for(const match of reply.matchAll(/\[[A-Z]+_(?:\d{2,4}|P[A-F0-9]{24})\]/g)){
        plain(reply.slice(cursor,match.index));
        const expected=tokens[index++];
        if(!expected||expected.token!==match[0]) throw Error('A placeholder changed or moved. Keep every placeholder in its original order.');
        parsed.push({item:expected});
        cursor=match.index+match[0].length;
      }
      plain(reply.slice(cursor));
      if(index!==tokens.length)throw Error('Missing placeholder. Keep all occurrences or reset the draft.');
      if(reply!==masked){checkLeaks(reply);checkTrend(reply);}
      return {parts:parsed,text:parsed.map(p=>p.raw??p.item.value).join('')};
    };
    if(restore(masked).text!==text)throw Error('The original could not be reconstructed. Check your example.');
    let alert='';
    try{checkLeaks(masked);}catch(e){alert=e.message;}
    return {text,rows,parts,masked,restore,tokens,alert,validate};
  }
  // Calculate against two explicit user selections, never a guessed comparison.
  // Decimal inputs are scaled to integers. Round only the displayed percentage.
  function compare(before,after) {
    if(!before||!after||before.type!==after.type||!['AMOUNT','NUMBER'].includes(before.type))
      throw Error('Choose two amounts or two plain numbers with the same units.');
    function parse(row){
      const m=row.value.trim().match(/^([A-Za-z$€£₹]*)\s*([+\-−]?)(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d+))?\s*([A-Za-z$€£₹]*)$/u);
      if(!m || m[3].length>32 || (m[4]||'').length>12)throw Error('Use digits with a decimal point and optional comma thousands separators.');
      const unit=(m[1]+' '+m[5]).toLowerCase();
      return {unit,digits:BigInt(m[3].replace(/,/g,'')+(m[4]||''))*(m[2]&&m[2]!=='+'?-1n:1n),scale:10n**BigInt((m[4]||'').length)}
    }
    const a=parse(before),b=parse(after);
    if(a.unit!==b.unit)throw Error('Currency or scale differs. Compare figures with identical units.');
    if(a.digits<=0n)throw Error('Choose a positive prior value. Growth from zero or a negative base needs separate review.');
    const base=a.digits*b.scale,delta=b.digits*a.scale-base;
    if(delta===0n)return 'No change · 0.00%';
    const n=((delta<0n?-delta:delta)*10000n+base/2n)/base;
    const pct=n===0n?'less than 0.01':String(n/100n)+'.'+String(n%100n).padStart(2,'0');
    return (delta>0n?'Increase':'Decrease')+' · '+pct+'%';
  }
  return {scan,types,max,compare};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=Masking;
