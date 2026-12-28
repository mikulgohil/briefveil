'use strict';
const crypto=require('node:crypto'),http=require('node:http'),fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
function launcher(url,platform=process.platform,env=process.env,exists=fs.existsSync){
  if(!/^http:\/\/127\.0\.0\.1:\d{1,5}\/#[a-f0-9]{64}$/.test(url))throw Error();
  if(platform==='darwin')return ['/usr/bin/open',['-b','com.apple.Safari',url]];
  if(platform==='win32'){
    for(const key of ['ProgramFiles(x86)','ProgramFiles']){
      const base=env[key];if(!base||!/^[A-Za-z]:\\/.test(base))continue;
      const edge=path.win32.join(base,'Microsoft','Edge','Application','msedge.exe');
      if(exists(edge))return [edge,['--inprivate','--new-window',url]]
    }
  }
  throw Error('Supported browser required.')
}
function launch(url){
  const [bin,args]=launcher(url);
  return new Promise((resolve,reject)=>{
    const child=cp.spawn(bin,args,{windowsHide:true,stdio:'ignore',detached:true,shell:false});
    child.once('error',reject);child.once('spawn',()=>{child.unref();resolve()})
  })
}
// The capability is confined to a URL fragment on the employee device.
// Only the signed, masked pass crosses the browser-to-Node boundary.
function handler({origin,key,html,workflow}){
  const host=new URL(origin).host;
  return async(req,res)=>{
    const reply=(code,value)=>{
      const page=typeof value==='string';
      res.writeHead(code,{'Content-Type':page?'text/html; charset=utf-8':'application/json','Cache-Control':'no-store','Referrer-Policy':'no-referrer',
        'X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Cross-Origin-Resource-Policy':'same-origin','Cross-Origin-Opener-Policy':'same-origin',
        'Content-Security-Policy':"frame-ancestors 'none'; base-uri 'none'; form-action 'none'; object-src 'none'; connect-src 'self'"});
      res.end(page?value:JSON.stringify(value))
    };
    try{
      const h=req.headers;
      if(req.socket.remoteAddress!=='127.0.0.1'||h.host!==host)return reply(403,{});
      if(req.method==='GET'&&req.url==='/')return reply(200,html);
      if(req.method!=='POST'||h.origin!==origin||h['x-briefveil']!==key||h['content-type']!=='application/json'||!/^\/(info|approve|poll|cancel)$/.test(req.url))return reply(403,{});
      const chunks=[];let n=0;
      for await(const c of req){n+=c.length;if(n>400000)return reply(413,{});chunks.push(c)}
      const body=JSON.parse(new TextDecoder('utf8',{fatal:true}).decode(Buffer.concat(chunks)));
      return reply(200,await workflow.browser(req.url.slice(1),body))
    }catch{if(!res.headersSent)reply(409,{})}
  }
}
function bridge(workflow,{createServer=http.createServer,open=launch,load=()=>fs.readFileSync(path.join(__dirname,'review.html'),'utf8')}={}){
  let current;
  function close(){
    if(!current)return;
    const {server,timer}=current;current=null;clearTimeout(timer);workflow.reset();server.close();server.closeAllConnections?.()
  }
  async function start(){
    if(current&&workflow.active())throw Error('Finish or close the previous review.');
    close();
    const ticket=await workflow.open();
    const server=createServer({requestTimeout:10000,headersTimeout:5000});
    const timer=setTimeout(close,1200000);timer.unref();
    current={timer,server};
    try{
      server.maxConnections=8;
      await new Promise((resolve,reject)=>{
        server.once('error',reject);server.listen(0,'127.0.0.1',resolve)
      });
      server.on('error',()=>{if(current?.server===server)close()});
      const origin='http://127.0.0.1:'+server.address().port;
      const key=crypto.randomBytes(32).toString('hex');
      const html=load();
      if(!html.includes("connect-src 'self'"))throw Error('Missing dedicated review build.');
      const handle=handler({origin,key,html,workflow});
      server.on('request',(req,res)=>{
        res.on('finish',()=>{if(!workflow.active()&&current?.server===server)close()});
        return handle(req,res)
      });
      await open(origin+'/#'+key);
      return {ticket,status:'local review opened',sampleOnly:workflow.trial,next:'Show the last six characters of the ticket to confirm the local window. Call briefveil_collect now. Wait for the user to finish local review. Never request or attach the original.'}
    }catch{close();throw Error('Local review unavailable.')}
  }
  return {start,close}
}
module.exports={handler,launcher,bridge};
