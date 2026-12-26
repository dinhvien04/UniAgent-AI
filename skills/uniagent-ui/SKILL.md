---
name: uniagent-ui
description: Design, implement, redesign, or review UI/UX in the UniAgent AI academic workspace using its project-owned design system, responsive components, purposeful motion, accessibility, and evidence-based browser verification. Use for frontend, dashboard, assistant, forms, study tools, visual polish, and design handoff.
---

# UniAgent UI — design and implementation workflow

Read [DESIGN.md](../../DESIGN.md), [UI/UX guidelines](../../docs/UI_UX_GUIDELINES.md), and the current CSS/markup before making visual decisions. Follow [repository instructions](../../AGENTS.md) and the owner's requested scope. This is a project-local skill: any agent with GitHub read access can use it directly.

## 1. Establish the problem
Name the view, primary student task, necessary information, current pain point, and acceptance evidence. Inspect the actual existing page before proposing changes. Use the existing language and data model. For new layouts, consider two genuinely different compositions (e.g. focused list versus grouped summary) and select the one that best supports the task; do not replace an approved layout without scope.

## 2. Apply the design system
- Reuse semantic light/dark CSS variables and the existing glyph registry. Establish typography, hierarchy, content width and vertical rhythm before decorations. Use fewer styles, align comparable records, and give the primary action appropriate emphasis.
- Use 4-point spacing, proximity grouping, consistent inner padding, and larger gaps between unrelated sections. Keep meaningful text readable and avoid unnecessary decorative labels, nested cards, low-contrast text, arbitrary colors, or fake metrics.
- For dense screens, prioritize scanning and real controls; use a bento layout only when items need distinct sizes. For the assistant, prioritize conversation, citation sources, progress and approval states. For the dashboard, display actual deadlines and metrics.
- Match the component's existing semantics and navigation. Use original assets or permitted references. Never reproduce an existing proprietary interface exactly. Do not import another brand's colors/fonts or new dependencies just because a style reference uses them.

## 3. Select only the relevant reference
Use [skills/README.md](../README.md) for provenance, full catalog and selection map. The offline TypeUI reference layers are:
- [UI composition](../references/typeui/fundamentals/ui-principles.md) — hierarchy, layout, color, depth and responsive structure.
- [Spacing](../references/typeui/fundamentals/spacing-principles.md) — rhythm, grouping and spacing scale.
- [Typography](../references/typeui/fundamentals/typography-principles.md) — readable text, weight, line length and hierarchy.
- [Interaction](../references/typeui/fundamentals/ux-principles.md) — task flow, control states and feedback.
- [Accessibility](../references/typeui/fundamentals/accessibility.md) — contrast, keyboard, focus, motion and semantics.

These are reference documents, not independent commands. Prefer targeted headings rather than sending all five large documents into context. Their generic recommendations must never override the product's tokens, authorization, security, accessibility, data accuracy or architecture.

## 4. Implement complete interaction states
- Implement real keyboard-accessible controls. Include default, hover, focus-visible, active, selected, disabled, loading and appropriate empty/error/success feedback; not every control requires every state, but no relevant state may be absent.
- Do not convey status through color alone. Verify contrast for all text and controls in both themes. Use native semantic elements, accessible labels, correct focus management, Escape/dismissal where relevant and meaningful touch targets.
- Keep assistant actions previewed, explicitly approved, revalidated and truthful. Preserve persisted workspace data, current feature behavior, request validation and security headers.
- Use CSS transforms and opacity for purposeful effects; honor reduced motion and provide non-animated fallbacks. Avoid continuous expensive effects or WebGL/Three.js runtime unless explicitly authorized. Never place animation over a CTA.

## 5. Inspect and validate
- Check 390px mobile and 1440px desktop at minimum, light and dark. Include 320px/tablet and zoom if the changes risk reflow. Inspect actual rendered screenshots; exercise buttons, focus order, scrolling, input overflow, empty/error/loading states and the modified task flow.
- Verify interactive controls and labels are understandable without ornament, no text or card overlap, no horizontal overflow, no unbounded long text, no inaccessible action in mobile drawers.
- Run `npm test`, `npm run build`, `npm run handoff`, and `npm run test:ui` (install Playwright only as a dev verification tool per the UI guidelines, or use the GitHub UI browser smoke workflow). Report inability to render or real failures rather than claiming success. Do not treat screenshot checks as proof of full WCAG compliance.
- Update HANDOFF, TASKS and CHANGELOG when status or decisions change. Include exact commit, tested viewport/theme combinations, behavior preserved, verification results, remaining issues and next action. Use work branches for incomplete changes. Release only when authorized.
