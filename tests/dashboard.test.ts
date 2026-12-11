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
 const config={store,projects:{'commerce-demo':{repository:resolve('../commerce-demo'),allowed_roots:[]},empty:{repository:resolve('../commerce-demo'),allowed_roots:[]}}};
 const ingestion=new IngestionService(config),service=new DashboardService(ingestion,config),before=JSON.stringify(ingestion.snapshot()),ops=ingestion.operations().length;
 const overview=service.overview('commerce-demo');assert.equal(overview.counts.nodes,121);assert.equal(overview.counts.edges,123);assert.equal(overview.learnings.length,1);
 const learning=service.learning('commerce-demo',overview.learnings[0]!.data.learning_id);assert.equal(learning.selected.data.status,'validated');assert.equal(learning.history.length,2);assert.equal(learning.reports.length,2);assert.ok(learning.correction);
 const transfer=overview.transfers[0]!;assert.equal(transfer.checks.length,1);assert.equal(transfer.audit.lessons.length,1);assert.equal(transfer.task.data.advice_followed,'unknown');assert.equal(transfer.checks[0]!.data.results.length,11);
 const session=service.session('commerce-demo',transfer.task.session_id!);assert.ok(session.timeline.length>50);assert.ok(session.coverage.length);
 const graph=service.nearby('commerce-demo',learning.selected.id,2);assert.ok(graph.nodes.length<=24);assert.ok(graph.edges.length<=40);assert.ok(graph.edges.some(e=>e.record_origin==='inferred'));assert.ok(graph.edges.every(e=>graph.nodes.some(n=>n.id===e.from)&&graph.nodes.some(n=>n.id===e.to)));
 assert.ok(service.evidence('commerce-demo',learning.selected.source_refs[0]!).content.length);assert.throws(()=>service.evidence('empty',learning.selected.source_refs[0]!));assert.throws(()=>service.evidence('commerce-demo','../../.env'));assert.throws(()=>service.node('empty',learning.selected.id));assert.throws(()=>service.learning('empty',learning.selected.data.learning_id));assert.equal(service.overview('empty').sessions.length,0);
 assert.equal(JSON.stringify(ingestion.snapshot()),before);assert.equal(ingestion.operations().length,ops);
 const server=dashboardServer(service,Object.keys(config.projects));await new Promise<void>(r=>server.listen(0,'127.0.0.1',r));const address=server.address() as {port:number},url=`http://127.0.0.1:${address.port}`;
 try {
  assert.equal((await fetch(`${url}/api/projects`)).status,200);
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
