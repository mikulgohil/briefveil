'use strict';
// Small averaged perceptron sequence tagger. It learns a contextual baseline
// from synthetic multilingual sentences. No examples from users enter training.
const LocalNames=(()=>{
 const corpus=[
 ['Mr|Ms|Dr|Contact|met|spoke with|sent to|approved by|prepared by|called|ask|manager|director|email|by',
  'Tara Example|Kiran Sample|Omar Malik|Amal Qamar|Zain|Ravi Kumar|Amina Patel|Sara Green|Nila',
  'said|confirmed|filed the brief|reviewed|on Friday|today|for review|about revenue|is the lead|with the report|reported|will review'],
 ['السيدة|السيد|الدكتور|الدكتورة|أخبر|اتصلت مع|التقى|المدير|إلى|أرسل إلى|تحدث مع|المديرة|راجعت|مع',
  'سارة مثال|أحمد منصور|ريم حسن|ليلى محمود|سامي|نور سالم|مريم عادل|عمر',
  'التقرير|مسودة|النتائج|بشأن|اليوم|في الاجتماع|حول المشروع|غدا|قالت|على العقد|بالأمس|من الفريق'],
 ['श्री|श्रीमती|सुश्री|डॉ|प्रबंधक|निदेशक|ग्राहक|प्रिय|बताया कि|से बात की|संपर्क',
  'रीना शर्मा|मोहन पटेल|नील वर्मा|किरण|राज गुप्ता|अमन शाह|सारा जोशी|आशा',
  'ने कहा|से मिला|को भेजा|आज|के साथ|से बात की|की रिपोर्ट|का ईमेल|यहाँ हैं|कंपनी में|के लिए'],
 ['શ્રી|શ્રીમતી|કુમારી|ડૉ|મેનેજર|ગ્રાહક|ડિરેક્ટર|પ્રિય|સંપર્ક|આજે મળ્યા|વાત કરી',
  'નીલ પટેલ|રીના શાહ|દેવ જોશી|પૂજા|રિયા દવે|કિરણ|અજય મહેતા|સૂરજ ગોહિલ',
  'સાથે વાત કરી|એ કહ્યું|ને મોકલો|આજે|મળ્યા|માટે|ના અહેવાલ|ની આવક|છે|પાસે|અને ટીમ']
 ];
 const controls=[
 'The company reported revenue The team reviewed the draft Please send the report today by email to the board Client Prior Current Rate Revenue Profit Amount The internal code word is kept in the document Send the draft to the manager please Contact the team ask about the quarter the board will review next year reported today and on Friday will release all financial results for review',
 'التقرير السنوي عن النتائج المالية والإيرادات في العام السابق أرسل إلى الشركة تفاصيل المشروع مع التقرير اليوم من الفريق في الاجتماع راجعت الشركة الأرقام وكانت النتائج جيدة أرسل إلى المدير مسودة التقرير',
 'आज कंपनी ने रिपोर्ट जारी की टीम को भेजा बजट के लिए लाभ में वृद्धि हुई वित्तीय रिपोर्ट समीक्षा के लिए भेजें ग्राहक ने कहा कि रकम कम हुई है कंपनी के साथ बात की',
 'આજે કંપની એ અહેવાલ મોકલ્યો ટીમ સાથે વાત કરી આવક અને ખર્ચ અંગે ચર્ચા થઈ હતી માટે કંપની ના આંકડા છે ગ્રાહક સાથે વાત કરી મેનેજર ને મોકલો'
 ];
 const words=s=>Array.from(s.matchAll(/[\p{L}\p{M}]+(?:[-’'][\p{L}\p{M}]+)*/gu),m=>({w:m[0],i:m.index,end:m.index+m[0].length}));
 const norm=s=>s.normalize('NFKC').toLowerCase();
 const titles=new Set(corpus.flatMap(row=>row[0].split('|').map(term=>norm(term.split(' ').at(-1)))));
 const labels=['O','B','I'],weights=new Map();
 function vector(ts,i,last){
   const w=ts[i].w,p=ts[i-1]?.w||'^',q=ts[i+1]?.w||'$';
   const cap=/^\p{Lu}/u.test(w)?'cap':/^\p{Script=Latin}/u.test(w)?'lower':'other';
   return ['bias','w'+norm(w),'p'+norm(p),'q'+norm(q),'prev'+last,'shape'+cap,'s'+last+cap,
     'cue'+titles.has(norm(p))+cap,'end'+last+norm(q),'pair'+last+norm(w),'len'+Math.min(5,w.length)]
 }
 function predict(v){
   let scores=[0,0,0];
   for(const f of v){const x=weights.get(f);if(x)for(let j=0;j<3;j++)scores[j]+=x[j]}
   return scores.indexOf(Math.max(...scores))
 }
 function train(){
   let step=0;
   const sums=new Map(),time=new Map();
   function average(f){
     const w=weights.get(f)||[0,0,0],a=sums.get(f)||[0,0,0],delta=step-(time.get(f)||0);
     for(let j=0;j<3;j++)a[j]+=delta*w[j];
     time.set(f,step);sums.set(f,a);return w
   }
   function fit(ts,a,b){
     let last=0;
     for(let i=0;i<ts.length;i++){
       const target=i===a?1:i>a && i<b?2:0,v=vector(ts,i,last),y=predict(v);step++;
       if(y!==target)for(const f of v){const w=average(f);w[target]++;w[y]--;weights.set(f,w)}
       last=target
     }
   }
   for(let round=0;round<5;round++)corpus.forEach((set,l)=>{
     const [pre,names,post]=set.map(s=>s.split('|'));
     for(let i=0;i<64;i++){
       const a=words(pre[(i+round)%pre.length]),b=words(names[(3*i+round)%names.length]),c=words(post[(i*7+round)%post.length]);
       fit([...a,...b,...c],a.length,a.length+b.length);
       if(i%6===0)fit(words(controls[l]),-1,-1)
     }
   });
   for(const f of weights.keys()){average(f);weights.set(f,sums.get(f).map(n=>n/step))}
 }
 function detect(text){
   if(!weights.size)train();
   let hints=[];
   for(const block of text.matchAll(/[^\n\t|.!?؟।؛;,،:]+/gu)){
     const ts=words(block[0]);let last=0,current;
     for(let i=0;i<ts.length;i++){
       const t=ts[i],prev=ts[i-1],cue=prev && titles.has(norm(prev.w));
       let y=predict(vector(ts,i,last));
       if(y===2 && !last)y=0;
       if(y===1 && !cue && !/^\p{Lu}/u.test(t.w))y=0;
       if(/^\p{Ll}/u.test(t.w) && !cue)y=0;
       if(y===2 && (!current||current.end<block.index+t.i-2))y=0;
       if(y===1){
         current={type:'PERSON',start:block.index+t.i,end:block.index+t.end};hints.push(current)
       }else if(y===2)current.end=block.index+t.end;
       last=y
     }
   }
   for(const m of text.matchAll(/(?:कंपनी|संस्था|बैंक|કંપની|સંસ્થા|બેંક|شركة|بنك|مجموعة)\s+[\p{L}\p{M}]+(?:[ ]+[\p{L}\p{M}]+)?/gu)){
     if(!/[\t\n]/.test(m[0]))hints.push({type:'ORG',start:m.index,end:m.index+m[0].length})
   }
   for(const m of text.matchAll(/(?:श्री|श्रीमती|सुश्री|શ્રી|શ્રીમતી|કુમારી|السيد|السيدة|الدكتور) +([\p{L}\p{M}]+(?: +(?!(?:ने|से|को|का|की|के|એ|ને|સાથે|قال|اليوم)(?: |$))[\p{L}\p{M}]+)?)/gu)){
     hints.push({type:'PERSON',start:m.index+m[0].length-m[1].length,end:m.index+m[0].length})
   }
   return hints
 }
 return {detect}
})();
if(typeof module!=='undefined' && module.exports)module.exports=LocalNames;
