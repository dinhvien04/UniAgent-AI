# UniAgent AI — Folio
Version 2.0 · 2026-12-26 · Owner-authorized visual reset for all eight views.

Read [DESIGN.md](../DESIGN.md), the [UniAgent UI skill](../skills/uniagent-ui/SKILL.md), and [TypeUI reference map](../skills/README.md). Folio replaced Orbital on main after owner approval and independent production verification.

## Design intent and components
- Warm paper and forest ink, citron reserved for meaningful emphasis. Local Lora serif display with Vietnamese glyph coverage and system sans for data; use semantic light/dark tokens from DESIGN.md. Original book-inspired logomark and local outline glyphs. No old orbital artwork, sidebar, violet palette, external assets or generic gradient hero.
- Design hierarchy follows the task: prominent daily focus with genuine study count, task status rail and ledger, weekly ruled planner, course register, conversation-first assistant, reading shelf, quiz/flashcard studio and distinct preference panels.
- English and Vietnamese interface copy use the shared display-only i18n module; preserve authored data, semantic IDs and AI responses. Use the header/drawer or Appearance language control, native locale date formatting, translated accessible labels and check both languages at each viewport, including the loaded local font, NFC/NFD Vietnamese and stacked marks. Accurate computed workspace facts, sample data clearly marked; no made-up results. Preserve all interactive controls and clear feedback.
- 4px spacing, useful whitespace, consistent controls; mobile drawer uses scrim, Escape, inert panel and focus restoration. Navigation label and current state are programmatic. Use 44px touch targets for key mobile controls. Preserve keyboard focus, native dialogs, accessible flashcard faces, long-content wrap and reduced motion.
- Target WCAG AA contrast and check actual rendered states, not just color formulas. Test real 320, 390, 768, 1024 and 1440px both themes. No claim of complete accessibility compliance without a comprehensive audit.

## Interaction and safety
Retain explicit approval/revalidation, true local vs configured AI mode, source links, task edits/deletion confirmations, planner preview, material import, practice history, backup/restore and session-only credentials. Continue escaping untrusted text; do not add external scripts, remote fonts, dependencies, CSP changes or data migrations. 3D is restricted to the flashcard turn; it must work without animation.

## Workflow
1. Read the active skill and relevant TypeUI fundamental sections (hierarchy, typography, spacing, controls, accessibility). Adapt Clean/Minimal/Professional/Spacious composition and Agentic conversation flows; don't reuse their example brand tokens.
2. Verify baseline exact main CI. Work only in the authorized branch.
3. Run npm test, npm run build, npm run handoff and real npm run test:ui (pinned Playwright test-only, runner Chrome or Chromium; sample workspace, no live secrets). Review rendered screenshots, overflow, approvals, persistence, selection and reduced motion.
4. Record exact evidence in HANDOFF.md and TASKS.md; provide a Vercel preview or CI screenshots. Provide preview evidence for substantial design changes; release only after owner authorization, then verify main CI and production independently.
