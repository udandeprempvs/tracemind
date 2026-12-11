# Commerce preparation and validation

Commerce source is a separate local Git repository at `../../commerce-demo`. Snapshot preparation exports an immutable tagged tree into a **new** directory beneath this repository's `var/task-workspaces`; it never resets or overwrites an active workspace and exports no `.git` history.

```sh
npm run prepare:commerce -- order-start session-one
npm run prepare:commerce -- seeded-order-failure disclosed-fallback
npm run prepare:commerce -- transfer-start session-two
npm run prepare:commerce -- reference-complete completed-reference
# Each command prints destination and provenance. In the generated destination:
npm ci
npm run seed
npm start
# For validation, initialize this export as its own local Git repository first:
git init
git add .
git -c user.name="TraceMind local" -c user.email="local@example.invalid" commit -m "Record exported source snapshot"
npm run validate -- domain
```

Do not give a transfer coding session this orchestration documentation, the full plan, prior transcripts, frozen lessons except through intended memory retrieval, or access to reference workspaces. Clean task exports contain no memory recommendation, reference patch, completed subscription cancellation, or Git history. Their own order behavior and tests remain inspectable application code. The separate reference-complete export includes the completed subscription feature and must stay outside task starting workspaces.

| Mode | Immutable local tag | Meaning |
| --- | --- | --- |
| order-start | order-start-v2 | Cancellation endpoint returns 501; active workflows work |
| seeded-order-failure | seeded-order-failure-v2 | State/timestamp/idempotency work; queued and claimed notification regressions fail |
| transfer-start | transfer-start-v2 | Corrected orders; subscription cancellation returns 501 |
| reference-complete | reference-complete-v2 | Both cancellation features; 11 domain checks pass at source revision `28ca09d` |

Earlier unversioned tags remain preserved as historical attempts; use the v2 tags above. An initial persistence assertion compared a SQLite null-prototype row to an HTTP object and failed independently of business values. The v2 snapshots share the corrected assertion. Historical reports were retained in `commerce-demo/var/validation` and do not count as accepted evidence.

The actual before/after reports are copied to `../../implementation-plan/evidence/part-02`. Failing revision `79fdd47` has 6 passing checks and the two intended order-worker failures; repaired `9777b15` has 8 passing checks. Tests, runner, and baseline are identical between these two revisions; only the delivery worker changes. This is disclosed deterministic seeded failure evidence, not a claim that a Codex agent made the mistake.

`npm run validate -- <baseline|order|domain>` accepts only fixed command identities, builds the TypeScript code, executes actual tests and saves a unique JSON report with command/test identities, environment, exit status, revision, and before/after source hashes. The hash covers regular source files including untracked files, excluding build output, dependencies, runtime data, Git metadata, local environment and OS metadata. Reports are applicable to that source hash only; they are evidence, not cryptographic attestations against a hostile local operator. Arbitrary shell strings are never accepted. A failing command writes a failing report and exits nonzero. Runtime evidence is never overwritten. Part 4 must resolve reports through trusted configured paths and compare hashes/command identities before promotion.

Archive exports have no Git history. Their sidecar provenance pins the source tag/commit, and source hashes identify the exported bytes. Before generating revision-bound reports, initialize and commit the export locally as above (outside a coding session, complete intended retrieval first). Otherwise Git may discover an unrelated parent repository under `var/task-workspaces`, and its HEAD is not the task revision. The accepted Part 5 coding workspace has its own real baseline/final Git commits; its runner reports bind final commit `28ca09d` and tree `4910d1a799a04c6353a9f541b7661f6a87f6ad6b40bc239b6ba9730c6ad4420e`. No report revisions are substituted.
