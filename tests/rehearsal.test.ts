import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { verifiedIdentity, prepareRehearsal } from '../src/orchestration/rehearsal.js';
test('rehearsal identity verifies one completed actual-format thread and explicit audit session attachment',()=>{
 const log='{"type":"thread.started","thread_id":"thread-one"}\n{"type":"turn.completed","usage":{"input_tokens":5}}\n';
 assert.equal(verifiedIdentity(log).memory_session_id,'thread-one');
 const mapped=verifiedIdentity(log,'retrieval-audit');assert.equal(mapped.cli_thread_id,'thread-one');assert.equal(mapped.memory_session_id,'retrieval-audit');assert.equal(mapped.log_sha256,verifiedIdentity(log).log_sha256);
 assert.throws(()=>verifiedIdentity(log+'{"type":"thread.started","thread_id":"other"}'));
 assert.throws(()=>verifiedIdentity('{"type":"thread.started","thread_id":"thread-one"}'));
 assert.throws(()=>verifiedIdentity(log+'not json'));
 assert.throws(()=>verifiedIdentity(log+'{"type":"turn.failed"}'));
 assert.throws(()=>verifiedIdentity(log+'{"type":"turn.started"}'));
 assert.throws(()=>verifiedIdentity('{"type":"turn.completed"}','audit'));
});
test('preparation rejects unsafe names, existing runs, prototype modes and dangling evidence links without resetting anything',()=>{
 for(const name of ['../escape','/tmp/reset','','x/y','a'.repeat(41)] )assert.throws(()=>prepareRehearsal(name));
 const script=fileURLToPath(new URL('../src/orchestration/prepare-commerce.js',import.meta.url));
 const invalid=spawnSync(process.execPath,[script,'toString','invalid-mode'],{encoding:'utf8'});assert.notEqual(invalid.status,0);assert.match(invalid.stderr,/Usage/);
 const name=`safety-${Date.now()}`,created=prepareRehearsal(name);
 const setup=readFileSync(join(created.run,'setup.json'),'utf8');assert.throws(()=>prepareRehearsal(name));assert.equal(readFileSync(join(created.run,'setup.json'),'utf8'),setup);
 // The dangling archive path must be rejected before git can follow the symlink.
 const target=join(mkdtempSync(join(tmpdir(),'rehearsal-link-')),'must-not-create');
 const workspaceRoot=fileURLToPath(new URL('../../var/task-workspaces/',import.meta.url));
 const linked=`link-${Date.now()}`;symlinkSync(target,join(workspaceRoot,linked+'.tar'));
 const result=spawnSync(process.execPath,[script,'order-start',linked],{encoding:'utf8'});assert.notEqual(result.status,0);assert.match(result.stderr,/existing destination/);
});
