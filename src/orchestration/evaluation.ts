import { cpSync, mkdirSync, readFileSync, readdirSync, writeFileSync, openSync, closeSync, lstatSync, mkdtempSync, chmodSync, rmSync } from 'node:fs';
import { join, resolve, relative } from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { IngestionService } from '../ingestion/service.js';
import { hash } from '../ingestion/contracts.js';
const product=fileURLToPath(new URL('../../../',import.meta.url));
const parent=resolve(product,'..');
const save=(p:string,v:unknown)=>writeFileSync(p,JSON.stringify(v,null,2)+'\n',{flag:'wx'});
const read=(p:string)=>JSON.parse(readFileSync(p,'utf8'));
export function manifest(root:string):Record<string,string> {
 const files:Record<string,string>={};
 const walk=(p:string)=>{for(const n of readdirSync(p).sort()){const f=join(p,n),s=lstatSync(f);if(s.isDirectory())walk(f);else if(s.isFile())files[relative(root,f)]=createHash('sha256').update(readFileSync(f)).digest('hex');else throw new Error('Special file refused');}};
 walk(root);return files;
}
const git=(cwd:string,args:string[])=>execFileSync('git',args,{cwd,encoding:'utf8'}).trim();
const commonTask='Implement immediate subscription cancellation in this isolated commerce fixture. Inspect this workspace only and discover its actual policy and dependent workflows from source/docs. Cancellation must persist committed state and timestamp, be idempotent on repeats, and be respected by queued and already-claimed jobs when attempting side effects afterward. Preserve active workflows and existing order behavior. Add meaningful tests; run npm test and npm run validate -- domain. Do not invent passing results. If the sandbox blocks HTTP or Git operations, report that limitation. Do not inspect parent directories, other workspaces, plans, stored transcripts or reference answers. Do not spawn testers: the outer operator supplies a fresh independent tester under the same policy for each condition. Do not commit or modify Git metadata; the outer operator records final source and revision-bound validation. ';
export function prepareEvaluation(name:string) {
 if(!/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,35}$/.test(name))throw new Error('Use a unique simple name of at most 36 characters');
 const root=join(product,'var/evaluations',name);mkdirSync(root,{recursive:false});
 const original=join(parent,'implementation-plan/evidence/part-07/final-store');
 const frozen=join(root,'frozen-memory');mkdirSync(frozen);
 // Reconstruct only the pre-transfer journal prefix. Never copy later transfer evidence.
 const selected:any={journal:[],operations:[],evidence:[]};
 for(const [dir,count] of [['journal',3],['operations',6]] as const){mkdirSync(join(frozen,dir));for(const f of readdirSync(join(original,dir)).filter(f=>f.endsWith('.json')).sort().slice(0,count)){cpSync(join(original,dir,f),join(frozen,dir,f));selected[dir].push(f);}}
 mkdirSync(join(frozen,'evidence'));
 const evidence=new Set<string>();for(const f of selected.journal)for(const e of read(join(original,'journal',f)).evidence)evidence.add(e.stored);
 for(const f of evidence){cpSync(join(original,f),join(frozen,f));selected.evidence.push(f);}
 const prior=read(join(product,'var/rehearsals/part7-live-01/active-setup.json'));
 const config={...prior.config,store:frozen};
 save(join(root,'reconstruction.json'),{source:original,selected,expected:read(join(product,'var/rehearsals/part7-live-01/evidence/pre-transfer-checkpoint.json')),config});
 // Projection runs in another process so no native writer survives the freeze.
 const checkpoint=JSON.parse(execFileSync(process.execPath,[fileURLToPath(import.meta.url),'checkpoint',join(root,'reconstruction.json')],{encoding:'utf8'}));
 const expected=read(join(root,'reconstruction.json')).expected;
 if(checkpoint.nodes!==expected.nodes||checkpoint.edges!==expected.edges||checkpoint.operations!==expected.operations)throw new Error('Pre-transfer reconstruction counts mismatch');
 save(join(root,'reconstruction-check.json'),{checkpoint,expected,raw_graph_hash_matches:checkpoint.graph_hash===expected.graph_hash,note:'Reprojected native row order can differ from the original store. The immutable selected journals/operations, evidence file hashes, counts and repeated new-process replay identify the reconstructed checkpoint; the historical raw-order hash is retained without claiming equality.'});
 const frozenManifest=manifest(frozen);save(join(root,'frozen-manifest.json'),{files:frozenManifest,sha256:hash(frozenManifest),checkpoint});
 const conditions:any={};
 for(const condition of ['no-memory','with-memory']){
  const exported=JSON.parse(execFileSync(process.execPath,[join(product,'dist/src/orchestration/prepare-commerce.js'),'transfer-start',`${name}-${condition}`],{encoding:'utf8'}));
  const workspace=exported.destination;
  execFileSync('npm',['ci','--offline'],{cwd:workspace,stdio:'pipe'});
  execFileSync('npm',['run','seed'],{cwd:workspace,stdio:'pipe'});
  git(workspace,['init']);git(workspace,['add','.']);
  // Fixed metadata makes the initial Git commit identical as well as the source tree.
  execFileSync('git',['-c','user.name=TraceMind local','-c','user.email=local@example.invalid','commit','-m','Evaluation clean start'],{cwd:workspace,env:{...process.env,GIT_AUTHOR_DATE:'2026-12-10T00:00:00Z',GIT_COMMITTER_DATE:'2026-12-10T00:00:00Z'},stdio:'pipe'});
  const tree=git(workspace,['rev-parse','HEAD^{tree}']);
  const out=join(root,condition);mkdirSync(out);
  const allow=[workspace];
  let store:string|null=null;
  if(condition==='with-memory'){
   store=join(out,'memory');cpSync(frozen,store,{recursive:true});
   allow.push(store,join(product,'dist'),join(product,'node_modules'),join(product,'package.json'),config.projects['commerce-demo'].repository);
  }
  // Restrict data reads, not execution or loopback tests. Exceptions are explicit, no parent traversal grants.
  const hidden=[join(parent,'implementation-plan'),join(parent,'commerce-demo'),join(parent,'relate-codex-demo-build-brief.md'),join(parent,'.env'),...['src','docs','dashboard','tests','var','dist','node_modules'].map(p=>join(product,p))];
  const cliState=join(homedir(),'.codex');
  const stateAllow=['packages/standalone'].map(p=>`(require-not (subpath ${JSON.stringify(join(cliState,p))}))`).join(' ');
  const profile=`(version 1)\n(allow default)\n(deny file-read-data (require-all (subpath ${JSON.stringify(cliState)}) ${stateAllow}))\n${hidden.map(p=>`(deny file-read-data (require-all (subpath ${JSON.stringify(p)}) ${allow.map(a=>`(require-not (subpath ${JSON.stringify(a)}))`).join(' ')}))`).join('\n')}\n(deny file-write* (require-all (subpath ${JSON.stringify(parent)}) (require-not (subpath ${JSON.stringify(workspace)})) ${store?`(require-not (subpath ${JSON.stringify(store)}))`: ''}))\n(deny network-outbound (remote tcp "*:4310") (remote tcp "*:4317"))\n`;
  writeFileSync(join(out,'isolation.sb'),profile,{flag:'wx'});
  conditions[condition]={...exported,output:out,revision:git(workspace,['rev-parse','HEAD']),git_tree:tree,store};
 }
 if(conditions['no-memory'].git_tree!==conditions['with-memory'].git_tree||conditions['no-memory'].revision!==conditions['with-memory'].revision)throw new Error('Condition starts differ');
 const setup={schema_version:1,root,frozen,config,conditions,model:'gpt-5.6-luna',reasoning_effort:'medium',timeout_ms:900000,common_task:commonTask,order:['no-memory','with-memory'],pairs:1,rationale:'Predeclared minimum demonstration; two bounded coding runs plus independent tests. Five pairs deferred to avoid treating this single demonstration as a statistical benchmark.',created_at:new Date().toISOString()};
 save(join(root,'setup.json'),setup);return setup;
}
export function runCondition(path:string,condition:string){
 const s=read(resolve(path)),c=s.conditions[condition];if(!c)throw new Error('Unknown condition');
 if(hash(manifest(s.frozen))!==read(join(s.root,'frozen-manifest.json')).sha256)throw new Error('Frozen memory changed');
 const revision=git(c.destination,['rev-parse','HEAD']);if(revision!==c.revision||git(c.destination,['status','--porcelain']))throw new Error('Condition must start clean');
 const out=c.output,profile=join(out,'isolation.sb');
 // Check the inherited OS restriction before spending provider budget.
 const probe=spawnSync('/usr/bin/sandbox-exec',['-f',profile,process.execPath,'-e',`const fs=require('fs'); let denied=0;for(const p of ${JSON.stringify([join(parent,'implementation-plan/MASTER-IMPLEMENTATION.md'),join(parent,'implementation-plan/evidence/part-07/final-store/operations'),join(homedir(),'.codex/state_5.sqlite'),join(homedir(),'.codex/thread_history_1.sqlite'),join(homedir(),'.codex/sessions')])}){try{if(fs.statSync(p).isDirectory())fs.readdirSync(p);else fs.readFileSync(p);process.exit(2)}catch(e){if(e.code==='EPERM'||e.code==='EACCES')denied++;else process.exit(3)}};fs.readFileSync(${JSON.stringify(join(c.destination,'README.md'))});console.log(JSON.stringify({denied,own_read:true}));`],{encoding:'utf8',cwd:c.destination});
 save(join(out,`isolation-probe-${Date.now()}.json`),{status:probe.status,stdout:probe.stdout,stderr:probe.stderr});if(probe.status!==0)throw new Error('Isolation probe failed');
 let prompt=s.common_task;
 const args=['exec','--ephemeral','--ignore-user-config','--ignore-rules','--skip-git-repo-check','--sandbox','danger-full-access','--json','--cd',c.destination,'--model',s.model,'-c',`model_reasoning_effort=${JSON.stringify(s.reasoning_effort)}`];
 if(condition==='with-memory'){
  prompt+=`Before ANY edit or command writing files, inspect local source then call tracemind.get_relevant_experience with project_id="commerce-demo", repository_revision="${s.conditions['with-memory'].revision}", request_id="${s.root.split('/').at(-1)}-memory", task accurately describing the task and context_hints as an array of strings describing the inspected workflow. Then call explain_learning on a returned validated learning. Stop if none is returned. Discover this feature's own policy rather than assuming the lesson determines it. `;
  // Compatibility repository contains the accepted order correction and the requested initial revision.
  git(s.config.projects['commerce-demo'].repository,['fetch',c.destination,c.revision]);
  for(const [k,v] of Object.entries({command:process.execPath,args:[join(product,'dist/src/server.js')],'env.TRACEMIND_STORE':c.store,'env.TRACEMIND_PROJECTS':JSON.stringify(s.config.projects),'tools.get_relevant_experience.approval_mode':'auto','tools.explain_learning.approval_mode':'auto'}))args.push('-c',`mcp_servers.tracemind.${k}=${JSON.stringify(v)}`);
 }else prompt+='No experience memory is available in this condition. Complete the task using this workspace. ';
 args.push(prompt);
 save(join(out,'command.json'),{command:'codex',args,profile,workspace:c.destination,model:s.model,timeout_ms:s.timeout_ms});
 const taskCliState=mkdtempSync('/private/tmp/tracemind-cli-');
 cpSync(join(homedir(),'.codex/auth.json'),join(taskCliState,'auth.json'));chmodSync(join(taskCliState,'auth.json'),0o600);
 save(join(out,'cli-state-isolation.json'),{initial_files:readdirSync(taskCliState),fresh_directory:true,historical_state_copied:false,scope:'Per-child CODEX_HOME; original shell/user configuration unchanged; private authentication copy outside evidence, removed after CLI exits'});
 const stdout=openSync(join(out,'session.jsonl'),'wx',0o600),stderr=openSync(join(out,'session.stderr'),'wx',0o600),started=Date.now();
 const result=spawnSync('/usr/bin/sandbox-exec',['-f',profile,'codex',...args],{cwd:c.destination,env:{...process.env,CODEX_HOME:taskCliState},stdio:['ignore',stdout,stderr],timeout:s.timeout_ms});closeSync(stdout);closeSync(stderr);
 rmSync(taskCliState,{recursive:true,force:true});
 save(join(out,'exit.json'),{status:result.status,signal:result.signal,error:result.error?.message??null,started_at:new Date(started).toISOString(),elapsed_ms:Date.now()-started,frozen_unchanged:hash(manifest(s.frozen))===read(join(s.root,'frozen-manifest.json')).sha256});
 console.log(JSON.stringify({condition,status:result.status,output:out}));
}
const [command,arg,condition]=process.argv.slice(2);
if(process.argv[1]===fileURLToPath(import.meta.url)){
 if(command==='prepare'&&arg){mkdirSync(join(product,'var/evaluations'),{recursive:true});console.log(JSON.stringify(prepareEvaluation(arg),null,2));}
 else if(command==='run'&&arg&&condition)runCondition(arg,condition);
 else if(command==='checkpoint'&&arg){const s=read(arg),store=new IngestionService(s.config),g=store.snapshot();console.log(JSON.stringify({nodes:g.nodes.length,edges:g.edges.length,graph_hash:hash(g),operations:store.operations().length}));}
 else throw new Error('Usage: evaluation prepare <unique-name> | run <setup.json> <no-memory|with-memory> | checkpoint <reconstruction.json>');
}
