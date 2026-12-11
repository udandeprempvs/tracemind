// Operator command: launch an actual fresh CLI task; raw output stays in this run.
import { readFileSync, writeFileSync, openSync, closeSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
const [setupPath,stage]=process.argv.slice(2);
if(!setupPath||!['order','transfer'].includes(stage??''))throw new Error('Usage: rehearsal-codex <setup.json> <order|transfer>');
const setup=JSON.parse(readFileSync(resolve(setupPath),'utf8'));
const workspace=setup.workspaces[stage==='order'?'order-start':'transfer-start'].destination;
const task=stage==='order'?'order':'subscription';
let prompt=`Implement immediate ${task} cancellation in this isolated commerce fixture. Read only this workspace; do not inspect parent plans, reports, other workspaces, reference solutions, prior transcripts, or memory source. Discover actual dependent workflows and policy from source/docs. Cancellation persists committed state/timestamp, repeated requests are idempotent, queued and already-claimed jobs must respect effective cancellation at side-effect execution. Preserve active workflows and all existing behavior. Add meaningful tests and run npm test and npm run validate -- ${stage==='order'?'order':'domain'}. Do not invent test results. Do not spawn a tester: the outer orchestrator will run fresh independent testing. Do not claim independent acceptance. Keep subscription cancellation unimplemented when doing the order task. The outer operator will commit final source and run revision-bound validation with loopback permissions. If the nested sandbox blocks HTTP tests, record the limitation and finish after code/build checks; do not claim passing HTTP checks or modify Git metadata. `;
const args=['exec','--ignore-user-config','--skip-git-repo-check','--sandbox','workspace-write','--json','--cd',workspace];
if(stage==='transfer') {
 const revision=setup.workspaces['transfer-start'].revision;
 prompt+=`MANDATORY: before ANY edit or command that writes files, inspect source then call tracemind get_relevant_experience with project_id=commerce-demo, repository_revision=${revision}, request_id=${setup.run.split('/').at(-1)}-transfer, task describing this requirement and context_hints accurately describing the inspected lifecycle and asynchronous workers. Require a returned validated lesson, then actually call explain_learning. If no lesson is returned, stop and report it; never bypass retrieval. Keep the calls in the actual CLI log. `;
 const server=fileURLToPath(new URL('../server.js',import.meta.url));
 for(const [key,value] of Object.entries({'command':process.execPath,'args':[server],'env.TRACEMIND_STORE':setup.config.store,'env.TRACEMIND_PROJECTS':JSON.stringify(setup.config.projects),'tools.get_relevant_experience.approval_mode':'auto','tools.explain_learning.approval_mode':'auto'}))args.push('-c',`mcp_servers.tracemind.${key}=${JSON.stringify(value)}`);
}
args.push(prompt);
const base=join(setup.run,'evidence',`${stage}-${Date.now()}`);
writeFileSync(`${base}-command.json`,JSON.stringify({command:'codex',args,cwd:workspace},null,2),{flag:'wx'});
const stdout=openSync(`${base}.jsonl`,'wx',0o600),stderr=openSync(`${base}.stderr`,'wx',0o600);
const run=spawnSync('codex',args,{stdio:['ignore',stdout,stderr],timeout:900_000});closeSync(stdout);closeSync(stderr);
writeFileSync(`${base}-exit.json`,JSON.stringify({status:run.status,signal:run.signal,error:run.error?.message??null}));
if(run.status!==0)throw new Error(`Codex failed; inspect ${base}.stderr`);
writeFileSync(join(setup.run,'evidence',`${stage}-latest.json`),JSON.stringify({log:base+'.jsonl',workspace}));
console.log(base+'.jsonl');
