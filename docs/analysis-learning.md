# Analysis and learning (Part 4)

The shared `LearningService` powers `analyze_session` and `record_learning`. The public MCP server now has three implemented tools; retrieval/explanation belong to Part 5. Start with `npm run build`, explicit `TRACEMIND_STORE` / `TRACEMIND_PROJECTS` (see session-ingestion.md), and `node --env-file-if-exists=../.env dist/src/server.js`. Credentials use `OPENAI_API_KEY` or the existing `openai_key` alias; `OPENAI_MODEL` defaults to `gpt-4.1-mini`.

Analysis seeds bounded graph queries from explicit source references and up to eight focus terms before fallback coverage. Each focus/source query returns at most eight nodes; fallback returns at most four per fixed execution type. At most 64 seeds expand one real directed graph hop: each prioritized seed queries at most eight outgoing and eight incoming relationships, capped at 80 retained relationships overall. Exact line references outrank concrete file/resource focus terms, which outrank broad text matches. Their real neighbors inherit relevance priority before fallback coverage, through both query and prompt budgets. At most 40 nodes / 20 KB of node data and 5 KB of relationship data are submitted, with a total prompt limit of 30 KB. Selected relationships retain direction, provenance, origin and inference uncertainty. Before the provider call deterministic checks resolve each selected source and relationship endpoint against the ontology, summarize actual dependency paths, and flag inconsistent report snapshots. Truncation is reported conservatively when query or provider limits may omit evidence. It calls the configured structured-output provider once, with a 20 second HTTP deadline / 25 second service deadline and no automatic retry. The provider JSON schema dynamically restricts citation IDs to submitted allowed DERIVED_FROM endpoints. Output is independently parsed, size limited and citations are checked again at runtime. Evidence is untrusted input. Provider claims are persisted as hypotheses with uncertainty at least 0.3, even if the provider claims causal certainty. Deterministic checks separately identify report revisions/exit codes. Imported reports are not automatically certified. References supplied in `supporting_evidence` must resolve to immutable evidence in the same project, never arbitrary file reads. Provider errors have stable codes and do not echo response bodies or credentials.

`record_learning` takes a finding ID, lesson, recommended_actions, applicability, scope, nonempty limitations and request_id. Optional correction_evidence is `{before_revision, after_revision, action_id}`; the Action must be in the finding's session and identify both exact revisions in its data. Optional validation_evidence is a list of imported immutable source refs, not file paths. Caller booleans/unknown fields are rejected. A changed lesson must be reanalyzed; promotion only accepts the analyzed candidate text.

## Runner trust boundary

The service never runs arbitrary caller commands. Set `TRACEMIND_RUNNER_POLICIES` to an operator-installed JSON array of policies:

```json
[{
  "project_id": "commerce-demo",
  "runner": "commerce-demo/fixed-runner/v1",
  "command_id": "order",
  "command": ["/absolute/node", "--test", "--test-name-pattern=^(baseline|order):", "--test-reporter=./dist/src/validation/reporter.js", "dist/tests/domain.test.js"],
  "repository": "/absolute/commerce-demo",
  "trusted_report_hashes": ["canonical SHA256 of independently executed report JSON"],
  "regression_ids": ["exact required regression identity"],
  "unaffected_ids": ["exact required unaffected check identity"]
}]
```

Hashes use `hash` from ingestion/contracts.ts (canonical sorted JSON), not the raw file-byte hash. Only an operator who has verified actual fixed-runner execution should attest a report. The Part 4 demo pins the independently accepted Part 2 reports; it does not attest new caller reports or infer that a matching runner-name string proves execution. `implementation-plan/evidence/part-04/attempt-01/setup.json` contains the actual policy, code paths and allowed evidence roots. This is local attestation, not a cryptographic runner-signature infrastructure.

Promotion requires both complete trusted reports, exact command/repository identity, unchanged within-run revision/tree, successful build/environment metadata, distinct faulty/corrected revisions AND tree hashes, the same required regression failing before and passing after, unaffected checks passing before, all checks passing afterward, and a finding grounded in both source reports. Wrong or incomplete evidence cannot promote. `RESOLVES` is written only upon successful promotion and references the ingested Validation node. It confirms the tested repair behavior, not a general causal theory.

With no validation a lesson remains `candidate`; partial evidence yields `under_validation`; a valid pair permits `validated`. Trusted failing evidence other than the explicitly designated faulty baseline rejects a lesson. `transition: reject` or `stale` suppresses eligibility; `supersede` also needs a distinct validated same-project replacement in `supersedes`. Every update creates an immutable version, preserving evaluations and contradictions. `history(learning_id)` returns ascending versions; only the last version's `advice_eligible` governs future retrieval. Old validated nodes are historical evidence. A suppressed lesson requires a new complete evaluation to regain validation. These transitions do not yet automatically inspect current repository changes (Part 5).

Operations journal to `operations/` before transactional Relate projection, replay on startup and retry, and deduplicate by project/tool/request key. Reusing a key with changed input yields IDEMPOTENCY_CONFLICT. Keep one writer per store. Credentials are redacted before provider submission and durable operation/evidence storage. The journal is a recovery source; Relate is the persistent graph queried by services.

## Verified local live flow

From the memory repository:

```
npm test
node --env-file-if-exists=../.env dist/src/learning/demo.js
```

The demo uses `var/part4-live-01`, imports the actual compatibility-probe log plus separately labeled Part 2 reports, adds an imported operator Git revision comparison (not a fabricated Codex trace), calls the live provider, then stores a candidate and a validated version. It preserves the generic advice to investigate asynchronous dependencies and explicitly limits it to the tested order fixture. Its existing request IDs replay cached results; use a new isolated store and evidence destination for a new live experiment, e.g. `TRACEMIND_STORE=/absolute/new-store node --env-file-if-exists=../.env dist/src/learning/demo.js /absolute/new-evidence-directory`.

Live outputs and deterministic test results are separate. No commerce coding-session capture or subscription correctness is claimed. The provider integration follows the [OpenAI structured output contract](https://developers.openai.com/api/docs/guides/structured-outputs); graph persistence uses the pinned [Relate 1.5 interface](https://relatedb.ai/docs/).

Attempt 01 independent testing found the original node-only analysis omitted focused artifacts and relationships. This was repaired with focus/evidence graph seeds, real neighborhood traversal and deterministic graph provenance checks; the 30-artifact regression exercises a later worker and its inferred dependency. Original failed reports/evidence are retained. A new live flow and fresh-context retest use separate attempt-02 destinations.

The repaired implementation was live-exercised separately with `TRACEMIND_STORE=/Users/premudande/work/relate/experiential-memory-mcp/var/part4-live-02` and evidence destination `/Users/premudande/work/relate/implementation-plan/evidence/part-04/attempt-02`. It persisted a report-backed validated version 2. The attempt-01 stores and reports remain historical, including the independent failed graph-selection gate.

Attempt 02 independently found graph priority could be lost before LIMIT 80 or at the relationship byte budget, and exact line refs were normalized too broadly. The next repair expands prioritized seeds individually, retains exact evidence line IDs and ranks concrete resource matches above generic focus words through every budget. The repository regression now uses 120 artifacts and exercises natural focus, exact resource focus and evidence-only lookup; four copied independent reproductions also pass under `implementation-plan/evidence/part-04/repair-03/`. Fresh-context acceptance remains the completion gate.
