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
