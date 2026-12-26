# Contributor handoff — UniAgent AI

## Current checkpoint — UI-004 (Folio preview)

**Date:** 2026-12-26 · **Status:** IMPLEMENTED — initial browser verification green; awaiting offline preview test and owner visual acceptance. **Branch:** `work/UI-004-folio-redesign`. **Base/main:** `4737cf10792d5cf1ae98fb6aed072f38c34f2e61`.

- Owner explicitly rejected Orbital refinements and authorized a complete visual reset, with preview before any production release. Main must remain unchanged until explicit approval. Baseline [Handoff CI](https://github.com/dinhvien04/UniAgent-AI/actions/runs/51891357907) and [browser CI](https://github.com/dinhvien04/UniAgent-AI/actions/runs/51891357971) passed.
- Folio uses a new academic editorial visual language: paper, forest, citron, serif headings, original local book mark and horizontal desktop navigation. Entire legacy stylesheets replaced; removed orbital raster asset and old favicon. New dashboard with number-led focus, task filter rail/ledger, ruled planner, course register, assistant rail, reading shelf, distinct study sheets and four settings panels. Existing state, escaped rendering, eight routes, API/core/RAG/provider/approval handlers, configuration, and production CSP retained. No runtime dependencies.
- Applied TypeUI fundamentals, Clean, Minimal, Professional, Spacious, Agentic, Bento composition techniques with independently selected brand tokens. New DESIGN.md and UI guidelines describe the branch-specific spec. The previous production is still Orbital.
- Initial candidate `76f60629fddcdec389a6255506491a07231474b1`: local 149 unit tests/build/handoff PASS; [Handoff CI](https://github.com/dinhvien04/UniAgent-AI/actions/runs/51895277556) and [actual Chrome browser CI](https://github.com/dinhvien04/UniAgent-AI/actions/runs/51895277471) passed 80 view/theme/viewport combinations, two workflows including approval, backup, safe empty reset and no JS errors. Reviewed screenshot artifact in desktop/mobile light/dark. [Vercel preview success](https://vercel.com/dinhvien04s-projects/uniagent-ai/6adLsB7RodtpYA7a8Maz9w3jkCcV); browser management page requires owner sign-in, so do not claim live preview was opened. Local Chromium wrapper has no executable.
- Added dev-only standalone HTML review generator with exact frontend/CSS, separate preview storage and disabled provider HTTP; browser CI exercises eight routes, theme and a local task on file origin. Screenshot and offline artifact are generated in CI only, not committed. Validate the next exact branch commit. Owner reviews preview, then explicitly authorizes release; no main changes or production deployment.

---

## Historical UI-003 release checkpoint

**Last checkpoint:** 2026-12-26  
**Task:** UI-003 — Orbital Focus (owner-authorized all-view refinement)  
**Status:** DONE — browser, visual and production acceptance verified.

**Base:** `57dd95fbc92a35cf3c9021f5f91a7111f035cea3` · `main`  
**Work branch:** `work/UI-003-orbital-refinement`

**Verified production code:** `9c30f9c66093b1754859e7846b1cc23c881f37fa` · `main`

## Current checkpoint — UI-003

- Owner authorized a comprehensive UI refinement and release only after successful verification. Inspected the existing production dashboard, assistant, tasks, planner, courses, library, practice, and settings. Existing hero consumed substantial vertical space, competing buttons and equal-elevation cards obscured hierarchy, controls needed larger targets, and the weekly grid needed a mobile reading mode.
- Chosen composition: Orbital Focus keeps navy/violet tokens and original 25 KB orbital artwork; prioritizes student deadlines/progress rather than a promotional hero. TypeUI fundamentals and Bento/Spacious, Clean/Professional/Enterprise, Agentic/Minimal, Cosmic/Perspective techniques were applied under `DESIGN.md` and `skills/uniagent-ui/SKILL.md`, without external branding or dependencies.
- Implemented compact data-driven hero; grouped metrics; accessible filter counts, icon actions, mobile day agenda, conversation-led assistant/context list, readable library cards, practice feedback and settings controls; responsive navigation drawer at 900px; explicit selected states, touch targets, reduced motion; retained CSS 3D flashcards. Preserved `uniagent-workspace-v1` and all action IDs, validated proposal/apply handlers, core/AI/API/provider/index/corpus and production security config.
- Changed `public/app.js`, `public/index.html`, `public/ui.js`, `public/design-system.css`, `scripts/ui-smoke.mjs`, `tests/ui-contract.test.mjs`, `DESIGN.md`, `docs/UI_UX_GUIDELINES.md`, `docs/TASKS.md`, `docs/CHANGELOG.md`, `docs/PROJECT_STATUS.md`, this handoff. No changes to credentials, production dependencies or storage schema.
- Baseline exact `57dd95f`: 146/146 unit tests, build and both GitHub Actions green ([handoff](https://github.com/dinhvien04/UniAgent-AI/actions/runs/51888805019), [browser](https://github.com/dinhvien04/UniAgent-AI/actions/runs/51888805062)); Vercel status success, production public route inspected. UI-002 accepted. Local baseline and updated tests/build/handoff passed. Local Chromium wrapper lacked its executable; official Playwright download was blocked (403), so the real browser gate ran on the isolated GitHub Actions branch before publishing the final correction. Smoke expanded to five viewport sizes, light/dark and two workflow suites including persistence/plan preview/mock proposal approval. No live provider inference asserted.
- CI infrastructure: branch candidate `670d7cfe7558af7c2de5c38871c08af53f5cd389` passed [Handoff CI](https://github.com/dinhvien04/UniAgent-AI/actions/runs/51890169177) with 148/148 and Vercel preview success. Both push and PR browser jobs remained in browser installation for several minutes. The UI workflow now installs pinned Playwright separately with bounded npm fetch retries, detects working runner Chrome and otherwise installs Chromium with dependencies. This is a test-only fallback, not a production dependency.
- Browser and visual acceptance: `00d8e5a5a17c5adf6900dfc6b4729bf1ffb33d34` passed [Handoff CI](https://github.com/dinhvien04/UniAgent-AI/actions/runs/51890778697) and [browser CI](https://github.com/dinhvien04/UniAgent-AI/actions/runs/51890778715). Reviewed all 46 real sample-workspace screenshots (desktop/mobile all eight views in both themes; tablet/320px dashboard and calendar; desktop/mobile flashcards). Found a mobile sample notice wrapping excessively; corrected it to a readable two-column grid with the action beneath text, and added bounding-box assertions. Final candidate `d365fefd3ea24930b4446af04b27016058bc1dce`: [Handoff CI PASS](https://github.com/dinhvien04/UniAgent-AI/actions/runs/51891086082), [browser CI PASS](https://github.com/dinhvien04/UniAgent-AI/actions/runs/51891086055), Vercel preview status success. Chrome 158.0.8127.88 / Playwright 1.56.1: 80 view/theme/viewport combinations (1440, 1024, 768, 390, 320px), two workflow suites, no JS errors. Visually inspected corrected 320/390px light/dark dashboard screenshots; no overlap or awkward notice wrapping. Preview URL was protected by Vercel authentication; screenshots were rendered by CI, not preview.
- Release: [PR #1](https://github.com/dinhvien04/UniAgent-AI/pull/1) was merged while work was underway, at `69a411c2d836542805b3dbd605bc690c05b02741`. Preserved both histories and integrated the final verified candidate without force-pushing or overwriting unrelated work. Main code commit `9c30f9c66093b1754859e7846b1cc23c881f37fa` has exactly the tested candidate tree. [Main Handoff CI PASS](https://github.com/dinhvien04/UniAgent-AI/actions/runs/51891217067) and [main browser smoke PASS](https://github.com/dinhvien04/UniAgent-AI/actions/runs/51891217045); local 148/148 unit tests, build and handoff PASS. [Vercel deployment](https://vercel.com/dinhvien04s-projects/uniagent-ai/58QpoQJ8SVAQRjPKW5A7EpCZSAJM) commit status success. Independently opened the public production alias with a cache-busting query and confirmed the new data-driven headline, sample notice, grouped metrics, artwork and navigation to all eight view headings. First navigation with a previously used URL showed a cached older app; fresh query returned the new UI. No real student data changed. No live provider inference or full WCAG/conventional cross-browser audit claimed.
- Next agent: UI-003 is DONE. This handoff is a documentation-only follow-up; verify its own exact latest main CI and Vercel status before new work. Retain Orbital Focus; follow DESIGN.md, the UniAgent skill and UI standards. Start only the next explicitly authorized task; no unsolicited backlog work.

## Prior UI-002 checkpoint (preserved)

### UI-002 (2026-12-26)

- Requested scope: research the publicly identifiable UI design skills shared by Neo Ngô, integrate reusable instructions into UniAgent AI and update the handoff for other authorized accounts. Main before this change: `d54c86db91106545db2d09533a3e1bec8b0a45f4`. Its [Handoff CI](https://github.com/dinhvien04/UniAgent-AI/actions/runs/51883310740) and [UI browser smoke](https://github.com/dinhvien04/UniAgent-AI/actions/runs/51883310747) both passed. The new commit's checks must be verified separately.
- Added root `DESIGN.md` (real Orbital CSS tokens and component contracts), `skills/uniagent-ui/SKILL.md` (active project-specific agent workflow), `skills/README.md` (sources, conflict rules and task-to-reference mapping), five original TypeUI fundamentals plus overview, nine generic style instruction files and the entire 67-entry upstream catalog index. Added local MIT licenses and pinned source revisions; external examples are optional references, not product requirements. The remaining catalog entries are linked, not locally copied/activated. No runtime dependency, product code, CSS, API, credentials or deployment configuration changed.
- Updated root and docs AGENTS, UI guidelines, README, task queue and changelog; added `tests/design-skills.test.mjs` for design documentation contracts and file references. Verification status: inspect latest Handoff CI for exact SHA, run `npm run handoff` if needed; no visual redesign was performed, so no new screenshot or live provider inference result is claimed by this task.
- Provenance: the verified recommendation is TypeUI by Bergside, not skills authored by Neo Ngô; Facebook was not fully accessible, and indexed video titles alone cannot establish every skill he featured. ThreeUI is optional inspiration only; do not install React/Three.js or import assets without scope and license review.
- **Next agent:** every frontend/UI/UX request must start with `AGENTS.md`, `DESIGN.md`, `skills/uniagent-ui/SKILL.md`, and `docs/UI_UX_GUIDELINES.md`. Use the map in `skills/README.md` to read only relevant TypeUI modules, retain the existing Orbital design system, preserve all functions, and verify the UI with actual browser evidence. Do not blindly mix dozens of styles or copy another product's interface. GitHub access is sufficient to read this pack; no personal skill install or TypeUI account is required.
- Remaining work: confirm exact CI for UI-002, mark task DONE only when verified; independent production smoke/live inference remains outside this documentation task. Continue the next owner-authorized task from the queue, not an unsolicited redesign.

## Previous session transfer / resume checkpoint (2026-12-26)

The owner is pausing this development session and moving to another authorized account. Resume from GitHub, not from the old chat's memory.

- Repository: [dinhvien04/UniAgent-AI](https://github.com/dinhvien04/UniAgent-AI); default branch: `main`; production: [uniagent-ai-mu.vercel.app](https://uniagent-ai-mu.vercel.app/).
- Main immediately before this documentation-only handoff: `9bd6f603513e10902716feff1871f7e50ee1b5fa`. GitHub branch listing confirmed `work/UI-001-orbital-workspace` at `8ba70170690c85e791b2bd03e03db7a682fae290`; the tested redesign is already present in main. No new application code was written in this transfer session. No further implementation task was started. Unpushed work from other sessions cannot be inferred from this checkpoint.
- Exact pre-handoff main verification: [Handoff CI — success](https://github.com/dinhvien04/UniAgent-AI/actions/runs/51875371694) and [UI browser smoke — success](https://github.com/dinhvien04/UniAgent-AI/actions/runs/51875371718), both for SHA `9bd6f603513e10902716feff1871f7e50ee1b5fa`. The GitHub Vercel commit status also reported success ("Deployment has completed"). This transfer did not independently check the production alias, live routes, or live model inference; verify those in the next session. The new documentation commit will have its own CI/deployment status.
- Application baseline: UniAgent 4.0 (package version 0.4.0), Node.js 22+, dependency-free HTML/CSS/ES modules, localStorage, Vercel serverless API, optional Cloudflare Workers AI, approval-gated 19-tool agent, 304 original academic notes across 19 subjects, 43 authored practice questions, BGE-M3 1,024-dimensional int8 vector index and lexical fallback. Read the README and architecture map for exact behavior and limitations.
- UI: Orbital Workspace redesign completed across eight views, desktop/mobile and light/dark; CSS 3D hero and flashcards. The implemented UI is in GitHub. Figma reference and design conventions are in `docs/UI_UX_GUIDELINES.md`. Separate unsaved design work or third-party workspace access is not transferred by this file.
- No credentials, student data, or access codes are included. Connect GitHub with write access to this repository if changes are requested; connect the authorized Vercel project and Cloudflare account when deployment or live AI verification is needed. Check existing environment configuration by variable name only (`CF_ACCOUNT_ID`, `CF_AI_TOKEN`, `CF_AI_MODEL`, `UNIAGENT_ACCESS_CODE`); do not copy, print, reset, or commit their values. Figma/MagicPath access is separate and needed only if design work requires it.
- First action: read root `AGENTS.md` and the documents it links, fetch latest main and verify the exact latest Handoff CI report, check Vercel production, and determine the owner's next requested task. Run `npm run handoff` if the CI report is unavailable. Before modifying code, inspect relevant files and use a work branch for unfinished work. Do not redo the completed redesign or begin backlog work without authorization.
- Recommended remaining work, when requested: AI-001 independent bilingual RAG evaluation; SEC-001 security and tool validation audit; AI-002 multi-turn reasoning; DATA-001 additional original sourced academic notes and index rebuild; DOC-001 safe document extraction; PERF-001 inference performance. The actual priorities and acceptance criteria are in `docs/TASKS.md`.

## Progress

- Redesigned shared app shell and all eight screens (dashboard, AI assistant, tasks, study planner, courses, study materials, practice, settings) using shared light/dark tokens and responsive layouts.
- Added original generated 480×480 WebP orbital artwork (25,398 bytes), local glyphs, layered CSS 3D dashboard hero, animated 3D flashcard with explicit accessible states, mobile drawer and reduced-motion support.
- Created editable Figma dashboard/token board and MagicPath dashboard wireframe. The implementation is original CSS/JavaScript, not a complete exported Figma app. Added permanent UI standard in `docs/UI_UX_GUIDELINES.md`.
- Agent logic, corpus/vector index, storage key/schema, server API, credentials, and production CSP retained. Local server now serves WebP. No new runtime dependency.

## Changed files

`public/index.html`, `public/app.js`, `public/ui.js`, `public/design-system.css`, `public/assets/orbital-core.webp`, `server.mjs`, `package.json`, `scripts/ui-smoke.mjs`, `tests/ui-contract.test.mjs`, `.github/workflows/ui.yml`, `scripts/handoff.mjs`, `tests/handoff.test.mjs`, `README.md`, `AGENTS.md`, `docs/AGENTS.md`, `docs/UI_UX_GUIDELINES.md`, `docs/HANDOFF.md`, `docs/TASKS.md`, `docs/PROJECT_STATUS.md`, `docs/CHANGELOG.md`.

## Verification

- Local: `npm test` 143/143 PASS (138 existing + 5 UI contracts), `npm run build` PASS, `npm run handoff` PASS; local files match the starting repository snapshot but no local Git checkout was available.
- Local Chromium launch failed because its executable was absent in this environment; no rendered local result claimed. Added an isolated Playwright CI workflow using sample data only. First preview Handoff CI passed; Vercel preview READY, but browser workflow failed during installation because ubuntu-latest resolved to 26.04 (unsupported by pinned Playwright). Fixed by pinning runner to ubuntu-24.04. Inspect [UI browser smoke](https://github.com/dinhvien04/UniAgent-AI/actions/workflows/ui.yml) and [Handoff CI](https://github.com/dinhvien04/UniAgent-AI/actions/workflows/handoff.yml) for the exact work/release commit, fix failures, and verify production independently.
- On tested code commit `c67e064`: [Handoff CI PASS](https://github.com/dinhvien04/UniAgent-AI/actions/runs/51874895472), [Chromium UI CI PASS](https://github.com/dinhvien04/UniAgent-AI/actions/runs/51874895471): 32 view/theme combinations (8 × 2 × 2), two workflow suites (desktop/mobile), no JavaScript errors. Screenshots are available as temporary workflow artifact. Vercel preview READY at the same SHA. Downloaded and visually inspected the ten screenshot artifacts: desktop light/dark and flashcards appeared coherent, but mobile hero art overlapped the CTA. Corrected the flex sizing, topbar wrapping and redundant mobile dashboard task button; added explicit mobile hero bounding-box regression. The initial preview was protected by Vercel authentication; screenshots came from CI, not a live preview browser.
- Final mobile-corrected code `8ba7017`: [Handoff CI PASS](https://github.com/dinhvien04/UniAgent-AI/actions/runs/51875195952), [Chromium UI CI PASS](https://github.com/dinhvien04/UniAgent-AI/actions/runs/51875195918), again 32 view/theme combinations and two workflow suites, no JavaScript errors. Explicit hero bounding-box test passed; reviewed fresh mobile light/dark screenshots, artwork no longer overlaps CTA. Vercel preview READY at that exact SHA.
- Automated provider tests use mocks; live LLM quality is not established by redesign testing.

## Open items / next action

1. The corrected code passed both CI workflows, visual review and preview readiness. Exact pre-transfer main CI passed (see session transfer checkpoint above). Verify the latest documentation commit's CI and independently confirm production Vercel READY, intended SHA and public route smoke. Future contributors must obtain current evidence rather than relying on this historical checkpoint.
2. Future UI changes must read the UI guide; keep 3D purposeful and fast.
3. No unfinished implementation; release verification is external. AI-001, SEC-001 and remaining backlog remain out of scope until authorized.

## Checkpoint template

- Task ID / goal:
- Status: IN_PROGRESS / BLOCKED / IMPLEMENTED / DONE
- Branch and base / last known SHA (verify remote after push):
- Completed work:
- Changed files:
- Test/build commands and actual outcomes (including failures):
- Production deployment SHA / state, if applicable:
- Remaining work / blockers / owner decisions:
- Exact next action:
- Privacy: no keys, access codes, private content or sensitive logs.
