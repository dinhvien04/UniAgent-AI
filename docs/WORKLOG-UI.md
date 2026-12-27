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

---

# UI-008 — Cosmo Hacks learning cockpit and guided demo

Date: 2026-12-26 (Asia/Bangkok). UI scope; owner-authorized direct main. Started from `70ce6fbbff5b1a7d2de0cd3a0226f023fbc92d7c` (exact Handoff run 51956342975 and Chromium run 51956342833 PASS); rebased scoped files on `5d23455f1e1fb3457cc83fc19554e4ce69e23a7b` (new sprint ownership docs/P0 worklog only). No PR, no backend, RAG, provider, agent algorithm, schema/version, shared build or DESIGN changes.

## UI deliverables

- Dashboard: recorded 7-day activity, previous-window comparison and active days; user-set rolling 7-day time target with progress; upcoming 7-day workload calculated only from dated unfinished tasks; original due/overdue, deadlines, grades and course task progress retained. No invented metrics. Goal is a separate device UI preference (not backup/student data); demo goal 300 min is explicitly sample and session-only.
- Planner: selected-week scheduled/completed counts and unfinished minutes; next scheduled task prefills the existing planner's topic/course/deadline/duration. Preview shows existing unfinished minutes per date, then explicit approval; existing tasks are not moved. Local deterministic plan, not an AI-optimized or automatically conflict-free schedule.
- Practice: recorded quiz correctness separate from flashcard self-rating, latest missed/self-rated-review per exact kind/source/question. No attempts = no accuracy score. Material-specific practice opens the existing replacement-confirmed generator only when its source title uniquely identifies a current material. No mastery claim or new scheduling algorithm.
- Assistant: real source counts, separate cited/returned vs further-reading lists, proposal count and pending confirmation, existing explicit validation and approve/dismiss retained. Demo starter questions use actual local knowledge retrieval and deterministic proposal contracts; no fabricated citations or approval.
- Guided demo URL `?demo=1#dashboard`: a separate in-memory sampleState, generated local practice from the sample notes (no pre-seeded practice outcomes), four-step guide (overview, planner, practice, assistant), sample label and exit on each route. No automatic provider inference, no access code, no writes to the normal workspace, language preference or goal, and no personal backup import in demo. Reload resets demo; normal functions/backup/import/AI connections remain. Existing first-run sample workspace explicitly marked on every route.
- Bilingual labels, bundled Lora, native progress semantics, keyboard focus, existing reduced-motion/3D flashcard behavior, responsive layouts. Source/title inputs escaped; no remote assets/dependencies.

## Adaptive Learning integration contract

Updated sprint WORKSTREAMS establishes that the independent AI workstream owns adaptive algorithms, spaced repetition and progress models. At both read baselines there is no dedicated adaptive module on main. UI deliberately uses read-only aggregates in `public/ui.js`: `studyWindow(state,dates)` and `reviewEvidence(state.practiceHistory)` for presentation, with no inferred mastery or scheduling. Existing `practiceHistory` entries {kind, question, source, selected, answer, correct, date} are the factual fallback; distinguish `quiz` outcomes from self-rated `flashcard` ratings. When an adaptive module lands, coordinate its exported read-only summary/recommendation contract (stable record/source IDs, reason/evidence, due date; no values if evidence unavailable) and reuse its real output instead of duplicating its ranking, priority or interval algorithm. Shared storage schema and API remain coordinator/AI-owned. Any suggested mutation must keep preview/explicit approval/revalidation. Do not claim full adaptive/spaced-repetition integration before that contract exists.

## Verification

- Scope: `public/app.js`, `public/design-system.css`, `public/i18n.js`, `public/ui.js`, `scripts/ui-smoke.mjs`, `tests/ui-study-cycle.test.mjs`, this worklog. No other role paths.
- Local tests: 261/261 PASS; build and handoff PASS, whitespace check PASS. Re-tested after 5d23455.
- First browser checkpoint `8a9c16c04b6e0b141de01c53f58480687e76dea0`, [Chromium 51957629039](https://github.com/dinhvien04/UniAgent-AI/actions/runs/51957629039): earlier desktop workflow and goal, plan, practice demo passed; failed source-card assertion because blockchain matched personal sample notes and returned excerpts without a separate citation card. Inspected actual desktop screenshots; changed the demo knowledge prompt to independent binary search to exercise its real cited knowledge-base path; corrected one-session grammar, added factual previous-window activity and Vietnamese demo tests. No failure hidden or relaxed.
- Integrated pre-adaptive browser checkpoint `cf21abf151bf087f8b4bdceda2169611d0157244`: [Chromium PASS](https://github.com/dinhvien04/UniAgent-AI/actions/runs/51957856039), [Handoff PASS](https://github.com/dinhvien04/UniAgent-AI/actions/runs/51957856067). Test-only branches are necessary because the local environment has no working Chromium executable; no PR and no production release before acceptance.
- Limitations: only Chromium matrix and isolated sample/mock/provider-free UI interactions; no independent Safari/iOS/Windows assistive-tech audit, no inference accuracy or live paid test claim. Current Tech Lead P0 evidence is separate in WORKLOG-P0. Adaptive algorithm integration depends on the independent module landing on main.

## Adaptive Learning landed during acceptance

- AI workstream published `e4c74d949bd50e0ceafe791eeb72b9009262c2bd` with `public/study-intelligence.js` and its documented contract. Integrated the real read-only `analyzeProgress` output (seven local-calendar days, explicit time zone, known/unknown daily capacity and review estimate) on dashboard, planner and review. No copied scheduling algorithm, backend or RAG changes.
- Dashboard shows known deadline shortfall, due/new review count and unknown availability distinctly. Planner offers optional daily availability and per-review estimate, shows allocated task/review time, known deficits and diagnostics; it is advisory, does not alter deadlines or automatically create tasks. Existing preview/approval remains the only plan mutation path.
- Review uses the module's new/due/overdue/scheduled states and evidence counts; opens the exact existing question after current-key validation, without rating or recording an attempt. Existing quiz correctness and self-rating evidence remain separate. Normal session budgets are not persisted; demo uses labeled sample estimates.
- HTTP deployment loads the module directly. The standalone offline HTML preview retains the original planning/practice tools with a clear unavailable note; the shared preview build script is coordinator-owned and unchanged.
- Integrated RAG workstream's unrelated commit `cf6312b` by fast-forward/reapplying UI-only changes. RAG and algorithm code are unchanged by this workstream.
- At Adaptive base `e4c74d9`: 286/286 unit tests and build PASS. Re-run against newest main and acceptance checkpoint before release.
- Integrated RAG v4 base cf6312b: 296/296 tests and build PASS; whitespace check PASS.
- Final adaptive + RAG checkpoint `676f491f14d026b5f96bd0055aa7734a748a24ce`: [Chromium PASS](https://github.com/dinhvien04/UniAgent-AI/actions/runs/51958372680) and [Handoff PASS](https://github.com/dinhvien04/UniAgent-AI/actions/runs/51958372736). 160 viewport/language/theme/route combinations, desktop and mobile interactive workflows, adaptive availability and exact review selection, source and explicit approval, demo isolation and offline preview. Reviewed actual desktop EN/mobile VI dashboard, adaptive planner, review and assistant screenshots. [Screenshot artifact](https://github.com/dinhvien04/UniAgent-AI/actions/runs/51958372680/artifacts/17916475350).
- Release procedure: direct fast-forward to main with unchanged tested UI/algorithm tree (only this evidence entry differs). Verify exact main Actions and Vercel status and visit the [guided demo](https://uniagent-ai-mu.vercel.app/?demo=1#dashboard). No PR. Current scope: frontend, UI tests, and UI worklog only. Live provider inference and native Safari/Windows assistive-technology checks are outside this browser acceptance.

---

# UI-009 — Folio competition readiness / Study Intelligence v2

Date: 2026-12-27 (Asia/Bangkok). Initial baseline `25c5fdc` (Handoff 52031508115 and Chromium 52031508220 PASS); integrated `bb6de53` (Study Intelligence v2) and `37a9d0d` (staged RAG V5 / local document extraction). Owner-authorized direct main after acceptance, no PR or force push. Tech Lead owns production verification and deployment.

## Implemented

- Dashboard: comparison of actual logged minutes over two seven-day windows with accessible values, shared scale, labeled previous period; completion and GPA remain based on available records. Learning pulse displays actual practice interactions, due/new reviews, next actionable module recommendation; no claim of mastery or invented metric.
- Planner: daily known/unknown availability, real v2 cumulative task risk explanations and focus blocks, optional future-minute goal forecast (separate from rolling dashboard target), recorded/remaining/planned minutes, confidence, deficit and free-slot suggestions. Session-only settings; no implicit mutations, no changed scheduling algorithm. Existing explicit plan preview/approval remains.
- Practice: compact evidence/history and jumps to quiz, cards, queue; answer progress, non-color-only feedback, keyboard focus, source labels; real v2 intervals, priority/relearn/material recommendations and separate per-course/source quiz vs flashcard evidence. Exact review item/current-source validation before opening; no automatically recorded rating.
- Assistant: bounded safe Markdown subset on AI replies (heading, emphasis, list, quote, table, fenced/inline code, copy), exact returned K/W citation buttons focus their corresponding source cards. Raw HTML, generated URLs and unmatched citation tokens remain text; no external generated links/images. Local/user/system output remains escaped. Real response metadata determines provenance/semantic-vs-lexical fallback label; partial response, pending state, quota/retry-after and draft recovery; no automatic fallback or retry. Epoch guards discard delayed responses/proposals after workspace replacement. Existing action validation and explicit approval preserved.
- Demo: labeled 2–3 minute suggested guided flow, concrete next steps and links, isolated sample data, no simulated AI result. Both VI/EN, Folio design tokens and bundled fonts, responsive and accessible feedback. No added external dependency.
- Agent 1: read-only v2 contract via existing Study Intelligence integration; no algorithm changes. Agent 2: V4/V5 ranking candidates are NOT activated according to RAG worklog; do not expose as operational. Document extraction is a trusted local Python/Poppler helper and pure chunk/retrieval contract only; no verified browser parser adapter exists. Do not wire helper into web/API or invent upload capability. Active source contract continues unchanged.
- Offline single-file preview retains original planning/practice and restricted AI UI; adaptive module is explicitly unavailable there. No backend, RAG, credentials, production config, global design/handoff documents or build scripts changed.

## Verification

- At v2 base: 344/344 local tests, build and handoff PASS. Added restricted Markdown/citation and localization unit tests, expanded browser matrix/flows for real evidence, v2 forecasts, mock Markdown/quota recovery and stale response discard.
- Local Chromium executable unavailable; use test-only GitHub Actions checkpoint before moving main. Provider responses in browser tests are explicit fixtures and do not prove live inference. No production access requested or attempted.
- Exact browser checkpoint `9de6f7822f46a9f44446e2d897bf17a63b4db2f1`: [Chromium PASS](https://github.com/dinhvien04/UniAgent-AI/actions/runs/52093797867), [Handoff PASS](https://github.com/dinhvien04/UniAgent-AI/actions/runs/52093797848). 160 combinations (8 pages × 5 viewports × 2 languages × 2 themes), desktop/mobile workflows, real study evidence, forecast/review selection, safe mock response/citation and approval, quota recovery, stale response discard, offline preview, Lora NFC/NFD shaping, no JS errors. Reviewed actual screenshots for desktop VI Light and mobile VI Dark dashboard, desktop/mobile demo planner, practice, Markdown/source and assistant states: readable text, contained horizontal code scrolling, no unintended overlap evident. [Artifact](https://github.com/dinhvien04/UniAgent-AI/actions/runs/52093797867/artifacts/17968999468).
- Latest concurrent main `33c910f` changes only the local document extractor, its tests and RAG worklog; no UI/runtime overlap. Fast-forwarded and reapplied exact tested frontend; 359/359 tests, build, whitespace check PASS. Direct main release after verified browser acceptance; final main Actions record links the complete integrated tree.
- Remaining: live AI/RAG and production acceptance are Tech Lead-owned, not claimed; real Safari/iOS/Windows assistive technology audit pending. Markdown deliberately excludes arbitrary links/raw HTML and full CommonMark/LaTeX. No PDF/DOCX web extraction until a verified browser adapter exists. No production access, PR or force push.

---

# UI-010 — Competition walkthrough and inspectable learning actions

Date: 2026-12-27 (Asia/Bangkok). Base `a66a60a407e79f82caeee30e10e9399dc5f55c6a`; exact [Handoff CI PASS](https://github.com/dinhvien04/UniAgent-AI/actions/runs/52095243604), [Chromium PASS](https://github.com/dinhvien04/UniAgent-AI/actions/runs/52095243657). Preserved UI-009 and Tech Lead's `111f586` material rename/source validation fixes. Owner-authorized direct main; no PR or force push. Production acceptance is Tech Lead-owned.

- Dashboard: expandable exact daily minutes table (both 7-day windows, dates and actual log values) alongside existing comparison bars; direct Practice navigation from Learning Pulse, corrected singular completion wording. The adaptive risk summary explicitly labels its preview end date, separate from the rolling week-ahead metrics.
- Planner: configurable exam/target date from today through 29 days ahead (default seven days), optional recorded-minute target and actual v2 forecast progress; first seven capacity cells visible, additional days expandable. Risk rows link to the actual task editor, with all additional risks available through disclosure. Uses unchanged Study Intelligence v2 date/risk/goal contract; no automatic tasks/session creation or study logging, no schema change. Availability, forecast date/goal remain session-only. Unknown and zero capacity are distinct.
- Practice: all due/new items (or current scheduled items when none due) accessible via a collapsed additional queue, exact item validation retained. Learning Pulse counts real quiz/flashcard interactions; no new scoring.
- Assistant: title-only rename note for normalized `edit_material` without text/course patch. For normalized `create_practice`/`create_flashcards`, expandable exact questions/options/answers/source labels before replacement, with a factual-check warning and localized summaries. All strings escaped; no inferred source validity or model correctness. Rejected stale approvals show Not applied with real reason, not incorrectly Dismissed. Existing validation/signature/revalidation and explicit approval/dismiss remain authoritative.
- Demo: compact guidance, expandable checklist for actual successful preview update, recorded practice, connected AI response with sources and applied proposal; no progress on navigation alone, not a mastery metric. Return to Overview CTA. Added bilingual judge walkthrough [DEMO_GUIDE.md](DEMO_GUIDE.md) with suggested 2–3 minute timing, actual prompts, expected fresh-sample effects, optional advanced flow, source/approval and quota/error boundaries. Not a measured completion duration.
- RAG V5 remains disabled (failed ranking gates); trusted local PDF/DOCX helper is not a web parser. Library explicitly explains binary import is unavailable and accepts already extracted text only. No fake upload control, no active retrieval/index/API/credential/config changes. Folio tokens, Lora, existing actions and local storage preserved; no dependencies.
- Scope: public/app.js, public/design-system.css, public/i18n.js, scripts/ui-smoke.mjs, docs/DEMO_GUIDE.md and this log. Tests: existing 361/361 local tests and build PASS; explicit v2 sample report for 7/14/30 days confirms 8 actual new reviews, 260 min remaining, 10 min known prefix shortfall at 90 min/day. Added real browser assertions for both-period table, date range, risk-task editor, expanded review queue, actual demo checklist and no mutation, mock exact title-only rename, inspect/dismiss/approve practice, escaped proposal content, stale rejection and binary-file boundary. Local Playwright launch unavailable (no installed Chromium binary); test-only GitHub checkpoint for real browser acceptance. Mock response fixtures not live inference.
