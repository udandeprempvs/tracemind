# TraceMind

Evidence-backed memory for coding agents: connect past failures, corrections and validation to the next task.

## Use case

Coding agents can repeat mistakes when the next session loses the evidence behind a previous fix. TraceMind stores explicit session imports, findings, corrections, validation reports and reusable lessons in a graph. A later task retrieves applicable validated experience and can trace it back to its sources.

The included synthetic commerce example concerns lifecycle changes and asynchronous workers: cancelling a record must also prevent queued or claimed jobs from creating unwanted side effects. The graph connects sessions to tasks/actions, findings to their supporting evidence, lessons to their corrections and checks, and later tasks to retrieved lessons.

## Follow the story

The default React walkthrough uses actual past Codex coding sessions:

**Order task and output → missing worker check → actual correction → validated learning → retrieval before the next session edits → subscription result.**

The first implementation has a separate **9/9 passing** order report. The next coding log records lesson retrieval at line **11**, explanation at **13**, and its first edit at **15**, followed by a separate **10/10 passing** subscription report.

The benefit is inspectable continuity: understand the source of a fix, carry an actionable check forward, and judge applicability from the learning's scope and evidence. These are archived demonstrations of retrieval, not a measured causal improvement claim.

The graph is part of the walkthrough. Open **Expand graph** to drag/pin nodes, pan and zoom, hover for full properties, inspect relationships, search/filter records, expand neighborhoods, highlight paths, and save or export a view.

![Interactive graph explorer](demo/screenshots/graph-explorer.png)

## How it uses Relate

- **Mode: single file.** The native Relate graph is `demo/coding-story-store/memory.rl`, inside a directory containing its durable journal, redacted evidence and operation history.
- **Why this mode:** judges can inspect a real graph file, run locally without a database server, and reopen the same graph after restarting. Runtime uses an isolated copy to preserve the bundled evidence.
- **What the graph models:** Session, Task, Action, Artifact, Context, Finding, Outcome, Validation and Learning nodes, with directed relationships including `HAS_TASK`, `HAS_ACTION`, `DERIVED_FROM`, `RESOLVES`, `VALIDATED_BY` and `RETRIEVED`. Inferred relationships retain their provenance and uncertainty.

This is an executable integration with `@relate/relate`: `IngestionService` opens `Database.open(.../memory.rl)`, projects the durable journal using graph queries, checkpoints the database and serves real graph reads. The demo contains **112 nodes and 136 relationships**, a lesson with two versions, supporting validation and a later retrieval. See [store provenance](demo/README.md).

## Setup and run

Prerequisites: Git, **Node.js 22.22.0** and npm (tested with 10.9.4). Install the pinned Node version with your usual Node version manager; `.nvmrc` is included. Internet access is needed for dependency installation. The judge demo runs locally without API keys, a Codex login, Neo4j, or another repository.

```sh
git clone https://github.com/udandeprempvs/tracemind.git
cd tracemind
npm ci
npm run dashboard:demo
```

Open [the dashboard](http://127.0.0.1:4310). You should see **112 stored nodes / 136 directed edges**. Follow the default **Story** chapters: the real order-cancellation task and Codex output, the worker’s missed state check, the actual correction, the validated lesson, then retrieval before editing in a new subscription session. The graph canvas supports story connections, all stored nodes, pan, zoom, expansion and source inspection. Stop with Ctrl-C; running the same command again reopens the persistent working copy.

To verify the submission automatically:

```sh
npm run verify:submission
npm test
```

The first command opens a temporary copy with native Relate in two separate processes, verifies persistence, graph/source reads and HTTP delivery, and checks that the bundled store stays unchanged. The second runs the dashboard integration tests, including project isolation and read-only HTTP behavior. Both build the service and dashboard first. These judge checks work with this repository alone.

If port 4310 is busy, choose another port: `TRACEMIND_HTTP_PORT=4311 npm run dashboard:demo` (POSIX shells). Only one process may own a store at a time.

## Where the data lives

| Path | Purpose |
| --- | --- |
| `demo/coding-story-store/memory.rl` | Included persistent native Relate graph |
| `demo/coding-story-store/journal/` | Durable imported events |
| `demo/coding-story-store/operations/` | Learning versions and retrieval audit |
| `demo/coding-story-store/evidence/` | Redacted source material, accessible without original source files |
| `var/coding-story-demo/` | Ignored working copy created on first demo startup and reused on restart |

The original paths visible inside historical records are provenance, not setup requirements. The judge demo neither opens those paths nor re-runs their original validation commands.

## Working code and advanced use

- [Relate integration](src/ingestion/service.ts), [portable demo setup](src/dashboard/demo.ts), [dashboard API](src/dashboard/http.ts), [submission verifier](src/dashboard/verify-submission.ts).
- MCP tools: `ingest_session`, `analyze_session`, `record_learning`, `get_relevant_experience`, `explain_learning`.
- [Import your own session](docs/session-ingestion.md), [analysis and learning](docs/analysis-learning.md), [retrieval](docs/retrieval-transfer.md), [dashboard API/configuration](docs/dashboard.md).

Live analysis requires your own provider credentials and configured project roots; copy `.env.example` to an ignored `.env` and follow those guides. The original full-workspace suite (`npm run test:workspace`) includes historical commerce/rehearsal tests that need the separate original workspace and Git snapshot tags. Use the two judge commands above for this standalone submission. Historical operator/evaluation guides describe that larger workspace and are not needed to view the included graph.

## Demo and submission

[Watch the 1:57 submission demo](https://youtu.be/oMFhz5WI6nw) · [Download MP4](demo/tracemind-submission.mp4) · [Captions](demo/tracemind-submission.srt) · [Extended 2:34 walkthrough](https://youtu.be/XOA5BpQzMyY)

[Devpost-ready description and checklist](docs/hackathon-submission.md) · [video storyboard and narration](docs/demo-video.md).

The dashboard reads persisted historical evidence through a running Relate service. The source is the archived December 10 order-cancellation coding session with its exact task, source inspection, edits and final response. Codex fixed the starting worker correctly; separately archived seeded regression reports isolate the missed check and validate the lesson. The transfer view records retrieval and attached checks; it does not establish that advice caused the result. A validated source lesson does not certify a new task or external payment concurrency.
