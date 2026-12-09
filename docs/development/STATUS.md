# DevFlow — Development Status

## Project
- **Name:** DevFlow
- **Phase:** Phase 1 — Monorepo Foundation (baseline configured)
- **Last updated:** 2026-12-09

## Current Implementation Status
- **Implemented:** Repository instruction/docs foundation; monorepo foundation config files (`package.json`, `pnpm-workspace.yaml`, `turbo.json`, `.nvmrc`, shared TS/ESLint config packages); pnpm install completed and lockfile generated.
- **Not implemented:** Next.js/NestJS apps, database schema, auth, features, realtime/jobs, tests/CI, Docker runtime.

## Completed Tasks
- [x] Inspect existing repository state and preserve existing files.
- [x] Create root `AGENTS.md` with permanent project/agent rules.
- [x] Create 12 modular OpenCode skills under `.opencode/skills/`.
- [x] Create initial `README.md`.
- [x] Create `docs/development/STATUS.md` and `docs/development/SETUP.md`.
- [x] Create Phase 1 monorepo foundation config files and shared config package skeletons.
- [x] Install dependencies with pnpm (`pnpm@9.15.9`) and generate `pnpm-lock.yaml`.
- [x] Verify tooling: `pnpm -v` (9.15.9), `pnpm exec turbo --version` (2.11.14).

## Pending Tasks (planned roadmap)
- [ ] Phase 2: Initialize Next.js frontend and NestJS backend (after approval).
- [ ] Phase 3: PostgreSQL + Prisma foundation.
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
- No runnable application source (Next.js/NestJS) yet; workspace has config packages only.
- No automated tests/CI configured yet.
- Skill discovery was validated by file structure/frontmatter checks; runtime `opencode` skill-loading was not executed.

## Next Recommended Task
- Commit Phase 1 foundation changes (after approval), then Phase 2: initialize `apps/web` (Next.js) and `apps/api` (NestJS) with minimal TypeScript setup.
