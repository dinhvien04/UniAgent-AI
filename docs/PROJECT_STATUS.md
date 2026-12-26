# Project status

**Project:** UniAgent AI — academic workspace for Cosmo Hacks 2026.
**Repository:** [dinhvien04/UniAgent-AI](https://github.com/dinhvien04/UniAgent-AI) · [Production](https://uniagent-ai-mu.vercel.app/)
**Source of live status:** [Handoff CI runs](https://github.com/dinhvien04/UniAgent-AI/actions/workflows/handoff.yml). Match the run to the current commit; alternatively execute `npm run handoff`.

## Verified starting point (2026-12-26)

At base commit `3dbf6458aaf1e658b73fc0084b861b28797a6d1f`, the application was version 0.4.0 / UniAgent 4.0, with 304 academic notes, 19 categories, 19 allowlisted agent tools, and an int8 BGE-M3 index (1,024 dimensions). The original 132 tests and build passed locally; the corresponding Vercel production deployment was READY. These are historical baseline results, not a claim about subsequent commits.

## Current capabilities and boundaries

- Folio 2.0 academic editorial design system is active across eight pages; UI-004 is DONE, with responsive paper/forest light/dark themes and CSS 3D flashcards. UI-003 Orbital Focus is historical. See `docs/UI_UX_GUIDELINES.md` for design and UI verification standards.
- UI-005 bilingual English/Vietnamese display preference is active; all eight views, labels, dialogs and dates localized. Existing source content, records and provider responses retain original language. Verified release 6d33206, 153 tests and 160 Chrome combinations, live language switching and persistence.
- UI-006 Vietnamese font correction is DONE at main `e3b6c5a`: local 155 tests/build, exact handoff/browser CI and Vercel success; production CSS/JS/Lora binary match the release; independently verified eight Vietnamese routes and language preference persistence. Owner Windows Chrome confirmation remains recommended. See HANDOFF for evidence.
- SEC-001 security hardening merged PR #4 at 5831255: bounded request/response reads, strict provider tool validation, instance-local quota and concurrency guards, conservative intent handling and payload-bound approval. See [SECURITY_AUDIT.md](SECURITY_AUDIT.md) for limits and verification.
- AI-002 integration released via PR #7 at main 12d994f, includes merged #5/#6. 235 tests, exact main CI/browser and Vercel READY. Targeted real connector tests fixed independent same-tool omission and verified topic switch; full live suite/Managed smoke remains outstanding. Runtime ranker unchanged; prior V2 experimental gates FAIL. See HANDOFF, [AI_AGENT_EVALUATION.md](AI_AGENT_EVALUATION.md) and [MULTITURN_EVALUATION.md](MULTITURN_EVALUATION.md).
- Owner-authorized direct-main workflow, three separate task scopes: AI, RAG, UI. No open PRs at release verification. See [WORKSTREAMS.md](WORKSTREAMS.md).
- AI-001 (merged PR #3) adds a developer-only frozen 92-prompt bilingual retrieval benchmark with offline results and an opt-in fresh BGE-M3 evaluation path. Lexical Recall@8 is 17/76, production-gated 16/76 on the AI-001 baseline; live hybrid now measured on V2 in AI-002 review (not the V1 baseline). See [RAG_EVALUATION.md](RAG_EVALUATION.md). No production ranking changes.
- Local-first course/task/grade/study planner, searchable notes, quiz, flashcards and practice history.
- Hybrid academic and personal-excerpt retrieval with source references; optional managed or bring-your-own-key Workers AI.
- No account synchronization, PDF/DOCX binary parsing, distributed quota, or backend student database in the existing release.
- User approval and revalidation are required for AI-proposed workspace mutations.
- LLM/provider quality must be checked through authorized live tests; automated API tests generally use a mocked upstream.
- `docs/HANDOFF.md` is the latest contributor checkpoint, `docs/TASKS.md` tracks work priority, and `docs/ARCHITECTURE.md` documents the system.
- The automated report exposes only public project metadata and test/build summaries, not secrets, prompt text, logs, or student data.

## Verified Folio release — UI-004

Folio replaced Orbital after owner approval. Verified release commit `64904cb85d1009f2e48c0d8b6c5233278803a0ae`: 149 passing tests, 80 Chrome viewport/theme combinations, two interaction workflows, [Handoff CI PASS](https://github.com/dinhvien04/UniAgent-AI/actions/runs/51896717840) and [Chrome browser CI PASS](https://github.com/dinhvien04/UniAgent-AI/actions/runs/51896717827), [Vercel production success](https://vercel.com/dinhvien04s-projects/uniagent-ai/3QGJorvGyJXDxes49iVnnBfM4vGd), public navigation and light/dark smoke. See HANDOFF for exact scope and test limitations.

## Release verification

Always check actual GitHub `main` HEAD, the corresponding CI run, and current Vercel production SHA. A green test run is not proof that Vercel has deployed it; a READY deployment is not proof of live inference quality.
