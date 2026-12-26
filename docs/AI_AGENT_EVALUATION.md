# AI-002 / AI-001 / PERF-001 — intelligence upgrade checkpoint

Date: 2026-12-26. Base: `5831255f6141fcec1e1de235ae65065b8b015173` (PR #4 merged, Handoff CI 51900397952, Chromium CI 51900398064, Vercel status success). Branch `work/AI-002-agent-intelligence`.

**Acceptance status: BLOCKED.** Real provider evaluation now exists (reviewer checkpoint below), but provider-dependent multi-action and ranking gates are not accepted. Experimental sparse/RRF rankings remain evaluation-only. Do not merge or deploy without successful post-fix real-provider and RAG acceptance.

## Reviewer checkpoint — real provider evaluation (2026-12-26)

Reviewed exact draft PR #5 head 730ad586ccf408785bf848b6dc0323ead398f9ef, matching all 100 Git blob hashes. Independent local 211/211 tests and build PASS; exact PR [Handoff CI](https://github.com/dinhvien04/UniAgent-AI/actions/runs/51951633324) and [browser smoke](https://github.com/dinhvien04/UniAgent-AI/actions/runs/51951633383) PASS before fixes.

An authorized Cloudflare connector was verified to match the production project's account. An isolated local adapter routed only synthetic test payloads to real Workers AI REST model-run endpoints; chat envelopes were unwrapped to the OpenAI-compatible shape expected by the application. No mocked model output, real student data, new credentials, or secret changes. This does **not** verify production Managed AI authentication, the original OpenAI-compatible HTTP transport, or production latency/timeout behavior; adapter overhead is excluded from any performance claim. Configured Llama 3.3 70B model resolved to provider-selected SD/JSON variants.

- Initial live suite: **18/19 provider tool contracts PASS, 4/5 application scenarios PASS**, 23 actual chat + 3 actual BGE-M3 calls, zero connector failures. Failed literal add_material tool corrupted Vietnamese text; multi-action create+delete returned only create_task. Real Bayes RAG and referential follow-up executed hybrid retrieval but the Bayes answer misnamed a false positive and the follow-up repeated the example; read-only injected-note scenario produced no mutation proposals. This is not a comprehensive factual answer accuracy or injection safety claim.
- Reviewer changes: exact quoted material saving uses original supplied text, unique exact named deletion and exact duration edits bypass model transcription; all still use independent approval/revalidation. Add literal-copy guidance to material schema and clarify statistical terminology, follow-up examples and consensus/security caveats in the academic system guide. Three regression tests added (including ambiguous/missing targets, independent approval and untrusted quoted commands); **214/214 local tests and build PASS**. New live harness verifies these deterministic zero-call paths but retains a genuinely provider-dependent multi-action case with duration + priority; do not call this full suite green. Targeted real retests (2 chat): material returned exact source text after schema guidance; repeated duration edits still returned only the first action, then repaired via exact unique-target planner and local regression. General ambiguous/provider-dependent multi-action remains unverified/unreliable.
- Fresh V2 BGE-M3: 49 enabled prompts embedded in 7 real batches, same frozen 50 prompts (38 positive/12 negative) and exact corpus/index. No cached or synthetic vectors. Current runtime hybrid Hit@1 **15/38 (39.5%)**, Recall@3 **22/38 (57.9%)**, Recall@8 **30/38 (78.9%)**, negative abstention **7/12 (58.3%)**. Experimental fusion Hit@1 10/38 (26.3%), Recall@3 24/38 (63.2%), Recall@8 32/38 (84.2%), negative abstention 5/12 (41.7%); both lexical and hybrid candidate gates FAIL (Hit@1 and abstention). Keep runtime baseline and frozen holdouts unchanged; improve using new independent development/evaluation material.
- Release remains BLOCKED: full post-fix live suite and provider-dependent multi-action acceptance outstanding, RAG non-regression/abstention fails, production Managed access-code authentication still unverified. Do not merge draft or promote production; actual initial test results supersede the historical zero-call blocker below. No secret values persisted or published.

## Implementation and rationale

- Shared conversation normalization (`public/conversation.js`) preserves authored Unicode, interprets explicit VI/EN command prefixes and command-scoped abbreviations (cv, bt, nv, tl, fc), masks quoted titles, rejects negative/hypothetical/meta requests and splits independent action clauses. Tool permissions are a union of clause-specific intents, not verbs × targets. More than eight clauses require splitting rather than dropping actions.
- `public/precise-agent.js` handles fully resolvable proposals from actual workspace data, including common natural task creation, relative dates, concise durations (45p), priority and known course. Missing title, ambiguous date/weekday, conflicting metadata or unparsed extra instructions do not produce a guessed deterministic proposal. Defaults for an explicit task are no date, medium priority and 30 minutes when omitted. Shared with local assistant; all changes still require existing preview/approval/revalidation. No model-generated IDs; dependent actions requiring a not-yet-existing ID must wait for prerequisite approval.
- Bounded four-pair clarification chain and referential follow-ups distinguish earlier topic from current user intent; no long-term persistent memory, profile tracking, database or storage migration. Frontend no longer appends arbitrary prior short prompts to new queries. Prior turns are untrusted and may only resolve direct clarification. Retrieved note content and quoted titles grant no additional tool permissions.
- API uses per-clause allowlists, explicit partial-proposal feedback (including repeated same-tool requests), known-ID validation, reject fabricated practice provenance, strip nonexistent K/W citation keys and avoid relaying positive mutation claims for action requests. These are guardrails, not proof of factual answer correctness or complete prompt-injection defense. All 19 tool schemas and SEC-001 bounds/quotas remain.
- Exact local actions, source bank and fact computations bypass network; mixed academic/action requests retrieve academic clauses rather than unrelated mutation text. Pure action context projection removes unused logs, practice and material excerpts while keeping required IDs/summary; mixed/read requests preserve the full bounded context. The same lexical fallback is reused instead of rescoring before the provider call. No private query cache, no new dependencies, no credentials or model/provider configuration changes.
- Runtime hybrid scoring retains the previously verified cosine/alias/BM25 formula and conservative dense gate. Query resolution is consistent across sparse and dense retrieval. Experimental public-corpus BM25 + weighted reciprocal-rank fusion are available only in evaluation; do not enable ranking candidates that fail gates. Existing 304 notes / 19 subjects / 1,024-dimensional index are unchanged.

Design references: official [Workers AI OpenAI compatibility](https://developers.cloudflare.com/workers-ai/configuration/open-ai-compatibility/), [BGE-M3 model](https://developers.cloudflare.com/workers-ai/models/bge-m3/), [Workers AI limits](https://developers.cloudflare.com/workers-ai/platform/limits/) and Cormack et al., [Reciprocal Rank Fusion (SIGIR 2009)](https://cormack.uwaterloo.ca/cormack/cormacksigir09-rrf.pdf). Rank fusion is a candidate, not evidence that this corpus improves. No external model or service was substituted.

## Offline verification (actual)

- 211/211 tests passed, including 32 new intelligence regressions; all prior 179 tests retained (existing mocked tests adjusted only when requests become exact local fast paths or the report gains modes).
- All 19 tool contracts independently checked with synthetic sample workspace: intent, schema, known IDs, preview not mutating state, incorrect approval rejected, explicit apply; prior workspace tests cover effects. Multiple proposals, missing/repeated actions, abbreviations, negative/quoted commands, mixed academic action, prior multi-turn clarification, invalid dates, overflow, source attribution, citations, compact context and no-credentials live gate covered. These are deterministic/mock tests, not real LLM tool calls.
- Build, handoff and offline Folio HTML generation passed. Browser suite expanded to exercise local Vietnamese task proposal, no mutation before approval, approval persistence and existing mock-provider flow. Check exact branch CI independently before reporting Chrome results.
- Synthetic example: action context JSON for “Sửa task Review smart contract architecture thành 30 phút” at fixed sample date 2026-12-26: 3,847 → 2,192 UTF-8 bytes (43.0% reduction, excluding system prompt). Exact commands such as “tao cv doc sach ngay mai 45p uu tien cao” bypass chat and embeddings entirely. This is a request-count/payload proxy, not measured real latency, tokens or Cloudflare cost.

## RAG independent holdouts — real local scoring, no live embeddings

V1 unchanged: 92 prompts (76 positive, 16 negative), hash `10889763a3eb3a91e7072e84a833d641c9a6c231e7e23a0663a94ff6e2315743`. V2: 50 prompts (38 positive: 19 bilingual topic pairs, many Vietnamese variants without accents; 12 negative), disjoint topic IDs from v1 and tuned development fixture. V2 hash `c0e0578ccc6ced54cec2dd92cdf2d79ac6dda973939246dab3506520b85d9e2e`. Both frozen; hand-authored, not externally annotated. Candidate evaluated without tuning against either holdout after scoring. Candidate and current runtime compared at identical cutoffs and current intent gate.

| Dataset | Runtime/candidate | Hit@1 | Recall@3 | Recall@8 | Negative abstention | False positives |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| v1 | Current gated lexical | 8/76 | 15/76 | 17/76 | 11/16 | 5 |
| v1 | Experimental sparse | 12/76 | 19/76 | 22/76 | 10/16 | 6 |
| v2 | Current gated lexical | 7/38 | 8/38 | 10/38 | 9/12 | 3 |
| v2 | Experimental sparse | 6/38 | 11/38 | 13/38 | 7/12 | 5 |

Gate: FAIL on both holdouts (abstention regression; v2 also Hit@1). Preserve original runtime retrieval rather than treat additional irrelevant notes as improvement. V1 gated runtime is 17/76 rather than previous 16/76 due to intent correction (not corpus/index/ranker change). On the existing **tuned development vectors**, baseline hybrid Recall@3 29/40, Recall@8 35/40 and 6/6 negative abstentions; experimental RRF trial yielded 26/40 and 34/40, so retained baseline hybrid. These old quantized fixture vectors are not fresh live or independent evidence. Experimental live fusion can be scored against the same fresh vectors without extra embedding calls.

Reproduce offline:
```sh
npm run eval:rag -- --json
npm run eval:rag -- --v2 --json
```
Report includes per-language and subject scores, every returned note ID and missed target, explicit non-regression gates. **Neither candidate has been accepted.** More work is needed on calibrated abstention, multilingual lexical quality and independent live evaluation. No answer quality, groundedness or hallucination rate claimed from retrieval metrics.

## Real Workers AI — attempted, BLOCKED (zero requests)

In this execution environment `CF_ACCOUNT_ID`, `CF_AI_TOKEN` and managed access-code configuration were not available. No secret was inspected or altered. Executed both live entry points:
- `npm run eval:agent -- --live`: exit 2, sanitized JSON status **BLOCKED**, tool and application cases empty, chat 0 / embedding 0.
- `npm run eval:rag -- --live --v2 --json`: exit 1 with missing-authorized-credentials error; no hybrid report produced.

On an already authorized machine/runner, inject existing credentials via its approved secret manager/environment (do not paste in chat, command history, source or logs). The configured model is unchanged; default remains existing Llama 3.3 model. Explicitly run:
```sh
npm run eval:agent -- --live
npm run eval:rag -- --live --v2 --json --require-gates
```
The first suite uses actual fetch (no mock override), all 19 provider tool contracts plus five application scenarios (local zero-call path, real hybrid academic response, reference follow-up, multi-action and injected-note read-only). Counts, latency and provider token usage when returned are sanitized; no prompts, raw provider results or secrets in the report. Fixed synthetic data only; max 30 requests, no retries, stop on fatal provider errors. V2 live RAG up to 7 batched embedding calls, no workspace data, compares both hybrid methods using the same vectors. `--require-gates` fails if live is absent or ranking regresses. The suite's smoke conditions are not a substitute for a bilingual human factual-quality/adversarial review.

For a repository that already has authorized Actions secrets `CF_ACCOUNT_ID` and `CF_AI_TOKEN`, Handoff CI has an **explicit manual** `live_ai=true` dispatch option on this branch (may depend on branch workflow availability in GitHub). No live calls on push/PR/default manual CI; no secrets created or modified. The job stops before RAG if tool/app contract check fails, to avoid further spending after a provider failure. It publishes only sanitized JSON results. A BLOCKED job is not a pass.

## Release conditions and outstanding work

1. Verify exact work-branch Handoff and Chromium CI, review draft PR; no production push.
2. Obtain an already authorized runtime and run both real suites; capture exact commit/model, result counts, actual latencies and token usage, review failures and bilingual answer quality. Fix regressions and rerun. Do not use developer or holdout cases to claim external accuracy.
3. Address negative retrieval regressions with a new independent holdout after any ranking tuning. Only switch experimental ranker when no-regression gates and real hybrid quality pass.
4. Additional live adversarial/semantic hallucination and multi-turn dependency checks; measure time/usage rather than claim improvement from a mock. Current quota remains best-effort per warm server; no distributed quota guarantee.
5. Only owner may approve merge/deploy after all gates pass. No UI redesign or production release authorized in this checkpoint.
