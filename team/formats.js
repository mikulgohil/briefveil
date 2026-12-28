'use strict';
// Build a new file from reviewed text and a strictly typed layout description.
// No relationship, file property, media, note or XML from an input is copied.
const Formats=(()=>{
 const {all,attr,first,children,office}=Docs;
 const ok=Trust.must;
 const localAttr=(n,k)=>n?[...n.attributes].find(a=>a.localName===k)?.value:null;
 const num=(x,lo,hi,def)=>Number.isFinite(+x)&&x!=null?Math.min(hi,Math.max(lo,+x)):def;
 const safeInt=(n,l,h,d)=>Math.round(num(n,l,h,d));
 const slideBreak='\n\n—— Slide break ——\n\n';
 const tags=(s)=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
 function coverage(pkg){
   const names=Array.from(pkg.members.keys());
   const types=[['media',/\/media\//],['notes',/\/notesSlides\/notesSlide\d+\.xml$/],['headers or footers',/\/(?:header|footer)\d+\.xml/],['comments',/\/(?:threadedComments|comments)/i],['charts',/\/charts\/chart\d+\.xml/],['embedded items',/\/embeddings\//],['external parts',/externalLinks/],['footnotes',/\/(?:footnotes|endnotes)\.xml/]];
   return types.map(([label,re])=>[label,names.filter(n=>re.test(n)).length]).filter(pair=>pair[1]).map(([label,n])=>n+' '+label)
 }
 function wordLayout(p){
   const pr=first(p,'pPr'),run=all(p,'rPr')[0],style=localAttr(pr&&first(pr,'pStyle'),'val')||'';
   return {bold:!!run&&!!first(run,'b'),italics:!!run&&!!first(run,'i'),size:safeInt(localAttr(run&&first(run,'sz'),'val'),16,72,/heading|title/i.test(style)?34:22),
      align:localAttr(pr&&first(pr,'jc'),'val')||'left',heading:/heading|title/i.test(style)}
 }
 function wordXML(text,layout){
   let count=0;
   const lines=text.split('\n');
   ok(lines.length===layout.rows.length,'Paragraph structure changed. Choose plain Word output.');
   const p=(s,info)=>{
     const a=['center','right','both'].includes(info?.align)?info.align:'left';
     const props=(info?.bold||info?.heading?'<w:b/>':'')+(info?.italics?'<w:i/>':'')+'<w:sz w:val="'+safeInt(info?.size,16,72,22)+'"/>';
     const value=s.split('\t').map(x=>'<w:t xml:space="preserve">'+tags(x)+'</w:t>').join('<w:tab/>');
     return '<w:p><w:pPr><w:jc w:val="'+a+'"/></w:pPr><w:r><w:rPr>'+props+'</w:rPr>'+value+'</w:r></w:p>'
   };
   let body='';
   while(count<lines.length){
     const row=layout.rows[count];
     if(!Array.isArray(row)){body+=p(lines[count++],row);continue}
     const n=row.length;
     body+='<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/><w:tblBorders>'+['top','left','bottom','right','insideH','insideV'].map(t=>'<w:'+t+' w:val="single" w:sz="4" w:color="BED2D5"/>').join('')+'</w:tblBorders></w:tblPr><w:tblGrid>'+('<w:gridCol w:w="'+Math.floor(9000/Math.max(1,n))+'"/>').repeat(n)+'</w:tblGrid>';
     while(Array.isArray(layout.rows[count]) && layout.rows[count].length===n){
       const cells=lines[count].split('\t');ok(cells.length===n,'Column structure changed. Use plain Word output.');
       body+='<w:tr>'+cells.map((v,i)=>'<w:tc>'+p(v,layout.rows[count][i])+'</w:tc>').join('')+'</w:tr>';count++
     }
     body+='</w:tbl>'
   }
   return body
 }
 async function slides(pkg){
   const rel=await pkg.get('ppt/_rels/presentation.xml.rels'),pres=await pkg.get('ppt/presentation.xml');
   const ids=new Map();
   for(const r of all(rel,'Relationship')){
     const t=(attr(r,'Target')||'').replace(/^\/ppt\//,'');
     if(/^slides\/slide\d+\.xml$/.test(t)&&attr(r,'TargetMode')!=='External')ids.set(attr(r,'Id'),'ppt/'+t)
   }
   const sz=all(pres,'sldSz')[0],w=num(localAttr(sz,'cx'),1000000,50000000,12192000),h=num(localAttr(sz,'cy'),1000000,50000000,6858000);
   const data=[],layout={kind:'pptx',aspect:w/h,slides:[]};let hidden=0,ignored=0,blank=0;
   const order=all(pres,'sldId');ok(order.length>0&&order.length<=100,'Use a deck with 1 to 100 slides.');
   for(const id of order){
     const path=ids.get([...id.attributes].find(a=>a.localName==='id'&&a.value!==attr(id,'id'))?.value);
     ok(path,'A slide link is invalid.');
     const root=await pkg.get(path),slide=all(root,'sld')[0];
     if(slide&&['0','false'].includes(attr(slide,'show'))){hidden++;continue}
     const lines=[],boxes=[];
     const walk=(n,depth=0)=>{
       ok(depth<60,'Unexpected slide structure.');
       if(n.localName==='sp'||n.localName==='graphicFrame'){
         const meta=all(n,'cNvPr')[0];if(meta&&['1','true'].includes(attr(meta,'hidden'))){ignored++;return}
         const ps=all(n,'p'),tx=ps.map(r=>all(r,'t').map(x=>x.textContent).join('')).filter(Boolean).join(' ').replace(/[\t\r\n]/g,' ').trim();
         if(!tx)return;
         const xfm=all(n,'xfrm')[0],off=xfm&&first(xfm,'off'),ext=xfm&&first(xfm,'ext'),pr=all(n,'rPr')[0];
         const x=Number(localAttr(off,'x'))/w,y=Number(localAttr(off,'y'))/h,dx=Number(localAttr(ext,'cx'))/w,dy=Number(localAttr(ext,'cy'))/h;
         const b={size:num((localAttr(pr,'sz')||1800)/100,10,48,18),bold:localAttr(pr,'b')==='1'};
         if(dx>0 && dy>0 && x>=0 && y>=0 && x+dx<=1.02 && y+dy<=1.02)Object.assign(b,{x,y,dx,dy});
         boxes.push(b);lines.push(tx);return
       }
       for(const child of n.children)walk(child,depth+1)
     };
     walk(root);if(!lines.length)blank++;
     layout.slides.push(boxes);data.push(lines.join('\n'))
   }
   ok(data.some(s=>s.trim()),'No visible text was found. Import an image of the slide instead.');
   return {text:data.join(slideBreak),layout,coverage:{hiddenSlides:hidden,hiddenShapes:ignored,blankSlides:blank},note:'PowerPoint · '+data.length+' visible slides, '+hidden+' hidden slides, '+ignored+' hidden shapes, '+blank+' without text. Check charts, master content and notes.'}
 }
 async function deck(text,layout){
   const ppt=new PptxGenJS(),slides=text.split(slideBreak);
   ok(slides.length<=100,'Too many slides.');
   ppt.author='';ppt.company='';ppt.title='Reviewed';ppt.subject='';ppt.revision='1';
   const w=13.333,h=w/num(layout?.aspect,1,2.4,16/9);
   ppt.defineLayout({name:'REVIEW',width:w,height:h});ppt.layout='REVIEW';
   if(layout)ok(slides.length===layout.slides.length,'Slide boundaries changed.');
   slides.forEach((item,i)=>{
     const slide=ppt.addSlide(),rows=item?item.split('\n'):[],boxes=layout?.slides[i];
     ok(!boxes||boxes.length===rows.length,'Slide text boxes changed. Use plain text.');
     ok(rows.length<=80,'Too many objects. Use plain text.');
     rows.forEach((s,j)=>{
       const b=boxes?.[j],line=(h-0.6)/Math.max(1,rows.length);
       let rect={x:.5,y:.3+j*line,w:w-1,h:line};
       if(b?.dx&&b?.dy)rect={x:num(b.x,0,1,0)*w,y:num(b.y,0,1,0)*h,w:num(b.dx,.03,1,.6)*w,h:num(b.dy,.02,1,.1)*h};
       slide.addText(s,{...rect,fontSize:num(b?.size,9,48,j?18:23),bold:!!b?.bold,color:'173746',fit:'shrink',margin:0.04,objectName:'Text '+(j+1),isTextBox:true})
     })
   });
   const raw=await ppt.write({outputType:'arraybuffer',compression:true});
   return new Uint8Array(raw)
 }
 async function screenshot(data,ext,signal){
   const b=new Uint8Array(data);
   ok((ext==='png'&&b[0]===137&&b[1]===80) || (['jpg','jpeg'].includes(ext)&&b[0]===255&&b[1]===216),'Choose a PNG or JPEG screenshot.');
   const image=await createImageBitmap(new Blob([data],{type:ext==='png'?'image/png':'image/jpeg'}));
   const c=document.createElement('canvas');
   let worker,url;
   try{
     ok(image.width*image.height<=18000000,'Use an image under 18 megapixels.');
     c.width=image.width;c.height=image.height;
     const g=c.getContext('2d');g.fillStyle='white';g.fillRect(0,0,c.width,c.height);g.drawImage(image,0,0);
     signal.throwIfAborted();url=URL.createObjectURL(new Blob([Trust.bytes(Assets.ocrWorker)],{type:'text/javascript'}));
     worker=await Tesseract.createWorker([{code:'eng',data:Trust.bytes(Assets.eng)}],1,{cacheMethod:'none',workerPath:url,workerBlobURL:false,langPath:'local',corePath:'local.js'});
     signal.throwIfAborted();const r=await worker.recognize(c);
     return {text:r.data.text.trim(),note:'Screenshot · English OCR. Compare text, numbers and reading order against the image. The original pixels are omitted.'}
   }finally{image.close();c.width=0;worker?.terminate();if(url)URL.revokeObjectURL(url)}
 }
 async function verify(payload,type,expected,images=[]){
   let actual='';
   if(type==='pdf'){
     const pdf=await PDFLib.PDFDocument.load(payload,{updateMetadata:false});
     const found=[];
     for(const [,obj] of pdf.context.enumerateIndirectObjects()){
       if(obj instanceof PDFLib.PDFRawStream&&obj.dict.get(PDFLib.PDFName.of('Subtype'))?.toString()==='/Image'){
         found.push(await Trust.digest(new Uint8Array(obj.getContents())))
       }
     }
     ok(images.length>0 && pdf.getPageCount()===images.length && found.join(',')===images.join(','),'Rendered PDF verification failed.');
     return 'Page images verified'
   }
   if(type==='txt')actual=new TextDecoder('utf-8',{fatal:true}).decode(payload);
   else{
     const pkg=await office(Uint8Array.from(payload).buffer);
     for(const file of pkg.members.keys()){
       if(file.endsWith('/'))continue;
       ok(!/(?:vbaProject|comments|\/embeddings\/|\/media\/|externalLink|customXml|hidden|docProps\/custom)/i.test(file),'Unexpected hidden content in the output package.');
       if(file.endsWith('.rels')){
         const rel=await pkg.get(file);
         ok(all(rel,'Relationship').every(r=>attr(r,'TargetMode')!=='External'&&!/^[a-z]+:/i.test(attr(r,'Target')||'')),'The output has an external relationship.')
       }
       if(/^xl\/worksheets\/sheet\d+.xml$/.test(file))ok(!all(await pkg.get(file),'f').length,'Unexpected live formula.');
       if(/^ppt\/notesSlides\/notesSlide\d+\.xml$/.test(file))ok(all(await pkg.get(file),'t').every(t=>/^\s*\d*\s*$/.test(t.textContent)),'Unexpected speaker note.')
     }
     actual=(await (type==='pptx'?slides:type==='docx'?Docs.word:Docs.xlsx)(pkg)).text
   }
   ok(actual===expected,'Reopened text differs from the reviewed copy. Choose TXT or correct the document structure.');
   return 'Text verified'
 }
 async function produce(text,type,layout){
   const images=[];
   const payload=type==='pptx'?await deck(text,layout):await Docs.output(text,type,layout,images);
   const check=await verify(payload,type,text,images);
   return {payload,check,hash:await Trust.digest(payload)}
 }
 return {coverage,wordLayout,wordXML,slides,screenshot,produce,verify,slideBreak}
})();
