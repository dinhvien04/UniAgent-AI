# AI-002 — multi-turn regression evaluation

**Scope:** owner authorized AI-002 on 2026-12-26. Base main `5831255f6141fcec1e1de235ae65065b8b015173`; review branch `work/AI-002-multiturn-reasoning`. This is a functional regression suite, not independent retrieval or answer-accuracy evaluation. It does not modify AI-001's frozen holdout, index, corpus or provider.

## Root cause and fix

| Reproduction (messages shown in order) | Observed base behavior | Candidate behavior |
| --- | --- | --- |
| “Giải thích khóa ngoại” → “Cho ví dụ” → “Giải thích thêm” | Only the last generic user turn was inherited; no lexical notes. | The nearest substantive user topic is retained for the bounded chain; note `is-key`. |
| “What is binary search?” → “Give an example” → “Explain further” | The semantic query was “Give an example\nExplain further”; no lexical evidence. | One consistent topic for lexical/embedding and personal-material selection; note `alg-search`. |
| “Giải thích khóa ngoại” → “Cho ví dụ về quasar” | Unrelated `is-key` evidence was returned because substring-based detection treated a named new topic as a follow-up. | No old-topic evidence; the explicit query is unchanged. |
| “Giải thích khóa ngoại” → “Xin chào” → “Cho ví dụ” | Generic text still triggered embedding; an old action could also become a topic. | Ask for the missing topic without a provider call, no tool or source. |
| “Hôm nay có bao nhiêu task?” → “Ngày mai thì sao?” | No deterministic answer; old date selection was appended indiscriminately in the browser. | Recompute the unfinished due count from the current date-specific calendar row; no provider call. |
| “Hôm nay tôi đã học bao lâu?” → “Hôm qua thì sao?” | No deterministic answer. | Recompute recorded minutes from the current snapshot, or abstain if missing. |

Previously the browser, lexical search and semantic search had different heuristics. The browser appended the prior question to **every** short prompt, potentially transmitting unrelated private excerpts. Lexical and semantic logic considered substring matches and only the most recent user message, not a chain. The API sent only four conversational messages, so the original subject could be lost in long follow-ups. The solution is a shared bounded resolver with strict whole-phrase follow-up detection and fresh workspace selection. The API sends the resolved read-only focus as *untrusted data*, not as an instruction. Tool routing still uses the actual prompt and the existing SEC-001 clarification policy, never the expanded retrieval query.

## Real test run

Node v24.24.0. The exact same new regression suite was copied into an isolated checkout of the base SHA and then run on the candidate:

| Command / gate | Base | Candidate |
| --- | --- | --- |
| `node --test tests/multiturn.test.mjs` | 3 passed, **14 failed**, exit 1 | **17/17 passed**, exit 0 |
| `npm test` | 179/179 passed (existing tests) | **196/196 passed**, including all 179 existing tests |
| `npm run build` | PASS | PASS |
| `node scripts/build-preview.mjs /tmp/UniAgent-Folio-preview-ai002.html` | Not run for baseline | PASS |
| `git diff --check` | Clean | PASS |
| `npm run test:ui` | Exact base GitHub browser CI PASS | Local launch unavailable: Chromium wrapper exits 127 (missing `/usr/lib/chromium/chromium`); run exact branch browser CI. |

Actual Node summary on candidate:

```text
ℹ tests 196
ℹ suites 0
ℹ pass 196
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
```

The 17 new cases cover VI/EN chains, explicit subject changes (including unsupported subjects), greeting/action/malformed history boundaries, eight-message expiry, fresh private material selection, date-scoped task count/list, recorded study minutes, day-after-tomorrow parsing, missing/malformed snapshot rows, unchanged authorization, failed embedding, actual API payload/citation wiring, and inference-free date/clarification responses. Provider responses are mocks; no live embedding vectors or answer quality are measured. Browser smoke adds real local conversation flows on desktop/mobile, checks task counts against the stored sample workspace, two successive academic follow-ups, new subject, zero proposed actions and unchanged data.

## Repeat and review

1. Check out this branch; run `node --test tests/multiturn.test.mjs`, `npm test`, `npm run build`, `npm run handoff`.
2. In local mode, reproduce the conversation pairs above. To check stale evidence, switch from an academic topic to a different explicit topic. To check dates, add a synthetic task due tomorrow, then ask the two date questions; repeat after changing/completing the task.
3. Run the browser smoke workflow with its pinned test-only Playwright/Chrome configuration. Check the exact branch SHA and PR checks, not only base CI.
4. For independently authorized live testing, configure Workers AI in the usual environment; never paste keys into reports. Confirm lexical fallback and actual live VI/EN response quality separately.
5. Tech Lead reviews and decides release; do not merge or deploy from this work branch.

## Deliberate boundaries

- Eight recent messages, with at most 600 characters of the anchor for topic retrieval. Only recognized generic follow-up phrases and explicit date-only workspace continuations are inherited. Unrecognized paraphrases, assistant-only references, ambiguous filters/ranges, and arbitrarily long conversations may need restating. No persistent conversational memory or new authorization.
- Only exact unfiltered due-task counts and recorded study time are deterministic date facts; task lists use the existing local filtering and course matching. Missing or invalid snapshot rows are not silently converted to zero. The browser data remains client-supplied/untrusted; no database or new synchronization.
- AI-001 live hybrid evaluation remains blocked on unconfigured authorized Workers AI credentials. Do not interpret these regression counts as model accuracy or as a new AI-001 benchmark.
- No provider, scope of tools, approval, storage schema, dependencies, design tokens, or production configuration changed. Existing SEC-001 bounds and per-process rate limits remain.
