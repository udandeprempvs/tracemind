import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync,readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join,resolve } from 'node:path';
import { IngestionService } from '../src/ingestion/service.js';
import { LearningService, type RunnerPolicy } from '../src/learning/service.js';
import { hash } from '../src/ingestion/contracts.js';
import { ProviderError,type AnalysisProvider } from '../src/providers/openai.js';
const plan=resolve('../implementation-plan');
const before=JSON.parse(readFileSync(join(plan,'evidence/part-02/seeded-failure.json'),'utf8'));
const after=JSON.parse(readFileSync(join(plan,'evidence/part-02/repaired-order.json'),'utf8'));
function fixture(provider?:AnalysisProvider){
 const root=mkdtempSync(join(tmpdir(),'learning-'));const store=new IngestionService({store:join(root,'store'),projects:{demo:{repository:root,allowed_roots:[root,plan]}}});
 store.ingest({project_id:'demo',repository:root,session_id:'session',request_id:'reports',session_log:{format:'normalized',content:JSON.stringify({schema_version:1,event_id:'correction',project_id:'demo',session_id:'session',event_type:'action',occurred_at:null,received_at:new Date().toISOString(),source_ref:'supplied',record_origin:'imported',correlation_ids:[],payload:{data:{kind:'revision-comparison',before_revision:before.snapshot.revision,after_revision:after.snapshot.revision},links:[]}})},supporting_evidence:[{path:join(plan,'evidence/part-02/seeded-failure.json'),kind:'validation'},{path:join(plan,'evidence/part-02/repaired-order.json'),kind:'validation'}]});
 const nodes=store.snapshot().nodes.map((r:any)=>r.n);const outcomes=nodes.filter((n:any)=>n.labels.includes('Outcome'));const action=nodes.find((n:any)=>n.labels.includes('Action'))!;
 const policy:RunnerPolicy={project_id:'demo',runner:before.runner,command_id:before.command_id,command:before.command,repository:before.repository,trusted_report_hashes:[hash(before),hash(after)],regression_ids:before.results.filter((r:any)=>r.status==='fail').map((r:any)=>r.id),unaffected_ids:before.results.filter((r:any)=>r.status==='pass').map((r:any)=>r.id)};
 const standard:AnalysisProvider={async structured(_input,schema){return schema.parse({findings:[{claim:'Queued and claimed order jobs fail before the correction and pass afterward in separately linked reports.',kind:'observed_fact',source_ids:outcomes.map((n:any)=>n.properties.id),uncertainty:0.2,alternatives:['Reports alone do not establish worker implementation mechanism'],missing_evidence:['Commerce session trace is unavailable'],proposed_correction:'Investigate asynchronous dependencies',recommended_validation:['Run queued and claimed regressions'],candidate_lesson:'Investigate dependent asynchronous jobs when lifecycle state changes.'}],missing_evidence:['Commerce session trace is unavailable']});}};
 const service=new LearningService(store,provider??standard,[policy],[],30);
 return {root,store,service,action:action.properties.id,refs:outcomes.map((n:any)=>n.properties.source_refs[0])};
}
const record=(finding:string)=>({finding_id:finding,lesson:'Investigate dependent asynchronous jobs when lifecycle state changes.',recommended_actions:['Inspect dependencies and test queued/claimed work'],applicability:['Lifecycle state changes with asynchronous work'],scope:'Order fixture only; investigate new policies separately',limitations:['Synthetic fixture; subscription policy and external concurrency unproven'],request_id:'candidate'});
test('candidate, runner-backed promotion, rejection, versions and idempotency',async()=>{
 const f=fixture();const analysis=await f.service.analyze({session_id:'session',request_id:'analyze'});assert.equal(analysis.finding_ids.length,1);
 assert.deepEqual(await f.service.analyze({session_id:'session',request_id:'analyze'}),analysis);
 const candidate=f.service.record(record(analysis.finding_ids[0]!));assert.equal(candidate.status,'candidate');
 const input={...record(analysis.finding_ids[0]!),request_id:'promote',learning_id:candidate.learning_id,validation_evidence:f.refs,correction_evidence:{before_revision:before.snapshot.revision,after_revision:after.snapshot.revision,action_id:f.action}};
 const promoted=f.service.record(input);assert.equal(promoted.status,'validated');assert.equal(promoted.version,2);assert.deepEqual(f.service.record(input),promoted);assert.equal(f.service.history(candidate.learning_id).length,2);
 assert.throws(()=>f.service.record({...input,lesson:'Arbitrary unsupported prose'}),/Request already/);
 const arbitrary=f.service.record({...input,request_id:'arbitrary',lesson:'Change all subscriptions to period-end cancellation'});assert.equal(arbitrary.advice_eligible,false);
 const rejected=f.service.record({...record(analysis.finding_ids[0]!),request_id:'negative',learning_id:candidate.learning_id,validation_evidence:[f.refs[0]]});assert.equal(rejected.status,'rejected');assert.equal(f.service.history(candidate.learning_id).length,4);
 assert(f.store.snapshot().edges.some((e:any)=>e.r.type==='RESOLVES'));
});
test('provider fabricated IDs/ontology, schema, certainty and time bounds',async()=>{
 const fake:AnalysisProvider={async structured(_i,schema){return schema.parse({findings:[{claim:'Unsupported cause',kind:'supported_explanation',source_ids:['fabricated'],uncertainty:0,alternatives:[],missing_evidence:[],proposed_correction:'Change worker',recommended_validation:[],candidate_lesson:'Test dependencies'}],missing_evidence:[]});}};
 const f=fixture(fake);await assert.rejects(f.service.analyze({session_id:'session',request_id:'fake'}),/unavailable source/);assert.equal(f.store.operations().length,0);
 const timeout=fixture({structured:()=>new Promise(()=>{})});await assert.rejects(timeout.service.analyze({session_id:'session',request_id:'timeout'}),(e:any)=>e.code==='PROVIDER_TIMEOUT');
 const unavailable=fixture({async structured(){throw new ProviderError('unavailable',true);}});await assert.rejects(unavailable.service.analyze({session_id:'session',request_id:'error'}),(e:any)=>e.code==='PROVIDER_UNAVAILABLE'&&e.retryable);
 await assert.rejects(f.service.analyze({session_id:'session',request_id:'strict',anything:true}),/Invalid analyze/);
 assert.throws(()=>f.service.record({...record('missing'),validated:true}),/Invalid record/);
});
test('specific focus and exact evidence retain dependency paths in dense graphs under bounds',async()=>{
 const root=mkdtempSync(join(tmpdir(),'focused-graph-'));const store=new IngestionService({store:join(root,'store'),projects:{demo:{repository:root,allowed_roots:[root]}}});
 const events=Array.from({length:120},(_,i)=>({schema_version:1,event_id:'artifact-'+i,project_id:'demo',session_id:'focused',event_type:'artifact',occurred_at:null,received_at:'2026-12-07T00:00:00Z',source_ref:'fixture',record_origin:'imported',correlation_ids:[],payload:{data:{resource:`worker-${i}.ts`,revision:'r1',description:'Unique runtime dependency observation '+i},links:i===0?[]:[{relationship:'DEPENDS_ON',target_event_id:i===119?'artifact-118':'artifact-0',target_type:'Artifact',evidence_refs:['fixture'],record_origin:'inferred',extraction_version:'fixture/v1',uncertainty:0.4}]}}));
 const imported=store.ingest({project_id:'demo',repository:root,session_id:'focused',request_id:'graph',session_log:{format:'normalized',content:events.map(e=>JSON.stringify(e)).join('\n')}});assert.equal(imported.rejected,0);
 const later=store.snapshot().nodes.map((r:any)=>r.n).find((n:any)=>n.properties.event_id==='artifact-119')!;
 let prompt:any;
 const provider:AnalysisProvider={async structured(input,schema,jsonSchema){prompt=JSON.parse(input);const allowed=(jsonSchema as any).properties.findings.items.properties.source_ids.items.enum;assert(allowed.length>0);assert(allowed.every((id:string)=>prompt.nodes.some((n:any)=>n.id===id&&['Action','Observation','Outcome','Artifact','Decision'].includes(n.type))));return schema.parse({findings:[],missing_evidence:[]});}};
 const service=new LearningService(store,provider);
 for(const [i,request] of [{focus:'Investigate worker-29.ts and its dependency',target:29,dependency:0},{focus:'worker-119.ts',target:119,dependency:118},{supporting_evidence:later.properties.source_refs,target:119,dependency:118}].entries()){
  const {target,dependency,...input}=request;const output=await service.analyze({session_id:'focused',request_id:'focused-'+i,...input});
  const focused=prompt.nodes.find((n:any)=>n.data.resource===`worker-${target}.ts`),dep=prompt.nodes.find((n:any)=>n.data.resource===`worker-${dependency}.ts`);
  assert(focused);assert(dep);const edge=prompt.relationships.find((e:any)=>e.from===focused.id&&e.to===dep.id&&e.relationship==='DEPENDS_ON');assert(edge);assert.equal(edge.record_origin,'inferred');assert.equal(edge.extraction_version,'fixture/v1');assert.equal(edge.uncertainty,0.4);assert(edge.source_refs[0].startsWith('source:'));
  assert(output.checks.some(s=>s.includes(`worker-${target}.ts -> worker-${dependency}.ts`)));assert(output.checks.some(s=>s.includes('fixed ontology endpoints')));assert(output.bounded.nodes<=40);assert(output.bounded.input_bytes<=30_000);assert(output.bounded.truncated);
 }
});
