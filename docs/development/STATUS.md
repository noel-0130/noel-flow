# DevFlow — Development Status

## Project
- **Name:** DevFlow
- **Phase:** Phase 0 — Repository Foundation (documentation and AI workflow setup)
- **Last updated:** 2026-12-09

## Current Implementation Status
- **Implemented:** Repository instruction/docs foundation only (`AGENTS.md`, OpenCode skills, initial README, development docs).
- **Not implemented:** All application features and platform infrastructure (no frontend app, no backend app, no database schema, no realtime/jobs, no CI/CD, no Docker runtime setup).

## Completed Tasks
- [x] Inspect existing repository state and preserve existing files.
- [x] Create root `AGENTS.md` with permanent project/agent rules.
- [x] Create 12 modular OpenCode skills under `.opencode/skills/`.
- [x] Create initial `README.md`.
- [x] Create `docs/development/STATUS.md` and `docs/development/SETUP.md`.

## Pending Tasks (planned roadmap)
- [ ] Phase 1: Monorepo foundation (pnpm workspace, Turborepo, shared configs).
- [ ] Phase 2: Initialize Next.js frontend and NestJS backend.
- [ ] Phase 3: PostgreSQL + Prisma foundation.
- [ ] Phase 4: Authentication and authorization.
- [ ] Phase 5: Workspace and project management.
- [ ] Phase 6: Issue tracking.
- [ ] Phase 7: Kanban and real-time updates.
- [ ] Phase 8: Collaboration (comments/activity/notifications).
- [ ] Phase 9: Testing and monitoring (Jest/Playwright/Sentry).
- [ ] Phase 10: Dockerization (deferred until designated phase/explicit request).
- [ ] Phase 11: CI/CD (GitHub Actions).
- [ ] Phase 12: Production deployment.

## Important Technical Decisions
- Stack baseline: Next.js + TS + Tailwind + shadcn/ui; NestJS + TS REST + Socket.IO; PostgreSQL + Prisma; Redis + BullMQ; Jest + Playwright + Sentry; pnpm + Turborepo + GitHub Actions.
- Monorepo structure planned (`apps/web`, `apps/api`, `packages/*`, `docs/*`, `tests/e2e`, `infrastructure/*`) but only phase-needed directories created.
- Docker is intentionally deferred; no Dockerfiles/Compose until approved phase.
- Official commit format: `<type>(<module>): <short description>`; no ticket IDs; no auto-commits.
- AI workflow requires inspect -> plan -> explicit approval -> implement -> verify -> diff review -> commit approval.

## Known Limitations
- No runnable application, package manifests, or workspace tooling configured yet.
- No automated tests/CI configured yet.
- Skill discovery was validated by file structure/frontmatter checks; runtime `opencode` skill-loading was not executed.

## Next Recommended Task
- Phase 1 (after approval): initialize pnpm workspace + Turborepo + base repo configs (`package.json`, `pnpm-workspace.yaml`, `turbo.json`, shared TS/ESLint config packages) with minimal, verified setup.
