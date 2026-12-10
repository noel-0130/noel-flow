# DevFlow — Development Status

## Project
- **Name:** DevFlow
- **Phase:** Phase 4 — Authentication and authorization (in progress)
- **Last updated:** 2026-12-10

## Current Implementation Status
- **Implemented:** Repo/docs foundation; monorepo baseline (pnpm/turbo/shared configs); minimal `apps/web` (Next.js + TS + Tailwind) and `apps/api` (NestJS + TS) initialized; basic health-check communication (`GET /health` + web status fetch); Prisma foundation in `apps/api` (Prisma schema datasource/generator, `PrismaModule/PrismaService`, env placeholder/scripts); initial auth scaffold (`User` model, register/login/me endpoints, JWT strategy/guard, bcrypt hashing, DTO validation, global `ValidationPipe`); `init_user` migration applied to the dev database (render Postgres) and auth flow smoke-tested end-to-end.
- **Not implemented:** Product features (workspaces/projects/issues/boards/collaboration), refresh tokens/roles, realtime gateways, background jobs, automated tests/CI, Docker runtime.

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
- [x] Add Prisma foundation to `apps/api` (schema, Prisma module/service, scripts, `DATABASE_URL` placeholder). No migrations executed.
- [x] Add initial auth scaffold: `User` model (`email` unique, `passwordHash`), `POST /auth/register`, `POST /auth/login`, `GET /auth/me`, JWT strategy/guard, bcrypt hashing, class-validator DTOs, global `ValidationPipe`, `JWT_SECRET` env placeholder.
- [x] Apply `init_user` migration to the empty dev DB using `prisma migrate diff` + `prisma migrate deploy`; verified status/introspection.
- [x] Verify auth flow end-to-end (register 201, login 200, me 200 with token / 401 without, weak password 400, duplicate email 409, bad login 401); test user removed.
- [x] Add Jest (`ts-jest`) config for `apps/api` and `AuthService` unit tests (register/login/findById success + failure paths); 7/7 tests pass via `pnpm test`. Separate `tsconfig.build.json` excludes specs from builds.

## Pending Tasks (planned roadmap)
- [ ] Phase 2 follow-up: decide default web build bundler (`next build --webpack` verified; Turbopack build hit OS symlink error in this environment).
- [x] Phase 3 follow-up: set real `DATABASE_URL` (user-managed) and apply the initial `init_user` Prisma migration.
- [ ] Phase 4: Authentication and authorization (in progress — add tests, refresh/roles as needed).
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
- Prisma pinned to stable v6 in `apps/api`; migrations must be reviewed/approved before applying. Applied migrations via `migrate diff` + `migrate deploy` (no shadow DB required on managed Postgres).

## Known Limitations
- Apps are minimal scaffolds only (health check/demo page); no product features.
- Auth uses access tokens only (no refresh/rotation); no roles/guards beyond JWT authentication yet.
- Auth tests cover `AuthService` unit logic only; controller/guard integration and e2e auth flows are not yet tested.
- `@nestjs/jwt` v12 is ESM-only; Jest 29 cannot load it directly, so unit tests mock `@nestjs/jwt` (runtime unaffected).
- `next build` (Turbopack) failed in this environment with `Invalid symlink: Invalid argument (os error 22)`; `next build --webpack` passed.
- No CI configured yet.
- API lint script exists but ESLint config is not set up yet for `apps/api`.

## Next Recommended Task
- Decide on refresh-token/role strategy to finish Phase 4, then add controller/guard/e2e auth coverage before moving to Phase 5 (workspaces/projects).
