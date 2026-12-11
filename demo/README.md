# Included persistent Relate stores

The default React walkthrough uses `coding-story-store/memory.rl`: **112 nodes and 136 directed relationships** replayed from the immutable journals, operations and redacted evidence of the archived `guided-20261210-01` run. No new Codex run, analysis, retrieval or validation was executed to assemble it. `archive-manifest.json` identifies the archive and records SHA-256 digests of the copied durable files.

The story follows:

1. Order-cancellation coding session `01a260aa-8b9b-7751-939f-1d3f09acf02f`, its exact retained task, source inspection, actual file changes and final response.
2. The starting delivery worker’s missing state check, and the actual Codex diff correcting it.
3. The completed implementation’s separate passing nine-check report at revision `37c10576fc0b2f17ec51ab8092385d54849ee576`.
4. The recorded finding and candidate/validated learning versions. Seeded failing/passing regression reports isolate the worker defect; they are explicitly labeled as separate reproduction evidence, not a failed implementation produced by Codex.
5. A fresh subscription-cancellation coding session mapped to `retrieval-bbd960b5a0c7abccb03275d9`. Its actual log records successful retrieval at line 11, explanation at line 13 and the first file edit at line 15.
6. Its final response and separately executed runner validation. The response’s own HTTP sandbox limitations remain visible.

`npm run dashboard:demo` copies this entire store into ignored `var/coding-story-demo/` on first startup, and reuses it on restart. This new destination avoids silently reopening the previous echo-probe demo copy. The original `store/` remains an unchanged historical Part 5 fixture for regression checks; it is no longer the default walkthrough.

`npm run verify:submission` checks the default bundle remains unchanged, reopens a temporary copy in two processes, and verifies the coding story and graph/source HTTP reads. Keep each store’s journal, operations, evidence and schema alongside its native graph. Absolute original paths inside records are provenance; viewing the demo does not access them.

For maintainers with the original workspace archive, `npm run build` then `node dist/src/dashboard/export-coding-story.js <new-output-directory>` reproduces the package from archived durable records. It refuses an existing destination and does not copy an open native database.
