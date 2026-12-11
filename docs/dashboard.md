# Local evidence dashboard

The React/Vite dashboard reads the shared ingestion and retrieval services. It has no write routes, new retrieval calls, agent host, or provider dependency. The five public MCP tools remain unchanged. React and Vite follow their official installation/build interfaces: https://react.dev/reference/react and https://vite.dev/guide/.

From `experiential-memory-mcp/`, with Node 22.22.0:

```sh
npm ci
npm run dashboard:demo
```

Open http://127.0.0.1:4310. This builds both applications and reads `var/hackathon-demo/`, copying the bundled `demo/store/` there only if the destination does not exist. The bundled store is self-contained; no sibling checkout or machine-specific setup file is required. It never opens the accepted original. Stop with Ctrl-C. Existing copies are reused; choose a new store for experiments. No credentials are needed.

For another store, set `TRACEMIND_STORE` and `TRACEMIND_PROJECTS` as described in `session-ingestion.md`, then `npm run dashboard`. `TRACEMIND_HTTP_PORT` defaults to 4310. Bind is always 127.0.0.1. When using MCP simultaneously, build the dashboard first (`npm run build:dashboard`), set `TRACEMIND_HTTP_PORT=4310` on the MCP process, and start `npm start` instead of a second dashboard process. Both surfaces then share the same application instances and single graph writer. Never open one store in two processes.

`npm run dev:dashboard` optionally runs Vite on loopback with `/api` proxied to 4310. Production mode serves built assets and API together and enforces same-origin reads, loopback Host, CSP and canonical asset containment. There is no CORS access, path-read endpoint, or mutating HTTP method. Evidence is resolved only by project-owned `source:<hash>` references to stored redacted copies, never arbitrary original paths. Source excerpts are limited to 40 lines and 24,000 characters; use Next source lines to continue. Long single lines are clipped explicitly.

Read endpoints (all GET):

- `/api/projects`: configured project names.
- `/api/projects/:project`: session/lesson/audit summaries and counts.
- `/api/projects/:project/sessions/:session`: recorded task, coverage, artifacts, findings, outcomes and first 300 events.
- `/api/projects/:project/learnings/:learning?version=N`: selected version, finding, correction, linked reports, history and the MCP explanation.
- `/api/projects/:project/transfers`: historical retrieval audit, separately recorded task, matching conditions, assumptions and attached checks. This does not execute retrieval or assert advice was followed.
- `/api/projects/:project/nodes/:node`: source details and data.
- `/api/projects/:project/graph/:node?depth=1`: bounded directed neighborhood, at most 24 nodes / 40 edges; depth 2 expands neighbors.
- `/api/projects/:project/evidence?ref=source:...&start=1`: stored redacted source excerpt. Exact `#L` references select the referenced line.

All node and edge reads are scoped to configured project IDs. Missing evidence is shown separately rather than replacing a lesson with a generic success narrative. Reads do not append journals, operations or audits. Opening the store replays its journal through the existing service; the UI calls that a replayed projection, and calls HTTP delivery a live read. Historical imports remain imported, inferred edges keep their extraction metadata and uncertainty, and mock data is never substituted. Arbitrary evidence text is rendered as React text.

The accepted source session is an echo probe, not a commerce coding trace. The revision comparison and faulty/passing reports are separate evidence. The actual transfer import has task context from its recorded retrieval, and separately imported validation. Missing dependency edges remain missing; the dashboard does not manufacture a changed-component/worker chain. A validated lesson establishes source fixture behavior, not subscription policy, causality, consistent improvement, or external payment concurrency.
