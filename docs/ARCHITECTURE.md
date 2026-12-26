# Architecture map

UniAgent AI is a dependency-free, local-first browser application with an optional Vercel serverless AI API.

| Area | Paths | Responsibility |
| --- | --- | --- |
| UI | `public/index.html`, `public/styles.css`, `public/app.js` | Navigation, pages, localStorage, settings, action previews, reference library |
| Interface language | `public/i18n.js`, `public/app.js` | English/Vietnamese display messages, locale and device-local preference outside the workspace backup; never translate user data or tool IDs |
| Workspace | `public/core.js`, `public/workspace-agent.js`, `public/conversation.js` | Data models, dates, grades, tasks, retrieval, validation, intent routing, approval/revalidation, bounded read-only conversational focus |
| API | `api/agent.js`, `lib/request-guard.js` | Request validation, authorization, rate limit, deterministic replies, retrieval, provider request and validated proposals |
| Tool schemas | `lib/agent.js`, `lib/precise.js`, `lib/practice-bank.js` | Agent tool definitions, exact proposals, authored practice bank |
| Academic RAG | `public/knowledge*.js`, `lib/semantic.js`, `lib/vectors/` | Public knowledge, source registry, lexical/BM25 and vector retrieval, BGE-M3 metadata/hash validation |
| Tooling | `scripts/rebuild-index.mjs`, `scripts/handoff.mjs` | Rebuild corpus vectors (authorized provider credentials required); local handoff status report (no credentials required) |
| RAG evaluation (dev only) | `scripts/eval-rag.mjs`, `tests/rag-holdout.mjs`, `docs/RAG_EVALUATION.md` | Frozen bilingual holdout, offline lexical/gated scoring and opt-in fresh BGE-M3 hybrid scoring; no workspace data or normal runtime dependency |
| Verification | `tests/*.test.mjs`, `.github/workflows/handoff.yml` | Unit/regression tests, build validation and automatic handoff report |
| Hosting | `server.mjs`, `vercel.json` | Local HTTP server, production static hosting and serverless function configuration |

## Data flow

Browser localStorage → bounded workspace context → same-origin /api/agent → route intent → deterministic answer or optional BGE-M3 retrieval + Llama chat → validated action proposal → explicit user approval → revalidate against latest local state → apply locally.

Academic notes are public, personal excerpts are bounded to the authorized request, and private material is not persisted in the bundled vector index. Cloudflare provider access is optional. No new database, secret or API key is needed by the handoff mechanism.

## Multi-turn retrieval (AI-002 review branch)

One bounded resolver handles recognized topic follow-ups from the nearest substantive user turn (up to eight messages; no assistant text as anchor) for browser material selection, lexical retrieval and embeddings. Explicit new topics do not inherit old queries. Date-only workspace follow-ups resolve supported question types against fresh date-scoped facts; missing rows are not treated as zero. The API passes resolved read-only focus as untrusted context. Its actual latest prompt and existing narrow clarification rules, not the resolved retrieval query, control tools. See [MULTITURN_EVALUATION.md](MULTITURN_EVALUATION.md).

## Security boundary (SEC-001 merged PR #4)

Same-origin metadata and existing managed/BYOK authorization gate requests. Bounded streaming JSON protects request/provider response parsing. Server allowlists tools by current intent, validates arguments against tool schemas and known workspace IDs, and returns proposals only. Browser approval compares the normalized proposal and relevant current local state before applying. Rate/concurrency counters are per warm process, not distributed. Client-supplied workspace/history is untrusted; browser-local storage is not a server authentication boundary. See [SECURITY_AUDIT.md](SECURITY_AUDIT.md) for exact limits and remaining risks.

## Verification entry points

- Node.js >=22: `npm test`, `npm run build`, `npm run handoff`.
- Local app: `npm run dev`.
- Use Vercel/GitHub's authorized interfaces to verify release SHA, exact CI conclusion and relevant live endpoints, not sensitive environment values.
