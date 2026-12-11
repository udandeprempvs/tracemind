import { readFileSync, writeFileSync, appendFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { hash, nodeId } from '../ingestion/contracts.js';
import { verifiedIdentity } from './rehearsal.js';
import { IngestionService } from '../ingestion/service.js';
const [path,stage]=process.argv.slice(2);if(!path||!['learn','checkpoint','finish'].includes(stage??''))throw new Error('Usage: rehearsal-memory <active-setup.json> <learn|checkpoint|finish>');
const setup=JSON.parse(readFileSync(resolve(path),'utf8')),evidence=join(setup.run,'evidence');
const read=(name:string)=>JSON.parse(readFileSync(join(evidence,name),'utf8'));
const save=(name:string,value:unknown)=>writeFileSync(join(evidence,name),JSON.stringify(value,null,2)+'\n');
if(stage==='checkpoint') {
 const store=new IngestionService(setup.config);const graph=store.snapshot();
 const identity={nodes:graph.nodes.length,edges:graph.edges.length,graph_hash:hash(graph),operations:store.operations().length};
 console.log(JSON.stringify(identity));
 // Separate-process rerun compares the same journal-projected persistent graph.
 const prior=process.argv[4];if(prior&&hash(JSON.parse(readFileSync(prior,'utf8')))!==hash(identity))throw new Error('Restart graph mismatch');
 process.exit(0);
}
const fallback=read('fallback-latest.json'),before=JSON.parse(readFileSync(fallback.before,'utf8')),after=JSON.parse(readFileSync(fallback.after,'utf8'));
const policy={project_id:'commerce-demo',runner:before.runner,repository:before.repository,command_id:before.command_id,command:before.command,trusted_report_hashes:[hash(before),hash(after)],regression_ids:before.results.filter((r:any)=>r.status==='fail').map((r:any)=>r.id),unaffected_ids:before.results.filter((r:any)=>r.status==='pass').map((r:any)=>r.id)};
const env=Object.fromEntries(Object.entries(process.env).filter((e):e is [string,string]=>typeof e[1]==='string'));
const client=new Client({name:'rehearsal-operator',version:'1'});
await client.connect(new StdioClientTransport({command:process.execPath,args:[fileURLToPath(new URL('../server.js',import.meta.url))],env:{...env,TRACEMIND_STORE:setup.config.store,TRACEMIND_PROJECTS:JSON.stringify(setup.config.projects),TRACEMIND_RUNNER_POLICIES:JSON.stringify([policy])}}));
const trace=join(evidence,`tool-calls-${stage}-${Date.now()}.jsonl`);
async function call(name:string,input:any) {
 const result=await client.callTool({name,arguments:input},undefined,{timeout:90_000});
 appendFileSync(trace,JSON.stringify({name,arguments:input,response:result})+'\n',{mode:0o600});
 if(result.isError)throw new Error(`${name}: ${JSON.stringify(result.structuredContent)}`);
 const structured=result.structuredContent as any;return structured.result??structured;
}
const common={project_id:'commerce-demo',repository:setup.config.projects['commerce-demo'].repository};
try {
 const listed=(await client.listTools()).tools.map(t=>t.name);save(`tools-${stage}.json`,listed);
 if(stage==='learn') {
  const selected=read('order-latest.json');const text=readFileSync(selected.log,'utf8'),identity=verifiedIdentity(text);save('order-identity.json',{log_path:selected.log,...identity});
  const session=identity.memory_session_id;
  const imported=await call('ingest_session',{...common,session_id:session,request_id:'rehearsal-order-log',session_log:{format:'codex-cli',path:selected.log},supporting_evidence:[{kind:'validation',path:fallback.before},{kind:'validation',path:fallback.after}]});save('order-import.json',imported);
  const command=JSON.parse(readFileSync(selected.log.replace(/\.jsonl$/,'-command.json'),'utf8'));
  const task={schema_version:1,event_id:'rehearsal-assigned-task',project_id:'commerce-demo',session_id:session,event_type:'task',occurred_at:null,received_at:setup.created_at,source_ref:'operator-command',record_origin:'imported',correlation_ids:[],payload:{data:{task:command.args.at(-1),provenance:'Operator-retained exact CLI task input; not captured from JSON stream'},links:[]}};
  await call('ingest_session',{...common,session_id:session,request_id:'rehearsal-task-context',session_log:{format:'normalized',content:JSON.stringify(task)}});
  const event={schema_version:1,event_id:'rehearsal-correction',project_id:'commerce-demo',session_id:session,event_type:'action',occurred_at:null,received_at:setup.created_at,source_ref:'operator-replay',record_origin:'imported',correlation_ids:[],payload:{data:{kind:'Disclosed seeded fallback operator revision comparison; live Session1 succeeded without a domain mistake',before_revision:before.snapshot.revision,after_revision:after.snapshot.revision,diff:execFileSync('git',['diff',before.snapshot.revision,after.snapshot.revision,'--','src'],{cwd:fallback.repository,encoding:'utf8'})},links:[]}};
  await call('ingest_session',{...common,session_id:session,request_id:'rehearsal-correction-context',session_log:{format:'normalized',content:JSON.stringify(event)}});
  // Close the single writer to resolve immutable report reference identities, then reconnect.
  await client.close();
  const store=new IngestionService(setup.config);const nodes=store.snapshot().nodes.map((r:any)=>({...r.n.properties,type:r.n.labels[0],data:JSON.parse(r.n.properties.data)}));
  const validations=nodes.filter((n:any)=>n.type==='Validation'&&[before.report_id,after.report_id].includes(n.data.report_id));const refs=validations.map((n:any)=>n.source_refs[0]);
  // Do not keep a second Relate writer open in the operator process.
  const graphFile=join(evidence,'learn-graph-input.json');save('learn-graph-input.json',{refs,correction:nodeId('commerce-demo',session,event.event_id)});
  console.log(`Import complete. Run learn continuation with ${graphFile}`);
  // Continue in a NEW process to avoid a concurrent native store handle.
  save('learn-pending.json',{session,refs,correction:nodeId('commerce-demo',session,event.event_id),policy});
 } else {
  const selected=read('transfer-latest.json'),text=readFileSync(selected.log,'utf8');
  const rows=text.split('\n').filter(Boolean).map((s:string)=>JSON.parse(s));
  const completed=rows.map((r:any,i:number)=>({r,line:i+1})).filter((x:any)=>x.r.type==='item.completed'&&x.r.item?.type==='mcp_tool_call');
  const retrieval=completed.find((x:any)=>x.r.item.tool==='get_relevant_experience'&&x.r.item.result?.structured_content?.result?.lessons?.length);
  const explanation=completed.find((x:any)=>x.r.item.tool==='explain_learning'&&x.r.item.status==='completed'&&!x.r.item.error);
  const edit=rows.findIndex((r:any)=>r.item?.type==='file_change');
  if(!retrieval||!explanation||edit<0||retrieval.line>=edit+1||explanation.line>=edit+1)throw new Error('Retrieval/explanation-before-edit proof missing');
  const audit=retrieval.r.item.result.structured_content.result;const identity=verifiedIdentity(text,audit.session_id);save('transfer-identity.json',{log_path:selected.log,...identity});save('transfer-ordering.json',{retrieval_line:retrieval.line,explanation_line:explanation.line,first_file_change_line:edit+1,retrieval_id:audit.retrieval_id,learning_id:audit.lessons[0].learning_id,scope:'file_change records only; inspect command log for shell writes'});
  const report=read('transfer-validation.json');if(report.exit_status!==0||!report.tree_unchanged)throw new Error('Actual passing transfer report required');
  save('transfer-import.json',await call('ingest_session',{...common,session_id:audit.session_id,request_id:'rehearsal-transfer-import',session_log:{format:'codex-cli',path:selected.log},supporting_evidence:[{kind:'validation',path:join(evidence,'transfer-validation.json')}]}));
  save('final-explanation.json',await call('explain_learning',{learning_id:audit.lessons[0].learning_id}));
 }
}finally{await client.close();}
