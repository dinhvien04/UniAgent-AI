# RAG / Knowledge / DOC-001 checkpoint — 2026-12-27

**Status: implemented and tested offline; V5 ranking gate FAIL / NOT ACTIVATED; local document extraction available as an isolated module, not wired into UI or API.** Starting main `25c5fdcae65b1ea3afb62a20a459e230f369cd58`, exact Handoff CI [52031508115](https://github.com/dinhvien04/UniAgent-AI/actions/runs/52031508115), browser [52031508220](https://github.com/dinhvien04/UniAgent-AI/actions/runs/52031508220), Vercel success. Main advanced to `bb6de5313610ebeacbf6aad92c0433422904083a` during development; only AI study module/test/worklog changed. All three paths preserved and combined checks rerun. Direct-main only, no PR or force push.

**Portability follow-up:** after the first direct-main commit `37a9d0dac6c76b341984fdd82ac7ae8eb4d1a699` (Handoff CI [52093650611](https://github.com/dinhvien04/UniAgent-AI/actions/runs/52093650611) PASS), move platform availability check after byte/filename validation. Invalid formats now return the same errors on any OS; valid input on non-Linux returns EXTRACTOR_UNAVAILABLE. Added explicit platform-contract test, actual Linux branch exercised. Full suite **355/355 PASS**, build PASS, local document security **9/9 PASS**, no skips on Linux. Windows native extraction remains unsupported/unverified; JS evidence and chunking are portable. No ranking/index changes.

## Diagnosis and candidate V5

- Actual baseline lexical search by exact VI/EN name returns `alg-search`, but "thuật toán chia đôi mảng đã sắp xếp" returns sorting/array/general algorithm topics. More importantly, **genuine versioned BGE-M3 development vector** for "Tìm phần tử bằng loại một nửa phạm vi sau mỗi lần so sánh." reproduces the reported dense-tail bug: baseline returns `alg-search, se-boundary, math-parts, disc-quant, alg-bst, alg-divide, lin-matmul, disc-mod`. `math-parts` is integration by parts, unrelated. The broad relative cosine cutoff plus small lexical boost admits unrelated tails; similarity is not calibrated relevance.
- `public/knowledge-ranking-v5.js`: candidate longest overlapping unique title/alias anchors, folded VI/EN and original authored binary-search paraphrase descriptors, independent bounded clauses, no padding on specific anchors, partial/none evidence. No query embeddings fabricated. `lib/vectors/rag-v5.js`: candidate fusion with stricter dense-tail limits and lexical constraints, one existing query vector, no extra calls; same source registry, known IDs and citation keys. On the above real cached development query V5 returns `alg-search, se-boundary` (integration removed, **one unrelated tail remains**); on named binary search and the described VI/EN paraphrases only `alg-search`; distinct binary-search-tree query returns `alg-bst`. Explicit unrelated clause reports partial evidence. **No production ranker or active semantic path changed.**
- Cached genuine development vectors (40 positives/6 negatives, not independent/live): baseline Hit@1 19/40, Recall@3 29/40, Recall@8 35/40, abstention 6/6; V5 9/40, 14/40, 15/40, 6/6. Severe recall loss. This is another reason not to activate. The cached vector diagnostic initially used incorrect shard indexing, then corrected to concatenate exact original fixture bytes before measuring; no new vectors.
- `public/knowledge-expansion-v5.js`: two original bilingual notes, angular momentum and rolling without slipping, original worked examples and verified textbook section references ([11.2 Angular Momentum](https://openstax.org/books/university-physics-volume-1/pages/11-2-angular-momentum), [11.1 Rolling Motion](https://openstax.org/books/university-physics-volume-1/pages/11-1-rolling-motion)). No copied textbook prose, no active corpus addition. Source/title checks pass on isolated catalog; independent factual review still required.
- `scripts/rebuild-index.mjs`: plan includes two new staged notes; new explicit `--candidate-export` with authorized existing credentials emits real candidate index to a fresh OS temporary directory, cleans failed output, never writes active index. No credentials requested or used. Existing active plan 304 total / 304 reused / 0 requests. Candidate 319 total / 304 reused / 15 pending / 2 batches. Counts are planned, not observed costs.

## Independent retrieval benchmark (offline lexical only)

`tests/rag-holdout-v5.mjs` sealed before scoring: 29 semantic prompts in 3 forms (21 positive incl. 2 multi-topic / 8 negatives per form; VI, EN, VI without diacritics), 87 cases, 19 subjects, gold IDs disjoint from V1–V4 and genuine cached dev targets. No tuning after scoring. Accent-stripped forms are paired robustness variants, not independent paraphrases. Hand-judged by this session, not externally reviewed; only labeled targets count in judged precision, other relevant results may be unjudged. No generated-answer assessment.

SHA-256 `48d8145324baf7143a6efe9cda76adcc6dcd53fa0e06c96c414621ee36a0a51e`; unchanged corpus `f6e1842eb297ad80d0106ffdf41f1866da73ce4ea11e3b753c8688135f9f95ce`, active index `25216f3d73fc35ab3bec067ba29d2d6fb1b153dc8e49128454832a53c7909188`.

| Method | Hit@1 | Recall@3 | Recall@8 | VI R@8 | EN R@8 | VI plain R@8 | Negative abstention | Judged precision@8 | MRR@8 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Production lexical (before) | 77.78% | 88.89% | 92.06% | 95.24% | 85.71% | 95.24% | 14/24 | 69.25% | .8413 |
| V4 candidate | 85.71% | 93.65% | 93.65% | 100% | 80.95% | 100% | 18/24 | 64.77% | .8968 |
| V5 candidate (after) | 84.13% | 90.48% | 90.48% | 100% | 71.43% | 100% | 18/24 | 80.69% | .8730 |

**FAIL**: total Recall@8 and complete@8 regress; EN Hit@1, Recall@3/8, completeness, MRR and judged precision regress. Examples: English clustering centroid paraphrase misses `ml-kmeans`, research methods query anchors only `stat-sampling`, process/address-space overanchors `os-virtual`. VI/VI plain abstention improved 3/8 → 5/8; EN 8/8 unchanged. Candidate negative false retrievals 6 vs 10. No post-holdout adjustments. Fresh hybrid NOT MEASURED; offline gate cannot authorize activation. V4 report byte-identical to baseline, and V5 report byte-identical across concurrent-main integration.

## Local document extraction and UI contract

Files: `lib/documents/extract.js`, `lib/documents/extract.py`, `public/knowledge-documents.js`, `tests/document-security.test.mjs`.

- `extractLocalDocument(Uint8Array, {name: 'lecture.pdf'|'lecture.docx'})` returns a Promise of `{version:1,id:<SHA-256>,name,kind,private:true,characters,chunks:[{id,documentId,location:{page|paragraph,start,end},text}]}`. Linux local helper requires Python 3 (stdlib ZIP/XML/resource limits) and Poppler `pdfinfo`, `pdftotext` for PDF. No npm dependency, no shell, no external document service or model, no uploading/persistence; file bytes passed via stdin. Native parser output uses an anonymous bounded temporary file. No environment credentials forwarded. This helper is for a **trusted local single-user environment**, not a sandboxed multi-tenant/web server; do not wire it into Vercel. Keep Poppler patched. Browser UI requires a separate verified local browser parser adapter (can use the pure JS contract); no PDF/DOCX upload UI implemented here.
- Limits: 10 MiB input, 100 PDF pages, 200k extracted UTF-16 chars, 4k blocks/chunks; 16s outer timeout, 6s per Poppler process, POSIX inherited memory/CPU/file-output limits. Verify magic + extension, PDF metadata/page count/encryption, DOCX ZIP count/size/ratio/duplicates/traversal/encryption/macros/OLE/ActiveX, UTF-8 XML without DTD/entities; only main-body paragraphs, ignores references/relationships, fields, deleted text and embedded textboxes. This is intentionally conservative, not a complete PDF/ZIP sandbox. No OCR, password support, full layout/equation preservation, headers/footnotes, DOCX strict namespace variants; scans/unsupported formats return error, never guessed text.
- Errors `DocumentExtractionError.code`: DOCUMENT_LIMIT, INVALID_DOCUMENT, UNSAFE_DOCUMENT, NO_EXTRACTABLE_TEXT, EXTRACTOR_UNAVAILABLE, DOCUMENT_TIMEOUT. UI localize, show progress/error and cancel by discarding result; no auto upload/fallback. Name and text untrusted; render as text, never innerHTML; no document text in logs/telemetry. Source offsets reference NFC-normalized paragraph/page, UTF-16. Stable IDs are content digest + location; do not publish document digests or include private files in public index.
- Pure browser-compatible functions: `chunkDocument({id,name,kind,blocks:[{location:{page|paragraph},text}]},{size:1000,overlap:120})` validates bounds and preserves source spans; prefers sentence/paragraph breaks, avoids splitting surrogate pairs. Browser extraction adapter must produce bounded ordered blocks and compute SHA-256 locally. `retrieveDocumentChunks(document,query,{limit:5})` returns `{status:'supported'|'insufficient-evidence',rows:[{key,text,source,location,id,score,...}]}`; lexical evidence only, scores not probabilities. Query may be VI/EN/unaccented VI, no translation model. `documentStudyEvidence(document,{query,limit})` returns exact selected excerpts with source keys and explicit external-AI consent requirement. `createDocumentStudyPack(document,{query,limit})` returns extractive summary + cloze questions, flashcards and review items, every answer a literal source span, `untrusted:true`, `requiresReview:true`; no invented questions/distractors or factual verification. UI review/approve, never automatically save or send to provider. Sparse excerpt retrieval, no cross-language semantic translation of arbitrary private text; no complete generative summary or full MCQ exam claimed.
- Tests generate actual PDF/DOCX byte-format fixtures locally, no student data: multilingual extraction, PDF page gaps, empty scan, page/byte limits, extension spoof, ZIP traversal/case collision/macros/OLE/ActiveX, XML XXE, malformed XML, compression bomb, paragraph overflow, NFC/surrogate-safe offsets, forged document chunk IDs, unrelated-query abstention and source-backed cloze. Actual Linux test run **8/8 pass, no skips**. On CI hosts missing optional PDF/Python binaries integration tests are explicitly skipped; verify actual execution before treating a remote suite as native parser acceptance.

## Verification and next steps

- Baseline `npm test` 317/317 and build PASS; scoped candidate 331/331; combined latest main **354/354 PASS, 0 failed/skipped**, `npm run build` PASS, explicit new JS syntax/import checks and `git diff --check` PASS.
- `node --test tests/rag-v5.test.mjs tests/document-security.test.mjs` RAG six tests and document eight tests passed (document suite rerun after forged-input validation). `node scripts/eval-rag-v5.mjs > /tmp/rag-v5.json` completed; `--require-gates` exit 1 intentionally. `node scripts/eval-rag.mjs --v4 --json` report unchanged. `--live --require-gates` tested with deliberately empty env, fails before requests; no credential retrieval. `--candidate-export` same fail-closed test, no files/requests. No current live BGE-M3 result or production inference claim.
- Tech Lead: (1) run `node scripts/eval-rag-v5.mjs --live --require-gates` only in existing authorized environment; do not tune on V5 sealed prompts; use separate development material to fix overanchoring and EN paraphrases, then create new sealed gate. V5 offline and cached hybrid already FAIL, cannot activate even with good live numbers. (2) `npm run index:rebuild -- --plan --candidate`, then `npm run index:rebuild -- --candidate-export` in authorized environment for isolated real vectors; inspect exported metadata and actual notes, evaluate expanded corpus independently, then coordinate an atomic active catalog+source+manifest update and rerun tests. No candidate export or index changes from this workstream. (3) coordinate verified browser-local extraction or documented desktop helper with UI; test native parser behavior on real representative legitimate PDF/DOCX files and sandbox/dependency security before any server use. (4) verify exact pushed CI and Vercel status independently. No production config, API/Function Calling, app.js, CSS, study module, shared workflow/package or global docs changed.

---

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
