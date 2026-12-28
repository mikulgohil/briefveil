'use strict';
const {McpServer}=require('@modelcontextprotocol/server');
const {StdioServerTransport}=require('@modelcontextprotocol/server/stdio');
const {z}=require('zod');
const {workflow}=require('./workflow.cjs'),{bridge}=require('./bridge.cjs');
const ticket=z.string().regex(/^[a-f0-9]{32}$/);
function create(options={}){
 const channel=workflow(options),window=bridge(channel,options);
 const mcp=new McpServer({name:'briefveil',version:'3.0.0'},{instructions:'Use BriefVeil only on explicit user request in a new private chat. Never read original documents with another tool. Start one local review, collect its approved text, draft, then return it. Never infer hidden values or solicit keys, paths or documents in chat.'});
 function tool(name,title,description,fields,fn){
   mcp.registerTool(name,{title,description,inputSchema:z.strictObject(fields),annotations:{readOnlyHint:false,destructiveHint:false,idempotentHint:false,openWorldHint:false}},async (input,ctx)=>{
     try{return {content:[{type:'text',text:JSON.stringify(await fn(input,ctx))}]}}
     catch{return {isError:true,content:[{type:'text',text:name==='briefveil_return'?'Draft held. Check ticket, unchanged placeholders, financial wording and expiry. Never enter original values.':'Local review unavailable or expired. Verify the enrolled project and the local window. Do not upload documents or keys.'}]}}
   })
 }
 tool('briefveil_start','Open a private review','Open BriefVeil on this computer. Ask the user to choose their project and documents ONLY in the local window. Never supply file names, paths or content.',{},()=>window.start());
 tool('briefveil_collect','Get approved masked text','Wait for the exact approved masked task for the ticket from briefveil_start. Never retrieve originals. Repeat while waiting up to three times, then let the employee indicate readiness.',{ticket},({ticket},ctx)=>channel.collect(ticket,options.waitMs??15000,ctx.signal));
 tool('briefveil_return','Return masked draft','Send only the completed masked response with the exact original ticket to the local reviewer. Keep labels unchanged. Never include a source file, private value or commentary.',{ticket,draft:z.string().min(1).max(44000)},({ticket,draft})=>channel.submit(ticket,draft));
 return {mcp,close:window.close}
}
async function run(){
 const value=(s,k)=>!s||s==='${user_config.'+k+'}'?undefined:s;
 const {mcp,close}=create({home:value(process.env.BV_STATE,'state'),pin:value(process.env.BV_PIN,'pin')});
 process.stdin.once('end',close);
 for(const event of ['SIGINT','SIGTERM'])process.once(event,()=>{close();process.exit(0)});
 await mcp.connect(new StdioServerTransport(process.stdin,process.stdout,{maxBufferSize:512000}))
}
module.exports={create,run};
