# UniAgent AI — repository instructions

The full contributor and AI-agent instructions are in [docs/AGENTS.md](docs/AGENTS.md).
Read that file and the [handoff](docs/HANDOFF.md), [task queue](docs/TASKS.md),
[project status](docs/PROJECT_STATUS.md), [architecture](docs/ARCHITECTURE.md),
[changelog](docs/CHANGELOG.md), and [UI/UX standards](docs/UI_UX_GUIDELINES.md) before changing code.

For any frontend/UI/UX task, also read [DESIGN.md](DESIGN.md) and [skills/uniagent-ui/SKILL.md](skills/uniagent-ui/SKILL.md) first. Use the [skills index](skills/README.md) to select relevant references; never let third-party style examples replace the approved project design system or expand authorized scope.

Verify the latest GitHub commit and its Handoff CI run. Only work on the
authorized task, preserve existing features and other contributors' work,
never expose credentials or private data, and validate changes before
releasing them. Owner-authorized workflow: commit tested, scoped changes directly
to `main` without PRs or a separate manual review. Read [WORKSTREAMS.md](docs/WORKSTREAMS.md)
for file ownership and safe concurrent pushes. Use a separate checkpoint only
for unfinished/unsafe work. Confirm Vercel deploys the intended commit after release.
