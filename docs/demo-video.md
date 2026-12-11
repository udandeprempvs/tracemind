# TraceMind story walkthrough

The [1 minute 57 second submission video](https://youtu.be/oMFhz5WI6nw) follows the current React demo and graph explorer and fits Devpost’s 1–2 minute reminder. [Download submission MP4](../demo/tracemind-submission.mp4) · [Submission captions](../demo/tracemind-submission.srt).

The extended [2 minute 34 second walkthrough](../demo/tracemind-demo.mp4) includes the introduction and setup. [Narration transcript](../demo/narration.txt) · [SRT captions](../demo/tracemind-demo.srt) · [Storyboard](../demo/video-v2/storyboard.json).

## Story

1. The problem: the reason behind a fix can be lost between sessions.
2. A real archived Codex task and response: implement immediate order cancellation.
3. The source worker's missing state check, and the actual Codex diff correcting it.
4. A separately executed 9/9 passing order report and a versioned, validated lesson.
5. A fresh subscription session retrieves learning v2 at line11, explains it at13, then edits at15.
6. Its actual response and separate 10/10 passing subscription report.
7. The persistent graph:112 nodes/136 relationships, full-screen exploration, real node dragging/pinning and zooming, hover properties and persistent inspection.
8. Benefits: understand the past, carry an actionable check forward, and verify whether advice applies.
9. Self-contained setup: no new Codex run, API key or separate database server to view the saved demo.

## Voice and production

Narration is **AI-generated using OpenAI's Cedar voice**, replacing the earlier macOS Samantha narration. The video identifies the AI voice and uses a conversational delivery with chapter pauses, normalized speech loudness, burned-in captions and an SRT sidecar. Captions use script-weighted timing within separately generated narration segments.

All UI images come from the actual running dashboard. The interaction excerpt uses genuine CUA/CDP screencast frames, played slowly for readability; it shows zooming, dragging/pinning, fitting and inspection. Other shots are actual UI captures with editorial crops and explanatory titles. No UI behavior is simulated. `demo/video-v2/timing.json` records segment timing and media provenance.

The source order worker was flawed before the coding session. The agent fixed it correctly. Seeded regression reports are explicitly identified as separate reproduction evidence, and runner reports remain separate from the agent's own HTTP sandbox limitations. The walkthrough demonstrates retrieval, not a measured improvement caused by memory.

## Reproduction

`demo/video-v2/generate-narration.mjs` synthesizes the public storyboard text when an `OPENAI_API_KEY` is supplied. Voice/model availability is provider-dependent; the bundled MP4 needs no credentials. `demo/video-v2/render.py` composes the captured footage, narration, titles and captions with Pillow and FFmpeg. Raw captures, audio and build intermediates stay local and are ignored; the final MP4, transcript, captions and storyboard are included.

The submission video is hosted at [YouTube](https://youtu.be/oMFhz5WI6nw), with the [extended walkthrough](https://youtu.be/XOA5BpQzMyY) retained. `demo/video-v2/submission-cut.py` reproduces the concise cut from the extended MP4: task through benefits (10.9–141.65 seconds), at 1.12× tempo with pitch preserved. Burned-in captions remain synchronized. The previous Samantha-narrated upload remains historical.
