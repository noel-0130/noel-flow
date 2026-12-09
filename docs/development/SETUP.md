# DevFlow — Development Setup

## Status
This document describes the **planned** local development setup. The DevFlow application is not initialized yet; commands below are expected future steps and should be verified when implementation begins.

## Required Tools (planned/pinned where set)
- **Node.js:** 22.x (pinned to `22.23.4` in `.nvmrc`; engines `>=22 <23`)
- **pnpm:** `9.15.9` (pinned via `packageManager`; installed/verified in this environment)
- **Git:** version control
- **PostgreSQL:** primary database (Phase 3+)
- **Redis:** BullMQ/caching/realtime adapter support (Phase 6+/7+ as needed)
- **Docker/Desktop (optional later):** only for the Dockerization phase (deferred)

## Expected Development Environment
- OS: Linux/macOS/WSL2 recommended
- Repo root: `/public/noel-flow` (current workspace)
- Monorepo (planned): pnpm workspaces + Turborepo
- Apps (planned): `apps/web` (Next.js), `apps/api` (NestJS)

## Planned Local Development Setup
1. **Phase 1 — Monorepo foundation (baseline complete)**
   - [x] Created `package.json`, `pnpm-workspace.yaml`, `turbo.json`, `.nvmrc`.
   - [x] Added shared config packages (`packages/typescript-config`, `packages/eslint-config`).
   - [x] Installed dependencies with pnpm (`pnpm install`, using `pnpm@9.15.9`).
   - [x] Verified: `pnpm -v` -> `9.15.9`; `pnpm exec turbo --version` -> `2.11.14`.
2. **Phase 2 — App initialization (minimal complete)**
   - [x] Initialized Next.js in `apps/web` and NestJS in `apps/api`.
   - [x] Configured TypeScript workspace extends.
   - [x] Added basic frontend-backend communication (`GET /health` + web status fetch).
   - [ ] Confirm default web build command (`--webpack` verified in this environment).
3. **Phase 3 — Database foundation**
   - Provision local PostgreSQL.
   - Configure Prisma schema/migrations in backend.
4. **Phase 7+ — Realtime/background services**
   - Provision local Redis for BullMQ/Socket.IO scaling needs.

> Phase 2 is minimal foundation only (no product features).

## Required Services (by phase)
| Service | Needed from | Purpose |
|---|---|---|
| PostgreSQL | Phase 3 | Application data |
| Redis | Phase 7/8 (or when jobs/realtime scaling needed) | BullMQ queues, optional Socket.IO adapter/caching |
| Sentry | Phase 9 | Error monitoring (cloud/service config) |

## Environment Variable Guidance
Do not commit secrets. Use local `.env` files (gitignored) and provide `.env.example` files when apps are created.

**Planned backend (`apps/api`) variables (names indicative):**
- `NODE_ENV` — `development|test|production`
- `PORT` — API port (e.g., 3001)
- `DATABASE_URL` — PostgreSQL connection string
- `REDIS_URL` — Redis connection string (when used)
- `JWT_SECRET` / auth secrets — required for auth phase (secure random value)
- `CORS_ORIGIN` — allowed frontend origin
- `SENTRY_DSN` — only when Sentry enabled

**Planned frontend (`apps/web`) variables (names indicative):**
- `NEXT_PUBLIC_API_URL` — backend API base URL
- `NEXT_PUBLIC_WS_URL` — Socket.IO endpoint (if separate)
- `SENTRY_DSN` / `NEXT_PUBLIC_SENTRY_DSN` — only when Sentry enabled

## Frontend/Backend Setup (current)
- Backend env: copy `apps/api/.env.example` to `apps/api/.env` (set `PORT`, `CORS_ORIGIN`, `DATABASE_URL`).
- Frontend env: copy `apps/web/.env.example` to `apps/web/.env.local` (set `NEXT_PUBLIC_API_URL`).
- Backend dev: `pnpm --filter @devflow/api dev` (default `http://localhost:3001`, health: `/health`).
- Frontend dev: `pnpm --filter @devflow/web dev` (default `http://localhost:3000`).
- Prisma (foundation only): schema at `apps/api/prisma/schema.prisma` (no domain models yet).
  - Validate: `pnpm --filter @devflow/api prisma:validate`
  - Generate client: `pnpm --filter @devflow/api prisma:generate`
  - Migrations (`migrate dev/deploy/reset`): **not executed here**; require real DB + explicit approval, and destructive migration commands require explicit approval.

## Verification Note
- Verified: Node `v22.23.4`, npm `10.9.1`, pnpm `9.15.9`.
- Executed/verified: `pnpm install`; `pnpm --filter @devflow/api typecheck`; `pnpm --filter @devflow/api build`; `pnpm --filter @devflow/web typecheck`; `pnpm --filter @devflow/web exec next build --webpack`; `pnpm --filter @devflow/api prisma:validate` (pass); `pnpm --filter @devflow/api prisma:generate` (pass).
- Not passing/partial: `pnpm --filter @devflow/web build` (Turbopack default) failed in this env with symlink OS error; API lint config not wired yet.
