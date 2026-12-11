# Included persistent Relate store

`store/memory.rl` is a native single-file Relate database copied from the closed accepted Part 5 fixture in the original TraceMind implementation workspace on 11 December 2026. Its companion `journal/`, `operations/`, `evidence/`, `schema.json` and `checkpoint.json` are included so the service can replay its durable projection and explain sources without the original workspace.

The graph contains 121 nodes and 123 relationships. It includes explicit imported sessions, separate commerce validation evidence, a candidate lesson and its validated second version, retrieval audits and a later task with attached checks. Imported and inferred provenance are preserved. Source CLI content is an echo probe; this is not presented as a complete live commerce coding session or proof of consistent agent improvement.

`npm run dashboard:demo` copies the entire store into ignored `var/hackathon-demo/` on first startup and reuses that copy thereafter. `npm run verify:submission` checks the bundled files remain unchanged and reopens a separate temporary copy in two processes. Keep the whole store directory together, even though the graph itself is a single file.

Absolute paths inside archived records describe the original capture environment. They are not used by the judge demo to read evidence or execute commands. All source excerpts are served from the bundled redacted evidence. Live imports require separately configured repository and allowed-root paths.
