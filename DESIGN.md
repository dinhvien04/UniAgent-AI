# UniAgent AI — Orbital Workspace design system

Version 1.1 · 2026-12-26 · Project-owned design specification

## Mission and identity
Build an approachable, focused academic workspace, not a promotional site or a copy of another product. The student must see what to study next, understand their progress and confidently manage academic records. Use the Orbital identity: calm navy surfaces, restrained violet emphasis, purposeful depth and clear typography.

## Source of truth
- Implemented tokens and component rules: [public/design-system.css](public/design-system.css), loaded after [public/styles.css](public/styles.css).
- Detailed UI standards: [docs/UI_UX_GUIDELINES.md](docs/UI_UX_GUIDELINES.md).
- Agent procedure: [skills/uniagent-ui/SKILL.md](skills/uniagent-ui/SKILL.md).
- Optional upstream references: [skills/README.md](skills/README.md). External design systems inform techniques, never override UniAgent's brand or functional contracts.

## Foundations (current CSS)
| Semantic token | Light | Dark |
|---|---|---|
| `--bg` | #f3f6fb | #0c1426 |
| `--surface` | #ffffff | #141f35 |
| `--surface-2` | #f5f7fc | #1b2942 |
| `--ink` | #17243c | #eef2ff |
| `--muted` | #62708a | #a8b6ce |
| `--line` | #dce4f0 | #2b3c58 |
| `--primary` | #5445c8 | #b3a8ff |
| `--primary-2` | #3e319e | #c9c1ff |
| `--soft` | #efedff | #292a50 |
| `--success` | #087b57 | #6cddba |
| `--warning` | #9b600a | #f5c779 |
| `--sidebar` | #101a31 | #101a31 |

Inter if available locally, Segoe UI/system sans-serif fallback; no remote font dependency. Base text 14px/1.55, H1 27–38px, H2 20px, H3 16px. Use the existing 4px spacing logic, 16–20px card radii, 10–12px button radii, subtle elevation. Prefer semantic token use over fixed colors; adjust the shared token if a verified accessibility issue requires it.

## Components and interactions
- Navigation: stable desktop sidebar/mobile drawer, visible selected state, accessible labels and keyboard focus.
- Dashboard: real computed metrics, next actions and deadlines; prioritize reading order over ornamental bento cards.
- Assistant: clear source references, local versus live inference, explicit preview/approval/revalidation of every mutation; never fake a response or tool success.
- Tasks/planner/courses/materials: readable filtering, editing and empty/loading/error/success states; avoid breaking persistent records.
- Practice: legible feedback and accessible flashcard faces; preserve history.
- Settings: transparent local-storage and provider controls, no secrets exposed.
- Motion: CSS transforms/opacity for meaningful feedback (generally 150–650ms); respect reduced motion, avoid autoplay-heavy effects and visual overlap.
- Responsive: test 390px and 1440px minimum, plus narrow/zoom cases for changed surfaces; do not hide crucial actions or let long content overflow.

## Quality gates
Preserve all routes, user data, API security, approval flows and current dependencies. Verify actual light/dark contrast, keyboard controls, screen reader semantics, touch targets, loading/empty/error states, long content, no clipping and motion preference. Run unit tests, build, handoff and relevant browser smoke tests. Review rendered screenshots, not just source. No external design copying or visual redesign without owner authorization.
