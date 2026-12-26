# SEC-001 — agent security audit and regression coverage

Scope: UniAgent 4.0, base main `4470d6d7d56bbde423318d7ceb3e85dd76d38ddc`. Changes merged via PR #4 at `5831255f6141fcec1e1de235ae65065b8b015173`. Exact main Handoff/browser CI and Vercel commit status succeeded; no independent live-provider verification.

| Finding | Implemented control | Remaining boundary |
| --- | --- | --- |
| Whole-body parsing before size check, malformed UTF-8, local split characters | Streaming request byte/code-unit caps, fatal UTF-8 decode and JSON parsing, local HTTP Buffer concatenation; 512 KiB per successful upstream JSON response | Platform ingress, timeouts, network bandwidth and decompression are platform/provider responsibilities |
| Cross-origin requests | Existing exact Origin check; deny cross-site/same-site Fetch Metadata on POST; no-store, no CORS grant | Headers can be forged by non-browser clients; managed access code and BYOK validation remain mandatory |
| Model tool arguments normalized too permissively | Exact server-side schema, required keys and types, bounded arrays/strings/ranges, then semantic and known-ID checks; reject invalid whole practice sets | Numeric strings, legacy course name alias and null grades are explicitly supported; content truth/source attribution still requires review |
| Prompt injection via workspace data, quotes, stale conversation | Treat context as untrusted, narrow current-intent tool allowlist, reject negated/mixed/quoted/meta requests and stale generic follow-ups; ignore unsolicited tools | Heuristics cannot infer every language or intent; conservative routing may require rephrasing. Client history can be fabricated, and permitted tools can still yield incorrect proposals |
| Account spelling variation, quota/concurrency | Lowercase ID for rate key, 12/account and 120/global requests per 60 s; max 3/account, 24/global concurrent, 1,500 tracked accounts; permit released in finally | Warm instance only, reset on restart; no distributed quota, user identity, billing limit, or protection against distributed abuse |
| Approval bound only to workspace snapshot in some paths | Compare the normalized action plus relevant state snapshot before local apply; retain explicit approval and stale-state checks | Signature is local consistency data, not cryptographic authentication. A compromised browser/localStorage is outside this model. Existing pending previews must be regenerated |

No new data is stored on a server; the app still uses the existing authorized context, token and provider call flow. Provider errors remain generic; no raw request/response/credentials logged by the new controls. Local deterministic answers and lexical fallback remain available.

## Verification and limits

- 17 added tests cover early Content-Length rejection, actual bytes even with understated length, split and invalid UTF-8, JSON limits, cross-origin metadata, schema mismatches, numeric compatibility, malformed nested data, negative/quoted/mixed intent, stale clarification, injected notes and disallowed tools, oversized upstream replies, approval tampering, account/global window and concurrency controls, and permit release after provider failures.
- Existing 162 tests remain green (179 total). Syntax/build verification and local HTTP smoke (split Vietnamese UTF-8, oversized request) passed. Provider tests use synthetic fixtures/mocks, not real inference. Exact branch [Handoff](https://github.com/dinhvien04/UniAgent-AI/actions/runs/51900214000) and [browser](https://github.com/dinhvien04/UniAgent-AI/actions/runs/51900214054) passed; exact main [Handoff](https://github.com/dinhvien04/UniAgent-AI/actions/runs/51900397952) and [browser](https://github.com/dinhvien04/UniAgent-AI/actions/runs/51900398064) passed. Vercel commit status success.
- Remaining: evaluate real provider tool-schema compatibility and adversarial examples in an authorized environment; consider deployment-level rate and spend limits using an appropriate shared store if multi-instance requirements justify an architecture change. This is a scoped hardening pass, not a penetration test or a claim of injection immunity.

## AI-002 integrated review (unreleased)

Pure independent clauses receive separate bounded proposal validation and account/global limiter permits, up to three non-exact operations. Never execute proposals; unchanged local approval signature and revalidation. Read-only focus and previous assistant text do not grant tools. Mixed read/write remains a combined request with partial-result handling. See HANDOFF for exact tests and limitations.
