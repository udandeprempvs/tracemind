import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { IngestionService } from '../ingestion/service.js';
import { DashboardService } from './service.js';
import { dashboardServer } from './http.js';
import { bundledStore, demoConfig, packageRoot } from './demo.js';

function digest(path: string): string {
  const hash = createHash('sha256');
  for (const entry of readdirSync(path, { withFileTypes: true }).sort((a,b)=>a.name.localeCompare(b.name))) {
    hash.update(entry.name);
    hash.update(entry.isDirectory() ? digest(join(path, entry.name)) : readFileSync(join(path, entry.name)));
  }
  return hash.digest('hex');
}

if (process.argv[2] === '--worker') {
  const config = demoConfig(process.argv[3]!);
  const store = new IngestionService(config);
  const service = new DashboardService(store, config);
  const overview = service.overview('commerce-demo');
  assert.deepEqual(overview.counts, { nodes: 112, edges: 136 });
  assert.equal(overview.learnings.length, 1);
  const learning = service.learning('commerce-demo', overview.learnings[0]!.data.learning_id);
  assert.equal(learning.selected.data.status, 'validated');
  assert.equal(learning.history.length, 2);
  assert.equal(learning.reports.length, 2);
  const story = service.story('commerce-demo');
  assert.equal(story.available, true);
  if (!story.available || !('trace' in story)) assert.fail('Coding chain missing');
  assert.ok(story.original.tasks.length);
  assert.equal(story.trace.retrieval_line, 11);
  assert.equal(story.trace.explanation_line, 13);
  assert.equal(story.trace.first_edit_line, 15);
  const graph = service.nearby('commerce-demo', learning.selected.id, 2);
  assert.ok(graph.edges.length > 0);
  assert.ok(service.evidence('commerce-demo', learning.selected.source_refs[0]!).content.length);
  assert.ok(overview.transfers.some(t => t.checks.length > 0));
  const server = dashboardServer(service, ['commerce-demo'], resolve(packageRoot, 'dist/dashboard'));
  await new Promise<void>(r => server.listen(0, '127.0.0.1', r));
  try {
    const { port } = server.address() as { port: number };
    const base = `http://127.0.0.1:${port}`;
    const page = await fetch(base);
    assert.equal(page.status, 200);
    assert.match(await page.text(), /<div id="root">/);
    const response = await fetch(`${base}/api/projects/commerce-demo`);
    assert.equal(response.status, 200);
    assert.deepEqual((await response.json() as any).counts, overview.counts);
    const graphResponse = await fetch(`${base}/api/projects/commerce-demo/graph/${learning.selected.id}?depth=2`);
    assert.equal(graphResponse.status, 200);
    assert.ok((await graphResponse.json() as any).edges.length > 0);
  } finally {
    await new Promise<void>((r,e) => server.close(err => err ? e(err) : r()));
  }
  console.log(JSON.stringify({ ...overview.counts, graph_edges: graph.edges.length, validated_lessons: 1, http: 'passed' }));
} else {
  const before = digest(bundledStore);
  const store = join(mkdtempSync(join(tmpdir(), 'tracemind judge ')), 'persistent store');
  const args = [fileURLToPath(import.meta.url), '--worker', store];
  // Each process opens the same native file; the second must recover the same graph.
  const first = execFileSync(process.execPath, args, { cwd: tmpdir(), encoding: 'utf8' });
  const reopened = execFileSync(process.execPath, args, { cwd: tmpdir(), encoding: 'utf8' });
  assert.equal(first, reopened);
  assert.equal(digest(bundledStore), before, 'Bundled evidence must remain unchanged');
  console.log(`Relate submission check passed: ${reopened.trim()}`);
  console.log('Verified restart persistence, HTTP graph reads, source evidence, path portability and unchanged bundled store.');
  console.log(`Inspectable verification copy: ${store}`);
}
