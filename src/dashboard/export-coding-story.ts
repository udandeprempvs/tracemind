// Package the archived coding chain without rerunning Codex, analysis or retrieval.
// Rebuild the native projection from durable journals, not a possibly open DB file.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { IngestionService } from '../ingestion/service.js';
import { DashboardService } from './service.js';
const root=fileURLToPath(new URL('../../../',import.meta.url));
const source=resolve(root,'var/rehearsals/guided-20261210-01/empty-store');
const target=resolve(root,process.argv[2]??'demo/coding-story-store');
if(existsSync(target))throw new Error('Destination already exists; choose a fresh directory');
mkdirSync(target,{recursive:true});
const files:Record<string,string>={};
for(const directory of ['journal','operations','evidence']) {
 mkdirSync(join(target,directory));
 for(const name of readdirSync(join(source,directory)).filter(n=>n.endsWith('.json')).sort()) {
  const relative=join(directory,name),bytes=readFileSync(join(source,relative));
  files[relative]=createHash('sha256').update(bytes).digest('hex');
  cpSync(join(source,relative),join(target,relative));
 }
}
cpSync(join(source,'schema.json'),join(target,'schema.json'));
const config={store:target,projects:{'commerce-demo':{repository:root,allowed_roots:[]}}};
const service=new DashboardService(new IngestionService(config),config);
const overview=service.overview('commerce-demo');
writeFileSync(join(target,'archive-manifest.json'),JSON.stringify({schema_version:1,archive:'guided-20261210-01',source:'Archived guided-20261210-01 order and subscription Codex coding sessions',projection:'Replayed immutable journals and operations; no new agent, analysis or retrieval calls',counts:overview.counts,files},null,2)+'\n');
console.log(JSON.stringify({target,...overview.counts}));
