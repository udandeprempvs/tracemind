# TraceMind operator runbook

The two local repositories are `/Users/premudande/work/relate/commerce-demo` (synthetic API/SQLite/workers/runner) and `/Users/premudande/work/relate/experiential-memory-mcp` (five-tool MCP, native Relate, dashboard, evaluation). No remote repository has been created. The canonical commerce checkout deliberately stays at the clean transfer baseline; use `reference-complete` for the finished subscription behavior.

## Install and check

Use tested Node 22.22.0, npm 10.9.4, Codex CLI 0.148.0. Dependency versions are pinned in both lockfiles: Relate 1.5.0, MCP SDK 1.32.2, TypeScript 7.0.2, React 19.3.1 and Vite 8.4.2. Run `npm ci` and `npm test` in each repository; in memory also run `npm run build:dashboard`. Integration checks bind loopback and need permission when the host sandbox restricts listening. Configure an ignored root `.env` from the memory `.env.example`; never place a key in source, prompts or evidence. The provider supports `OPENAI_API_KEY` or the root `openai_key` alias; the tested analysis default is `gpt-4.1-mini`. The CLI uses its own signed-in account. No credential is included in this delivery.

The reproducible new-operator route is [the complete two-session procedure](demo-rehearsal.md), starting with:

```sh
# From experiential-memory-mcp
npm run rehearsal -- prepare operator-new-run
```

Follow the ordered dependency installation, local Git initialization, seed, actual CLI order task, fresh independent test, disclosed seeded fallback, explicit import, live analysis, candidate/validated learning, restart, fresh transfer retrieval/explanation, test/import and dashboard steps there. `npm run seed` resets only the selected synthetic database. Reset always means preparing a new unique run, never erasing accepted evidence. Native Relate stores and commerce SQLite files remain separate. One writer owns each Relate store.

For a completed API fixture without the coding sessions:

```sh
npm run prepare:commerce -- reference-complete operator-complete
# cd to the emitted absolute destination
npm ci
npm run seed
npm test
npm run validate -- domain
npm start
```

The validation runner needs that export's own initial Git commit as described in [snapshot setup](commerce-snapshots.md). The API listens on `127.0.0.1:3100`; select a new `COMMERCE_DB` for isolated runs. The complete fixture's suite covers cancellation timestamps, idempotency, queued/claimed suppression, active flows and existing order regressions.

## MCP and real evidence

[Session ingestion](session-ingestion.md) documents the tested Codex MCP configuration, exact path scope, completed JSONL selection, redaction and identity rules. [Analysis/learning](analysis-learning.md) documents provider configuration and operator-installed trusted runner policies. [Retrieval/transfer](retrieval-transfer.md) documents compatibility, abstention and evidence paths. The server is `node /absolute/path/experiential-memory-mcp/dist/src/server.js` with explicit `TRACEMIND_STORE`, `TRACEMIND_PROJECTS` and, for promotion, `TRACEMIND_RUNNER_POLICIES` JSON environment values. `npm start` starts MCP on stdio. The exact public tools are ingestion, analysis, learning recording, relevant-experience retrieval and explanation.

The [accepted five-call walkthrough](../../implementation-plan/evidence/part-07/attempt-01/five-tool-walkthrough.json) contains actual local payloads/responses. Follow its original provenance; do not replay mutation payloads against immutable evidence. Use a new store/config for another demo. [Part 7 rehearsal evidence](../../implementation-plan/evidence/part-07/REHEARSAL.md) links actual logs, trusted before/after reports, identity mapping, provider attempts and restart proof. Its seeded failure is disclosed operator replay because the live order task succeeded immediately. It is never presented as an observed agent mistake. Imports are explicit, not automatic background capture. CLI JSON lacks the original objective and reliable event timestamps/private reasoning; operator input is labeled separately.

## Dashboard, comparison and troubleshooting

`npm run dashboard:demo` serves a working copy of accepted Part 5 data at [the local dashboard](http://127.0.0.1:4310). For the full Part 7 rehearsal dataset and its exact startup command use [its accepted checkpoint record](../../implementation-plan/evidence/part-07/REHEARSAL.md#exact-accepted-checkpoint-startup). Check port/store ownership first. A dashboard process is a store owner; stop it before another writer opens that same copy. For simultaneous MCP and HTTP, set `TRACEMIND_HTTP_PORT` on the single MCP process. Refresh manually after imports; evidence views read shared service data.

Run a controlled pair with [evaluation instructions](evaluation.md). Consult [the final acceptance matrix](../../implementation-plan/evidence/part-08/ACCEPTANCE-MATRIX.md) and [comparison results](../../implementation-plan/evidence/part-08/COMPARISON.md) for actual status, metrics and independent reports.

If a port is occupied, stop only the identified process or choose another port. If a store is locked, stop its owner rather than deleting files. After interrupted import, restart the same config and replay the same request ID/payload. Changed payloads require new IDs. Missing evidence and compatibility abstention require real path/source correction and revalidation. Keep provider/network/sandbox failures distinct from domain failures; preserve them and rerun only the affected check with permission. Never replace live analysis with a mock or edit validation report identities. The full [recovery procedure](demo-rehearsal.md#failure-recovery) covers these cases.

Claims are limited to this synthetic fixture. One comparison does not establish consistent improvement, advice causality, new business policy, or safety of external payment concurrency.
