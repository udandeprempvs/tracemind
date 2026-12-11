# Local evidence dashboard

The default **Story** view has six chapters: the saved Codex session and output, the graph, the cancellation mistake, the validated learning, retrieval in a new subscription task, and its recorded result. It uses existing evidence only; no new run or form entry is needed. The Session, Learning, and Transfer inspectors remain available.

The graph explorer shows Story connections or All stored nodes (112 nodes / 136 relationships in the bundled store). It follows the interaction model described in [Aura graph exploration](https://neo4j.com/docs/aura/explore/explore-visual-tour/scene-interactions/) while reading the local Relate graph.

- Drag a node to move and pin it; drag empty canvas to pan. Scroll zooms around the cursor, and +/−, Fit, and the overview map provide navigation.
- Hover any node or relationship for all stored properties, including expandable nested values and source metadata. Click to keep a property inspector open. Open source evidence returns to the surrounding evidence workspace.
- Expand graph opens a large modal outside the sidebar. Layout and selection survive closing/reopening. Escape closes it; keyboard focus stays within it while open.
- Search captions, identifiers and complete properties, including records outside the initial story scene. Label chips filter node categories; relationship filters and direction controls govern expansion.
- Double-click or right-click a node for neighbor expansion, focus, collapse, pin/unpin, hide and inspection. Expansion uses stored edges in the full available project graph, never a generated relationship.
- Shift-click or Shift-drag selects multiple nodes. Select exactly two and Find path highlights a shortest path under the chosen relationship and direction settings. Hide/collapse affect the scene only.
- View options offers force-directed, circular and grouped layouts, caption toggles, JSON/SVG exports, browser-local Save/Load view, scene reset, and showing all available records. A table view provides a second way to inspect nodes.

Chapter records have highlighted rings; inferred relationships stay dashed. Changes to node positions, filters and scenes never mutate the graph database. Other inspectors use this explorer for their neighborhoods and can load additional project neighbors on demand. The explorer provides graph exploration controls, not Aura database administration, Cypher execution or database editing.

The opening chapter shows the actual December 10 order-cancellation coding session, its operator-retained task and final response. The missed check chapter uses the source read in that log; the learning chapter uses the actual Codex diff and the completed order implementation’s 9-check runner report. Archived seeded regression reports isolate the worker defect and validate the lesson; they remain explicitly labeled in expandable evidence. The next-session chapter links successful retrieval (line 11), explanation (line 13) and the first file-change record (line 15). The final chapter preserves the agent’s reported sandbox restrictions alongside its separately imported passing runner checks.

The React/Vite dashboard reads the shared ingestion and retrieval services. It has no write routes, new retrieval calls, agent host, or provider dependency. The five public MCP tools remain unchanged. React and Vite follow their official installation/build interfaces: https://react.dev/reference/react and https://vite.dev/guide/.

From `experiential-memory-mcp/`, with Node 22.22.0:

```sh
npm ci
npm run dashboard:demo
```

Open http://127.0.0.1:4310. This builds both applications and reads `var/coding-story-demo/`, copying the bundled `demo/coding-story-store/` there only if the destination does not exist. The bundled store is self-contained; no sibling checkout or machine-specific setup file is required. It never opens the accepted original. Stop with Ctrl-C. Existing copies are reused; choose a new store for experiments. No credentials are needed.

For another store, set `TRACEMIND_STORE` and `TRACEMIND_PROJECTS` as described in `session-ingestion.md`, then `npm run dashboard`. `TRACEMIND_HTTP_PORT` defaults to 4310. Bind is always 127.0.0.1. When using MCP simultaneously, build the dashboard first (`npm run build:dashboard`), set `TRACEMIND_HTTP_PORT=4310` on the MCP process, and start `npm start` instead of a second dashboard process. Both surfaces then share the same application instances and single graph writer. Never open one store in two processes.

`npm run dev:dashboard` optionally runs Vite on loopback with `/api` proxied to 4310. Production mode serves built assets and API together and enforces same-origin reads, loopback Host, CSP and canonical asset containment. There is no CORS access, path-read endpoint, or mutating HTTP method. Evidence is resolved only by project-owned `source:<hash>` references to stored redacted copies, never arbitrary original paths. Source excerpts are limited to 40 lines and 24,000 characters; use Next source lines to continue. Long single lines are clipped explicitly.

Read endpoints (all GET):

- `/api/projects`: configured project names.
- `/api/projects/:project`: session/lesson/audit summaries and counts.
- `/api/projects/:project/sessions/:session`: recorded task, coverage, artifacts, findings, outcomes and first 300 events.
- `/api/projects/:project/learnings/:learning?version=N`: selected version, finding, correction, linked reports, history and the MCP explanation.
- `/api/projects/:project/story`: a learning, its actual source coding session, source/diff excerpts, implementation checks, and a later coding session with a matching successful retrieval and explanation before its first recorded file edit. Probe-only sessions are ineligible.
- `/api/projects/:project/graph`: all project nodes with complete data/provenance and directed relationships, without neighborhood truncation.
- `/api/projects/:project/transfers`: historical retrieval audit, separately recorded task, matching conditions, assumptions and attached checks. This does not execute retrieval or assert advice was followed.
- `/api/projects/:project/nodes/:node`: source details and data.
- `/api/projects/:project/graph/:node?depth=1`: bounded directed neighborhood with full node properties, at most 24 nodes / 40 edges; depth 2 expands neighbors.
- `/api/projects/:project/evidence?ref=source:...&start=1`: stored redacted source excerpt. Exact `#L` references select the referenced line.

All node and edge reads are scoped to configured project IDs. Missing evidence is shown separately rather than replacing a lesson with a generic success narrative. Reads do not append journals, operations or audits. Opening the store replays its journal through the existing service; the UI calls that a replayed projection, and calls HTTP delivery a live read. Historical imports remain imported, inferred edges keep their extraction metadata and uncertainty, and mock data is never substituted. Arbitrary evidence text is rendered as React text.

The demo uses two real archived coding sessions from `guided-20261210-01`. The order agent implemented the missing guard correctly; this is not an observed agent-introduced defect. The faulty/passing regression reproduction is separately archived seeded evidence. The actual transfer import has task context from its recorded retrieval, and separately imported validation. Missing dependency edges remain missing; the dashboard does not manufacture a changed-component/worker chain. A validated lesson establishes source fixture behavior, not subscription policy, causality, consistent improvement, or external payment concurrency.
