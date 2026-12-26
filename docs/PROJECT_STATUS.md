# Project status

**Project:** UniAgent AI — academic workspace for Cosmo Hacks 2026.
**Repository:** [dinhvien04/UniAgent-AI](https://github.com/dinhvien04/UniAgent-AI) · [Production](https://uniagent-ai-mu.vercel.app/)
**Source of live status:** [Handoff CI runs](https://github.com/dinhvien04/UniAgent-AI/actions/workflows/handoff.yml). Match the run to the current commit; alternatively execute `npm run handoff`.

## Verified starting point (2026-12-26)

At base commit `3dbf6458aaf1e658b73fc0084b861b28797a6d1f`, the application was version 0.4.0 / UniAgent 4.0, with 304 academic notes, 19 categories, 19 allowlisted agent tools, and an int8 BGE-M3 index (1,024 dimensions). The original 132 tests and build passed locally; the corresponding Vercel production deployment was READY. These are historical baseline results, not a claim about subsequent commits.

## Current capabilities and boundaries

- Orbital Workspace design system and CSS 3D interactions; UI-003 Orbital Focus refinement of all eight views is DONE (verified code commit 9c30f9c, 148 tests and 80 browser combinations; Vercel success and public eight-view smoke); see `docs/UI_UX_GUIDELINES.md` for design and UI verification standards.
- Local-first course/task/grade/study planner, searchable notes, quiz, flashcards and practice history.
- Hybrid academic and personal-excerpt retrieval with source references; optional managed or bring-your-own-key Workers AI.
- No account synchronization, PDF/DOCX binary parsing, distributed quota, or backend student database in the existing release.
- User approval and revalidation are required for AI-proposed workspace mutations.
- LLM/provider quality must be checked through authorized live tests; automated API tests generally use a mocked upstream.
- `docs/HANDOFF.md` is the latest contributor checkpoint, `docs/TASKS.md` tracks work priority, and `docs/ARCHITECTURE.md` documents the system.
- The automated report exposes only public project metadata and test/build summaries, not secrets, prompt text, logs, or student data.

## Pending preview — UI-004

Folio is a full visual redesign on `work/UI-004-folio-redesign`, browser-tested and pending owner visual approval. Orbital remains current production. See HANDOFF for preview verification.

## Release verification

Always check actual GitHub `main` HEAD, the corresponding CI run, and current Vercel production SHA. A green test run is not proof that Vercel has deployed it; a READY deployment is not proof of live inference quality.
