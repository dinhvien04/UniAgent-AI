# UniAgent AI

A local-first academic workspace that helps students turn coursework, deadlines and learning material into actionable study plans.

**Cosmo Hacks 2026 — Tech for Student & Community Life**

## What works

- **Overview:** upcoming deadlines, task completion, weekly study time and credit-weighted GPA.
- **Tasks:** create, edit, prioritize, finish, undo and remove tasks.
- **Study planner:** weekly calendar and an approval-based daily study plan generator.
- **Courses:** manage course codes, credits and grades on a 4.0 scale.
- **Material library:** local full-text storage, text/Markdown upload and note editing.
- **Practice:** source-based fill-in-the-blank quizzes and flashcards, with self-checking.
- **Assistant:** hybrid vector/keyword retrieval, source references and limited public Cloudflare Workers AI chat.
- **Full System AI Agent (v2):** 19 allowlisted tools cover task CRUD/status, date-based rescheduling, course/grade CRUD, schedule-aware study plans, material CRUD, quiz/flashcard generation, study time, navigation, theme and local backup. Every proposal is previewed, revalidated, and applied only after explicit approval.
- **Workspace reasoning:** bounded records with stable IDs, deterministic GPA/time/summary reads, recent conversation context, accent-insensitive material retrieval, and persistent quiz/flashcard review history.
- **Settings:** light/dark theme, JSON backup and restore, sample workspace, and session-only AI credentials.

The sample data is illustrative, not user or university data.

## Architecture

```text
Browser workspace
  ├── Courses, tasks, notes, review history, study log → localStorage
  ├── Deterministic facts (GPA, time, record lists), source retrieval
  └── Bounded context + current request + recent conversation
       → Vercel /api/agent → intent router / relevant tool subset
       → BGE-M3 query embedding + local cosine/BM25 reference search
       → Cloudflare Workers AI Chat Completions
       → validated proposals → live preview → user approval
       → revalidation against current state → local workspace
```

Built with modern HTML, CSS, ES modules, Node.js and Vercel Functions. The minimal dependency-free implementation makes the demo easy to inspect, run, and deploy.

## Run locally

Requires Node.js 22+.

```sh
npm test
npm run build
npm run dev
```

Open http://localhost:3000. There is no dependency installation required. The local workspace works without accounts, AI keys, or external services.

## Enable AI

The hosted Assistant, including Guided Demo, defaults to **Public AI**, real Workers AI through the server. There is no token or access-code field for public users. The API returns a clear error rather than substituting a Local Mode answer when the provider or public quota is unavailable. Explicit **Local tools** remain available in Settings; the file-only offline review artifact uses Local tools by design.

| Server environment variable | Purpose |
|---|---|
| `CF_ACCOUNT_ID`, `CF_AI_TOKEN` | Existing least-privilege Workers AI credentials |
| `CF_AI_MODEL` | Optional configured model ID |
| `UNIAGENT_QUOTA_WORKER_URL`, `UNIAGENT_QUOTA_WORKER_TOKEN` | Dedicated Cloudflare Worker backed by SQLite Durable Objects; both required if selected |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Alternative shared atomic quota store; `KV_REST_API_URL` / `KV_REST_API_TOKEN` aliases supported |
| `UNIAGENT_ACCESS_CODE` | Optional advanced Managed workspace access code |
| `UNIAGENT_PUBLIC_AI` | Set to `0` to disable only public inference |
| `UNIAGENT_PUBLIC_IP_MINUTE_CALLS`, `UNIAGENT_PUBLIC_IP_DAILY_CALLS`, `UNIAGENT_PUBLIC_DAILY_CALLS` | Default reservation budgets 8/minute per IP bucket, 24/day per IP bucket, 240/day globally |

The Tech Lead configures/verifies a shared quota backend and provider in the existing project. Public AI fails closed if any required configuration or the quota service is unavailable; a process-local counter alone is not a production quota. The atomic operation reserves up to two provider operations per simple turn or six per mixed-action turn, before inference, without refunds on ambiguous failures. The server uses Vercel's ingress IP identity (IPv6 /64), HMAC-pseudonymized, and stores only counters. The limits bound provider invocation volume, not a precise currency amount or the rest of the Cloudflare account's traffic; monitor provider consumption and hosting traffic separately.

Advanced **Managed workspace AI** requires its access code. Optional **Use my Workers AI token** (BYOK) uses a user's own least-privilege token held in page-session memory only. Keep credentials in server-side authorized configuration; never commit or disclose tokens/codes. No secret quota or provider configuration values are sent to the public browser.

## Security and privacy

- No external tracking scripts; no credentials in source.
- Text content, tasks and grades stay in localStorage. Sending a message in an AI mode sends bounded workspace summaries, relevant excerpts, and recent chat context to Cloudflare. Public mode requires a successful Cloudflare response even when exact workspace calculations/proposals are authoritative; the exact result is labeled separately from generated prose. Explicit Local tools do not use inference.
- Source text is treated as untrusted context. Tool names and arguments are validated against an allowlist.
- AI tools cannot execute commands, access files outside the local workspace, change credentials, clear the workspace, import arbitrary data, or directly mutate workspace state. Individual task/course/material removal is allowed only when the user requests it and approves the exact preview. Stale proposals are rejected. Course removal unlinks related records.
- Read-only intent requests omit tool definitions; action requests expose only relevant tools. Context, document text and previous messages are untrusted data. This router is intentionally conservative and can ask for clarification. Exact commands with explicit targets and values use deterministic proposal construction; no automatic action or fallback guessing.
- Public mode uses atomic shared minute/day reservations plus per-instance concurrency limits. Managed/BYOK retain their existing account-level, process-local limiter. Neither is a Vercel-wide DDoS or billing cap.
- API request size limits, input validation, timeout, same-origin calls. Managed mode requires its access code.
- HTML escapes user-controlled content, with restrictive CSP and privacy headers on Vercel.
- Local storage is not encrypted, and data is scoped to a browser and origin. Do not enter highly sensitive material on shared devices.
- No account synchronization, multi-user database or push notifications. PDF/DOCX text extraction runs in the browser; review extracted text and explicitly save it as a note. Scanned PDFs without selectable text require manually supplied text. Offline retrieval uses accent-insensitive lexical ranking; configured AI sessions can use real multilingual embeddings. The assistant reads bounded records (up to 80 tasks, 40 courses/materials, 5 excerpts, 8 recent chat messages), while deterministic summaries and actions use local records. Large or ambiguous requests may need clarification. The context window and model quality remain finite.
- Live model quality and tool support depend on the chosen provider/model. Test outputs before relying on them.

## Test coverage

`npm test` executes unit tests for date arithmetic, GPA, task completion, study-plan generation, retrieval, quiz creation, import validation, API errors, and allowlisted function-call responses. Additional tests cover all 19 tool types, Vietnamese/English intent routing, accurate GPA, practice history, workload-aware planning, stale proposals, unknown IDs, cross-origin rejection and provider failure. The provider is mocked in unit tests so no real API spend is required. Run the live demo using the configured access code separately.

## Example assistant requests

- “GPA hiện tại của tao là bao nhiêu?” (local weighted calculation)
- “Hôm nay tao cần làm gì?” (workspace context)
- “Tạo task ôn Blockchain ngày mai, 45 phút, ưu tiên cao.”
- “Dời tất cả bài tập ngày mai sang ngày kia.”
- “Đổi điểm môn Blockchain thành 3.8.”
- “Lập kế hoạch ôn Blockchain đến 2026-12-30, mỗi ngày 90 phút.”
- “Tạo flashcard từ tài liệu Blockchain.”
- “Tao học yếu phần nào?” (uses recorded review history)
- “Mở lịch học.”

The model may request clarifications. User approval, not model output, controls writes. Credentials, destructive workspace-wide reset, and backup import remain manual-only.

## Competition transparency

The application is intended as a new project for the Cosmo Hacks build window. AI assistance was used in the development and testing process. The participant should inspect, understand, and accurately explain the code, verify all functionality, and disclose AI usage and any pre-existing material when submitting. The product does not train a new LLM; it integrates a hosted model with locally built academic workflows.

## UniAgent 4.0 — hybrid academic retrieval

The app ships **304 original bilingual-topic (Vietnamese explanations, English and Vietnamese keywords) study notes across 19 subjects** and **43 authored Vietnamese multiple-choice questions**. 237 notes were added to the original 67. The curated knowledge base links to 28 reference entries and is not a fine-tuned LLM or a complete academic dataset. References link to NIST, Ethereum, OMG, MIT OCW, MDN, PostgreSQL, Python, OpenStax, Google, UK Government Analysis Function and an academic review of study techniques. Notes are original explanatory summaries; linked pages are further reading (not wholesale reproductions).

- Browse/filter/search the reference library without enabling AI. Reference notes remain independent of personal materials and are never written as personal course data.
- Server-side retrieval ranks relevant notes using bilingual aliases, phrase matching, token rarity and thresholds; short explicitly referential follow-ups can inherit a prior topic. Online hybrid RAG combines BGE-M3 cosine similarity, body-text BM25 and lexical match; the offline library remains keyword-searchable. Personal-notes retrieval uses title-aware BM25-style candidate selection, then optional semantic reranking of up to five already selected excerpts.
- AI receives bounded retrieved notes, selected personal excerpts, recent context and workspace facts. Citation IDs are resolved against actual retrieved records; clickable reference URLs are allowlisted by the bundled registry. Further reading is labelled separately from cited notes.
- Simple broad-subject Vietnamese quiz/flashcard requests with explicit counts can use the authored bank rather than depend on model-generated phrasing. More specific or unsupported requests are sent to the configured model. Every workspace mutation remains a proposal requiring approval.
- Public Cloudflare AI reports quota/provider errors without silently falling back to local mode. Explicit Local mode can return original reference notes, labelled non-LLM output; no actions are fabricated.
- Study materials accept TXT, Markdown, CSV, JSON, Python, JS, TS, HTML, CSS, SQL, Java, C/C++, PHP and Solidity text files up to 100 KB. Source text is only searched, **never executed**. Do not upload secrets, credentials or confidential records. PDF/DOCX imports use a bounded browser-local text parser, preview and explicit save; they do not run macros or upload original files. No OCR or cross-device sync is included.
- Importing or adding a note updates retrievable context immediately; model weights do not change. No extra API key or database is required.


### Semantic index

- Model: [Cloudflare Workers AI BGE-M3](https://developers.cloudflare.com/workers-ai/models/bge-m3/), 1,024 dimensions. All 304 public study notes were embedded using the real model, then quantized per vector to signed int8. Cosine similarity runs over the bundled, hash-validated static index server-side. No external vector database or additional secrets are required.
- Query and up to five bounded personal excerpts are embedded in one request. Personal content is not written to the index; exact workspace operations and unrelated requests do not need academic embedding retrieval. A timeout or invalid/quota-limited embedding response falls back to lexical retrieval.
- The index builder is optional, not part of deployment: after editing the public corpus, securely provide the existing Cloudflare credentials to the shell and run `npm run index:rebuild`. This consumes provider quota. Review generated shards, remove obsolete files, run tests and build. Content-hash validation detects stale vectors.
- **Development-set retrieval benchmark:** 40 paraphrased Vietnamese/English questions with target notes and six unrelated queries. All query vectors are actual BGE-M3 embeddings. The ranking was tuned on this set, so these are not independent test results or answer-accuracy measurements.

| Target-note retrieval | Lexical only | Hybrid |
|---|---:|---:|
| Top 3 | 7/40 (17.5%) | 29/40 (72.5%) |
| Top 8 | 10/40 (25%) | 35/40 (87.5%) |

All six unrelated examples returned no hybrid hits. Five target notes remained outside the top eight; retrieval, citations, and model-generated answers are not guaranteed correct. Further-reading links may cover the general subject rather than every detail. This is retrieval-augmented generation, not weight training.

### AI-001 — independent bilingual retrieval holdout

`npm run eval:rag` evaluates 76 new paired academic prompts across all 19 subjects and 16 negative prompts, with Recall@1/3/8, hit rate, MRR@8, abstention, language and subject breakdowns, and case-level misses. No development-set queries or target topics are reused. The default evaluates lexical and the production-gated lexical path offline. `npm run eval:rag -- --json` emits machine-readable rows. With authorized `CF_ACCOUNT_ID` and `CF_AI_TOKEN` already in the environment, use `npm run eval:rag -- --live` for fresh BGE-M3 hybrid evaluation (may consume quota, fails without a hybrid score if any batch fails). No real hybrid run or answer-quality claim is made without those credentials and actual results. See [protocol and measured offline baseline](docs/RAG_EVALUATION.md). Do not tune this frozen holdout.

## Contributor handoff and automated verification

New contributors and AI-assisted sessions start with [AGENTS.md](AGENTS.md) and [docs/AGENTS.md](docs/AGENTS.md), then read [HANDOFF.md](docs/HANDOFF.md), [TASKS.md](docs/TASKS.md), [PROJECT_STATUS.md](docs/PROJECT_STATUS.md), [ARCHITECTURE.md](docs/ARCHITECTURE.md), and [CHANGELOG.md](docs/CHANGELOG.md). Fetch the latest main and read [WORKSTREAMS.md](docs/WORKSTREAMS.md) for the owner-authorized direct-main workflow and file ownership.

Run `npm run handoff` (Node.js 22+) for a fresh Markdown snapshot with the exact Git ref/SHA if available, public model/index/corpus metadata, test counts and build outcome. It returns a nonzero exit on failed verification. No provider credentials are needed.

The [Handoff CI workflow](https://github.com/dinhvien04/UniAgent-AI/actions/workflows/handoff.yml) generates the same report for main/work-branch pushes, pull requests and manual runs, publishing a job summary and a temporary downloadable artifact. It does not alter Git branches or deploy anything. Verify the run matches your commit. Contributors record scope, decisions, tests and next steps in their own assigned worklog. Tested, scoped changes go directly to main without routine PRs; keep unsafe unfinished changes off main. Verify Vercel separately after release. Do not put credentials or private data in a public handoff.

## Folio — UI/UX

Eight reimagined views, editorial paper/forest light/dark palettes, horizontal navigation and responsive drawer, CSS 3D flashcards and reduced-motion support. Select English or Tiếng Việt in the header, mobile menu or Settings → Appearance; the device remembers your choice and stored study material is not translated. UI-004 is the owner-approved production interface. See [UI/UX standards](docs/UI_UX_GUIDELINES.md) and the [browser smoke workflow](https://github.com/dinhvien04/UniAgent-AI/actions/workflows/ui.yml). The optional `npm run test:ui` requires a local Playwright installation; no production dependency or AI credential is required.

### Shared UI/UX design skills

For every authorized UI task, read [DESIGN.md](DESIGN.md), [UniAgent UI skill](skills/uniagent-ui/SKILL.md), and [UI guidelines](docs/UI_UX_GUIDELINES.md). The [shared reference library](skills/README.md) includes the original TypeUI fundamentals and nine curated style files plus the 67-entry catalog index, with license and source attribution. These Markdown files are portable between accounts without installing a plugin, and the active project CSS remains the source of truth. No new production dependency.
