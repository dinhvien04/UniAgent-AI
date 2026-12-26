# Task queue

Update this file and docs/HANDOFF.md when accepting, pausing, finishing or handing over a task. Do not start backlog tasks merely because they are listed here: obtain the project owner's scope first. Use a separate branch for unfinished work and a single active owner per task.

| ID | Priority | Status | Scope / acceptance criteria |
| --- | --- | --- | --- |
| OPS-001 | P0 | DONE | Repository handoff instructions, checkpoint docs, automated status report and six regression tests. Verified at c3cb7cb: [CI passed](https://github.com/dinhvien04/UniAgent-AI/actions/runs/51870466093), production READY, API GET 200. |
| OPS-002 | P0 | DONE | Consolidate handoff documentation into docs/; keep root AGENTS.md as a discovery pointer; update report paths and verify existing tests. Check current release CI separately. |
| UI-001 | P0 | DONE | Orbital workspace redesign, eight views, 3D depth/flashcards, UI standards; 143 local tests, [Chromium CI PASS](https://github.com/dinhvien04/UniAgent-AI/actions/runs/51875195918), [Handoff CI PASS](https://github.com/dinhvien04/UniAgent-AI/actions/runs/51875195952), mobile overlap corrected and verified visually, Vercel preview READY at 8ba7017. Verify exact main release independently. |
| UI-002 | P0 | DONE | Portable UI/UX skill, root design specification, five TypeUI fundamentals, nine style files and 67-entry catalog; exact [Handoff CI](https://github.com/dinhvien04/UniAgent-AI/actions/runs/51888805019) and [browser smoke](https://github.com/dinhvien04/UniAgent-AI/actions/runs/51888805062) passed at 57dd95f. No runtime UI change. |
| UI-003 | P0 | DONE | Orbital Focus refinement of all eight views; 148 tests, 80 real Chrome viewport/theme combinations, two workflow suites, visual review and mobile notice correction. Verified on main 9c30f9c: [Handoff CI PASS](https://github.com/dinhvien04/UniAgent-AI/actions/runs/51891217067), [browser CI PASS](https://github.com/dinhvien04/UniAgent-AI/actions/runs/51891217045), Vercel success and public eight-view smoke. See handoff for boundaries. |
| UI-004 | P0 | DONE | Owner-approved full Folio visual reset, all eight views; 149 tests, 80 Chrome viewport/theme combinations, two workflow suites, reviewed offline preview and screenshots. Released main 64904cb: [Handoff CI PASS](https://github.com/dinhvien04/UniAgent-AI/actions/runs/51896717840) and [Chrome browser CI PASS](https://github.com/dinhvien04/UniAgent-AI/actions/runs/51896717827), [Vercel production success](https://vercel.com/dinhvien04s-projects/uniagent-ai/3QGJorvGyJXDxes49iVnnBfM4vGd) and independent public eight-view and theme smoke. See HANDOFF for limits. |
| UI-005 | P0 | DONE | English/Vietnamese UI on all eight views, persisted selection independent of workspace records, translated controls/dates/labels. 153 tests, 160 Chrome combinations, preview and public production smoke passed. Released 6d33206: [Handoff CI](https://github.com/dinhvien04/UniAgent-AI/actions/runs/51897781100), [browser CI](https://github.com/dinhvien04/UniAgent-AI/actions/runs/51897781101), [Vercel](https://vercel.com/dinhvien04s-projects/uniagent-ai/DSLjFkC6BehvDrrjpSGpoz42VW6h). |
| AI-001 | P0 | BACKLOG | Independent Vietnamese/English RAG evaluation; report recall and misses without reusing tuning fixtures as independent data. |
| SEC-001 | P0 | BACKLOG | Audit prompt injection, tool intent/argument validation, request bounds and quota controls; add regression coverage without weakening approval. |
| AI-002 | P1 | BACKLOG | Improve multi-turn retrieval and workspace reasoning with measured regression tests. |
| DATA-001 | P1 | BACKLOG | Expand sourced, original academic notes; regenerate and validate the vector index. |
| DOC-001 | P1 | BACKLOG | Evaluate safe PDF/DOCX extraction with file limits and clear privacy controls. |
| PERF-001 | P2 | BACKLOG | Measure and reduce inference latency/quota use; retain fallback and correctness. |

Status values: BACKLOG, IN_PROGRESS, BLOCKED, IMPLEMENTED (code written; verification/release may be pending), DONE (acceptance evidence recorded). Details of an active task belong in docs/HANDOFF.md. No feature in BACKLOG is promised or deployed.
