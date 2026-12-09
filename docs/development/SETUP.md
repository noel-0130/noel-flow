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
2. **Phase 2 — App initialization**
   - Initialize Next.js in `apps/web` and NestJS in `apps/api`.
   - Configure TypeScript and basic frontend-backend communication.
3. **Phase 3 — Database foundation**
   - Provision local PostgreSQL.
   - Configure Prisma schema/migrations in backend.
4. **Phase 7+ — Realtime/background services**
   - Provision local Redis for BullMQ/Socket.IO scaling needs.

> Only the checked Phase 1 config-file items were completed. No install/build/dev commands were executed or verified in this phase.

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

## Future Frontend/Backend Setup Steps (when initialized)
- Backend: `pnpm --filter api dev` (or equivalent) after env + DB are ready.
- Frontend: `pnpm --filter web dev` after API URL env is configured.
- Prisma: generate/migrate commands will be documented once schema exists; destructive migration commands require explicit approval.

## Verification Note
- Verified: Node `v22.23.4`, npm `10.9.1`, pnpm `9.15.9` (`corepack` unavailable in env; pnpm installed via npm global).
- Executed/verified: `pnpm install` (lockfile generated), `pnpm exec turbo --version` -> `2.11.14`.
- Not run: `build`/`dev`/`lint`/`test`/`typecheck` (no app packages/scripts beyond foundation yet).
