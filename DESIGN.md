# UniAgent AI — Folio design system

Version 2.0 · 2026-12-26 · Owner-authorized complete visual reset (UI-004)

## Intent
An academic editorial workspace: warm paper, forest ink, citron emphasis, readable serif display type and a functional system sans. No orbital motif, violet branding, side rail, promotional hero or ornamental 3D artwork. The student’s actual study priorities and records are the visual story. Original composition, not copied from another product.

## Foundations
Source of truth: [public/design-system.css](public/design-system.css) and [public/styles.css](public/styles.css). Refer to [UI/UX guidelines](docs/UI_UX_GUIDELINES.md) and [the project skill](skills/uniagent-ui/SKILL.md). Folio is the owner-approved active production design system.

| Semantic token | Light | Dark |
| --- | --- | --- |
| `--bg` | #f5f3ed | #171d18 |
| `--surface` | #fdfcf8 | #202923 |
| `--surface-2` | #eeece4 | #29352b |
| `--ink` | #252c26 | #f0f0e7 |
| `--muted` | #62695e | #b6c1b2 |
| `--line` | #d8d9ce | #3b4940 |
| `--primary` | #315c43 | #c7e78d |
| `--primary-2` | #244632 | #def0b1 |
| `--soft` | #e4ecdc | #334b37 |
| `--success` | #27653d | #a8d398 |
| `--warning` | #80551b | #e7be79 |
| `--sidebar` | #fdfcf8 | #202923 |
| `--feature` | #223e31 | #283f30 |
| `--accent` | #d9ed98 | #d9ed98 |

Locally bundled Lora Regular (SIL OFL 1.1, original font binary in public/fonts) for headings and major numbers, local system sans for dense information. The display face covers Vietnamese precomposed characters and decomposed combining marks; fallback uses Vietnamese-capable sans rather than platform Georgia/Times. Vietnamese headings use looser tracking and line height for stacked diacritics. One H1 per page, 32–48px display, 23–28px section headings, 14–15px prose, 12px secondary labels. 4px spacing grid, 14px panel radius and 8px controls. No remote fonts or runtime dependencies. Existing user course colors remain record-level cues, not brand palette.

## Anatomy
- Top navigation stays horizontal at desktop widths; accessible drawer at ≤900px. High-contrast current route underline. At mobile, compact brand, theme, new-task icon; no redundant breadcrumb. English/Vietnamese controls live in the desktop header, mobile drawer and Appearance; maintain readable translated labels and never alter stored records.
- Dashboard: number-led daily focus on forest paper beside a real study activity chart; four ledger metrics, deadlines and course progress. No artificial illustration or clone of the old hero.
- Tasks: compact filters/status rail and distinct ledger. Planner: ruled weekly sheet and independent generator, vertical calendar at ≤760px. Courses: grade/progress ledger instead of a grid of uniform cards.
- Assistant: conversation-first blank focus, context/actions rail, real sources and explicit preview/approval; rail stacks after conversation on small screens.
- Library: personal materials, import and reference shelf; practice: separate quiz sheet, study card and history. Settings: four grouped functional panels.
- Motion: short feedback and accessible native-button 3D flashcard turn; reduced-motion fallback. No decorative animation.

## Quality gates
Keep all eight routes, data model, action IDs, provider modes, validation, approvals, CSP and dependencies. Check light/dark text contrast, focus, 44px primary touch targets, long content and real states. Verify 320/390/768/1024/1440px, unit/build/handoff and actual browser workflows. Inspect real screenshots. No release to main without explicit owner approval.
