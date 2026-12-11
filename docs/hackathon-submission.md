# TraceMind — Devpost submission

## Project name
TraceMind

## Tagline
Turn coding fixes into lessons the next agent session can use—with evidence you can trace.

## Inspiration
A coding agent fixes a bug. The next session starts, and the reason behind that fix is easy to lose.

We built TraceMind to carry that engineering knowledge forward: **what went wrong, how it was corrected, which checks passed, and when the lesson applies.** Each lesson stays connected to its evidence in a persistent Relate graph.

## What it does
TraceMind turns coding experience into reusable, inspectable memory. Our demo follows real archived Codex sessions in a synthetic commerce project, from an order-cancellation fix to a new subscription-cancellation task.

**One fix → a validated lesson → retrieval before the next session writes code.**

1. **See the original task and response.** Codex implements immediate order cancellation. The starting delivery worker can still send a notification without checking whether the order was cancelled.
2. **Inspect the actual fix.** Codex adds the missing state check when the worker executes. The demo shows its recorded diff and a separate runner report with **9/9 checks passing**.
3. **Keep the engineering lesson.** Re-check lifecycle state before asynchronous side effects. The lesson becomes validated version 2, linked to its finding, correction, scope and validation. Separate seeded regression reports reproduce the worker defect.
4. **Use it in the next task.** A fresh subscription-cancellation session retrieves the lesson at log line **11**, explains it at **13**, and makes its first file edit at **15**. Its implementation adds the corresponding renewal guard; a separate runner reports **10/10 checks passing**, including queued and claimed renewals.

## Why it matters
For developers, TraceMind makes a lesson reviewable: open the original source, inspect the correction, and check the validation. For coding agents, it makes a concrete engineering check retrievable in a later task, with its applicability and evidence intact.

The most useful result is visible in the second session: **the relevant lesson is retrieved and explained before the first edit.** The archived logs let you verify that sequence yourself.

## Explore the evidence
The interactive graph contains **112 nodes and 136 directed relationships**. Follow the connections from a task to its actions, finding, correction, validated learning and later retrieval.

Expand the graph, drag and pin nodes, pan and zoom, and inspect full node and relationship properties. Search, filter, expand neighborhoods and highlight paths to investigate why a lesson applies. Saved views and SVG/JSON exports make findings easier to revisit and share. Inferred relationships stay dashed and retain their provenance and uncertainty.

## How we built it
A TypeScript MCP service uses `@relate/relate` directly in **single-file mode**. The native graph is `demo/coding-story-store/memory.rl`. This mode keeps the evidence portable and persistent without a separate database server; durable journals, operation history and redacted sources support recovery and inspection.

Five MCP tools handle session ingestion, analysis, learning, retrieval and explanation: `ingest_session`, `analyze_session`, `record_learning`, `get_relevant_experience` and `explain_learning`. React and Vite provide the guided story and graph explorer.

## Challenges and what we learned
Keeping the evidence honest was as important as building retrieval. The worker flaw existed before the session, and Codex fixed it correctly. We keep the actual coding logs, seeded reproductions and independently executed runner reports clearly identified, including the agent's own HTTP sandbox limitations.

We also learned that memory needs a usable interface. Source links, full properties, directed relationships and version history let people investigate the same knowledge an agent retrieves.

## Accomplishments
A complete fix-to-learning-to-next-session demonstration, backed by a native persistent Relate graph, an interactive evidence explorer and a self-contained judge demo. Automated checks verify restart persistence, HTTP delivery, source reads and the recorded retrieval sequence.

## Try it yourself
Watch the **1:57 demo**, then clone the linked GitHub repository. With Node.js 22.22.0 installed, run `npm ci` and `npm run dashboard:demo`, then open http://127.0.0.1:4310.

**No API key, Codex login or separate database server is needed to explore the saved demo.** Run `npm run verify:submission` and `npm test` for the automated judge checks.

## Scope and what's next
These real coding sessions use a synthetic local fixture. They demonstrate traceable retrieval and passing implementation checks; they do not establish that memory caused a measured improvement or certify external-payment concurrency.

Next, we want to evaluate more independent sessions against a same-advice text baseline, strengthen applicability checks, and preserve traceability as the graph grows.

## Built with
TypeScript, Relate, Model Context Protocol, React, Vite, Node.js.

## Links
- Public repository: https://github.com/udandeprempvs/tracemind
- Devpost project: https://devpost.com/software/tracemind-8gdoqr
- Submission 1:57 video: https://youtu.be/oMFhz5WI6nw (local copy: `demo/tracemind-submission.mp4`).
- Extended 2:34 walkthrough and setup: https://youtu.be/XOA5BpQzMyY.

## Submission status
The project was submitted to the Relate by Neo4j Hackathon on 11 December 2026. This refresh updates the story, interactive graph explorer, repository and narrated walkthrough while retaining the original evidence boundaries.
