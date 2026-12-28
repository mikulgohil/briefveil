'use strict';
const P=require('./policy.cjs'),A=require('./agents.cjs');
async function main(){
  const [channel,home,pin,expected]=process.argv.slice(2);
  if(!A.events.includes(expected)||!A.agentNames.includes(channel))throw Error();
  const data=[];let length=0;
  for await(const buf of process.stdin){
    length+=buf.length;if(length>1024*1024)throw Error();data.push(buf)
  }
  let reason='unavailable',version;
  try{
    const event=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(data)));
    const ctx=await P.current(home,pin);version=ctx.body.version;
    reason=event.hook_event_name===expected?await A.evaluate(ctx,channel,event):'input'
  }catch{reason='unavailable'}
  try{P.audit(home,channel,expected,reason,version)}catch{reason='unavailable'}
  process.stdout.write(JSON.stringify(A.decision(expected,reason))+'\n')
}
main().catch(()=>{process.stderr.write(A.notice+'\n');process.exitCode=2})
