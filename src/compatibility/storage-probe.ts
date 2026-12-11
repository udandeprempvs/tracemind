import { mkdtempSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';
mkdirSync('var/probes', { recursive: true });
const directory = mkdtempSync(resolve('var/probes/storage-'));
const path = resolve(directory, 'memory.rl');
const nonce = randomUUID();
const outputs = ['write', 'read'].map(mode => {
  const result = spawnSync(process.execPath, [fileURLToPath(new URL('./storage-worker.js', import.meta.url)), mode, path, nonce], { encoding: 'utf8', timeout: 20_000 });
  assert.equal(result.status, 0, result.stderr);
  return JSON.parse(result.stdout) as {pid: number};
});
assert.notEqual(outputs[0]?.pid, outputs[1]?.pid);
console.log(JSON.stringify({ status: 'pass', path, processes: outputs }));
