import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { permittedFile } from '../security/permitted-path.js';
const path = process.env.TRACEMIND_LOG_PATH;
const roots = process.env.TRACEMIND_ALLOWED_LOG_ROOTS?.split(';').filter(Boolean);
if (!path || !roots?.length) throw new Error('Set TRACEMIND_LOG_PATH and TRACEMIND_ALLOWED_LOG_ROOTS explicitly');
const data = readFileSync(permittedFile(path, roots));
if (data.byteLength > 16_000_000) throw new Error('Probe log exceeds 16 MB');
const types: Record<string, number> = {};
const itemTypes: Record<string, number> = {};
let rejected = 0;
let total = 0;
for (const line of data.toString('utf8').split('\n').filter(Boolean)) {
  total++;
  try {
    const event: unknown = JSON.parse(line);
    if (!event || typeof event !== 'object' || !('type' in event) || typeof event.type !== 'string') { rejected++; continue; }
    types[event.type] = (types[event.type] ?? 0) + 1;
    const item = 'item' in event ? event.item : undefined;
    if (item && typeof item === 'object' && 'type' in item && typeof item.type === 'string') itemTypes[item.type] = (itemTypes[item.type] ?? 0) + 1;
  } catch { rejected++; }
}
// Structural information only: never echo messages/tool inputs or raw identifiers.
console.log(JSON.stringify({ sha256: createHash('sha256').update(data).digest('hex'), total, rejected, eventTypes: types, itemTypes, coverage: { source: 'explicit JSONL', ordering: 'file order only', privateReasoning: 'not asserted', timestamps: 'not inferred', objective: 'must link task prompt separately' } }));
if (rejected || !total) process.exitCode = 1;
