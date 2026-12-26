# UniAgent AI — Orbital Workspace
Version 1.2 · 2026-12-26 · Applies to all eight workspace views.

For design and implementation, also load the [project design specification](../DESIGN.md) and [UniAgent UI skill](../skills/uniagent-ui/SKILL.md). See the [reference library](../skills/README.md) for curated TypeUI fundamentals and styles; use techniques only, retain current tokens and visual identity.

## Design intent

A student-first, calm academic workspace, not a marketing landing page. Main actions and academic information come before effects. The "Orbital" accent conveys discovery, structure and progress. Keep the existing English UI until a separate localization task is approved. No mock metrics: all displayed workspace values are computed from local records. Sample data must be identified as such.

## Tokens and composition

Source of truth: `public/design-system.css`, loaded after `public/styles.css`.
Use existing semantic variables rather than new ad hoc colors.

| Token | Light | Dark |
| --- | --- | --- |
| Canvas / bg | #f3f6fb | #0c1426 |
| Surface | #ffffff | #141f35 |
| Secondary surface | #f5f7fc | #1b2942 |
| Ink | #17243c | #eef2ff |
| Muted text | #62708a | #a8b6ce |
| Line | #dce4f0 | #2b3c58 |
| Primary | #5445c8 | #b3a8ff |
| Success | #087b57 | #6cddba |
| Warning | #9b600a | #f5c779 |
| Sidebar | #101a31 | #101a31 |

- Type: Inter if installed; Segoe UI/system-ui fallback. No remote fonts. Body 14px, page titles 27–38px, section titles 20px, notes and helper labels 11–13px. Use one H1 per view.
- Spacing: base 4px; favor 8, 12, 16, 20, 24, 32px. Cards 16–20px corner radius; buttons 10–12px; keep shadows subtle except interactive elevation.
- Navigation: navy vertical rail, selected route with visible highlight, labeled icons. Mobile drawer uses a scrim, Escape dismissal and inert hidden navigation.
- Dashboard: compact actionable Orbital Focus hero, grouped computed metrics, imminent deadlines, study activity with values, and course progress. Avoid duplicated primary actions. Avoid ornamental content in operational pages.
- Assistant: conversation dominates; action proposals are distinct and require explicit approval. Clearly identify local vs configured AI, sources and fallback. Never represent local retrieval as LLM inference.
- Tasks/calendar/courses/library: preserve editing, deletion safeguards, search, filters, local persistence and readable dense layouts; a calendar may scroll inside its own container.
- Practice: both flashcard faces, visible quiz feedback and review history. Settings: explain local data and session-only credentials.
- Icons: fixed local glyph registry in `public/ui.js`. Decorative icons hidden from assistive technology; always provide an accessible label for icon-only buttons.

## Motion and 3D

The hero has an original AI-generated orbital sculpture (480px WebP, under 100 KB) and CSS perspective/rotated rings, layered tiles and pointer-hover depth. Flashcards use perspective, two faces, backface visibility and a 180-degree Y-axis flip; keyboard activation works through a native button. Use transforms/opacity for short, purposeful effects; aim for 150–650ms. Do not add continuous heavy motion to reading screens. Do not rely on animation for meaning. Respect `prefers-reduced-motion: reduce`; no mandatory WebGL, external animation engine or GPU-intensive canvas. Actual CSS transforms are 3D; the illustration is raster, not an interactive 3D mesh.

## Accessibility and responsive acceptance

- Target WCAG 2.2 AA contrast: 4.5:1 normal text, 3:1 large text and meaningful controls; test actual rendered state before declaring conformance.
- Keep focus visible, use real controls with keyboard access, retain labels, dialog semantics, and text states in addition to color. Aim for 44px touch targets for main actions.
- Desktop wide (>1200px): four metrics in one grouped panel; tablet and smaller desktop: 2 × 2 metrics and responsive content. Use a drawer at ≤900px, one-column mobile at ≤760px, and a vertical seven-day agenda on mobile. Validate 320px, 390px, 768px, 1024px and 1440px in both themes; extend to zoom for affected surfaces.
- Long academic text must wrap; no viewport-wide horizontal overflow. Avoid truncating essential feedback. Empty/loading/error states should be useful.

## Security and performance

Preserve the CSP and same-origin assets. Escape every student/model-supplied value before injecting markup; do not use untrusted SVG or model HTML. Do not modify agent permissions, validation, storage schema or credential handling as a side effect of styling. Keep original illustration under 100 KB; no new production npm dependencies, remote fonts or CDN scripts. Optimize layout and asset loading before introducing effects.

## Change process

1. Read this file and inspect the actual current UI. Use the [editable Figma reference board](https://www.figma.com/design/GlMgUoy0qYJyGOKf4PAbW5) for visual direction; the production CSS is authoritative. MagicPath was used for a dashboard wireframe; it is not the running application.
2. Retain existing routes, actions and states. For new UI reuse tokens, labels and card patterns.
3. Run `npm test`, `npm run build`, `npm run handoff`. For a browser smoke check install Playwright locally with `npm install --no-save --package-lock=false playwright@1.56.1`, then `npx playwright install chromium` and `npm run test:ui`. This is a dev-only external tool, never a runtime dependency. Set `CHROMIUM_EXECUTABLE` if using a known compatible browser, and optional `UI_SCREENSHOTS` to a private temporary directory. The smoke suite uses only sample workspace data, no provider credentials. Do not run it against someone else's origin/session.
4. Inspect light/dark desktop and mobile; exercise navigation, tasks, courses, calendar, material search, practice, local AI and reduced motion. Run additional approval and live-inference tests only if the relevant AI logic changes and credentials are authorized.
5. Update handoff, task queue, and changelog. Commit only safe tested files and verify CI/deployment for exact SHA; screenshots/credentials/private student data never committed.
