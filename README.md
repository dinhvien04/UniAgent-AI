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
- **Assistant:** local keyword retrieval with document/section references and optional Cloudflare Workers AI chat.
- **Function tools:** AI can propose a task, study plan, or practice questions. The browser validates and applies each proposal only after approval.
- **Settings:** light/dark theme, JSON backup and restore, sample workspace, and session-only AI credentials.

The sample data is illustrative, not user or university data.

## Architecture

```text
Browser workspace
  ├── Courses, tasks, notes, review, study log → browser localStorage
  ├── Local search → relevant document excerpts
  └── User-enabled AI request → Vercel /api/agent
       └── Cloudflare Workers AI Chat Completions (tool calling)
            └── validated proposals → user approval → local workspace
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

The application defaults to **local tools**, not a simulated LLM. The local planner uses deterministic study phases; text search retrieves relevant saved passages without generating answers.

Option A (bring your own key): go to Settings & data, select **Use my Workers AI token** and enter your Cloudflare account ID, a least-privilege Workers AI token, and a tool-calling-compatible model ID. The token is held only in the browser page session and passed to the same-origin Vercel function when a request is made. The function calls Cloudflare only. Never use a global API key.

Option B (managed workspace): set these server-side environment variables in Vercel. AI is not enabled in this mode unless all three access values are present.

| Variable | Purpose |
|---|---|
| `CF_ACCOUNT_ID` | Cloudflare account ID |
| `CF_AI_TOKEN` | Workers AI API token |
| `UNIAGENT_ACCESS_CODE` | High-entropy access code for the managed assistant |
| `CF_AI_MODEL` | Optional model ID; default in `.env.example` |

Use Vercel's secret environment type and redeploy. Keep real credentials out of GitHub, screenshots, demo video, and project descriptions. Share a managed access code privately with an evaluator if needed. AI requests may consume Cloudflare quota. Managed mode is opt-in, not enabled by default.

## Security and privacy

- No external tracking scripts; no credentials in source.
- Text content, tasks and grades stay in localStorage unless the user explicitly enables AI and makes a request; then matching excerpts plus bounded workspace summaries are sent to Cloudflare.
- Source text is treated as untrusted context. Tool names and arguments are validated against an allowlist.
- AI tools cannot delete files, execute commands or directly mutate workspace state.
- API request size limits, input validation, timeout, same-origin calls. Managed mode requires its access code.
- HTML escapes user-controlled content, with restrictive CSP and privacy headers on Vercel.
- Local storage is not encrypted, and data is scoped to a browser and origin. Do not enter highly sensitive material on shared devices.
- No account synchronization, multi-user database, push notifications or PDF/DOCX parsing in this MVP. Paste extracted document text or use text/Markdown files. Retrieval is lexical, not vector embeddings.
- Live model quality and tool support depend on the chosen provider/model. Test outputs before relying on them.

## Test coverage

`npm test` executes unit tests for date arithmetic, GPA, task completion, study-plan generation, retrieval, quiz creation, import validation, API errors, and allowlisted function-call responses. The provider is mocked in unit tests so no real API spend is required.

## Competition transparency

The application is intended as a new project for the Cosmo Hacks build window. AI assistance was used in the development and testing process. The participant should inspect, understand, and accurately explain the code, verify all functionality, and disclose AI usage and any pre-existing material when submitting. The product does not train a new LLM; it integrates a hosted model with locally built academic workflows.
