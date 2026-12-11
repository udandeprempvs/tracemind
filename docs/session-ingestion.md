# Completed-session ingestion (Part 3)

Use Node 22.22.0, `npm ci`, `npm test`. Build with `npm run build`.
Only `ingest_session` is implemented on the product MCP server at this stage;
analysis and learning/retrieval tools arrive in Parts 4–5. Compatibility echo is
never registered on the product server. There is no live/background capture.

## Explicit project configuration

From the memory repository:

```sh
export TRACEMIND_STORE="$PWD/var/memory"
export TRACEMIND_PROJECTS='{"commerce-demo":{"repository":"/Users/premudande/work/relate/commerce-demo","allowed_roots":["/Users/premudande/work/relate/implementation-plan/evidence","/Users/premudande/work/relate/commerce-demo"]}}'
npm start
```

Configure a Codex stdio MCP entry using the absolute Node executable and
`/Users/premudande/work/relate/experiential-memory-mcp/dist/src/server.js`, with
these two environment variables. Do not allow an agent to choose its permitted
roots. The configured repository must match its canonical real path. Logs and
supporting files are checked against canonical roots, including symlink targets;
missing or denied files produce `DISALLOWED_SCOPE`. Inputs are bounded to 16 MB
per file/content and 32 supporting files. Stdout is MCP-only; no HTTP listener.
One process owns each `.rl` store; a second writer is refused by Relate.

## Actual selected import

Save the following as a local request JSON (paths are for the accepted workspace):

```json
{
  "project_id": "commerce-demo",
  "repository": "/Users/premudande/work/relate/commerce-demo",
  "request_id": "part3-real-log-01",
  "session_log": {
    "format": "codex-cli",
    "path": "/Users/premudande/work/relate/implementation-plan/evidence/part-01/codex-mcp-03.jsonl"
  },
  "supporting_evidence": [
    {"kind":"validation","path":"/Users/premudande/work/relate/implementation-plan/evidence/part-02/seeded-failure.json"},
    {"kind":"validation","path":"/Users/premudande/work/relate/implementation-plan/evidence/part-02/repaired-order.json"}
  ]
}
```

Call `ingest_session` with that object. Alternatively stop the MCP writer, then
`npm run ingest -- /absolute/request.json` calls the same service and exits.
`npm run ingest` without a request replays the existing store. No credentials or
network are needed for ingestion. To use configured secret-value redaction with
CLI/start, load your environment through Node's `--env-file-if-exists` options
or export the credentials. The application never loads credentials from a log.

The selected log is an actual echo-probe session, **not a commerce coding trace**.
The two commerce reports are separately imported evidence, never proof that this
probe session performed those changes. They retain their own repository,
revision/tree, runner identity, environment, results and timestamps. Ingestion
never promotes learning or certifies a report's authenticity/correctness. Part 4
must verify runner provenance and the relevant fail/pass regression before
promotion.

## Event and ontology contracts

`src/ingestion/contracts.ts` contains strict input, normalized-event, node, edge
and output contracts. A supplied log can instead be `{ "content":"...JSONL...",
"format":"normalized" }`; see [redacted example](fixtures/normalized-events.jsonl).
Every normalized event must match the requested project/session. Supply
`session_id` for logs without an identity. Source times are UTC or null when
unavailable; received time is recorded separately. Received time is excluded
from event conflict identity. Original supplied source references are labeled
claims inside event data; verified envelope references point to the redacted
imported evidence. Correlation IDs preserve tool item identity across phases.

The CLI adapter recognizes thread/turn events, agent messages, command, MCP,
web-search and file-change tool records. It preserves explicit tool inputs and
results without treating assistant text as observed truth. Unsupported kinds
are counted in coverage; reasoning is not extracted. CLI order is file order,
wall timestamps and task objective are not invented. Attach a `task` evidence
file to supply the invocation objective. No implicit source diff is inferred.
Explicit versioned artifacts need `resource` plus `revision` or `content_hash`;
their graph identity includes project, resource and version. Tool-reported file
changes without revision/content remain tool evidence rather than invented
versioned artifacts.

The graph enforces the brief's 13 types, exact directed allowlist, provenance,
and inference metadata. `execution` and `learning` are logical layer values;
Part 3 writes execution evidence only. Normalized input cannot write arbitrary
Finding/Learning nodes or invent labels. Missing event targets are retained as
pending references; wrong-type endpoints and invalid relationships are
quarantined before projection. `RESOLVES` requires a Validation reference.
Edges are scoped to the event's project/session. Every link evidence reference must resolve to current or previously stored
project evidence, including a valid line number when supplied. A normalized
link may cite its own supplied source_ref; the adapter maps that alias to its
verified source envelope. Fabricated references quarantine the source event.
Source references identify immutable redacted document versions, so appending
to a log preserves previous source copies without conflicting with unchanged
event identities. Consuming analysis must still assess whether the cited
content actually supports a claim.

## Durability, idempotency and attachment

The store contains `memory.rl`, `schema.json`, `journal/*.json`, `evidence/*.json`,
and `checkpoint.json`. Raw originals are never copied into the store. Evidence,
accepted events and quarantine records are redacted before writing. Known
credential keys, common token formats, bearer headers, private keys, URL
credentials and configured environment secret values are masked. Pattern-based
redaction cannot identify every arbitrary secret; restrict selected source
material and configure secret values. Existing stored evidence is immutable.

Each request journal batch is written to a private temporary file, fsynced,
renamed and directory-fsynced before graph writes begin. Projection uses a
Relate transaction and checkpoint; its local checkpoint is advisory. Startup
replays all accepted events and deterministic edge identities, so interruption
after journaling or after graph commit is safe. Incomplete `.tmp` files are
ignored. Do not edit the journal or share a store between multiple services.
The service provides `snapshot()` and project-scoped `readEvidence()` for later
read-only endpoints; journal evidence descriptors resolve original source
references to durable redacted copies even if original files disappear.

`request_id` is project-scoped: an identical request returns its stored summary;
changed input/content is `IDEMPOTENCY_CONFLICT`. Use a new request ID for evidence
additions. Same event ID/content is a duplicate; different content is quarantined
as `EVENT_CONFLICT` and never overwrites the accepted event. Content digests are
computed before redaction so changes to masked values still conflict, but no
raw values are retained. Rejected records and codes live inside the durable
batch. The returned summary separates imported, duplicate, rejected and
conflicting events, coverage, unresolved references and projection status.
Invalid MCP envelopes use the SDK's protocol error; service failures return a
strict structured `error` with code/message/retryable. Storage errors after
journaling are retryable. A completed projection may still have pending links,
listed separately in `unresolved_references`.

To create a minimal session for later attachment, import empty normalized
content with an explicit session ID (and optionally task evidence). Later use
the same session ID with a real CLI log and new request ID: its actual thread ID
is retained in Session metadata/Context. A second different CLI thread cannot
attach to that session. Correction and test evidence use the same operation;
unique report IDs keep before/after validations distinct. Changed report content
with the same report ID conflicts rather than erasing history.

Schema migration is explicit: a new empty store applies migration `0 -> 1` and
records it in `schema.json`. Unknown versions and nonempty stores without a
manifest are refused. Future upgrades must add a migration before changing
schema versions; never rewrite an old journal silently.
