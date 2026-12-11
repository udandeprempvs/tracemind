import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, symlinkSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { permittedFile } from '../src/security/permitted-path.js';
test('canonical containment denies siblings, traversal and symlink escape', () => {
 const root = mkdtempSync(join(tmpdir(), 'permitted-'));
 const inside = join(root, 'allowed'); mkdirSync(inside);
 const file = join(inside, 'log'); writeFileSync(file, '{}');
 const outside = join(root, 'secret'); writeFileSync(outside, 'secret');
 symlinkSync(outside, join(inside, 'link'));
 assert.equal(permittedFile(file, [inside]), realpathSync(file));
 for (const path of [outside, join(inside, '../secret'), join(inside, 'link'), inside]) assert.throws(() => permittedFile(path, [inside]));
});
