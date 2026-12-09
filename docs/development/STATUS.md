# DevFlow — Development Status

## Project
- **Name:** DevFlow
- **Phase:** Phase 2 — Application Initialization (minimal baseline)
- **Last updated:** 2026-12-09

## Current Implementation Status
- **Implemented:** Repo/docs foundation; monorepo baseline (pnpm/turbo/shared configs); minimal `apps/web` (Next.js + TS + Tailwind) and `apps/api` (NestJS + TS) initialized; basic health-check communication (`GET /api health` via `/health`, web page fetches API status).
- **Not implemented:** Product features (auth/workspaces/projects/issues/boards/collaboration), database/Prisma, realtime gateways, background jobs, automated tests/CI, Docker runtime.

## Completed Tasks
- [x] Inspect existing repository state and preserve existing files.
- [x] Create root `AGENTS.md` with permanent project/agent rules.
- [x] Create 12 modular OpenCode skills under `.opencode/skills/`.
- [x] Create initial `README.md`.
- [x] Create `docs/development/STATUS.md` and `docs/development/SETUP.md`.
- [x] Create Phase 1 monorepo foundation config files and shared config package skeletons.
- [x] Install dependencies with pnpm (`pnpm@9.15.9`) and generate `pnpm-lock.yaml`.
- [x] Verify tooling: `pnpm -v` (9.15.9), `pnpm exec turbo --version` (2.11.14).
- [x] Initialize minimal `apps/web` (Next.js App Router, TS, Tailwind) and `apps/api` (NestJS, TS).
- [x] Add basic API health endpoint (`GET /health`) and web health-status fetch/display.
- [x] Verify: `pnpm --filter @devflow/api typecheck/build` pass; `pnpm --filter @devflow/web typecheck` pass; `pnpm --filter @devflow/web build` fails on Turbopack symlink OS error, passes with `--webpack`.

## Pending Tasks (planned roadmap)
- [ ] Phase 2 follow-up: decide default web build bundler (`next build --webpack` verified; Turbopack build hit OS symlink error in this environment).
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
- Apps are minimal scaffolds only (health check/demo page); no product features.
- `next build` (Turbopack) failed in this environment with `Invalid symlink: Invalid argument (os error 22)`; `next build --webpack` passed.
- No automated tests/CI configured yet.
- API lint script exists but ESLint config is not set up yet for `apps/api`.

## Next Recommended Task
- Commit Phase 2 initialization changes (after approval), then Phase 3: add PostgreSQL + Prisma foundation in `apps/api`.
