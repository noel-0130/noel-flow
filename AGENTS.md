# DevFlow agent instructions

DevFlow is a Jira-inspired project management and issue tracking monorepo for software teams. See the [development status](docs/development/STATUS.md) for what is implemented and the [setup guide](docs/development/SETUP.md) for local commands.

## Repository-wide rules

- Inspect only relevant files and clarify essential missing requirements. Present a plan and wait for approval before implementing, even for small changes. Keep the work scoped and create files only as needed.
- Explain dependency installs and obtain approval first. Obtain explicit approval for destructive operations, including destructive migrations, and before committing, pushing, or rewriting Git history.
- Protect secrets and sensitive data in code, configuration, logs, and responses. Apply least privilege and secure defaults. Validate and sanitize untrusted input on the backend and enforce authorization, including workspace and project access.
- Verify targeted changes first, review the relevant Git diff, and report what ran and what remains unverified. Record important progress or decisions in the development status.
- Use targeted searches and load only the guides relevant to the task. Keep plans and reports concise and avoid unnecessary delegation.

## Where to look

| Task | Read |
| --- | --- |
| Web UI, Next.js, client state, or API integration | [Web instructions](apps/web/AGENTS.md) |
| NestJS, REST, Prisma, Socket.IO, or jobs | [API instructions](apps/api/AGENTS.md) |
| Planning, approval, Git, or commits | [Agent workflow](docs/agents/workflow.md) |
| Tests, Docker, deployment, or monitoring | [Verification and infrastructure](docs/agents/verification-and-infrastructure.md) |
| Debugging, review, or documentation | [Debugging](.opencode/skills/debugging/SKILL.md), [code review](.opencode/skills/code-review/SKILL.md), [security review](.opencode/skills/security-review/SKILL.md), or [documentation](.opencode/skills/documentation/SKILL.md) |

The monorepo uses pnpm, Turborepo, and GitHub Actions. Shared ESLint and TypeScript configs live in [packages/](packages/). For work spanning both apps, read both app guides.
