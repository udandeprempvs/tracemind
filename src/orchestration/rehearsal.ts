import { lstatSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { parseLog } from '../ingestion/adapter.js';
const product=fileURLToPath(new URL('../../../',import.meta.url));
const digest=(text:string)=>createHash('sha256').update(text).digest('hex');
export function verifiedIdentity(log:string,memorySession?:string) {
 const parsed=parseLog(log,'codex-cli','commerce-demo',memorySession,'selected-cli-log',new Date().toISOString());
 const rows=log.split('\n').filter(line=>line.trim()).map(line=>JSON.parse(line));
 const lastTurn=rows.filter(r=>['turn.started','turn.completed','turn.failed','error'].includes(r.type)).at(-1);
 if(!parsed.thread_id||parsed.rejected.length||lastTurn?.type!=='turn.completed')throw new Error('Select a completed, valid single-thread CLI log');
 return {cli_thread_id:parsed.thread_id,memory_session_id:parsed.session_id,log_sha256:digest(log),coverage:parsed.coverage};
}
export function prepareRehearsal(name:string) {
 if(!/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,39}$/.test(name))throw new Error('Use a new simple run name (1–40 letters, digits, hyphen, underscore)');
 const parent=join(product,'var/rehearsals');mkdirSync(parent,{recursive:true});
 if(realpathSync(parent)!==resolve(parent))throw new Error('Rehearsal root must not contain symlinks');
 const run=join(parent,name);if(lstatSync(run,{throwIfNoEntry:false}))throw new Error('Existing run refused; reset means prepare a NEW run, never erase an active workspace');
 // Reserve before exporting. Partial preparations remain inspectable and are never reused.
 mkdirSync(run);mkdirSync(join(run,'evidence'));mkdirSync(join(run,'empty-store'));
 const workspaces:Record<string,unknown>={};
 for(const mode of ['order-start','seeded-order-failure','transfer-start','reference-complete']) {
  const result=execFileSync(process.execPath,[join(product,'dist/src/orchestration/prepare-commerce.js'),mode,`${name}-${mode}`],{cwd:product,encoding:'utf8'});
  workspaces[mode]=JSON.parse(result);
 }
 const config={store:join(run,'empty-store'),projects:{'commerce-demo':{repository:resolve(product,'../commerce-demo'),allowed_roots:[run]}}};
 const setup={schema_version:1,run,config,workspaces,created_at:new Date().toISOString(),reset:'Prepare another unique run. No destructive reset exists.',fallback:'Seeded failure is a disclosed deterministic replay, never an observed agent mistake.'};
 writeFileSync(join(run,'setup.json'),JSON.stringify(setup,null,2)+'\n',{flag:'wx'});
 return setup;
}
if(process.argv[1]===fileURLToPath(import.meta.url)) {
 const [command,arg,session]=process.argv.slice(2);
 if(command==='prepare'&&arg)console.log(JSON.stringify(prepareRehearsal(arg),null,2));
 else if(command==='identity'&&arg)console.log(JSON.stringify({log_path:realpathSync(arg),...verifiedIdentity(readFileSync(arg,'utf8'),session)},null,2));
 else throw new Error('Usage: rehearsal prepare <new-name> | identity <completed-jsonl> [memory-session-id]');
}
