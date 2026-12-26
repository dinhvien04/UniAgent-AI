# Project changelog

Entries describe repository changes; release and deployment verification is recorded separately. Check Git history and Handoff CI for exact commit and test results.

## 2026-12-26 — AI-002 integrated review (PRs #5 + #6; unreleased)

- Unified independent agent-intelligence and multi-turn candidates, preserving bounded topic/date resolution, lexical/embedding source selection, strict intent and approval. Added capped per-clause provider proposals, exact date-count safeguards, academic prompt refinements and combined browser flows.
- 235 local tests; targeted actual Workers AI via connector fixed two same-tool edits and verified three Vietnamese read-only cases. Full post-fix live suite, exact CI/browser and production acceptance remain blocked; retrieval candidate gates fail, so no runtime ranker switch.


## 2026-12-26 — AI-002 reviewer fixes (draft PR #5)

- Real provider benchmark: 18/19 tool contracts, 4/5 application cases; fresh V2 hybrid Recall@8 30/38; experimental ranker fails gates. Fix literal Vietnamese note preservation, exact named deletion and exact repeated duration edits; retain approval and non-exact provider test. 214 tests/build PASS, release remains blocked. See current evaluation/handoff.

## 2026-12-26 — AI-002, comprehensive agent intelligence (blocked review branch)

- Clause-scoped multilingual intent, local task creation and independent action proposals, bounded clarification, consistent reference retrieval, provenance/citation and response guardrails, compact context, frozen v2 RAG evaluation and explicit real Workers AI suite. 211 offline tests pass; experimental retrieval candidates fail non-regression and remain evaluation-only. Actual live attempts BLOCKED (0 requests); no release. See AI_AGENT_EVALUATION.md.

## 2026-12-26 — SEC-001, agent security hardening (merged PR #4)

- Unified bounded topic resolution across browser, lexical and semantic paths; explicit subject changes no longer inherit old evidence, generic unresolved follow-ups ask for clarification, and recognized workspace date follow-ups use fresh counts, task lists and recorded time. Added 17 regressions and desktop/mobile browser chat scenarios; no change to authorization, approval or index. See MULTITURN_EVALUATION.md.

## 2026-12-26 — SEC-001, agent security hardening (merged PR #4)

- Bound streamed API request and upstream JSON, preserve split UTF-8 in local HTTP, reject cross-site metadata, enforce schema and intent gates, add process-local rate/concurrency caps, bind normalized proposal to approval and add 17 regression tests. Merged at 5831255; no independent live provider claim; see security audit.

## 2026-12-26 — AI-001, independent retrieval benchmark

- Added frozen paired Vietnamese/English holdout with 76 academic prompts across 19 subjects and 16 negatives, offline and opt-in live retrieval evaluation, per-language/subject metrics and misses, and regression tests. Offline results recorded; live hybrid remains blocked on authorized provider credentials. No runtime ranking, API, UI, corpus, index or dependency changes.

## 2026-12-26 — UI-006, Vietnamese typography

- Fixed platform-dependent serif fallback for Vietnamese diacritics by bundling original Lora Regular (SIL OFL), using safe local sans fallback, loosening Vietnamese display tracking and line height, and testing actual font loading and composed/decomposed glyph shaping. Existing bilingual UI, data and backend remain unchanged.

## 2026-12-26 — UI-005, bilingual interface

- English and Vietnamese interface localization across all eight views, navigation, dialogs, notices, date formatting and accessibility labels. Device-local independent preference; source content and existing data remain unchanged. Expanded browser matrix to include both languages.

## 2026-12-26 — UI-004, Folio

- Complete visual reset from Orbital to original paper/forest/citron academic workspace; new horizontal navigation, typography, visual language and all eight page compositions. Retained all workspace actions, persistence, AI and backend security; no runtime dependencies. Released to main after owner approval and verified on production; see HANDOFF.

## 2026-12-26 — UI-003, Orbital Focus

- Refined all eight views using the existing Orbital identity and relevant TypeUI fundamentals/styles: data-led dashboard, grouped metrics, concise operational lists, mobile agenda, conversation-first assistant, improved library/practice/settings and shared accessible controls. Retained local artwork, CSS depth and reduced motion; no runtime dependencies, data schema, RAG or server changes. Extended browser coverage to five screen sizes and two themes, including approval, persistence, and mock-provider proposals. Split browser setup and prefer the CI runner’s working Chrome executable, with the pinned Playwright Chromium fallback. Visual inspection identified and corrected excessive mobile sample-notice wrapping; added a readability regression check.

## 2026-12-26 — UI-002, portable UI/UX skills

- Added root DESIGN.md, a project-specific Markdown skill, curated MIT-licensed TypeUI fundamentals and nine style references, and the complete 67-entry upstream catalog index. Documented sources, precedence, optional ThreeUI research and access limits. Linked the workflow from contributor instructions and handoff; added a documentation regression test. No app code, provider configuration or runtime dependencies changed.

## 2026-12-26 — UI-001, Orbital Workspace

- Redesigned the eight workspace views with shared design tokens, responsive dark/light shell, 3D dashboard motif and flashcard flip. Added local original WebP artwork, keyboard/reduced-motion improvements, optional browser smoke tool and UI contract tests. No agent, corpus or provider changes.
- Added `docs/UI_UX_GUIDELINES.md` as the UI source-of-truth guide, with Figma reference and browser test workflow.

## 2026-12-26 — OPS-002, documentation organization

- Moved the six full handoff documents under docs/, keeping only a short root AGENTS.md entry point. Updated README, automated report links and validation tests. App behavior and workflow triggers are unchanged.

## 2026-12-26 — OPS-001, repository handoff

- Added shared contributor instructions, project status, architecture, task queue and handoff checkpoint.
- Added dependency-free `npm run handoff` to report actual Git state, public AI metadata and test/build results, plus a GitHub Actions job summary and downloadable report.
- App, knowledge corpus, provider configuration and existing workspace functions remain unchanged.

## UniAgent 4.0 — 2026-12-26

- Base `3dbf645`: Hybrid multilingual academic RAG, 304 notes, bundled BGE-M3 vectors and 19 categories.
- Original 132-test baseline and production deployment verified on 2026-12-26. This is historical, not a claim for future commits.

## UniAgent 3.0 — 2026-12-25

- `bbdb3ef`: bilingual knowledge retrieval, curated practice and source-grounded assistant.
- `ed7911f`: clarified null hypothesis terminology and added regression coverage.
