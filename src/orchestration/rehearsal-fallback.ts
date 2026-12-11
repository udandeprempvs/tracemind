import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const setup=JSON.parse(readFileSync(resolve(process.argv[2]??''),'utf8'));
const product=fileURLToPath(new URL('../../../',import.meta.url));
const name=`fallback-${Date.now()}`;
const prepared=JSON.parse(execFileSync(process.execPath,[join(product,'dist/src/orchestration/prepare-commerce.js'),'seeded-order-failure',name],{encoding:'utf8'}));
const cwd=prepared.destination;
function command(args:string[]) {return execFileSync(args[0]!,args.slice(1),{cwd,encoding:'utf8'});}
command(['npm','ci','--offline']);command(['git','init']);command(['git','add','.']);
const commit=(message:string)=>command(['git','-c','user.name=TraceMind local','-c','user.email=local@example.invalid','commit','-m',message]);
commit('Record disclosed seeded failure');
function validate(label:string,expected:number) {
 const r=spawnSync('npm',['run','validate','--','order'],{cwd,encoding:'utf8'});
 writeFileSync(join(setup.run,'evidence',`${name}-${label}.stdout`),r.stdout+r.stderr,{flag:'wx'});
 if(r.status!==expected)throw new Error('Unexpected runner status; inspect raw output');
 const line=r.stdout.split('\n').find(s=>s.startsWith('{"report"'));if(!line)throw new Error('Runner report missing');
 const report=JSON.parse(readFileSync(JSON.parse(line).report,'utf8'));
 if(report.results.filter((r:any)=>r.status==='fail').length!==(expected?2:0))throw new Error('Unexpected failures; environment failures cannot substitute for seeded regressions');
 const path=join(setup.run,'evidence',`${name}-${label}.json`);writeFileSync(path,JSON.stringify(report,null,2),{flag:'wx'});return path;
}
const before=validate('before',1);
const patch=execFileSync('git',['show','transfer-start-v2:src/jobs/delivery.ts'],{cwd:resolve(product,'../commerce-demo'),encoding:'utf8'});
writeFileSync(join(cwd,'src/jobs/delivery.ts'),patch);command(['git','add','src/jobs/delivery.ts']);commit('Disclosed operator replay of execution-time worker correction');
const after=validate('after',0);
command(['git','fetch',resolve(product,'../commerce-demo'),'transfer-start-v2']);
const active={...setup,config:{...setup.config,projects:{'commerce-demo':{repository:cwd,allowed_roots:[setup.run]}}}};
writeFileSync(join(setup.run,'active-setup.json'),JSON.stringify(active,null,2),{flag:'wx'});
writeFileSync(join(setup.run,'evidence','fallback-latest.json'),JSON.stringify({before,after,repository:cwd,disclosure:'Deterministic seeded failure and operator replay, not an agent mistake',provenance:prepared},null,2));
console.log(JSON.stringify({before,after}));
