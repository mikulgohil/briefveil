'use strict';
// The application never evaluates expressions, follows relationships outside a
// package, or embeds the source document in a new file.
const Docs=(()=>{
  const split='\n\n—— Worksheet break ——\n\n';
  const chars=100000, maxBytes=32000000;
  const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
  const code=s=>URL.createObjectURL(new Blob([s],{type:'text/javascript'}));
  const xmlHead='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  function requireThat(ok,message='The file is damaged or unsupported. Use an unlocked, macro-free local copy.'){
    if(!ok)throw Error(message)
  }
  const all=(n,tag)=>[...n.getElementsByTagNameNS('*',tag)];
  const attr=(n,k)=>n.getAttribute(k);
  const hidden=n=>/^(1|true)$/i.test(attr(n,'hidden'));
  const children=(n,t)=>[...n.children].filter(x=>x.localName===t);
  const first=(n,t)=>children(n,t)[0];
  const clean=s=>s.replaceAll(/\r\n?/g,'\n').replaceAll('\f','\n');
  const checkLength=s=>{requireThat(s.length<=chars,'Split this document into sections of up to 100,000 characters.');return s};
  const decoder=new TextDecoder('utf-8',{fatal:true});
  async function office(buffer){
    // Check the directory before inflating members. Also bound each decompression stream.
    const view=new DataView(buffer), u16=i=>view.getUint16(i,true), u32=i=>view.getUint32(i,true);
    let end=buffer.byteLength-22;
    for(;end>=Math.max(0,buffer.byteLength-65557);end--){
      if(u32(end)===0x06054b50 && end+22+u16(end+20)===buffer.byteLength)break;
    }
    requireThat(end>=0 && u32(end)===0x06054b50 && !u32(end+4) && u16(end+8)===u16(end+10) && u16(end+10)<=3500);
    let p=u32(end+16),total=0;
    const members=new Map();
    requireThat(p+u32(end+12)===end);
    for(let j=0;j<u16(end+10);j++){
      requireThat(p+46<=end && u32(p)===0x02014b50 && !(u16(p+8)&1));
      const len=u16(p+28), name=decoder.decode(new Uint8Array(buffer,p+46,len));
      requireThat(!members.has(name) && !/\\|(^|\/)\.\.(\/|$)|^\/|vbaproject\.bin$|\x00/i.test(name));
      const size=u32(p+24);
      total+=size;requireThat(total<100000000);members.set(name,size);
      p+=46+len+u16(p+30)+u16(p+32)
    }
    requireThat(p===end);
    const zip=await JSZip.loadAsync(buffer,{createFolders:false});
    async function get(name){
      let file=zip.file(name),size=members.get(name);
      requireThat(file && file.unsafeOriginalName===name && size>0 && size<=16000000);
      const bin=new Uint8Array(size);
      await new Promise((resolve,reject)=>{
        let pos=0,stream=file.internalStream('uint8array');
        stream.on('data',d=>{
          if(pos+d.length>size){stream.pause();reject(Error('Invalid package length.'));return}
          bin.set(d,pos);pos+=d.length
        }).on('error',reject).on('end',()=>pos===size?resolve():reject(Error('Truncated package.'))).resume()
      });
      const xml=decoder.decode(bin);
      requireThat(!/<!DOCTYPE|<!ENTITY|\0/i.test(xml));
      const root=new DOMParser().parseFromString(xml,'application/xml');
      requireThat(!root.getElementsByTagName('parsererror').length && root.getElementsByTagName('*').length<=200000);
      return root
    }
    return {get,members}
  }
  async function word(pkg){
    const doc=await pkg.get('word/document.xml');
    const body=all(doc,'body')[0];requireThat(body);
    const skip=new Set(['drawing','object','pict','instrText','del','moveFrom']);
    const rows=[],layout={kind:"docx",rows:[]};
    function collect(n,depth=0){
      requireThat(depth<=65);
      if(skip.has(n.localName))return '';
      if(n.localName==='t')return n.textContent;
      if(n.localName==='tab')return '\t';
      if(['br','cr'].includes(n.localName))return '\n';
      return [...n.children].map(c=>collect(c,depth+1)).join('')
    }
    function walk(n,depth=0){
      requireThat(depth<65);
      if(skip.has(n.localName))return;
      if(n.localName==='p'){rows.push(collect(n));layout.rows.push(typeof Formats==='undefined'?{}:Formats.wordLayout(n))}
      else if(n.localName==='tr'){
        const cells=children(n,'tc');
        rows.push(cells.map(c=>children(c,'p').map(p=>collect(p)).join(' ')).join('\t'));
        layout.rows.push(cells.map(c=>first(c,'p')&&typeof Formats!=='undefined'?Formats.wordLayout(first(c,'p')):{}))
      }
      else for(const c of n.children)walk(c,depth+1)
    }
    walk(body);
    return {text:rows.join('\n'),layout,coverage:{revisions:all(body,'del').length+all(body,'ins').length,hiddenStyles:all(body,'vanish').length},note:'Word · Body and tables. Check headers, pictures and notes. '+(all(body,'del').length+all(body,'ins').length)+' revisions, '+all(body,'vanish').length+' hidden style flags.'}
  }
  async function xlsx(pkg){
    const book=await pkg.get('xl/workbook.xml'), rel=await pkg.get('xl/_rels/workbook.xml.rels');
    const paths=new Map();
    for(const r of all(rel,'Relationship')){
      if(!attr(r,'Type')?.endsWith('/worksheet') || attr(r,'TargetMode')==='External')continue;
      const raw=attr(r,'Target')||'',path=raw.startsWith('/')?raw.slice(1):'xl/'+raw;
      if(/^xl\/worksheets\/[^/]+\.xml$/.test(path))paths.set(attr(r,'Id'),path)
    }
    const rich=n=>all(n,'t').filter(t=>!['rPh','phoneticPr'].includes(t.parentNode.localName)).map(t=>t.textContent).join('');
    const strs=pkg.members.has('xl/sharedStrings.xml')?all(await pkg.get('xl/sharedStrings.xml'),'si').map(rich):[];
    const pc=new Set(),codes=new Set(['9','10']);
    if(pkg.members.has('xl/styles.xml')){
      const styles=await pkg.get('xl/styles.xml');
      for(const f of all(styles,'numFmt'))if(attr(f,'formatCode')?.includes('%'))codes.add(attr(f,'numFmtId'));
      const xfs=all(styles,'cellXfs')[0];
      if(xfs)children(xfs,'xf').forEach((f,i)=>{if(codes.has(attr(f,'numFmtId'))) pc.add(i)})
    }
    const seen=new Set(), sheets=[],layout={kind:'xlsx',widths:[]};
    let omitted=0,missing=0,formulas=0,length=0;
    for(const s of all(book,'sheet')){
      if(attr(s,'state') && attr(s,'state')!=='visible'){omitted++;continue}
      const id=[...s.attributes].find(a=>a.localName==='id')?.value,path=paths.get(id);
      requireThat(path && !seen.has(path) && seen.size<200);seen.add(path);
      const tree=await pkg.get(path),lines=[],skip=new Set();
      for(const col of all(tree,'col').filter(hidden)){
        const min=Number(attr(col,'min')),max=Number(attr(col,'max'));
        requireThat(Number.isInteger(min)&&min>=1&&Number.isInteger(max)&&max>=min&&max<=16384);
        for(let i=min;i<=Math.min(512,max);i++)skip.add(i);
        omitted++
      }
      for(const row of all(tree,'row')){
        if(hidden(row)){omitted++;continue}
        const cells=[];let prior=0;
        for(const c of children(row,'c')){
          const letters=(attr(c,'r')||'').match(/^[A-Z]+/)?.[0];
          const col=letters?[...letters].reduce((t,ch)=>t*26+ch.charCodeAt(0)-64,0):prior+1;
          requireThat(col>prior && col<=512,'Export a worksheet range of 512 columns or fewer.');prior=col;
          if(skip.has(col))continue;
          let v=first(c,'v')?.textContent||'';
          const t=attr(c,'t');
          if(first(c,'f'))formulas++;
          if(first(c,'f') && !v){v='(formula omitted)';missing++}
          else if(t==='s'){requireThat(/^\d+$/.test(v) && strs[+v]!=null);v=strs[+v]}
          else if(t==='inlineStr')v=rich(c);
          else if(t==='b')v=v==='1'?'True':'False';
          else if(t==='e')v='(cell error)';
          else if(v && pc.has(Number(attr(c,'s'))) && /^-?\d+(?:\.\d+)?$/.test(v)){
            const sign=v[0]==='-'?'-':'', [whole,frac='']=v.replace('-','').split('.');
            const digits=frac.padEnd(2,'0'), extra=digits.slice(2).replace(/0+$/,'');
            v=sign+(whole+digits.slice(0,2)).replace(/^0+(?=\d)/,'')+(extra?'.'+extra:'')+'%'
          }
          if(v)cells[col-1]=v.replace(/[\r\n\t]/g,' ')
        }
        if(cells.length){const line=cells.join('\t');length+=line.length+1;requireThat(length<=chars,'Split the workbook.');lines.push(line)}
      }
      if(lines.length){
        sheets.push(lines.join('\n'));
        const widths=[];
        for(const c of all(tree,'col').slice(0,512)){
          if(hidden(c))continue;
          const min=Number(attr(c,'min')),max=Number(attr(c,'max')),w=Number(attr(c,'width'));
          if(min>=1 && w>0 && Number.isInteger(min))for(let i=min;i<=Math.min(512,max);i++)widths[i-1]=Math.round(Math.min(90,Math.max(12,w)))
        }
        layout.widths.push(widths)
      }
    }
    return {text:sheets.join(split),layout,coverage:{hidden:omitted,formulas,missing,names:all(book,'definedName').length},note:'Excel · '+all(book,'definedName').length+' defined names excluded. '+sheets.length+' visible sheets. '+omitted+' hidden items skipped. '+formulas+' formulas, '+missing+' results missing. Cached values may be stale. Dates may appear as serials.'}
  }
  let lib;
  async function pdf(data,force,onStatus,signal){
    if(!lib){
      const load=async b=>{const u=code(bytes(b));try{return await import(u)}finally{URL.revokeObjectURL(u)}};
      globalThis.pdfjsWorker=await load(Assets.pdfWorker);
      lib=await load(Assets.pdf)
    }
    const task=lib.getDocument({data,stopAtErrors:true,isEvalSupported:false,enableXfa:false,useWorkerFetch:false,useWasm:false,disableAutoFetch:true,disableStream:true,verbosity:0,maxImageSize:18000000});
    let worker,workerURL;
    const stop=()=>{task.destroy().catch(()=>{});worker?.terminate()};
    signal.addEventListener('abort',stop,{once:true});
    try{
      const doc=await task.promise;
      requireThat(doc.numPages<=100,'Choose a PDF of up to 100 pages.');
      const permissions=await doc.getPermissions();
      requireThat(!permissions || permissions.includes(lib.PermissionFlag.COPY),'This document restricts copying.');
      const pages=[],empty=[],mixed=[];let scanned=0,blank=0,total=0;
      for(let i=1;i<=doc.numPages;i++){
        signal.throwIfAborted();onStatus('Reading page '+i+' of '+doc.numPages);
        const page=await doc.getPage(i);
        let text='';
        if(!force){
          const content=await page.getTextContent();
          for(const item of content.items){
            if(item.str==null)continue;
            if(item.str && text && !/\s$/.test(text) && !/^\s/.test(item.str))text+=' ';
            text+=item.str+(item.hasEOL?'\n':'')
          }
        }
        if(text.trim()){
          const ops=await page.getOperatorList();
          if(ops.fnArray.some(v=>[lib.OPS.paintImageXObject,lib.OPS.paintInlineImageXObject,lib.OPS.paintImageXObjectRepeat].includes(v)))mixed.push(i)
        }
        if(!text.trim()){
          onStatus('Recognizing English text on page '+i+' of '+doc.numPages);
          if(!worker){
            workerURL=code(bytes(Assets.ocrWorker));
            worker=await Tesseract.createWorker([{code:'eng',data:bytes(Assets.eng)}],1,{cacheMethod:'none',workerPath:workerURL,workerBlobURL:false,langPath:'local',corePath:'local.js',logging:false});
          }
          const view=page.getViewport({scale:1}),viewport=page.getViewport({scale:2000/Math.max(view.width,view.height)});
          const canvas=document.createElement('canvas');canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
          await page.render({canvas,viewport,annotationMode:0}).promise;
          text=(await worker.recognize(canvas)).data.text;scanned++;canvas.width=0
        }
        if(!text.trim()){blank++;empty.push(i)}total+=text.length;requireThat(total<=chars,'Split the PDF into smaller sections.');
        pages.push(text.trim());page.cleanup()
      }
      return {text:pages.join('\n\n'),coverage:{pages:doc.numPages,scanned,blank,mixed:mixed.length},layout:{kind:'pdf',rows:pages.map(t=>t.split('\n').length)},note:'PDF · '+(empty.length?'Blank pages '+empty.join(', ')+'. ':'')+(mixed.length?'Text with images on pages '+mixed.join(', ')+'. Full OCR recommended. ':'')+doc.numPages+' pages, '+scanned+' scanned, '+blank+' blank. Check every digit, page order and mixed image pages.'}
    } finally {
      signal.removeEventListener('abort',stop);stop();
      if(workerURL)URL.revokeObjectURL(workerURL)
    }
  }
  async function read(file,force=false,onStatus=()=>{},signal=new AbortController().signal){
    const ext=file.name.toLowerCase().split('.').pop();
    const team=typeof Formats!=='undefined';
    requireThat(['docx','xlsx','pdf','csv','txt'].includes(ext)||team&&['pptx','png','jpg','jpeg'].includes(ext),team?'Choose a DOCX, XLSX, PPTX, PNG, JPEG, PDF, CSV or TXT file.':'Choose a DOCX, XLSX, PDF, CSV or TXT file.');
    requireThat(file.size>0 && file.size<=maxBytes,'Use a file under 32 MB.');
    const data=await file.arrayBuffer();signal.throwIfAborted();
    let d;
    if(['docx','xlsx','pptx'].includes(ext)){
      const pkg=await office(data);
      d=await (ext==='docx'?word:ext==='xlsx'?xlsx:Formats.slides)(pkg);
      if(typeof Formats!=='undefined'){const extra=Formats.coverage(pkg);d.coverage.parts=extra.length;if(extra.length)d.note+=' Omitted parts include '+extra.join(', ')+'.'}
    }else if(['png','jpg','jpeg'].includes(ext))d=await Formats.screenshot(data,ext,signal);
    else if(ext==='pdf')d=await pdf(data,force,onStatus,signal);
    else d={text:decoder.decode(data),csv:ext==='csv',note:'Plain text · UTF-8. Spreadsheet expressions stay as text.'};
    d.ext=ext;signal.throwIfAborted();d.text=checkLength(clean(d.text));requireThat(d.text.trim(),'No text was found.');
    return d
  }
  const esc=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  function col(n){let s='';for(;n>0;n=Math.floor(n/26)){n--;s=String.fromCharCode(65+n%26)+s}return s}
  async function output(text,ext,layout=null,images=null){
    requireThat(text && text.length<=220000 && !/[\p{Cs}\u0000-\u0008\u000B-\u001F]/u.test(text),'The text is empty, invalid or too long.');
    if(ext==='txt')return new TextEncoder().encode(text);
    if(ext==='pdf'){
      // Render only reviewed text to support local multilingual fonts.
      const pdf=await PDFLib.PDFDocument.create({updateMetadata:false});
      const c=document.createElement('canvas');c.width=1240;c.height=1754;
      const g=c.getContext('2d');let y=0;
      function begin(){g.fillStyle='white';g.fillRect(0,0,c.width,c.height);g.fillStyle='#15283d';g.font='26px Segoe UI, Arial, sans-serif';y=112}
      async function finish(){
        requireThat(pdf.getPageCount()<100,'Over 100 output pages. Choose TXT.');
        const jpeg=bytes(c.toDataURL('image/jpeg',0.94).split(',')[1]);
        if(images)images.push(await Trust.digest(jpeg));
        const image=await pdf.embedJpg(jpeg);
        pdf.addPage([595,842]).drawImage(image,{x:0,y:0,width:595,height:842})
      }
      begin();
      async function line(s){if(y>1650){await finish();begin()}g.fillText(s,82,y);y+=40}
      const segment=new Intl.Segmenter(undefined,{granularity:'grapheme'});
      const pages=[],rows=text.split('\n');
      if(layout?.kind==='pdf'){
        let pos=0;for(const n of layout.rows){pages.push(rows.slice(pos,pos+n));pos+=n+1}
        requireThat(pos===rows.length+1,'Page layout changed. Choose plain PDF.')
      }else pages.push(rows);
      for(let i=0;i<pages.length;i++){
       if(i){await finish();begin()}
       for(let row of pages[i]){
        let s='';
        for(const {segment:ch} of segment.segment(row.replace(/\t/g,'     '))){
          if(g.measureText(s+ch).width>1070){await line(s);s=''}s+=ch
        }
        await line(s);
       }
      }
      await finish();c.width=0;return pdf.save()
    }
    requireThat(ext==='docx'||ext==='xlsx');
    const doc=ext==='docx',z=new JSZip(),base='http://schemas.openxmlformats.org',links=base+'/officeDocument/2006/relationships',ns=base+'/spreadsheetml/2006/main';
    function add(file,content){z.file(file,xmlHead+content,{createFolders:false})}
    const rel=body=>'<Relationships xmlns="'+base+'/package/2006/relationships">'+body+'</Relationships>';
    const path=doc?'word/document.xml':'xl/workbook.xml';
    add('_rels/.rels',rel('<Relationship Id="rId1" Type="'+links+'/officeDocument" Target="'+path+'"/>'));
    const override=(part,fmt)=>'<Override PartName="/'+part+'" ContentType="application/vnd.openxmlformats-officedocument.'+fmt+'+xml"/>';
    let types=override(path,doc?'wordprocessingml.document.main':'spreadsheetml.sheet.main');
    if(doc){
      const body=layout?.kind==='docx'?Formats.wordXML(text,layout):text.split('\n').map(row=>'<w:p><w:r>'+row.split('\t').map(t=>'<w:t xml:space="preserve">'+esc(t)+'</w:t>').join('<w:tab/>')+'</w:r></w:p>').join('');
      add(path,'<w:document xmlns:w="'+base+'/wordprocessingml/2006/main"><w:body>'+body+'<w:sectPr/></w:body></w:document>')
    }else{
      let names='',rels='';const sheets=text.split(split);requireThat(sheets.length<=200);
      sheets.forEach((sheet,i)=>{
        const num=i+1,file='worksheets/sheet'+num+'.xml';
        names+='<sheet name="Review '+num+'" sheetId="'+num+'" r:id="rId'+num+'"/>';
        rels+='<Relationship Id="rId'+num+'" Type="'+links+'/worksheet" Target="'+file+'"/>';
        types+=override('xl/'+file,'spreadsheetml.worksheet');
        let width=1;
        const rows=sheet.split('\n').map((row,j)=>{
          const cells=row.split('\t');requireThat(cells.length<=512);width=Math.max(width,cells.length);
          return '<row r="'+(j+1)+'">'+cells.map((v,k)=>{
            requireThat(v.length<=32767,'A cell is too long. Use TXT.');
            return !v?'':'<c r="'+col(k+1)+(j+1)+'" t="inlineStr"><is><t xml:space="preserve">'+esc(v).replace(/_(?=x[0-9a-f]{4}_)/gi,'_x005F_')+'</t></is></c>'
          }).join('')+'</row>'
        }).join('');
        let cols='';
        for(let c=1;c<=width;c++){
          const w=Number(layout?.widths?.[i]?.[c-1]);
          cols+='<col min="'+c+'" max="'+c+'" width="'+(w>=12&&w<=90?Math.round(w):36)+'" customWidth="1"/>'
        }
        add('xl/'+file,'<worksheet xmlns="'+ns+'"><cols>'+cols+'</cols><sheetData>'+rows+'</sheetData></worksheet>')
      });
      add(path,'<workbook xmlns="'+ns+'" xmlns:r="'+links+'"><sheets>'+names+'</sheets></workbook>');
      add('xl/_rels/workbook.xml.rels',rel(rels))
    }
    add('[Content_Types].xml','<Types xmlns="'+base+'/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'+types+'</Types>');
    return z.generateAsync({type:'uint8array'})
  }
  return {read,output,office,word,xlsx,all,attr,children,first}
})();
