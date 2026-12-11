import { readFileSync,writeFileSync,appendFileSync } from 'node:fs';
import { join,resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { nodeId } from '../ingestion/contracts.js';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
const setup=JSON.parse(readFileSync(resolve(process.argv[2]??''),'utf8')),evidence=join(setup.run,'evidence');
const pending=JSON.parse(readFileSync(join(evidence,'learn-pending.json'),'utf8'));
const env=Object.fromEntries(Object.entries(process.env).filter((e):e is [string,string]=>typeof e[1]==='string'));
const client=new Client({name:'rehearsal-live-learning',version:'1'});
await client.connect(new StdioClientTransport({command:process.execPath,args:[fileURLToPath(new URL('../server.js',import.meta.url))],env:{...env,TRACEMIND_STORE:setup.config.store,TRACEMIND_PROJECTS:JSON.stringify(setup.config.projects),TRACEMIND_RUNNER_POLICIES:JSON.stringify([pending.policy])}}));
const attempt=process.argv[3]??'01';
if(!/^[a-z0-9-]+$/.test(attempt))throw new Error('Invalid attempt');
const trace=join(evidence,`tool-calls-promote-${attempt}-${Date.now()}.jsonl`);
const fallback=JSON.parse(readFileSync(join(evidence,'fallback-latest.json'),'utf8'));const before=JSON.parse(readFileSync(fallback.before,'utf8')),after=JSON.parse(readFileSync(fallback.after,'utf8'));
const sourceIds=[before,after].map(r=>nodeId('commerce-demo',pending.session,`report:${r.report_id}:outcome`));
async function call(name:string,input:any){const response=await client.callTool({name,arguments:input},undefined,{timeout:90_000});appendFileSync(trace,JSON.stringify({name,arguments:input,response})+'\n',{mode:0o600});if(response.isError)throw new Error(JSON.stringify(response.structuredContent));return (response.structuredContent as any).result;}
try {
 const analysis=await call('analyze_session',{session_id:pending.session,request_id:`rehearsal-live-analysis-${attempt}`,supporting_evidence:pending.refs,focus:`Return a single combined finding comparing the failure AND repair. EACH finding source_ids MUST include BOTH Outcome IDs ${sourceIds.join(' and ')} plus correction Action ${pending.correction}. The source refs are ${pending.refs.join(' ; ')}. Produce a concise reusable lesson about investigating dependent asynchronous workflows when changing lifecycle state. Disclose: live Session1 independently implemented working orders; failure/repair are separately imported deterministic seeded operator replay, NOT an agent mistake. Tests establish local behavior only; causality, subscription policy and external concurrency remain unproven.`});
 writeFileSync(join(evidence,`live-analysis-${attempt}.json`),JSON.stringify(analysis,null,2));const finding=analysis.findings.find((f:any)=>pending.refs.every((ref:string)=>f.evidence_refs.includes(ref)));if(!finding)throw new Error('No combined finding grounded in both reports; retry live analysis with new attempt ID');
 const input={finding_id:finding.id,lesson:finding.candidate_lesson,recommended_actions:['Inspect dependent asynchronous jobs before lifecycle changes','Check queued and already-claimed jobs at side-effect execution against actual feature policy'],applicability:['Lifecycle state changes with dependent asynchronous jobs'],scope:'Synthetic order fixture; inspect each new domain independently',limitations:['Seeded failure is operator replay, not an observed agent mistake','Tests establish local behavior, not causality, new-domain policy or external payment concurrency'],request_id:`rehearsal-candidate-${attempt}`};
 const candidate=await call('record_learning',input);

 const promoted=await call('record_learning',{...input,learning_id:candidate.learning_id,request_id:`rehearsal-promote-${attempt}`,validation_evidence:pending.refs,correction_evidence:{action_id:pending.correction,before_revision:before.snapshot.revision,after_revision:after.snapshot.revision}});
 writeFileSync(join(evidence,`live-learning-${attempt}.json`),JSON.stringify({candidate,promoted},null,2));if(promoted.status!=='validated')throw new Error('Learning not validated; inspect evidence');
 writeFileSync(join(evidence,'validated-learning.json'),JSON.stringify(promoted,null,2));
 const explanation=await call('explain_learning',{learning_id:promoted.learning_id});writeFileSync(join(evidence,'order-explanation.json'),JSON.stringify(explanation,null,2));
 console.log(JSON.stringify(promoted));
}finally{await client.close();}
