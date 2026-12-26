# Owner-authorized workstreams — direct main

Owner decision, 2026-12-26: sole maintainer; three independent ChatGPT sessions, one shared `main`. No routine PRs/manual review loop. Every agent owns a distinct scope; the coordinator manages shared workflow and global handoff. Current released integration baseline: `12d994f8c01d3b3ebd8e68054de00f2f8a9702bc` (PR #7 includes #5/#6; all closed/merged). Read latest main, not just this historical SHA.

| Session | Scope and files | First assignment |
| --- | --- | --- |
| AI / Agent | `api/agent.js`, `lib/agent.js`, `lib/precise.js`, `lib/request-guard.js`, `lib/practice-bank.js`, `public/workspace-agent.js`, `public/precise-agent.js`, `public/conversation.js`, agent/security/multi-turn tests, `scripts/eval-agent-live.mjs` | AI-002 / PERF-001: complete remaining real Vietnamese agent contracts, mixed commands, follow-up, ambiguity, safe approvals, provider failures and cost; improve only evidenced failures. |
| Knowledge / RAG | `public/knowledge*.js`, `public/academic-retrieval.js`, `lib/semantic.js`, `lib/vectors/`, retrieval tests, `scripts/eval-rag.mjs`, `scripts/rebuild-index.mjs` | AI-001 / DATA-001: improve Vietnamese and English retrieval relevance and out-of-scope abstention, use new dev examples and independent held-out evaluation; expand original sourced notes only when justified; keep candidate disabled unless gates pass. |
| UI / UX | `public/index.html`, `public/styles.css`, `public/app.js`, `public/i18n.js`, `public/ui.js`, UI assets, `scripts/ui-smoke.mjs`, UI/design/i18n/typography tests | UI-007: improve real usability, mobile layout, bilingual consistency, AI conversation/approval states and accessibility within Folio design; preserve all functions and storage. |

Do not edit another role's owned code without coordination. Shared build scripts, package.json, workflow configuration, DESIGN, AGENTS and global HANDOFF/TASKS/PROJECT_STATUS/CHANGELOG are coordinator-owned. If a cross-scope API/UI change is required, describe the contract in your worklog and coordinate. Each agent may maintain its own new tests under tests/ if scope is clear.

Per-role logs: `docs/WORKLOG-AI.md`, `docs/WORKLOG-RAG.md`, `docs/WORKLOG-UI.md`. Only your own log needs updating; include exact base, changed paths, test outcomes, live-versus-mock distinction, known limitations and next steps. Do not duplicate large evaluation output or raw credentials.

Publishing protocol: fetch main, work in scope, run npm test/build and relevant targeted validation, fetch again; if advanced, reapply only your own changes on top, never force push/overwrite. Commit/push tested work directly to main. Verify exact CI and Vercel deployment. If a newer valid commit supersedes yours, check your commit is an ancestor of new main and the eventual production commit. No manual deployment duplication, no PR unless owner requests one. Stop unsafe, untested or conflicting changes; preserve them as a safe checkpoint rather than pushing broken production.

Full post-fix Managed API live acceptance is still outstanding, as is independent RAG ranking acceptance. Current live-provider limitations are not hidden by release. Do not expose access codes/API tokens or weaken approval rules to make tests pass.

## Competition enhancement sprint (owner authorized, 2026-12-26)

- Coordinator / Tech Lead owns P0 live inference verification and any needed API Cloudflare, tool-validation, and provider transport fixes during this sprint. AI workstream should not modify those paths while P0 smoke is running; own independent adaptive-learning algorithms, study planning, weaknesses, spaced repetition, and progress analytics in dedicated modules/tests. Coordinate new UI contracts in worklogs.
- RAG workstream: curated academic breadth and bilingual retrieval, incremental real embeddings, independent candidate acceptance. Do not activate failed rankers or unindexed notes.
- UI workstream: Folio learning cockpit, adaptive-planning/analytics UI, demo-ready onboarding, mobile/bilingual/accessibility; integrate genuine state, not fabricated metrics.
- Direct main remains in effect. Track P0 in [WORKLOG-P0.md](WORKLOG-P0.md); the three workstreams keep their own logs. Avoid conflicting changes, use current main and normal fast-forward commits.
