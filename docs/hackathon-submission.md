# TraceMind — Devpost submission draft

## Project name
TraceMind

## Tagline
Evidence-backed memory for coding agents, powered by a persistent Relate graph.

## Inspiration / use case
A coding agent may finish one task and forget why a particular fix mattered by its next session. A summary alone loses the relationships between the original failure, the correction, its validation and the conditions where the lesson applies. TraceMind makes those relationships inspectable and reusable.

## What it does
TraceMind imports explicit session evidence, models findings and corrections, records versioned lessons, and retrieves relevant validated experience for a later task. Its dashboard lets a judge move from a lesson to its graph neighborhood, linked validation reports and redacted source excerpts.

The bundled synthetic commerce example explores lifecycle changes and asynchronous dependencies: cancellation must also account for queued or claimed workers that could still create side effects. Sessions connect to tasks and actions; findings connect to evidence; lessons connect to corrections and validation; later tasks connect to retrieved lessons.

## How we built it / Relate usage
A TypeScript MCP service uses `@relate/relate` directly to open a persistent single-file graph, execute node and relationship queries and checkpoint its state. The graph is `demo/store/memory.rl`. Companion journals, operation history and redacted evidence make the graph explainable and recoverable. Single-file mode keeps setup local and makes the persistent graph easy for judges to inspect.

A React dashboard reads the actual running service. The five MCP tools are `ingest_session`, `analyze_session`, `record_learning`, `get_relevant_experience` and `explain_learning`. The bundled demo needs no API key or separate database server.

## Challenges and what we learned
Preserving provenance matters as much as retrieval. Imported records, inferred links, validation reports and later outcomes need distinct evidence trails. TraceMind keeps those distinctions visible, versions lessons and abstains when structured applicability does not match. We also made the judge path independent of the original machine and verified the graph survives a process restart.

## Accomplishments
A running native Relate integration, an inspectable persistent graph with 121 nodes and 123 directed relationships, source-linked learning history, a read-only dashboard and a standalone verification command that checks persistence and HTTP graph delivery.

## Limitations
The bundled source CLI session is an echo probe; commerce reports and revision comparisons are separately linked evidence. The transfer view shows historical retrieval and attached checks, not proof that advice caused an improvement. One synthetic fixture does not establish consistent improvement or safety for external payment concurrency.

## What's next
Expand to more real coding sessions, evaluate repeated controlled comparisons and improve applicability checks while keeping every retrieved lesson traceable to evidence.

## Built with
TypeScript, Relate, Model Context Protocol, React, Vite, Node.js.

## Links
- Public repository: https://github.com/udandeprempvs/tracemind
- Demo video: `demo/tracemind-demo.mp4` in the repository; upload the same file to a video host if Devpost requires a hosted video URL.

## Submission checklist
- [x] Project description, use case and relationships documented.
- [x] Standalone setup/run instructions in README.
- [x] Persistent native Relate file and evidence bundled.
- [x] Running Relate graph and restart/HTTP checks implemented.
- [x] Public repository uploaded and verified.
- [x] Required GitHub topic `relate` verified; recommended `relate-neo4j-hackathon` verified.
- [x] Finished 1:40 narrated video reviewed.
- [ ] Hosted video URL added to Devpost if required.
- [ ] Project submitted on the specific hackathon's Devpost page.

This file is submission copy and a preparation checklist; it is not a claim that a Devpost entry has been submitted.
