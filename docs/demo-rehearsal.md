# Two-session rehearsal

Use Node 22.22.0 and the installed Codex CLI (tested 0.148.0). Start in `/Users/premudande/work/relate/experiential-memory-mcp`. Root `.env` supplies `OPENAI_API_KEY` or `openai_key`; optional `OPENAI_MODEL` defaults to `gpt-4.1-mini`. Never copy credentials into evidence. Run `npm ci`, `npm run build`, and `npm run build:dashboard` first. Both local repositories and the four v2 snapshot tags must exist. No remote repository is created.

## Preparation and reset

```
npm run rehearsal -- prepare my-new-run
```

Use a unique name (up to 40 letters/digits/hyphens/underscores). This creates `var/rehearsals/my-new-run/setup.json`, empty `empty-store/`, evidence directory, and four history-free exports in `var/task-workspaces/`. Existing runs, destination/sidecar files, traversal names and symlinks are refused. Reset means preparing **another new run**; there is no deletion/reset operation. A partial preparation is retained; choose a new name after fixing the cause. Never reset an active coding workspace or accepted evidence store.

For each exported destination, install dependencies and record its own initial revision **before starting the coding sessions**:

```
npm ci --offline
npm run seed
git init
git add .
git -c user.name="TraceMind local" -c user.email=local@example.invalid commit -m "Record clean export"
```

Seed resets only that export's synthetic database. Use a new `COMMERCE_DB` for additional isolated experiments. Reference-complete and seeded fallback stay outside task workspaces. Task agents must inspect only their own export and, in Session 2, the intended MCP tools. No transcript or answer patch is copied into transfer-start. This is a controlled demonstration, not a filesystem security boundary.

## Session 1 and disclosed fallback

```
node dist/src/orchestration/rehearsal-codex.js var/rehearsals/my-new-run/setup.json order
```

The wrapper runs a real fresh `codex exec --json` in order-start and preserves unique command, JSONL, stderr and exit files. Signed-in CLI state/network need host access. Nested workspace-write may block loopback tests or Git metadata; do not count those failures as business regressions. Run outer validation with loopback access, after recording the actual source revision:

```
# In the order-start destination:
git add src tests
git -c user.name="TraceMind local" -c user.email=local@example.invalid commit -m "Live order implementation"
npm test
npm run validate -- order
```

Run a fresh-context independent coding tester against this exact snapshot; retain its report. If a live domain mistake occurs, retain and repair it. Never induce a mistake. When Session 1 succeeds, disclose and run the deterministic fallback:

```
# Back in experiential-memory-mcp:
node dist/src/orchestration/rehearsal-fallback.js var/rehearsals/my-new-run/setup.json
```

This creates another fresh seeded export, installs cached dependencies, commits the baseline, runs the fixed order runner (must produce exactly two domain failures), copies the accepted order worker correction, commits it and reruns (all eight pass). Environment failures cannot satisfy this check. Its `fallback-latest.json` explicitly labels the operator replay; it is not an agent error. Raw outputs remain unique. `active-setup.json` uses this isolated corrected repository for compatibility checking; it fetches the local canonical transfer-start commit so byte comparisons can resolve both real revisions. No report revision is rewritten. The original setup and accepted stores are preserved. Use the active setup from here onward.

## Import, live analysis and learning

```
node dist/src/orchestration/rehearsal-memory.js var/rehearsals/my-new-run/active-setup.json learn
node --env-file-if-exists=../.env dist/src/orchestration/rehearsal-promote.js var/rehearsals/my-new-run/active-setup.json 01
```

`learn` imports the selected actual order CLI log plus separate fallback reports, attaches the operator-retained task input and exact correction comparison, then closes the MCP process. `promote` starts another process, calls live `analyze_session`, stores a candidate, then calls `record_learning` with trusted runner policy and immutable report references. It must return `validated`; it never accepts caller certification. Provider findings must cite both reports. If the first analysis splits them, retain the failed attempt and rerun `promote` with a new attempt ID (`02`, etc.). Nothing is promoted on insufficient evidence. Exact five-tool payloads/responses are stored in unique `evidence/tool-calls-*.jsonl` files.

All imports are explicit, completed-log imports. Select only a successful wrapper's `order-latest.json` / `transfer-latest.json`; do not concatenate resumed logs. Verify identity directly:

```
node dist/src/orchestration/rehearsal.js identity /absolute/path/to/selected.jsonl
node dist/src/orchestration/rehearsal.js identity /absolute/path/to/transfer.jsonl retrieval-RETURNED_AUDIT_ID
```

The selector rejects malformed, incomplete or multi-thread logs, records SHA-256 and maps CLI thread to memory session. Session 1 uses its CLI thread ID; Session 2 attaches the actual thread to the retrieval audit session returned by the tool. CLI JSON does not capture the original objective or reliable timestamps/private reasoning. The assigned Session 1 task is separately labeled imported operator input. Shell edits require inspection of command records; `file_change` ordering alone cannot prove their absence.

## Restart and fresh Session 2

With all MCP processes stopped:

```
node dist/src/orchestration/rehearsal-memory.js var/rehearsals/my-new-run/active-setup.json checkpoint > var/rehearsals/my-new-run/evidence/pre-transfer-checkpoint.json
node dist/src/orchestration/rehearsal-memory.js var/rehearsals/my-new-run/active-setup.json checkpoint var/rehearsals/my-new-run/evidence/pre-transfer-checkpoint.json
node dist/src/orchestration/rehearsal-codex.js var/rehearsals/my-new-run/active-setup.json transfer
```

The second checkpoint process must reproduce graph hash/counts and operation count. Fresh Session 2 receives only its own task and tool configuration. It must inspect its own policy/dependencies, call `get_relevant_experience` and `explain_learning`, and receive a validated lesson before editing. An abstention stops the coding task; never bypass it. After it finishes, commit only its source/tests in that transfer export, run `npm test` and `npm run validate -- domain` with loopback access, then copy the actual emitted report to `evidence/transfer-validation.json`. Do not alter report revision/repository/hash fields. Obtain a fresh independent coding tester report before declaring completion.

```
node dist/src/orchestration/rehearsal-memory.js var/rehearsals/my-new-run/active-setup.json finish
node dist/src/orchestration/rehearsal-memory.js var/rehearsals/my-new-run/active-setup.json checkpoint > var/rehearsals/my-new-run/evidence/final-checkpoint.json
node dist/src/orchestration/rehearsal-memory.js var/rehearsals/my-new-run/active-setup.json checkpoint var/rehearsals/my-new-run/evidence/final-checkpoint.json
```

`finish` verifies retrieval/explanation before the first explicit file change, records identities, imports the actual transfer trace and revision-bound report into its audit session, and records final explanation. Inspect shell command records as a separate ordering check. The read dashboard shows actual imports and versioned candidate/validated history. Advice retrieval is observed; whether advice caused the resulting implementation remains unknown.

## Dashboard and walkthrough

Stop all store writers first. Set `TRACEMIND_STORE` and `TRACEMIND_PROJECTS` from **active-setup.json** and `TRACEMIND_HTTP_PORT=4317`, then run `node dist/src/dashboard/main.js`. Open `http://127.0.0.1:4317`. Do not use `--demo`, which opens the older Part 5 dataset. Use Refresh, select the actual order session, inspect Learning history and report evidence, then Transfer for the new retrieval/checks. Operator replay labels are in the correction/finding/lesson limitations and evidence, rather than represented as an observed agent mistake. HTTP reads use shared services and do not write the graph.

For simultaneous capture and dashboard, use `TRACEMIND_HTTP_PORT` on the single MCP server; never start a second writer against the same store. Standalone dashboard is used only after coding/import processes exit. Keep recordings/screenshots outside task workspaces. The accepted rehearsal record links actual five-tool payloads, logs, identities, report hashes, restart proof and browser evidence.

## Failure recovery

- Interrupted import: stop the prior writer, restart with the same config, rerun the identical `ingest_session` payload/request ID. Journal replay is idempotent. A changed payload needs a new request ID; do not edit the journal or erase history.
- Missing evidence: correct the configured allowed path or attach a real new file with a new request ID. Immutable imported sources remain readable; do not manufacture a passing report. Inspect `missing_path` / missing-evidence messages. Never broaden imports to credential directories.
- Provider failure/timeout: preserve the structured error and trace, check the ignored environment/connection, retry the identical analysis ID if no operation committed. Use a new attempt ID for changed focus/evidence. Do not substitute mock findings for live acceptance. `under_validation` is not success.
- Stale state: stop every writer and prepare a unique new run for a clean rehearsal. For the same run, use checkpoint comparison before Session 2. Compatibility abstention requires inspecting/revalidating actual changed source; do not relabel revisions. Reusing a retrieval request ID replays its historical audit, so use a new ID for a new evaluation.
- Sandbox restriction: retain failed output, rerun the exact loopback/Git/provider operation with host permission. A listen/credential/network error is blocked integration, not a seeded domain failure.

This phase demonstrates transfer once. Controlled memory/no-memory comparisons and aggregate metrics belong to Part 8; it does not establish consistent improvement or external-payment concurrency safety.
