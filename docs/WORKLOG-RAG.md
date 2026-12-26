# RAG workstream — 2026-12-26 (AI-001 / DATA-001)

## Continuation — V4, staged university expansion and rank-preserving optimization

**Base:** `70ce6fbbff5b1a7d2de0cd3a0226f023fbc92d7c` on main. Exact base Handoff CI 51956342975, UI CI 51956342833 and Vercel success. Routine direct-main release per WORKSTREAMS. **Status: scoped offline improvements verified; V4 FAIL / NOT ACTIVATED; live hybrid and expanded corpus activation BLOCKED.** Do not mark AI-001 or DATA-001 fully accepted.

### Implementation (RAG scope only)

- `public/knowledge-ranking-v4.js`: lazy inverted postings, bounded vocabulary-backed English morphology (e.g. plural/irregular forms), accent-sensitive evidence in addition to VI folding, title and alias evidence, low-weight lexical bridges, bounded independent clause anchors for multi-topic queries. Unknown terms stay in coverage, synonym expansions alone cannot authorize retrieval. Partial-evidence subqueries are reported separately. Citation output uses only registered HTTPS sources; missing/insecure sources and duplicate IDs fail closed.
- `lib/vectors/rag-v4.js`: experimental BGE-M3 dense / sparse / corroborating rank fusion; reuses one query embedding and indexed vectors (no extra provider request per topic), caps weak dense tails and preserves independently supported lexical anchors; conservative dense-only cutoff awaiting real evidence. Not imported by `retrieveSemantic`, no production candidate switch.
- **Production-safe optimization**, `lib/semantic.js`: existing BM25 contributions precomputed in an inverted index, identical terms, weights, normalizations, filters, additions in query order, tie-breaks and rank limits. Dense cosine, thresholds, active corpus and runtime ranking policy unchanged. Exact numerical equivalence on 626 inputs (all earlier and new holdouts/dev, every active title and four edge cases); complete hybrid response SHA-256 on all 46 existing genuine cached development vectors unchanged before/after: `a87d31130dc7b0a56bf2466e587f2b1a5257cabbbdb51b4ecbe16c86ec024372`. Cached dev vectors are not fresh live acceptance evidence.
- `public/knowledge-expansion.js`: nine original bilingual university notes, no duplicated active topics: capacitor networks, Kirchhoff laws, first law of thermodynamics, standing waves, Newton–Raphson, composite trapezoidal integration, surplus/deadweight loss, externalities, comparative advantage. Each includes definitions, formula/conditions or original worked example, limitations and a chapter-specific [OpenStax University Physics](https://openstax.org/details/books/university-physics-volume-1), [Calculus](https://openstax.org/books/calculus-volume-1/pages/4-9-newtons-method), or [Principles of Economics 3e](https://openstax.org/books/principles-economics-3e/pages/3-5-demand-supply-and-efficiency) reference verified against the relevant section. All nine title/source smoke checks pass in an **isolated** staged catalog. Existing four V3 candidate notes retained. No notes/shards promoted; no copyright passages copied.
- `scripts/rebuild-index.mjs`: exact embedding-input SHA-256 reuse extends to ID-only renames, preserving genuine bytes and avoiding new calls; changed content invalidates reuse, full rebuild bypasses cache. `--plan --candidate` includes all staged notes and remains plan-only. Active 304/304 reused, zero requests; planned 317 total (304 active + 13 staged), 304 reused, 13 pending, two 8-item batches. No new embeddings produced.
- `scripts/eval-rag.mjs`, `tests/rag-dev-v4.mjs`, `tests/rag-holdout-v4.mjs`, `tests/rag-reference-sparse.mjs`, `tests/rag-v4.test.mjs`: V4 CLI, macro Recall/Hit/MRR, all-target completion, single/multi groups, VI/EN and negative-kind strict gates. Existing V1–V3 datasets preserved unchanged. No UI, Agent/tool logic, workflow, secrets, shared docs or active index changes.

### Independent offline evidence

V4 development: 32 bilingual prompts / 22 positives, 10 negatives, including four two-target queries. V4 candidate on dev reaches 100% Hit@1, Recall@8, all-target completion, abstention (development only; not acceptance). Known dev negatives reused where useful. V4 holdout sealed **before scoring**, 60 prompts: 40 positives (including 12 two-target prompts), 20 negatives, 30 VI + 30 EN, all 19 subjects. Gold topic IDs and normalized queries disjoint from older fixtures and all dev sets. Hand-judged by this session, not external human review. V4 SHA-256 `b112fd56712dc5873336375782e3147d0487891b85573207325895309df86ba0`. Corpus/index unchanged (hashes recorded below in prior checkpoint).

| Method (V4 holdout; lexical only) | Hit@1 | Recall@3 | Recall@8 | VI R@8 | EN R@8 | All targets@8 | Multi all targets@8 | Negative abstention | MRR@8 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Production lexical fallback | 60.0% | 73.75% | 76.25% | 80.0% | 72.5% | 75.0% | 11/12 | 14/20 | .6675 |
| V2 experimental | 70.0% | 76.25% | 76.25% | 80.0% | 72.5% | 75.0% | 11/12 | 12/20 | .7333 |
| V3 candidate | 72.5% | 66.25% | 66.25% | 70.0% | 62.5% | 60.0% | 7/12 | 19/20 | .7250 |
| V4 candidate | 67.5% | 72.5% | 72.5% | 80.0% | 65.0% | 72.5% | 12/12 | 14/20 | .7000 |

**V4 strict gate FAIL.** Improvements in aggregate Hit@1, MRR and multi-topic completeness do not justify regression in total and EN recall, EN abstention or all-target coverage. Examples: English paraphrase about wrapping a Python callable and GDP final production lost prior hits; incidental Vietnamese overlaps with ATM, geology, and medieval architecture retrieved irrelevant notes. No tuning on scored V4 holdout. Preserve original runtime ranker and gates. This is not generated-answer correctness or fresh hybrid evidence.

### Test / cost / performance evidence

- Node 24.24.0: `node --test tests/rag-v4.test.mjs` **10/10 PASS**; `npm test` **268/268 PASS**; `npm run build`, new-module syntax checks and `git diff --check` PASS. The sealed offline JSON report was byte-identical before/after the production-preserving optimization.
- Local warmed CPU microbenchmark, 92 dev+holdout public prompts × 30 = 2,760 calls/trial, five alternating trials: original BM25 scan median 289.03 ms; postings median 70.94 ms (~4.07× faster for this scoring step). Not cold-start, end-to-end, provider latency, token or cost measurement; no network.
- `node scripts/eval-rag.mjs --dev-v4 --json` and `--v4 --json` completed. `--v4 --require-gates` exits 1 as intended. `--v4 --live --json` exits 1 with authorized CF account/token missing; zero actual requests and *no hybrid score*. No credential values queried/copied, no substitute vectors. Test-only synthetic transport fixtures remain clearly distinguished.
- `npm run index:rebuild -- --plan` and `--plan --candidate` pass with 0/2 planned requests respectively; zero actual requests/writes. Exact ID rename reuse checked against already-versioned genuine vector bytes.

### Next

1. Run `node scripts/eval-rag.mjs --v4 --live --json` and `--live --v4 --require-gates` **only** in authorized environment with CF credentials. V4 lexical gate already FAIL; live measurements cannot erase that regression. Existing workflow's default live evaluation is V2; coordinate with workflow owner if adding a V4 job, do not edit shared workflow here.
2. Improve English paraphrase and accented homonym/out-of-scope discipline using separate development material and then freeze new independent V5 holdout. Consider curated bilingual body summaries rather than overly permissive single-word anchors. Keep experimental rankers disabled pending all relevant gates.
3. Promote staged university notes only with source review, genuine BGE-M3 incremental vectors and matched manifest/corpus version in a tested coordinated release. Do not publish a mismatched corpus. Human academic review and new independent coverage evaluation are still needed.
4. After direct-main push, verify exact Handoff/UI CI and Vercel READY; no manual deployment or PR.

### Concurrent-main verification

Before publishing, P0 and AI adaptive-study work advanced main to `e4c74d949bd50e0ceafe791eeb72b9009262c2bd`. Reapplied only the eleven RAG paths, no overlaps/conflicts; combined candidate **293/293 tests PASS**, build PASS. P0's separate 29 authorized real calls on 70ce6fb establish agent smoke, not V4 holdout or new-note embedding acceptance; no Cloudflare access transferred to this session.

---

# RAG workstream — 2026-12-26 (AI-001 / DATA-001)

**Status: offline checkpoint; candidate NOT accepted / NOT activated.** Owner explicitly chose offline work because authorized Workers AI credentials were unavailable. No PR, UI, tool/function calling, active knowledge note, vector shard, shared workflow or global handoff changes. Base: `2a3689a4f98aa66792317e942af38834511d9343`.

## Diagnosis and implementation

- V2 lexical body coverage discarded out-of-vocabulary terms; incidental Vietnamese overlaps could look fully relevant. Legacy aliases were admitted without corroboration. Fresh dev V3 (28 queries, 16 positive and 12 negative) reproduced 3 false retrievals for V2, versus 1 for production lexical fallback.
- `public/academic-retrieval.js`, `lib/semantic.js`: isolated V3 experimental lexical gate keeps unknown terms in coverage, rewards distinctive title/alias evidence, limits weak tail results and recognizes explicit local-service/personal-account lookups without rejecting explicit academic explanations. V3 hybrid retains existing dense cutoff/RRF, not a validated dense optimization. Runtime `retrieveSemantic` remains on existing production ranking/fallback. V1/V2 historical modes unchanged.
- `lib/vectors/embedding.js`, `scripts/rebuild-index.mjs`: share model ID, embedding input, finite/nonzero validation and bounded provider contract with runtime; incremental ID + SHA-256 reuse of valid existing vectors; requests of at most eight, response limit 512 KiB, sanitized failures; publish manifest only after all embedding batches complete. `--plan` offline, `--full` opt-in; `--candidate` allowed only with plan, prevents accidentally activating unindexed notes. Old shards retained until reviewed. Changed input invalidates cache; malformed/different-model shards fail closed.
- `public/knowledge-candidate.js`: four original VI/EN staged notes on BGE-M3, retrieval precision/recall, reciprocal rank and group-aware evaluation. Sources: [BAAI model card](https://huggingface.co/BAAI/bge-m3), [Stanford IR textbook](https://nlp.stanford.edu/IR-book/html/htmledition/evaluation-of-unranked-retrieval-sets-1.html), [ACL metric appendix](https://aclanthology.org/2025.acl-long.217.pdf#page=21), [scikit-learn GroupKFold](https://scikit-learn.org/stable/modules/generated/sklearn.model_selection.GroupKFold.html). [Workers AI model reference](https://developers.cloudflare.com/workers-ai/models/bge-m3/) consulted. Only dense interface currently used; not claiming native sparse/multi-vector support in this integration.
- `scripts/eval-rag.mjs`, `tests/rag-{dev,holdout}-v3.mjs`, `tests/rag-v3.test.mjs`, `tests/index-rebuild.test.mjs`: independent V3 holdout frozen before scoring: 19 subjects, 38 positives, 18 negatives, 28 VI/28 EN, disjoint labeled topics and queries from V1/V2 and old/new dev sets. Strict V3 gates include aggregate, per-language and negative-kind non-regression. The fixtures are hand-judged by this session, not externally human-reviewed.

## Actual offline evidence

Corpus SHA-256: `f6e1842eb297ad80d0106ffdf41f1866da73ce4ea11e3b753c8688135f9f95ce`; vector index SHA-256: `25216f3d73fc35ab3bec067ba29d2d6fb1b153dc8e49128454832a53c7909188`; sealed V3 SHA-256: `73843bd56bb7146ee102e8b8f25bccc13a27e849e15249880fd7897ee8dc9fa0`.

Dev V3: production lexical 13/16 Hit@1, 16/16 Recall@8, 11/12 abstained; V2 experiment 13/16, 16/16, 9/12; V3 candidate 15/16, 16/16, 12/12. Development only; not acceptance.

Held-out V3 (same corpus, same routing gate; one judged target per positive):

| Method | Hit@1 | Recall@3 | Recall@8 | VI R@8 | EN R@8 | Negative abstention | MRR@8 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Production lexical fallback | 3/38 | 4/38 | 6/38 | 4/19 | 2/19 | 16/18 | .0981 |
| V2 experiment | 3/38 | 5/38 | 9/38 | 6/19 | 3/19 | 11/18 | .1167 |
| V3 candidate | 3/38 | 3/38 | 3/38 | 3/19 | 0/19 | 17/18 | .0789 |

V3 gate **FAIL**: stricter evidence improves abstention but harms recall, especially English paraphrases. E.g. “Explain how database indexes work” misses `is-index`; negative V3 “Nên cắt tỉa cây hoa giấy vào mùa nào?” incorrectly returns `ml-tree`. No tuning on V3 after scoring. These are lexical-only metrics, not dense/hybrid or generated answer quality.

| Executed command (Node 24.24.0) | Outcome |
| --- | --- |
| `npm test` baseline | 235/235 pass |
| `npm test` after changes | 245/245 pass; 0 failed/skipped |
| `npm run build` | PASS |
| `npm run handoff -- --output /tmp/rag-handoff.md` | PASS (tests/build/docs) |
| `node scripts/eval-rag.mjs --dev-v3 --json` | PASS (development only) |
| `node scripts/eval-rag.mjs --v3 --json` | Completed, gate FAIL; inspect report rows |
| `node scripts/eval-rag.mjs --v3 --require-gates` | Expected exit 1; cannot satisfy gate offline |
| `node scripts/eval-rag.mjs --v3 --live --json` | Expected exit 1: missing authorized credentials; no vectors/score produced |
| `npm run index:rebuild -- --plan` | 304/304 reused, 0 pending, 0 provider requests |
| `npm run index:rebuild -- --plan --candidate` | 308 planned, 304 reused, 4 pending, 1 expected request |

Transport unit tests use artificial vectors **only for validation, byte preservation, failure/retry and atomic publication semantics**, never ranking evidence or shipped index data. Real unchanged index and existing genuine dev fixture exercised by existing semantic regression tests. The candidate and staged notes do not alter production. No inference cost or latency benchmark was measured; plan is a request count, not observed API savings.

## Next checkpoint

1. With authorized Cloudflare credentials in environment (never in chat), run `node scripts/eval-rag.mjs --v3 --live --json` and `--require-gates` on the frozen candidate; preserve report even if gate fails. Existing V1/V2 remain historical comparators. Do not activate solely on dev or offline metrics.
2. Improve morphology and bilingual paraphrase coverage on new dev topics; use a fresh topic-disjoint holdout V4 for subsequent changes. Consider more complete English note bodies and higher-quality judgments before retesting. Keep candidate disabled unless live and independent gates pass.
3. Review staged notes with coordinator; promote only by adding them and source references to active catalog, updating corpus version/count contracts and creating real pending vectors via incremental rebuild **in the same tested commit**. Do not publish a mismatched index. Verify every note/hash, independently evaluate, run tests/build and push coordinated changes. No manual production deploy.
