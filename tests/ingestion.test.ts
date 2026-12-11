import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, readdirSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve,join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { redact } from '../src/ingestion/redact.js';
import { eventSchema, validateEvent } from '../src/ingestion/contracts.js';
const worker=fileURLToPath(new URL('./ingestion-worker.js',import.meta.url));
function fixture(){const root=mkdtempSync(join(tmpdir(),'ingestion-'));const config={store:join(root,'store'),projects:{demo:{repository:root,allowed_roots:[root]}},secrets:['custom-secret-12345']};let seq=0;
return {root,config,run(input?:unknown,crash=false){const f=join(root,`request-${seq++}.json`);writeFileSync(f,JSON.stringify({config,input,crash}));const r=spawnSync(process.execPath,[worker,f],{encoding:'utf8'});return {status:r.status,...(r.stdout?JSON.parse(r.stdout):{stderr:r.stderr})};}};}
const event=(id:string,type='observation',data:Record<string,unknown>={},links:unknown[]=[])=>({schema_version:1,event_id:id,project_id:'demo',session_id:'session',event_type:type,occurred_at:null,received_at:'2026-12-07T00:00:00Z',source_ref:'original:1',record_origin:'observed',correlation_ids:[],payload:{data,links}});
const request=(root:string,content:string,id='req')=>({project_id:'demo',repository:root,session_id:'session',request_id:id,session_log:{format:'normalized',content}});
test('durable journal survives actual process exit, replays semantic graph, duplicates and conflicts',()=>{
 const f=fixture();const i=request(f.root,JSON.stringify(event('o','observation',{api_key:'custom-secret-12345',message:'Bearer abcdefghijklmnop'})));
 assert.equal(f.run(i,true).status,73);const resumed=f.run();assert.equal(resumed.status,0);assert.equal(resumed.snapshot.nodes.length,2);
 const identical=f.run(i);assert.equal(identical.summary.imported,1);assert.deepEqual(identical.snapshot,resumed.snapshot);
 const duplicate=f.run({...i,request_id:'next'});assert.equal(duplicate.summary.duplicates,1);assert.equal(duplicate.summary.imported,0);
 const conflict=f.run(request(f.root,JSON.stringify(event('o','observation',{changed:true})),'conflict'));assert.equal(conflict.summary.conflicts,1);assert.equal(conflict.snapshot.nodes.length,2);
 assert.equal(f.run({...i,session_id:'other'}).error.code,'IDEMPOTENCY_CONFLICT');
 for(const directory of ['journal','evidence'])for(const path of readdirSync(join(f.config.store,directory))){const text=readFileSync(join(f.config.store,directory,path),'utf8');assert(!text.includes('custom-secret-12345'));assert(!text.includes('abcdefghijklmnop'));}
});
test('unresolved references attach later; ontology mismatch, malformed records, strict schema, path scope',()=>{
 const f=fixture();const link={relationship:'INVOKES',target_event_id:'tool',target_type:'ToolCall',evidence_refs:['original:1'],record_origin:'observed'};
 const a=f.run(request(f.root,JSON.stringify(event('a','action',{},[link]))));assert.equal(a.summary.unresolved_references.length,1);
 const b=f.run(request(f.root,JSON.stringify(event('tool','tool_call',{result:'ok'})),'later'));assert.deepEqual(b.summary.unresolved_references,[]);assert.equal(b.snapshot.edges.length,2);
 const bad=f.run(request(f.root,JSON.stringify(event('bad','task',{},[link]))+'\n{broken','bad'));assert.equal(bad.summary.rejected,2);
 assert.equal(f.run({...request(f.root,''),request_id:'schema',arbitrary:true}).error.code,'INVALID_SCHEMA');
 const outside=mkdtempSync(join(tmpdir(),'outside-'));writeFileSync(join(outside,'log'),'{}');symlinkSync(join(outside,'log'),join(f.root,'escape'));
 assert.equal(f.run({...request(f.root,''),request_id:'escape',session_log:{format:'codex-cli',path:join(f.root,'escape')}}).error.code,'DISALLOWED_SCOPE');
});
test('actual Codex CLI log plus real Part 2 revision evidence persist with truthful coverage',()=>{
 const f=fixture();const plan=resolve('../implementation-plan');f.config.projects.demo.allowed_roots.push(plan);
 const i={project_id:'demo',repository:f.root,request_id:'real-log',session_log:{path:join(plan,'evidence/part-01/codex-mcp-03.jsonl'),format:'codex-cli'},supporting_evidence:[{path:join(plan,'evidence/part-02/seeded-failure.json'),kind:'validation'},{path:join(plan,'evidence/part-02/repaired-order.json'),kind:'validation'}]};
 const r=f.run(i);assert.equal(r.status,0,JSON.stringify(r));assert.equal(r.summary.rejected,0);assert.equal(r.summary.coverage.timestamps,'not provided; occurred_at is null');
 const nodes=r.snapshot.nodes.map((n:any)=>n.n);assert.equal(nodes.filter((n:any)=>n.labels.includes('Validation')).length,2);assert.equal(nodes.filter((n:any)=>n.labels.includes('ToolCall')).length,2);assert(nodes.some((n:any)=>String(n.properties.data).includes('9777b158')));
 assert.deepEqual(f.run().snapshot,r.snapshot);
});
test('redaction and inferred-edge ontology checks',()=>{
 assert.equal((redact({authorization:'Bearer literal',password:'hello',nested:{apiKey:'abc'},text:'https://user:pass@host token=abcdef sk-abcdefghijk'}) as any).password,'[REDACTED]');
 const bad=eventSchema.parse(event('a','action',{},[{relationship:'INVOKES',target_event_id:'t',target_type:'ToolCall',evidence_refs:['ref'],record_origin:'inferred'}]));assert.throws(()=>validateEvent(bad));
});
test('source copies redact nested private keys; fabricated provenance and rejected tasks cannot claim coverage',()=>{
 const f=fixture();
 const good=event('secret','observation',{nested:{private_key:'synthetic-private-material'},text:'PRIVATE_KEY="synthetic quoted key material"'});
 const input=request(f.root,JSON.stringify(good)+'\n'+JSON.stringify(event('rejected-task','task',{},[{relationship:'INVOKES',target_event_id:'t',target_type:'ToolCall',evidence_refs:['original:1'],record_origin:'observed'}])));
 const r=f.run(input);assert.equal(r.summary.imported,1);assert.equal(r.summary.rejected,1);assert.match(r.summary.coverage.objective,/missing/);assert(!r.summary.coverage.observed_event_types.includes('task'));
 for(const directory of ['journal','evidence'])for(const path of readdirSync(join(f.config.store,directory))){const text=readFileSync(join(f.config.store,directory,path),'utf8');assert(!text.includes('synthetic-private-material'));assert(!text.includes('synthetic quoted key material'));}
 const fabricated=f.run(request(f.root,JSON.stringify(event('a','action',{},[{relationship:'INVOKES',target_event_id:'t',target_type:'ToolCall',evidence_refs:['fabricated:absent'],record_origin:'observed'}]))+'\n'+JSON.stringify(event('t','tool_call')),'fabricated'));
 assert.equal(fabricated.summary.rejected,1);assert(!fabricated.snapshot.edges.some((e:any)=>e.r.type==='INVOKES'));
});
test('growing CLI log keeps old event identity and immutable source versions',()=>{
 const f=fixture();const path=join(f.root,'log.jsonl');
 const first='{"type":"thread.started","thread_id":"thread"}\n{"type":"item.completed","item":{"id":"one","type":"command_execution","command":"pwd","exit_code":0}}';
 writeFileSync(path,first);const input={project_id:'demo',repository:f.root,request_id:'first',session_log:{path,format:'codex-cli'}};
 const a=f.run(input);assert.equal(a.summary.imported,3);
 writeFileSync(path,first+'\n{"type":"item.completed","item":{"id":"two","type":"command_execution","command":"ls","exit_code":0}}');
 const b=f.run({...input,request_id:'append'});assert.equal(b.summary.duplicates,3);assert.equal(b.summary.imported,2);assert.equal(b.summary.conflicts,0);assert.equal(b.snapshot.edges.filter((e:any)=>e.r.type==='NEXT').length,1);
 assert.equal(readdirSync(join(f.config.store,'evidence')).length,2);
 assert.deepEqual(f.run().snapshot,b.snapshot);
});
test('multiline PEM is masked in durable source copies and malformed-line quarantine',()=>{
 const f=fixture();const canary='synthetic-multiline-key-material';const pem=`-----BEGIN PRIVATE KEY-----\n${canary}\n-----END PRIVATE KEY-----`;
 const path=join(f.root,'context.txt');writeFileSync(path,pem);
 const r=f.run({...request(f.root,pem,'pem'),supporting_evidence:[{path,kind:'context'}]});assert.equal(r.summary.imported,1);assert.equal(r.summary.rejected,3);
 for(const directory of ['journal','evidence'])for(const name of readdirSync(join(f.config.store,directory))){const text=readFileSync(join(f.config.store,directory,name),'utf8');assert(!text.includes(canary));}
 assert(!JSON.stringify(r.snapshot).includes(canary));
});
test('standard PEM private-key header variants redact across source, quarantine and graph',()=>{
 for(const label of ['RSA PRIVATE KEY','EC PRIVATE KEY','OPENSSH PRIVATE KEY','DSA PRIVATE KEY','ENCRYPTED PRIVATE KEY']) {
  const f=fixture();const canary='synthetic-key-'+label.replaceAll(' ','-');const pem=`-----BEGIN ${label}-----\n${canary}\n-----END ${label}-----`;
  const path=join(f.root,'task.txt');writeFileSync(path,pem);
  const result=f.run({...request(f.root,JSON.stringify(event('pem','observation',{text:pem}))+'\n'+pem),supporting_evidence:[{path,kind:'task'},{path,kind:'context'}]});
  assert.equal(result.summary.imported,3);assert(!JSON.stringify(result.snapshot).includes(canary));
  for(const directory of ['journal','evidence'])for(const file of readdirSync(join(f.config.store,directory)))assert(!readFileSync(join(f.config.store,directory,file),'utf8').includes(canary),label);
  assert.deepEqual(f.run().snapshot,result.snapshot);
 }
});
