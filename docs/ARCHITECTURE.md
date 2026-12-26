# Architecture map

UniAgent AI is a dependency-free, local-first browser application with an optional Vercel serverless AI API.

| Area | Paths | Responsibility |
| --- | --- | --- |
| UI | `public/index.html`, `public/styles.css`, `public/app.js` | Navigation, pages, localStorage, settings, action previews, reference library |
| Interface language | `public/i18n.js`, `public/app.js` | English/Vietnamese display messages, locale and device-local preference outside the workspace backup; never translate user data or tool IDs |
| Workspace | `public/core.js`, `public/workspace-agent.js`, `public/conversation.js`, `public/precise-agent.js` | Data models, dates, grades, tasks, retrieval, validation, intent routing, approval/revalidation |
| API | `api/agent.js`, `lib/request-guard.js` | Request validation, authorization, rate limit, deterministic replies, retrieval, provider request and validated proposals |
| Tool schemas | `lib/agent.js`, `lib/precise.js`, `lib/practice-bank.js` | Agent tool definitions, exact proposals, authored practice bank |
| Academic RAG | `public/knowledge*.js`, `lib/semantic.js`, `lib/vectors/` | Public knowledge, source registry, lexical/BM25 and vector retrieval, BGE-M3 metadata/hash validation |
| Tooling | `scripts/rebuild-index.mjs`, `scripts/handoff.mjs` | Rebuild corpus vectors (authorized provider credentials required); local handoff status report (no credentials required) |
| RAG evaluation (dev only) | `scripts/eval-rag.mjs`, `public/academic-retrieval.js`, `tests/rag-holdout*.mjs`, `docs/RAG_EVALUATION.md` | Frozen bilingual holdout, offline lexical/gated scoring and opt-in fresh BGE-M3 hybrid scoring; no workspace data or normal runtime dependency |
| Verification | `tests/*.test.mjs`, `.github/workflows/handoff.yml` | Unit/regression tests, build validation and automatic handoff report |
| Hosting | `server.mjs`, `vercel.json` | Local HTTP server, production static hosting and serverless function configuration |

## Data flow

Browser localStorage → bounded workspace context → same-origin /api/agent → route intent → deterministic answer or optional BGE-M3 retrieval + Llama chat → validated action proposal → explicit user approval → revalidate against latest local state → apply locally.

Academic notes are public, personal excerpts are bounded to the authorized request, and private material is not persisted in the bundled vector index. Cloudflare provider access is optional. No new database, secret or API key is needed by the handoff mechanism.

## Integrated AI-002 (released at main 12d994f)

One bounded conversation resolver handles recognized read-only topic/date follow-ups. Named new topics never inherit stale evidence; malformed or missing topic requests clarify, and missing date rows are not treated as zero. Browser material selection, lexical retrieval and BGE-M3 share the same anchor; the read-only focus is untrusted context, never tool authority. Provider receives a bounded recent four-message slice and the resolved focus. Pure independent multi-action requests preserve per-clause permissions, return exact local proposals when available, and use at most three independent rate-limited model requests in parallel for unresolved clauses. No automatic mutation or extra permission is granted; mixed read/write uses the existing combined path. See [MULTITURN_EVALUATION.md](MULTITURN_EVALUATION.md) and HANDOFF.

## Security boundary (SEC-001 released; AI-002 review additions)

Same-origin metadata and existing managed/BYOK authorization gate requests. Bounded streaming JSON protects request/provider response parsing. Server allowlists tools by current intent, validates arguments against tool schemas and known workspace IDs, and returns proposals only. Browser approval compares the normalized proposal and relevant current local state before applying. Rate/concurrency counters are per warm process, not distributed. Client-supplied workspace/history is untrusted; browser-local storage is not a server authentication boundary. See [SECURITY_AUDIT.md](SECURITY_AUDIT.md) for exact limits and remaining risks.

## Intelligence implementation and evaluation

Clause-specific intent and bounded clarification resolve independently authorized operations; exact plans may execute locally only after explicit user approval. Ambiguous work uses one scoped chat request, optionally one embedding batch. Pure-action context is projected before sending; complete sanitized data still validates proposals. Experimental sparse/dense ranking is evaluation-only because it failed non-regression. Existing UI, storage, provider and index remain. Live suite `scripts/eval-agent-live.mjs` and frozen v2 evaluation require an authorized environment; see [AI_AGENT_EVALUATION.md](AI_AGENT_EVALUATION.md).

## Verification entry points

- Node.js >=22: `npm test`, `npm run build`, `npm run handoff`.
- Local app: `npm run dev`.
- Use Vercel/GitHub's authorized interfaces to verify release SHA, exact CI conclusion and relevant live endpoints, not sensitive environment values.
