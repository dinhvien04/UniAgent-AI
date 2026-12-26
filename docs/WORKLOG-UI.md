# UI / UX worklog

Owner-authorized UI workstream · Folio 2.0 · UI-007 · 2026-12-26 (Asia/Saigon)

## Baseline and scope

- Starting main: `2a3689a4f98aa66792317e942af38834511d9343`. Sole-maintainer direct-main workflow in `docs/WORKSTREAMS.md`; no PR.
- Read `AGENTS.md`, `docs/AGENTS.md`, `docs/WORKSTREAMS.md`, `DESIGN.md`, `docs/HANDOFF.md`, `docs/UI_UX_GUIDELINES.md` and repository TypeUI skills. Followed Folio editorial palette, bundled Lora, functional agentic layout, responsive and accessibility guidance.
- UI-006 Vietnamese Lora font correction is already integrated; no font change, no duplicate redesign. Existing eight routes, 3D flashcards, local-first storage, theme/language prefs, approval/revalidation and AI/RAG behavior retained.
- Live production baseline audit: the utility column took visual priority, the composer was below the fold, proposal state lacked an independent status, switching theme/rerender could lose drafts, and native upload and one flashcard label were inconsistent in Vietnamese.

- While UI testing was running, main advanced to RAG workstream commit `30505114535d7c7e847b86c9d69c8f8303a1c545`. The changed paths are disjoint; reapplied only UI files/log on top of that commit without modifying RAG code.

- AI workstream also advanced main to `7d927664df5b6b271be0514626681e30fe49f3e6`. Its paths are disjoint from UI; repeated integration on top of it to test chat behavior without modifying AI code.

## Change set

- `public/app.js` and `public/design-system.css`: conversation-first desktop layout, responsive mobile stack; compact header and welcome, explicit draft-only starter questions, author labels, differentiated provenance and sources, visible processing/error states. Each proposal has a separately labeled pending/applied/dismissed state; action handlers still call the existing validation/apply functions.
- Composer: keep drafts in memory during the page session (never browser storage or backup), count characters, disable empty/busy submissions, Ctrl/Command+Enter, allow typing the next draft while an asynchronous response is pending, preserve scroll when reading earlier messages. Clear drafts upon workspace replacement. Starter prompts and knowledge shortcuts prefill only; do not submit or mutate a record.
- `public/index.html` and CSS: mobile drawer close control, keyboard focus containment/return, inert background, accessible labels; maintain pointer/scrim/escape behavior.
- `public/i18n.js`: bilingual new states and controls, translate flashcard review action, replace native upload control presentation with localized keyboard-accessible label (native OS chooser unchanged), preserve original user content, provider outputs and machine identifiers. Vietnamese priority tags use natural capitalization.
- Existing Folio tokens and bundled font, no runtime dependencies or external assets; CSS transitions and existing reduced-motion rules.
- `scripts/ui-smoke.mjs`: expanded actual Chromium matrix and interaction assertions, including draft persistence, keyboard, mobile drawer, proposal states, mocked delayed response, and escaped model output.

## Verification

- `npm test`: 235/235 passed locally; `npm run build`: passed; `git diff --check`: passed.
- Integrated base 3050511: 245/245 local tests and build passed; staged path list contains only the five UI source/test files and this worklog.
- Integrated AI + RAG base 7d92766: 258/258 local tests, build and whitespace checks passed. Reused exactly the tested UI source/test changes.
- Browser-only checkpoint `fb1f7e0e43b16c7742711e78a08b71f85d7dc9aa` on `work/UI-007-browser-checkpoint` because the local environment lacks a Chromium binary. No PR or production publication for the checkpoint. Exact [Chromium run](https://github.com/dinhvien04/UniAgent-AI/actions/runs/51955408781); [handoff run](https://github.com/dinhvien04/UniAgent-AI/actions/runs/51955408745).
- Chromium checkpoint: PASS — 160 combinations (8 views × 5 viewport sizes × 2 languages × 2 themes), two desktop/mobile workflows, offline HTML smoke, Lora NFC/NFD shaping, no JavaScript errors. Handoff CI PASS. Reviewed actual desktop Vietnamese Light, mobile Vietnamese Dark and desktop/mobile pending-approval screenshots in the browser artifact. No horizontal overflow in the tested matrix.

- RAG-integrated checkpoint `973157163c78207cff4108a816add630c72ddfec`: [browser run PASS](https://github.com/dinhvien04/UniAgent-AI/actions/runs/51955626628), [handoff run PASS](https://github.com/dinhvien04/UniAgent-AI/actions/runs/51955626643).
- Final all-streams checkpoint `efae08803caca93fed3c5d8b8aa6b34a7a24a6d1`: [browser run PASS](https://github.com/dinhvien04/UniAgent-AI/actions/runs/51955749707), [handoff run PASS](https://github.com/dinhvien04/UniAgent-AI/actions/runs/51955749692). Both starter questions verified against the current local workspace in English and Vietnamese. Only this log is updated after those tests; the code/tree content of the five UI paths is identical to the tested checkpoint.
- Release: owner-authorized direct fast-forward to main after browser acceptance. Check [main Actions](https://github.com/dinhvien04/UniAgent-AI/actions), [production](https://uniagent-ai-mu.vercel.app/#assistant), and exact commit deployment status for current release verification.

## Limitations / next steps

- Mocked provider replies test frontend handling only; no live paid provider inference or RAG changes, and no credentials used. Browser tests operate on isolated sample data.
- Verify current main SHA / exact Actions checks / Vercel production before marking release; live UI audit on actual production. Real Safari/iOS, Windows Chrome Vietnamese rendering and assistive technology review remain recommended; automated Chromium is not proof of full WCAG conformance.
- Coordinator retains ownership of global HANDOFF, DESIGN, status/task and CI configuration. This role log is the UI-specific handoff.
