import { test } from 'node:test';
import { request } from 'node:http';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
import { IngestionService } from '../src/ingestion/service.js';
import { DashboardService } from '../src/dashboard/service.js';
import { dashboardServer } from '../src/dashboard/http.js';

test('dashboard reads actual accepted evidence without journal/audit mutations; bounds graph and scopes references',async()=>{
 const root=resolve('demo/store'),store=join(mkdtempSync(join(tmpdir(),'tracemind-dashboard-')),'store');cpSync(root,store,{recursive:true});
 const config={store,projects:{'commerce-demo':{repository:resolve('.'),allowed_roots:[]},empty:{repository:resolve('.'),allowed_roots:[]}}};
 const ingestion=new IngestionService(config),service=new DashboardService(ingestion,config),before=JSON.stringify(ingestion.snapshot()),ops=ingestion.operations().length;
 const overview=service.overview('commerce-demo');assert.equal(overview.counts.nodes,121);assert.equal(overview.counts.edges,123);assert.equal(overview.learnings.length,1);
 const learning=service.learning('commerce-demo',overview.learnings[0]!.data.learning_id);assert.equal(learning.selected.data.status,'validated');assert.equal(learning.history.length,2);assert.equal(learning.reports.length,2);assert.ok(learning.correction);
 // A probe linked to commerce reports is not an eligible coding story.
 assert.equal(service.story('commerce-demo').available,false);
 assert.equal(service.story('empty').available,false);
 const fullGraph=service.projectGraph('commerce-demo');
 assert.equal(fullGraph.nodes.find(n=>n.id===learning.selected.id)!.data.lesson,learning.selected.data.lesson);
 assert.deepEqual(fullGraph.nodes.find(n=>n.id===learning.selected.id)!.source_refs,learning.selected.source_refs);
 assert.equal(service.nearby('commerce-demo',learning.selected.id).nodes.find(n=>n.id===learning.selected.id)!.data.status,'validated');assert.equal(fullGraph.nodes.length,121);assert.equal(fullGraph.edges.length,123);assert.equal(fullGraph.truncated,false);
 assert.ok(fullGraph.edges.every(e=>fullGraph.nodes.some(n=>n.id===e.from)&&fullGraph.nodes.some(n=>n.id===e.to)));
 assert.equal(service.projectGraph('empty').nodes.length,0);
 const transfer=overview.transfers[0]!;assert.equal(transfer.checks.length,1);assert.equal(transfer.audit.lessons.length,1);assert.equal(transfer.task.data.advice_followed,'unknown');assert.equal(transfer.checks[0]!.data.results.length,11);
 const session=service.session('commerce-demo',transfer.task.session_id!);assert.ok(session.timeline.length>50);assert.ok(session.coverage.length);
 const graph=service.nearby('commerce-demo',learning.selected.id,2);assert.ok(graph.nodes.length<=24);assert.ok(graph.edges.length<=40);assert.ok(graph.edges.some(e=>e.record_origin==='inferred'));assert.ok(graph.edges.every(e=>graph.nodes.some(n=>n.id===e.from)&&graph.nodes.some(n=>n.id===e.to)));
 assert.ok(service.evidence('commerce-demo',learning.selected.source_refs[0]!).content.length);assert.throws(()=>service.evidence('empty',learning.selected.source_refs[0]!));assert.throws(()=>service.evidence('commerce-demo','../../.env'));assert.throws(()=>service.node('empty',learning.selected.id));assert.throws(()=>service.learning('empty',learning.selected.data.learning_id));assert.equal(service.overview('empty').sessions.length,0);
 assert.equal(JSON.stringify(ingestion.snapshot()),before);assert.equal(ingestion.operations().length,ops);
 const server=dashboardServer(service,Object.keys(config.projects));await new Promise<void>(r=>server.listen(0,'127.0.0.1',r));const address=server.address() as {port:number},url=`http://127.0.0.1:${address.port}`;
 try {
  assert.equal((await fetch(`${url}/api/projects`)).status,200);
  const storyResponse=await (await fetch(`${url}/api/projects/commerce-demo/story`)).json() as any;
  assert.equal(storyResponse.available,false);
  assert.equal((await (await fetch(`${url}/api/projects/commerce-demo/graph`)).json() as any).nodes.length,121);
  assert.equal((await fetch(`${url}/api/projects/unconfigured/story`)).status,404);
  assert.equal((await fetch(`${url}/api/projects/commerce-demo`,{method:'POST'})).status,405);
  assert.equal((await fetch(`${url}/api/projects/commerce-demo`,{headers:{Origin:'https://evil.example'}})).status,403);
  assert.equal(await new Promise<number>(r=>{const req=request(`${url}/api/projects/commerce-demo`,{headers:{Host:'evil.example'}},res=>{res.resume();r(res.statusCode!);});req.end();}),403);
  assert.equal((await fetch(`${url}/api/projects/unconfigured`)).status,404);
  assert.equal((await fetch(`${url}/api/projects/commerce-demo/graph/${learning.selected.id}?depth=99`)).status,400);
  assert.equal((await fetch(`${url}/api/projects/empty/evidence?ref=${learning.selected.source_refs[0]}`)).status,404);
  assert.equal((await fetch(`${url}/api/projects/commerce-demo/evidence?path=/etc/passwd`)).status,404);
  assert.equal((await fetch(`${url}/%2e%2e/package.json`)).status,404);
  assert.equal((await fetch(`${url}/`)).status,200);
  assert.equal(JSON.stringify(ingestion.snapshot()),before);assert.equal(ingestion.operations().length,ops);
 }finally{await new Promise<void>((r,e)=>server.close(err=>err?e(err):r()));}
});


test('demo follows the archived coding task, worker source, lesson and actual retrieval before editing',async()=>{
 const store=join(mkdtempSync(join(tmpdir(),'tracemind-coding-story-')),'store');cpSync(resolve('demo/coding-story-store'),store,{recursive:true});
 const config={store,projects:{'commerce-demo':{repository:resolve('.'),allowed_roots:[]}}};
 const ingestion=new IngestionService(config),service=new DashboardService(ingestion,config);
 const before=JSON.stringify(ingestion.snapshot()),operations=JSON.stringify(ingestion.operations());
 const story=service.story('commerce-demo');assert.equal(story.available,true);
 if(!story.available||!('trace' in story))assert.fail('Expected a complete coding story');
 assert.equal(story.original.session.session_id,'01a260aa-8b9b-7751-939f-1d3f09acf02f');
 assert.match(story.original.tasks[0]!.data.task,/Implement immediate order cancellation/);
 assert.ok(story.original.timeline.some(n=>n.data.text?.includes('Implemented immediate order cancellation')));
 assert.match(story.trace.inspection!.data.aggregated_output,/export function deliver\(job: Job, _orders: Orders/);
 assert.match(story.trace.change!.data.aggregated_output,/\+ if \(orders.get\(job.resource_id\).status === 'cancelled'\) return false/);
 assert.equal(story.codingReports.length,1);assert.equal(story.codingReports[0]!.data.results.length,9);
 assert.equal(story.codingReports[0]!.data.snapshot.revision,'37c10576fc0b2f17ec51ab8092385d54849ee576');
 assert.ok(story.learning.selected.data.limitations.some((s:string)=>s.includes('Seeded failure')));
 assert.equal(story.learning.selected.data.version,2);assert.equal(story.learning.selected.data.status,'validated');
 assert.equal(story.transfer.audit.lessons[0].learning_id,story.learning.selected.data.learning_id);
 assert.ok(story.transfer.retrieved_edges.some(e=>e.to===story.learning.selected.id));
 assert.equal(story.trace.retrieval_line,11);assert.equal(story.trace.explanation_line,13);assert.equal(story.trace.first_edit_line,15);
 assert.equal(story.trace.retrieval.data.result.structured_content.result.retrieval_id,story.transfer.audit.retrieval_id);
 assert.equal(story.trace.explanation.data.arguments.learning_id,story.learning.selected.data.learning_id);
 assert.ok(story.next.timeline.some(n=>n.data.text?.includes('Implemented immediate subscription cancellation')));
 assert.ok(story.transfer.checks.every(n=>n.data.status==='pass'));
 for(const node of [...story.original.tasks,story.trace.inspection!,story.trace.change!,story.trace.retrieval,story.trace.explanation,story.trace.firstEdit,...story.codingReports]) {
  for(const ref of node.source_refs)assert.ok(service.evidence('commerce-demo',ref).content.length);
 }
 assert.deepEqual(service.overview('commerce-demo').counts,{nodes:112,edges:136});
 assert.equal(JSON.stringify(ingestion.snapshot()),before);assert.equal(JSON.stringify(ingestion.operations()),operations);
 const server=dashboardServer(service,['commerce-demo']);await new Promise<void>(r=>server.listen(0,'127.0.0.1',r));
 try{const {port}=server.address() as {port:number};const response=await fetch(`http://127.0.0.1:${port}/api/projects/commerce-demo/story`);assert.equal(response.status,200);const payload=await response.json() as any;assert.equal(payload.original.tasks[0].id,story.original.tasks[0]!.id);assert.equal(payload.trace.first_edit_line,15);}finally{await new Promise<void>((r,e)=>server.close(err=>err?e(err):r()));}
});
