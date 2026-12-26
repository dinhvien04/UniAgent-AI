# Shared UI/UX skills for UniAgent AI

These are repository-local Markdown instructions, portable between authorized ChatGPT/Codex accounts. They are not a personal ChatGPT skill installation or a runtime dependency. Start with [AGENTS.md](../AGENTS.md), then [DESIGN.md](../DESIGN.md) and the [UniAgent UI skill](uniagent-ui/SKILL.md) for every UI task.

## What is included

| Resource | Use | Status |
|---|---|---|
| [UniAgent UI skill](uniagent-ui/SKILL.md) | Authoritative workflow, component quality, accessibility, visual review | Project-owned, active |
| [TypeUI Fundamentals overview](references/typeui/fundamentals/OVERVIEW.md) | General UI, UX, spacing, typography and accessibility principles | MIT snapshot, reference only |
| [TypeUI catalog](references/typeui-styles/index.json) | All 67 catalog entries; original upstream paths | MIT snapshot, lookup only |
| Nine curated style references | Optional patterns for distinct UniAgent surfaces | MIT snapshots, reference only |

The source snapshots remain unmodified, except their local placement/filename. They are not instructions to overwrite product tokens, install tools, change credentials or imitate proprietary products. Do not load the entire catalog by default. Read the active project skill first; load only the relevant reference sections on demand. The upstream overview mentions other TypeUI directories not vendored here; use the pinned upstream URL for those if actually needed. **Project CSS, DESIGN.md, UI UX guidelines, safety, security and authorized scope take precedence over external style suggestions.** Fix accessibility conflicts with verified project tokens; do not mix brand palettes.

## Style selection

| Surface | Optional reference | Adapt only |
|---|---|---|
| Dashboard/metrics | [Bento](references/typeui-styles/bento.md), [Spacious](references/typeui-styles/spacious.md) | Content-driven grid, visual hierarchy, breathing room |
| Tasks/courses/materials | [Clean](references/typeui-styles/clean.md), [Professional](references/typeui-styles/professional.md), [Enterprise](references/typeui-styles/enterprise.md) | Dense but legible data, aligned controls, reliable states |
| AI assistant | [Agentic](references/typeui-styles/agentic.md), [Minimal](references/typeui-styles/minimal.md) | Conversation priority and focus; preserve explicit approvals |
| Hero and practice | [Cosmic](references/typeui-styles/cosmic.md), [Perspective](references/typeui-styles/perspective.md) | Restrained depth and purposeful visual accents only |

All other catalog entries are discoverable in the pinned [upstream registry](https://github.com/bergside/awesome-design-skills/tree/f631a09b4fcc0166f2e2c1a8c81906ef680c57e8/skills). Resolve `skillPath` or `designPath` relative to that upstream commit, not this repository. Review a file and its license before adding it locally. Do not import styles associated with specific existing products as exact visual replicas. Avoid style stacking, unnecessary gradients, glass layers, and indiscriminate card grids.

## Research provenance and limits (2026-12-26)

- Neo Ngô: [Facebook](https://www.facebook.com/iamneongo), [TikTok profile](https://www.tiktok.com/@neongo). The public Facebook page was not accessible to the research interface. A [public secondary report](https://moneypeel.com/project/typeui) documents his recommendation of the TypeUI style extractor. Additional indexed video titles on a [public profile mirror](https://urlebird.com/user/neongo/) mention AI design skills, finding skills and ThreeUI; titles alone do not establish which specific skill files were used. Therefore this is research of verifiable sources and relevant additions, NOT a complete archive of all his videos or a claim that Neo Ngô authored these skills.
- [TypeUI style extractor](https://github.com/bergside/design-md-chrome): generates Markdown design-system context from site visual signals. Use only authorized references and extract transferable hierarchy/token ideas, not identical proprietary UI. No browser extension installed as part of this handoff.
- [TypeUI official docs](https://www.typeui.sh/docs/creative/design-systems): modular design-system workflow. [TypeUI GitHub](https://github.com/bergside/typeui/tree/efc5f21dff38692e4eaffc304fed465d7cb531e8) provides the original five fundamentals documents and overview, preserved with [MIT license](references/typeui/LICENSE.md).
- [Awesome Design Skills](https://github.com/bergside/awesome-design-skills/tree/f631a09b4fcc0166f2e2c1a8c81906ef680c57e8): 67 styles as of pinned commit. Nine generic style instruction files and index are included with [MIT license](references/typeui-styles/LICENSE). The remaining styles are linked, not copied or activated.
- [ThreeUI Community](https://github.com/MengTo/threeui) is a separate 3D UI library. Its React/Three.js integration and asset licensing need review before reuse, and the creator-video title alone does not establish the exact library version. It is optional motion inspiration only; UniAgent remains dependency-free with CSS 3D. No Three.js or React installed.

No third-party CLI, MCP, extension, script or dependency is required to use this repository's Markdown. The developer can simply read these files. For any future skill research, verify the author/source, license and exact revision, keep attributions, inspect instructional files for unrelated actions, and document the adopted subset in HANDOFF.
