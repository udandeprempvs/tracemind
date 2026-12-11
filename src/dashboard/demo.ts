import { cpSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Config } from '../ingestion/service.js';

// Resolve from the compiled module, so neither cwd nor a sibling checkout matters.
export const packageRoot = fileURLToPath(new URL('../../../', import.meta.url));
export const bundledStore = resolve(packageRoot, 'demo/coding-story-store');

export function demoConfig(store = resolve(packageRoot, 'var/coding-story-demo')): Config {
  if (!existsSync(store)) cpSync(bundledStore, store, { recursive: true, errorOnExist: true, force: false });
  return { store, projects: { 'commerce-demo': { repository: packageRoot, allowed_roots: [] } } };
}
