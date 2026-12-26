# AI-001 — independent Vietnamese/English retrieval evaluation

**Status (2026-12-26):** Offline benchmark implemented and measured; live hybrid evaluation blocked until authorized Workers AI credentials are available. Baseline source: main `e3b6c5ad64d17bc3c2d131e3018518a667c38969`. Ranking, corpus, vectors, and production code unchanged.

## Protocol

- Frozen v1: 38 new academic scenarios in all 19 subjects (two distinct target topics per subject), each paired in Vietnamese and English (76 positive prompts); 8 paired negative scenarios (16 prompts) for everyday requests, workspace questions, and uncovered academic topics. Questions and target IDs were authored against the corpus before scoring. None of the target IDs or normalized queries is reused from the previous tuned semantic development fixture; tests enforce this and the dataset hash. The pairs are matched conceptually, not independent statistical samples. Relevance is a single manually judged target note per positive case, not an exhaustive list of all useful references; no external annotator or human answer review.
- Offline `lexical` calls the real library keyword retrieval. `gatedLexical` uses the same rows and the real `routeIntent` + `shouldEmbed` gate, modeling the API retrieval stage with empty history and no private excerpts. It does not execute deterministic workspace reads, the practice bank, mutations, or chat completion. Live `hybrid` uses the same gate, actual newly embedded public prompts via BGE-M3, and production `hybridRank` at limit 8. It includes fallback-to-lexical rankings if the real hybrid ranker chooses them; strategy counts distinguish those from actual hybrid rows.
- Hit@k is any judged target in the top k; macro Recall@k is the average retrieved fraction of judged targets; MRR@8 is the average reciprocal rank of the first relevant target, zero for a miss. They are equal for hit/recall on this one-target set. Negative abstention means empty results, not a correct generated answer. Compare identical cutoffs and denominators across modes.
- No changes to ranking were made after inspecting these outcomes. Do not tune using this frozen holdout and call the resulting scores independent; prepare a separate development set and a new holdout for subsequent tuning.

## Reproduce

```sh
npm run eval:rag
npm run eval:rag -- --json
# Only in an authorized environment with CF_ACCOUNT_ID and CF_AI_TOKEN already set:
npm run eval:rag -- --live
npm run eval:rag -- --live --json
```

The CLI never reads workspace records or makes network calls by default. Live sends only the frozen public questions, in batches of at most eight; 89 prompts are currently gated in (12 requests, subject to provider quota). It fails without a hybrid score if a provider batch is incomplete, invalid, timed out or unauthorized. No raw upstream error, credentials, or embedding vectors appear in the output. Do not paste or commit secrets. Credentials are not required for CI; the tests use synthetic/mock vectors **only** to exercise transport and ranking wiring, never to claim hybrid retrieval quality. The report embeds dataset/corpus/index hashes to identify the evaluated data. Save any future live report and update the handoff after reviewing its provenance.

## Findings / next actions

- Lexical retrieved the judged target in top 8 for 17/76 (22.4%); 59 missed (14 had no rows, 45 returned other notes). At top 3: 15/76. The gate drops one otherwise successful VI question, making gated Recall@8 16/76 (21.1%). Case `se-02-vi` is classified as action despite asking what kind of test is needed; its paired English prompt is a lexical miss. Investigate intent routing as a later separately scoped task; do not fix it using this holdout.
- 11/16 negative prompts abstained, leaving five nonempty result sets; all five were Vietnamese: gift suggestion, list of own courses, mitochondria, literature, and chlorine electron configuration. E.g. `neg-06-vi` returns unrelated SQL and blockchain material. Gating does not improve the negative count for this set. This suggests phrase/alias overlap is an issue; sample sizes are small and negative labels only mean no relevant note was judged to exist in the current corpus.
- All four lexical prompts missed in Web development, Statistics, Data visualization, Linear algebra, Java & OOP, Research & academic writing, and Physics. These results demonstrate weakness on scenario-style questions, not an estimate of all questions or proof that an LLM produces wrong answers.
- Live BGE-M3 hybrid results remain **NOT MEASURED**. Next: run the authorized command and compare paired and per-subject metrics, inspect misses/irrelevant hits, and only then decide any improvements with a fresh holdout. No claim of live generated-answer accuracy or complete RAG performance.

## Recorded offline result (CLI output)

### UniAgent academic retrieval holdout

- Dataset: rag-holdout-v1 (92 prompts; SHA-256 10889763a3eb3a91e7072e84a833d641c9a6c231e7e23a0663a94ff6e2315743)
- Corpus: 2026-12-25-v4 (304 indexed notes; SHA-256 f6e1842eb297ad80d0106ffdf41f1866da73ce4ea11e3b753c8688135f9f95ce)
- Index SHA-256: 25216f3d73fc35ab3bec067ba29d2d6fb1b153dc8e49128454832a53c7909188
- Fresh query embeddings: not run (offline lexical evaluation)
- Scoring: retrieval of hand-judged target notes, not generated-answer accuracy.

| Method | Language | N (+/−) | Hit@1 | Recall@3 | Recall@8 | MRR@8 | Negative abstention |
|---|---|---:|---:|---:|---:|---:|---:|
| lexical | all | 76/16 | 10.5% | 19.7% | 22.4% | 0.1519 | 68.8% |
| lexical | vi | 38/8 | 10.5% | 23.7% | 26.3% | 0.1689 | 37.5% |
| lexical | en | 38/8 | 10.5% | 15.8% | 18.4% | 0.1349 | 100.0% |
| gatedLexical | all | 76/16 | 9.2% | 18.4% | 21.1% | 0.1387 | 68.8% |
| gatedLexical | vi | 38/8 | 7.9% | 21.1% | 23.7% | 0.1425 | 37.5% |
| gatedLexical | en | 38/8 | 10.5% | 15.8% | 18.4% | 0.1349 | 100.0% |

## lexical

Paired top-8 hits (both / VI only / EN only / neither): 3 / 7 / 4 / 24.
Strategies: {"lexical":92}.

| Subject | N | Recall@3 | Recall@8 |
|---|---:|---:|---:|
| Blockchain | 4 | 75.0% | 75.0% |
| Information systems | 4 | 50.0% | 50.0% |
| Web development | 4 | 0.0% | 0.0% |
| Algorithms | 4 | 25.0% | 25.0% |
| Python | 4 | 25.0% | 50.0% |
| Statistics | 4 | 0.0% | 0.0% |
| Data visualization | 4 | 0.0% | 0.0% |
| Machine learning | 4 | 25.0% | 25.0% |
| Calculus | 4 | 25.0% | 25.0% |
| Study skills | 4 | 25.0% | 25.0% |
| Operating systems | 4 | 0.0% | 25.0% |
| Computer networks | 4 | 50.0% | 50.0% |
| Software engineering | 4 | 25.0% | 25.0% |
| Linear algebra | 4 | 0.0% | 0.0% |
| Discrete mathematics | 4 | 25.0% | 25.0% |
| Java & OOP | 4 | 0.0% | 0.0% |
| Research & academic writing | 4 | 0.0% | 0.0% |
| Economics | 4 | 25.0% | 25.0% |
| Physics | 4 | 0.0% | 0.0% |

| Negative group | N | Nonempty results | Abstention |
|---|---:|---:|---:|
| everyday | 6 | 1 | 83.3% |
| workspace | 4 | 1 | 75.0% |
| uncovered | 6 | 3 | 50.0% |

### Misses and negative retrievals

| Case | Retrieval strategy | Missing target IDs | Returned top 8 IDs |
|---|---|---|---|
| bc-02-en | lexical | bc-finality | — |
| is-01-en | lexical | is-normal3 | py-module |
| is-02-en | lexical | is-null | viz-data-clean, is-acid, is-activity, is-aggregate, is-association, is-boundary, is-class, is-constraint |
| web-01-vi | lexical | web-cache | net-delay |
| web-01-en | lexical | web-cache | net-delay, web-http |
| web-02-vi | lexical | web-cors | study-feedback, net-dns, study-recall, web-api |
| web-02-en | lexical | web-cors | web-api, web-http |
| alg-01-en | lexical | alg-bellman | — |
| alg-02-vi | lexical | alg-stability | bc-finality, alg-list, py-comprehension, se-mock, bc-nonce |
| alg-02-en | lexical | alg-stability | alg-sort |
| py-02-vi | lexical | py-mutable | py-comprehension, py-lambda, py-oop, bc-trilemma, study-feedback |
| py-02-en | lexical | py-mutable | py-comprehension, py-types, py-context, py-decorator, py-ex, py-func, py-iterator, py-lambda |
| stat-01-vi | lexical | stat-confounding | — |
| stat-01-en | lexical | stat-confounding | — |
| stat-02-vi | lexical | stat-se | stat-spread, stat-center |
| stat-02-en | lexical | stat-se | stat-spread, stat-center |
| viz-01-vi | lexical | viz-dual | math-limit, alg-graph |
| viz-01-en | lexical | viz-dual | viz-ethics |
| viz-02-vi | lexical | viz-uncertainty | stat-ci, stat-spread, stat-center |
| viz-02-en | lexical | viz-uncertainty | stat-spread |
| ml-01-en | lexical | ml-calibration | — |
| ml-02-vi | lexical | ml-crossval | ml-feature, stat-center |
| ml-02-en | lexical | ml-crossval | — |
| math-01-vi | lexical | math-implicit | stat-center |
| math-01-en | lexical | math-implicit | — |
| math-02-vi | lexical | math-taylor | math-derivative, study-feedback |
| study-01-vi | lexical | study-mix | alg-sort, alg-stability, stat-center |
| study-02-vi | lexical | study-feedback | study-recall, viz-uncertainty, stat-type, web-form, econ-market, econ-inflation, ml-split, se-boundary |
| study-02-en | lexical | study-feedback | web-cookie |
| os-01-vi | lexical | os-page | os-virtual, disc-func, alg-divide, is-activity, bc-consensus, viz-uncertainty, bc-wallet, net-ip |
| os-02-vi | lexical | os-replace | os-persist, disc-quant, stat-center, ml-knn, alg-mst, alg-lcs, is-req, is-stakeholder |
| os-02-en | lexical | os-replace | web-http |
| net-02-vi | lexical | net-flow | net-routing, net-tcp |
| net-02-en | lexical | net-flow | os-io, net-tcp |
| se-01-vi | lexical | se-boundary | viz-line, web-form, se-mock, stat-test, is-usecase, study-plan, os-virtual, viz-ethics |
| se-01-en | lexical | se-boundary | web-form |
| se-02-en | lexical | se-regression | — |
| lin-01-vi | lexical | lin-eigen | lin-matmul, lin-vector |
| lin-01-en | lexical | lin-eigen | lin-vector |
| lin-02-vi | lexical | lin-proj | lin-vector |
| lin-02-en | lexical | lin-proj | lin-vector |
| disc-01-vi | lexical | disc-pigeon | stat-center |
| disc-01-en | lexical | disc-pigeon | disc-quant |
| disc-02-en | lexical | disc-gcd | alg-amortized, alg-array, alg-avl, alg-backtrack, alg-bellman, alg-bst, alg-complexity, alg-dijkstra |
| java-01-vi | lexical | java-equals | java-class, java-collections |
| java-01-en | lexical | java-equals | java-collections |
| java-02-vi | lexical | java-generics | study-feedback, bc-nonce, is-lock, lin-basis, bc-sign, is-boundary, math-integral, os-page |
| java-02-en | lexical | java-generics | — |
| res-01-vi | lexical | res-validity | is-stakeholder, res-literature, stat-center, se-observe, stat-corr, is-association, res-abstract, res-hypothesis |
| res-01-en | lexical | res-validity | — |
| res-02-vi | lexical | res-reproduce | stat-se, res-literature, web-cors, study-notes, res-abstract, res-hypothesis, res-limit, res-method |
| res-02-en | lexical | res-reproduce | — |
| econ-01-vi | lexical | econ-marginal | stat-center, econ-gdp, se-regression, java-equals, alg-amortized, econ-cost, is-state, study-feedback |
| econ-02-vi | lexical | econ-elastic | alg-array |
| econ-02-en | lexical | econ-elastic | — |
| phys-01-vi | lexical | phys-momentum | alg-union, ml-supervised, bc-hash, disc-graph, se-observe, os-virtual, viz-uncertainty, disc-pigeon |
| phys-01-en | lexical | phys-momentum | — |
| phys-02-vi | lexical | phys-torque | — |
| phys-02-en | lexical | phys-torque | phys-newton |
| neg-02-vi | lexical | No relevant note expected | stat-center, alg-mst |
| neg-04-vi | lexical | No relevant note expected | study-plan |
| neg-06-vi | lexical | No relevant note expected | is-aggregate, bc-state |
| neg-07-vi | lexical | No relevant note expected | net-dhcp, se-boundary, econ-marginal, math-integral, math-parts, math-substitution, ml-pca, stat-anova |
| neg-08-vi | lexical | No relevant note expected | bc-state, is-state, web-status, disc-pigeon, net-dhcp |

## gatedLexical

Paired top-8 hits (both / VI only / EN only / neither): 3 / 6 / 4 / 25.
Strategies: {"lexical":89,"none":3}.

| Subject | N | Recall@3 | Recall@8 |
|---|---:|---:|---:|
| Blockchain | 4 | 75.0% | 75.0% |
| Information systems | 4 | 50.0% | 50.0% |
| Web development | 4 | 0.0% | 0.0% |
| Algorithms | 4 | 25.0% | 25.0% |
| Python | 4 | 25.0% | 50.0% |
| Statistics | 4 | 0.0% | 0.0% |
| Data visualization | 4 | 0.0% | 0.0% |
| Machine learning | 4 | 25.0% | 25.0% |
| Calculus | 4 | 25.0% | 25.0% |
| Study skills | 4 | 25.0% | 25.0% |
| Operating systems | 4 | 0.0% | 25.0% |
| Computer networks | 4 | 50.0% | 50.0% |
| Software engineering | 4 | 0.0% | 0.0% |
| Linear algebra | 4 | 0.0% | 0.0% |
| Discrete mathematics | 4 | 25.0% | 25.0% |
| Java & OOP | 4 | 0.0% | 0.0% |
| Research & academic writing | 4 | 0.0% | 0.0% |
| Economics | 4 | 25.0% | 25.0% |
| Physics | 4 | 0.0% | 0.0% |

| Negative group | N | Nonempty results | Abstention |
|---|---:|---:|---:|
| everyday | 6 | 1 | 83.3% |
| workspace | 4 | 1 | 75.0% |
| uncovered | 6 | 3 | 50.0% |

### Misses and negative retrievals

| Case | Retrieval strategy | Missing target IDs | Returned top 8 IDs |
|---|---|---|---|
| bc-02-en | lexical | bc-finality | — |
| is-01-en | lexical | is-normal3 | py-module |
| is-02-en | lexical | is-null | viz-data-clean, is-acid, is-activity, is-aggregate, is-association, is-boundary, is-class, is-constraint |
| web-01-vi | lexical | web-cache | net-delay |
| web-01-en | lexical | web-cache | net-delay, web-http |
| web-02-vi | lexical | web-cors | study-feedback, net-dns, study-recall, web-api |
| web-02-en | lexical | web-cors | web-api, web-http |
| alg-01-en | lexical | alg-bellman | — |
| alg-02-vi | lexical | alg-stability | bc-finality, alg-list, py-comprehension, se-mock, bc-nonce |
| alg-02-en | lexical | alg-stability | alg-sort |
| py-02-vi | lexical | py-mutable | py-comprehension, py-lambda, py-oop, bc-trilemma, study-feedback |
| py-02-en | lexical | py-mutable | py-comprehension, py-types, py-context, py-decorator, py-ex, py-func, py-iterator, py-lambda |
| stat-01-vi | lexical | stat-confounding | — |
| stat-01-en | lexical | stat-confounding | — |
| stat-02-vi | lexical | stat-se | stat-spread, stat-center |
| stat-02-en | lexical | stat-se | stat-spread, stat-center |
| viz-01-vi | lexical | viz-dual | math-limit, alg-graph |
| viz-01-en | lexical | viz-dual | viz-ethics |
| viz-02-vi | lexical | viz-uncertainty | stat-ci, stat-spread, stat-center |
| viz-02-en | lexical | viz-uncertainty | stat-spread |
| ml-01-en | lexical | ml-calibration | — |
| ml-02-vi | lexical | ml-crossval | ml-feature, stat-center |
| ml-02-en | lexical | ml-crossval | — |
| math-01-vi | lexical | math-implicit | stat-center |
| math-01-en | lexical | math-implicit | — |
| math-02-vi | lexical | math-taylor | math-derivative, study-feedback |
| study-01-vi | lexical | study-mix | alg-sort, alg-stability, stat-center |
| study-02-vi | lexical | study-feedback | study-recall, viz-uncertainty, stat-type, web-form, econ-market, econ-inflation, ml-split, se-boundary |
| study-02-en | lexical | study-feedback | web-cookie |
| os-01-vi | lexical | os-page | os-virtual, disc-func, alg-divide, is-activity, bc-consensus, viz-uncertainty, bc-wallet, net-ip |
| os-02-vi | lexical | os-replace | os-persist, disc-quant, stat-center, ml-knn, alg-mst, alg-lcs, is-req, is-stakeholder |
| os-02-en | lexical | os-replace | web-http |
| net-02-vi | lexical | net-flow | net-routing, net-tcp |
| net-02-en | lexical | net-flow | os-io, net-tcp |
| se-01-vi | lexical | se-boundary | viz-line, web-form, se-mock, stat-test, is-usecase, study-plan, os-virtual, viz-ethics |
| se-01-en | lexical | se-boundary | web-form |
| se-02-vi | none | se-regression | — |
| se-02-en | lexical | se-regression | — |
| lin-01-vi | lexical | lin-eigen | lin-matmul, lin-vector |
| lin-01-en | lexical | lin-eigen | lin-vector |
| lin-02-vi | lexical | lin-proj | lin-vector |
| lin-02-en | lexical | lin-proj | lin-vector |
| disc-01-vi | lexical | disc-pigeon | stat-center |
| disc-01-en | lexical | disc-pigeon | disc-quant |
| disc-02-en | lexical | disc-gcd | alg-amortized, alg-array, alg-avl, alg-backtrack, alg-bellman, alg-bst, alg-complexity, alg-dijkstra |
| java-01-vi | lexical | java-equals | java-class, java-collections |
| java-01-en | lexical | java-equals | java-collections |
| java-02-vi | lexical | java-generics | study-feedback, bc-nonce, is-lock, lin-basis, bc-sign, is-boundary, math-integral, os-page |
| java-02-en | lexical | java-generics | — |
| res-01-vi | lexical | res-validity | is-stakeholder, res-literature, stat-center, se-observe, stat-corr, is-association, res-abstract, res-hypothesis |
| res-01-en | lexical | res-validity | — |
| res-02-vi | lexical | res-reproduce | stat-se, res-literature, web-cors, study-notes, res-abstract, res-hypothesis, res-limit, res-method |
| res-02-en | lexical | res-reproduce | — |
| econ-01-vi | lexical | econ-marginal | stat-center, econ-gdp, se-regression, java-equals, alg-amortized, econ-cost, is-state, study-feedback |
| econ-02-vi | lexical | econ-elastic | alg-array |
| econ-02-en | lexical | econ-elastic | — |
| phys-01-vi | lexical | phys-momentum | alg-union, ml-supervised, bc-hash, disc-graph, se-observe, os-virtual, viz-uncertainty, disc-pigeon |
| phys-01-en | lexical | phys-momentum | — |
| phys-02-vi | lexical | phys-torque | — |
| phys-02-en | lexical | phys-torque | phys-newton |
| neg-02-vi | lexical | No relevant note expected | stat-center, alg-mst |
| neg-04-vi | lexical | No relevant note expected | study-plan |
| neg-06-vi | lexical | No relevant note expected | is-aggregate, bc-state |
| neg-07-vi | lexical | No relevant note expected | net-dhcp, se-boundary, econ-marginal, math-integral, math-parts, math-substitution, ml-pca, stat-anova |
| neg-08-vi | lexical | No relevant note expected | bc-state, is-state, web-status, disc-pigeon, net-dhcp |

Hybrid: NOT MEASURED. Use --live with authorized Workers AI credentials; no substitute vectors used.

Limitations: manually authored paired scenarios; no independent human judgements or answer-generation checks. Results are not a population estimate.

## AI-002 follow-up (2026-12-26, review branch)

The original report above remains the AI-001 baseline. A new disjoint 50-prompt paired holdout and candidate comparison were added. Improved sparse recall did not meet negative-abstention/non-regression gates; the default runtime ranking is preserved. Fresh hybrid evaluation still blocked on authorized Workers AI access. See [AI_AGENT_EVALUATION.md](AI_AGENT_EVALUATION.md) for precise results, live attempts and reproduction.
