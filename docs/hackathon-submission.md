# TraceMind — Devpost submission

## Project name
TraceMind

## Tagline
Carry engineering lessons into the next coding session, with graph evidence you can inspect.

## Inspiration
A coding session can produce a useful fix while losing the reason that fix mattered by the next task. A plain summary rarely preserves the links between the source code, the correction, its checks and the conditions where the learning applies. We wanted coding agents and developers to carry that context forward together.

## What it does
TraceMind turns archived coding experience into evidence-backed memory in a persistent Relate graph. The React demo follows a complete story using real past Codex coding sessions. You can explore the story without running Codex again or filling in a new task.

1. **Start with the real task and output.** The first session implements immediate order cancellation. The walkthrough shows the retained request and Codex's actual response.
2. **Inspect the missed worker check.** The source delivery worker sends a notification without reading the order's current lifecycle state. Saving cancellation alone would leave queued or already-claimed delivery jobs able to create unwanted side effects.
3. **See the actual correction.** Codex adds a cancellation check at worker execution. Its recorded diff is visible, and a separate runner verifies the completed order implementation with **9/9 checks passing**.
4. **Persist the learning.** A candidate lesson becomes validated version 2, linked to the finding, correction, applicability and validation. Separately archived seeded regression reports isolate and reproduce the worker defect.
5. **Follow it into a new session.** A subscription-cancellation coding session retrieves that same lesson at log line **11**, explains it at line **13**, and makes its first file edit at line **15**. Its final response and separate **10/10 passing runner checks** close the loop.

## Why it is useful
- **Understand what happened:** move from the task and output to the actual source, diff and checks.
- **Carry a concrete check forward:** give the next task a relevant reminder about lifecycle transitions and asynchronous side effects.
- **Inspect why advice applies:** follow the learning's sources, version, scope and unresolved assumptions instead of losing them in a disconnected summary.
- **Explore without rerunning the demo:** the bundled sessions, redacted sources and retrieval audits are already stored locally.

## The graph is visible and interactive
The bundled graph contains **112 nodes and 136 directed relationships**. A graph explorer makes the evidence visible: drag and pin nodes, pan, zoom, fit the scene, and open a large modal. Hover over nodes and relationships for full properties, or select them for a persistent inspector.

Search identifiers and properties, filter node labels and relationship types, expand or collapse neighborhoods in either direction, select multiple nodes, and highlight a shortest path. The explorer also includes layouts, a minimap, a table view, saved browser views, and SVG/JSON exports. Scene changes do not modify the stored evidence. Inferred relationships remain dashed and retain their provenance and uncertainty.

## How we built it
A TypeScript MCP service uses `@relate/relate` directly in **single-file mode**. The native graph is `demo/coding-story-store/memory.rl`. Its durable journals, operation history and redacted evidence keep the graph recoverable and explainable after restart.

The five MCP tools are `ingest_session`, `analyze_session`, `record_learning`, `get_relevant_experience` and `explain_learning`. Sessions connect to tasks and actions; findings derive from evidence; learning versions link to corrections and validation; later tasks connect to the lessons they retrieved. React and Vite provide the guided frontend and read-only graph explorer.

The bundled demo needs **no API key, Codex login or separate database server**. Clone the repository, run `npm ci`, then `npm run dashboard:demo`. `npm run verify:submission` reopens the native graph in separate processes and verifies persistence, HTTP delivery, source reads and the coding story. `npm test` covers the evidence API and graph exploration helpers.

## Challenges and what we learned
The difficult part is maintaining a coherent story without inventing evidence. The order agent fixed the starting worker correctly, so we show that source and its actual diff rather than attributing an unobserved failure to Codex. Seeded reproduction, live coding logs and independently executed runner reports have different roles and stay explicitly identified.

We also learned that memory needs an interface for investigation. Complete properties, source links, directed relationships and a usable graph canvas make the stored learning understandable to a person as well as retrievable by an agent.

## Accomplishments
A complete task-to-learning-to-next-session walkthrough, a native persistent Relate graph, a full-property graph explorer, a self-contained local demo, and automated restart and evidence checks. The second coding log visibly proves retrieval and explanation happened before its first recorded file edit.

## Scope and limitations
This is a synthetic local commerce fixture using real archived coding sessions. The worker flaw was pre-existing; Codex corrected it. Seeded regression evidence validates the worker lesson separately. The agent responses preserve their own HTTP sandbox limitations alongside separate runner checks. Retrieval is demonstrated; consistent improvement caused by memory, new-domain policy and external-payment concurrency are not established by this demo.

## What's next
Evaluate more independent real coding sessions and a same-advice text baseline, improve applicability checks, and keep every learning traceable as the graph grows.

## Built with
TypeScript, Relate, Model Context Protocol, React, Vite, Node.js.

## Links
- Public repository: https://github.com/udandeprempvs/tracemind
- Devpost project: https://devpost.com/software/tracemind-8gdoqr
- Submission 1:57 video: https://youtu.be/oMFhz5WI6nw (local copy: `demo/tracemind-submission.mp4`).
- Extended 2:34 walkthrough and setup: https://youtu.be/XOA5BpQzMyY.

## Submission status
The project was submitted to the Relate by Neo4j Hackathon on 11 December 2026. This refresh updates the story, interactive graph explorer, repository and narrated walkthrough while retaining the original evidence boundaries.
