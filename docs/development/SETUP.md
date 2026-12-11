# DevFlow — Development Setup

## Status

DevFlow is implemented through Phase 8 (collaboration): comments, activity feed, and in-app notifications are implemented. This document describes the **current** local setup. See `docs/development/STATUS.md` for detailed progress, decisions, and known limitations.

## Required Tools

- **Node.js 22.x** — pinned to `22.23.4` in `.nvmrc`; `engines` is `>=22 <23`. Run `nvm use` before installing/running (Node 24/26 is not supported).
- **pnpm 9.15.9** — pinned via `packageManager`; enable with `corepack enable` (or install the exact version).
- **Git** — version control.
- **PostgreSQL** — a managed Render Postgres dev database configured through `DATABASE_URL`; no local Postgres required.
- **Redis** — not used yet (Socket.IO uses the in-memory adapter; BullMQ is not implemented).
- **Docker** — intentionally deferred; no Dockerfiles/Compose until the designated phase.

## Repository Layout

- pnpm workspaces + Turborepo.
- `apps/api` — NestJS REST API + Socket.IO gateway.
- `apps/web` — Next.js App Router + Tailwind CSS.
- `packages/typescript-config`, `packages/eslint-config` — shared configs.
- `docs/development` — `STATUS.md` and this file.
- Not created yet: `packages/contracts`, `packages/api-client`, `tests/e2e`, `infrastructure`.

## Environment Variables

Never commit secrets. Both app env files are gitignored; keep `.env.example` files committed. Prisma CLI commands load `apps/api/.env` automatically when run from `apps/api`.

**Backend (`apps/api/.env`):**

- `PORT` — API port (default `3001`).
- `CORS_ORIGIN` — allowed frontend origin (default `http://localhost:3000`); also used for Socket.IO CORS.
- `DATABASE_URL` — PostgreSQL connection string (rendered by the Database provider). Prisma negotiates TLS by default; append `?sslmode=require` if you want TLS to be mandatory.
- `JWT_SECRET` — long random value; required for JWT signing.

Not used yet: `REDIS_URL`, `SENTRY_DSN`, email/SMTP settings.

**Frontend (`apps/web/.env.local`):**

- `NEXT_PUBLIC_API_URL` — backend base URL (default `http://localhost:3001`); Socket.IO connects to the same origin.

Not used yet: `NEXT_PUBLIC_WS_URL` (separate realtime endpoint), Sentry DSN.

**First-time setup:**

```bash
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
# edit both files: set DATABASE_URL, JWT_SECRET, and URLs/ports
```

## Install

```bash
nvm use                      # Node 22.23.4 from .nvmrc
corepack enable              # provides pnpm 9.15.9
pnpm install --frozen-lockfile
```

## Database (Prisma)

- Schema: `apps/api/prisma/schema.prisma`
- Migrations: `apps/api/prisma/migrations/`
- Applied to the dev database: `init_user`, `auth_refresh_tokens`, `workspaces_projects`, `issues`, `comments`, `activity`, `add_comment_activity_types`, `20261211031210_notifications`.
- Models: `User`, `RefreshToken`, `Workspace`, `WorkspaceMember`, `Project`, `Issue`, `Comment`, `Activity`, `Notification`.

Use the shared dev database carefully:

```bash
pnpm --filter @devflow/api prisma:validate
pnpm --filter @devflow/api prisma:generate
pnpm --filter @devflow/api exec prisma migrate status
pnpm --filter @devflow/api exec prisma migrate deploy
```

- **Do not run `prisma migrate reset` or other destructive commands against the dev database without explicit approval.**
- `prisma migrate dev` can detect drift and offer a reset. Prefer reviewing `prisma migrate diff` output and applying with `migrate deploy`.
- To add a migration: update the schema, generate SQL with `prisma migrate diff`, create a timestamped folder under `prisma/migrations/`, review the SQL, then run `migrate deploy`.
- Drift check (should report no difference):

```bash
pnpm --filter @devflow/api exec prisma migrate diff \
  --from-url "$DATABASE_URL" \
  --to-schema-datamodel prisma/schema.prisma \
  --exit-code
```

## Run Locally

```bash
# API — http://localhost:3001 (health: GET /health)
pnpm --filter @devflow/api dev

# Web — http://localhost:3000
pnpm --filter @devflow/web dev
```

Sandbox workaround: `next dev`/`next start` need `--hostname 127.0.0.1` here (see caveats):

```bash
pnpm --filter @devflow/web exec next dev --port 3000 --hostname 127.0.0.1
```

## Tests and Checks

Run targeted checks first, then broader suites:

```bash
pnpm --filter @devflow/api test
pnpm --filter @devflow/api typecheck
pnpm --filter @devflow/api build

pnpm --filter @devflow/web lint
pnpm --filter @devflow/web typecheck
pnpm --filter @devflow/web exec next build --webpack
```

Root Turborepo tasks also exist (`pnpm test`, `pnpm typecheck`, `pnpm build`, `pnpm lint`), but the API ESLint config is not wired yet, so `pnpm lint` fails for `apps/api` (see caveats).

## Verification Note (2026-12-11)

Verified on Node `v22.23.4` / pnpm `9.15.9`:

- `pnpm install --frozen-lockfile` (pass)
- `prisma validate` and `prisma generate` (pass)
- `prisma migrate status` (8 migrations, up to date), `prisma migrate deploy` (no pending), `prisma migrate diff` (no difference)
- API: `test` 98/98 pass, `typecheck` and `build` pass
- Web: `lint`, `typecheck`, and `next build --webpack` pass
- Notifications: `20261211031210_notifications` applied to dev DB; API + Socket.IO smoke test passed (assignment/status/comment notifications, unread/read-all, auth checks; test data cleaned up)
- API lint is **not** passing: the ESLint config is not wired yet

## Known Environment Caveats

- Turbopack fails in this environment with `Invalid symlink ... (os error 22)`; use `--webpack` for both `next build` and `next dev`.
- `next start`/`next dev` may need `--hostname 127.0.0.1` in the sandbox (otherwise `os.networkInterfaces` fails with errno 13).
- The sandbox default Node version may be newer than the supported range; run `nvm use` first.
- Realtime uses Socket.IO's in-memory adapter (single API instance). Redis is only needed once multiple instances are deployed.
