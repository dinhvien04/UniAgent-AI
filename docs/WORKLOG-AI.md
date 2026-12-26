# AI / Backend workstream — AI-002, PERF-001

## 2026-12-26 — Scoped agent continuation

**Base:** `2a3689a4f98aa66792317e942af38834511d9343` on main (integrated PRs #5/#6/#7 already released). Exact base Handoff CI 51954769879 and UI CI 51954769857 PASS; Vercel status success. Follow owner-authorized direct-main workflow; no new PR. **Acceptance:** scoped offline fixes validated; full live AI acceptance and production latency remain BLOCKED, not DONE.

### Reproduced and corrected
- Mixed read/write commands previously could include a question in a task title (e.g. “Tạo task đọc sách; giải thích định lý Bayes”) or send both operations through one ambiguous tool-enabled request. Split explicit read clauses and independent actions; resolve exact facts/proposals locally, issue bounded read-only or scoped action subrequests for unresolved clauses, preserve each answer's citation mapping, flag incomplete operations. Counts are snapshot facts **before** any approval, not predicted after mutation. Cap remains eight clauses / three unresolved subrequests per turn.
- Added informal Vietnamese `t` / `mk` polite prefixes, task abbreviations with recipient, compact log units (`ghi 30p hnay`), and date follow-ups `nmai` / `ng mai` / `hnay`. Explicit note intent does not enable the study log tool. Preserve literal quoted task titles, including action verbs and semicolons; no inferred course from quoted text. Narrow total-task counts, dated counts and GPA mixed requests avoid the provider.
- Enforce explicitly named target identity for model-generated edit/status/delete proposals. Reject duplicate named targets and destructive guessed IDs; exact date edits require a unique complete task name. Keep existing unique known course-alias fast path. Detect explicitly dependent later clauses before local proposal generation (even if a coincidentally named existing task matches). Still require unchanged approval signatures; no automatic mutation.
- Reject incomplete/filtered model responses rather than expose partially returned function calls; cancel non-success upstream bodies. Keep existing model, auth, rate/concurrency and data boundaries.

### Files
- `api/agent.js`, `public/conversation.js`, `public/workspace-agent.js`, `public/precise-agent.js`, `lib/precise.js`
- `tests/agent-continuation.test.mjs`: 13 new regressions; existing 19-tool inventory and approval/security suites retained.
- `scripts/eval-agent-live.mjs`: nine application cases (two added mixed-command scenarios) + 19 raw provider tool contracts; existing 30-call hard budget. No new dependencies/shared workflow changes.
- Only this worklog; no Folio UI, RAG ranker/corpus/index, credentials, permissions or other workstream changes.

### Verification
- `node --test tests/agent-continuation.test.mjs`: new targeted cases PASS. Initial runs found note/log scope collision, quoted title course inference, and a regression in unique course alias; corrected and reran.
- `npm test`: **248/248 PASS**, including 235 existing tests and 13 new tests. `npm run build`: PASS. `git diff --check`: PASS.
- Synthetic provider tests assert exact tool allowlists, mismatched IDs, mixed read-only calls, citation remapping, partial errors, truncation and zero-call exact paths. No real provider responses are represented as mock passes.
- Actual opt-in `npm run eval:agent -- --live`: **BLOCKED**, exit 2, zero chat / zero embedding requests, zero live cases; authorized CF account/token not configured in this environment. No access code/token copied to Git, logs, or chat. GitHub connector lacks workflow-dispatch and local CLI is unauthenticated. Existing Handoff CI's manual `live_ai` workflow is the authorized way to run the suite using repository secrets if configured.
- No claim of independent model correctness, Managed API acceptance, production latency or independent RAG ranking acceptance. No changes to experimental ranker.

### Next
- Verify exact direct-main commit Handoff CI + UI CI and Vercel status (or eventual descendant if concurrent workstreams advance main).
- Run authorized Handoff CI manual `live_ai=true` on current main with configured secrets; inspect sanitized results for 19 tool contracts, nine end-to-end app cases and real RAG gates. Obtain separately authorized Managed production synthetic smoke. Repair real failures before marking AI-002/PERF-001 fully accepted.
- Limits: explicit read separators/question syntax are conservative; complex dependent operations need separate approval/turn. Mixed backend behavior applies to configured AI modes; the existing local-only chat controller remains UI-workstream-owned. Named-target check sees only bounded workspace rows; explicit approval checks remain necessary. Unnamed non-destructive model proposals still use existing review/validation; no automatic deletion from ambiguous names. Keep cost within existing per-process limits (not distributed quota).

### Concurrent-main verification
Before publishing, RAG advanced main to `30505114535d7c7e847b86c9d69c8f8303a1c545`. The compare-and-swap rejected the stale base; reapplied only the eight AI paths, no conflicts or overwritten RAG files. Combined candidate `npm test` **258/258 PASS**, `npm run build` PASS. The 10 additional tests belong to the RAG workstream.
