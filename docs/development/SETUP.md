# DevFlow — Development Setup

## Status

DevFlow is implemented through Phase 9 (testing and monitoring) and Phase 10 (Dockerization): comments, activity feed, in-app notifications, Jest unit/integration tests, Playwright e2e, Sentry instrumentation, and a Docker Compose stack. This document describes the **current** local setup. See `docs/development/STATUS.md` for detailed progress, decisions, and known limitations.

## Required Tools

- **Node.js 22.x** — pinned to `22.23.4` in `.nvmrc`; `engines` is `>=22 <23`. Run `nvm use` before installing/running (Node 24/26 is not supported).
- **pnpm 9.15.9** — pinned via `packageManager`; enable with `corepack enable` (or install the exact version).
- **Git** — version control.
- **Playwright** — `@playwright/test` (root dev dependency) for end-to-end tests; install the Chromium browser once with `pnpm exec playwright install chromium`.
- **PostgreSQL** — a managed Render Postgres dev database configured through `DATABASE_URL`; no local Postgres required.
- **Redis** — provisioned in Compose for future BullMQ work (`redis:7-alpine`, port `6379`), but the API does not consume it yet (Socket.IO uses the in-memory adapter; BullMQ is not implemented).
- **Docker** — optional; the full db + redis + api + web stack runs with `docker compose up --build` (see below). Local development can still run pnpm directly.

## Repository Layout

- pnpm workspaces + Turborepo.
- `apps/api` — NestJS REST API + Socket.IO gateway.
- `apps/web` — Next.js App Router + Tailwind CSS.
- `packages/typescript-config`, `packages/eslint-config` — shared configs.
- `docs/development` — `STATUS.md` and this file.
- `tests/e2e` — Playwright end-to-end specs; `playwright.config.ts` lives at the repo root.
- Not created yet: `packages/contracts`, `packages/api-client`, `infrastructure`.

## Environment Variables

Never commit secrets. Both app env files are gitignored; keep `.env.example` files committed. Prisma CLI commands load `apps/api/.env` automatically when run from `apps/api`.

**Backend (`apps/api/.env`):**

- `PORT` — API port (default `3001`).
- `CORS_ORIGIN` — comma-separated allowed frontend origins (default `http://localhost:3000`); used for both REST and Socket.IO CORS.
- `DATABASE_URL` — PostgreSQL connection string (rendered by the Database provider). Prisma negotiates TLS by default; append `?sslmode=require` if you want TLS to be mandatory.
- `JWT_SECRET` — long random value; required for JWT signing.
- `SENTRY_DSN` — optional Sentry DSN; leave empty to disable error/tracing reporting.
- `SENTRY_TRACES_SAMPLE_RATE` — optional tracing sample rate (default `0.2`).

E2E-only (not required for normal dev):

- `E2E_DATABASE_URL` — dedicated PostgreSQL URL for Playwright. `pnpm test:e2e` loads it from the gitignored `.env.e2e` (or the shell/CI), runs `prisma migrate deploy` against it, and points the API at it instead of the dev database.

Not used yet: email/SMTP settings. `REDIS_URL` is set by Compose (`redis://redis:6379`) but the API does not read it yet.

**Frontend (`apps/web/.env.local`):**

- `NEXT_PUBLIC_API_URL` — backend base URL (default `http://localhost:3001`); Socket.IO connects to the same origin.
- `NEXT_PUBLIC_SENTRY_DSN` — optional browser Sentry DSN; inlined into the client bundle at build time.
- `NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE` — optional browser tracing sample rate (default `0.2`).

Optional Sentry build settings (source map upload only): `SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, `SENTRY_PROJECT`. Without a token the build skips upload and release creation.

Not used yet: `NEXT_PUBLIC_WS_URL` (separate realtime endpoint).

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
pnpm install --frozen-lockfile   # also runs prisma generate via apps/api postinstall
```

`apps/api` has a `postinstall` script that runs `prisma generate`, so the typed Prisma client exists after a fresh install (including CI) without a separate step.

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

## Run with Docker Compose

The whole stack (PostgreSQL + Redis + API + web) runs from the repository root:

```bash
docker compose up --build        # db :5432, redis :6379, api :3001, web :3000
docker compose down              # add -v to drop the database and Redis volumes
```

- Both images build from the repository root so pnpm `workspace:*` packages resolve.
- The API container runs `prisma migrate deploy` before starting, so the Compose database is migrated automatically.
- Redis runs with AOF persistence and a `redis-cli ping` healthcheck; the API waits for it to be healthy, but nothing consumes it yet.
- Compose uses local-only JWT secrets and database credentials; override them for anything shared.
- `CORS_ORIGIN` and `NEXT_PUBLIC_API_URL` are overridable from the shell or a root `.env` file. `NEXT_PUBLIC_API_URL` is inlined into the web bundle at **build** time, so changing it requires rebuilding the `web` image.
- Sentry is optional: set `SENTRY_DSN` (API) and `NEXT_PUBLIC_SENTRY_DSN` (web, inlined at build time) in the shell or a root `.env` file before `docker compose up --build`.

### Local demo data

Register an account in the local app first, then replace `your-account@example.com` below with its email. From the repository root, run:

```bash
docker compose cp apps/api/prisma/seed-demo.cjs api:/repo/apps/api/prisma/seed-demo.cjs
docker compose exec -T -e SEED_OWNER_EMAIL=your-account@example.com api node prisma/seed-demo.cjs --local-demo
```

Copying the script also works with an already-built API image. After rebuilding the image, the script and `pnpm seed:demo` command are included automatically. For a non-Docker API environment with `DATABASE_URL` and `SEED_OWNER_EMAIL` already set, use `pnpm --filter @devflow/api seed:demo`.

The seed accepts only a `devflow` database on `db`, `localhost`, or `127.0.0.1`. It never runs at application startup. It adds one **DevFlow Demo Studio** workspace owned by the existing account, four demo teammates (one admin and three members), five projects, 150 issues (30 per project, six per status), 300 teammate comments, activity history, and read/unread assignment, status, and comment notifications. Types, priorities, reporters, and assignees vary; some issues are unassigned.

The entire seed is transactional and serialized per owner. Rerunning it skips the existing demo workspace without resetting edits, adding duplicates, or deleting existing data. Demo teammate accounts use `example.com` addresses and a randomly generated password that is not exposed; sign in with your existing owner account to explore the workspace. Refresh the app after seeding because direct database writes do not emit Socket.IO events.

### Neon demo data

Register the demo owner in the deployed app. Set `DATABASE_URL` to the direct Neon connection URL with `sslmode=require`, and set `SEED_OWNER_EMAIL` to the account's email. Run `pnpm --filter @devflow/api seed:demo:neon` from the repository root. For a one-time run with a gitignored `.env.neon-demo` file in the root instead of shell variables, run:

```bash
node --env-file=.env.neon-demo apps/api/prisma/seed-demo.cjs --neon-demo
```

The Neon command requires a Neon database with TLS and uses the same transactional, repeatable seed as the local command. Refresh the deployed app after the command prints the workspace and record counts.

### Cloud Shell and remote IDE previews

In a cloud IDE, `localhost` in the browser is **not** the remote VM, so the app must use the forwarded preview URLs. Google Cloud Shell exposes a port as `https://<port>-<hostname>.<region>.cloudshell.dev` (hostname from `hostname`, region from the instance zone). Preview **both** ports (Web Preview → Change port → 3000 and 3001), then rebuild with the public URLs:

```bash
export WEB_URL="https://3000-$(hostname).asia-east1.cloudshell.dev"
export API_URL="https://3001-$(hostname).asia-east1.cloudshell.dev"
CORS_ORIGIN="$WEB_URL,http://localhost:3000" NEXT_PUBLIC_API_URL="$API_URL" \
  docker compose up -d --build
```

`CORS_ORIGIN` accepts a comma-separated list (REST and Socket.IO), so localhost keeps working. Because `NEXT_PUBLIC_API_URL` is baked into the client bundle, re-run the command whenever the preview URL changes.

## Tests and Checks

Run targeted checks first, then broader suites:

```bash
pnpm --filter @devflow/api lint
pnpm --filter @devflow/api test
pnpm --filter @devflow/api typecheck
pnpm --filter @devflow/api build

pnpm --filter @devflow/web lint
pnpm --filter @devflow/web test        # Jest + React Testing Library (jsdom)
pnpm --filter @devflow/web typecheck
pnpm --filter @devflow/web exec next build --webpack
```

Root Turborepo tasks also exist (`pnpm test`, `pnpm typecheck`, `pnpm build`, `pnpm lint`); both `apps/api` and `apps/web` have an ESLint config, so `pnpm lint` runs for both. API controller integration tests use `@nestjs/testing` + Supertest with mocked services/Prisma, so they need no database.

**DB-backed integration tests (Jest):**

```bash
cp .env.e2e.example .env.e2e   # once; shared with the Playwright e2e suite
pnpm --filter @devflow/api test:integration
```

These boot the real Nest `AppModule` against PostgreSQL (real Prisma, auth, and workspace guards; only the Socket.IO gateway is stubbed). Global setup runs `prisma migrate deploy`, and every test truncates the test tables first. The suite resolves `TEST_DATABASE_URL` or `E2E_DATABASE_URL` and refuses any database whose name does not end in `_test` or `_e2e`. The normal `pnpm test`/`pnpm --filter @devflow/api test` command ignores these specs and stays database-free.

**End-to-end (Playwright):**

```bash
pnpm exec playwright install chromium   # once per machine
pnpm test:e2e                           # runs tests/e2e via playwright.config.ts
```

`pnpm test:e2e` starts its own servers (API on `:3101`, web on `:3100`). By default it reuses `apps/api/.env` (the dev database). For a dedicated local/CI database, copy `.env.e2e.example` to `.env.e2e` and set `E2E_DATABASE_URL`; the config loads that file, global setup runs `prisma migrate deploy`, and the API points at it. Global teardown removes the `e2e-*@example.com` workspaces/users, so rows do not accumulate. It refuses to run when `NODE_ENV=production`.

One-time local PostgreSQL example:

```bash
sudo -u postgres createuser --pwprompt devflow
sudo -u postgres createdb -O devflow devflow_e2e
cp .env.e2e.example .env.e2e   # set the same password in the URL
```

**Continuous integration:**

`.github/workflows/ci.yml` runs on pushes to `main` and on pull requests:

- `quality` — `pnpm lint`, `pnpm typecheck`, API Jest tests, web Jest tests, and `next build --webpack`.
- `docker` — builds the API and web images from their Dockerfiles (Buildx with GitHub Actions layer cache, no push) so the Compose images are validated on every push/PR.
- `e2e` — starts a `postgres:16` service container, runs the DB-backed API integration tests (`pnpm --filter @devflow/api test:integration`), then installs Chromium and runs `pnpm test:e2e` with `E2E_DATABASE_URL` pointing at it. The workflow falls back to that container URL; set a repository secret named `E2E_DATABASE_URL` to override it with a managed test database (integration tests will truncate that database between tests). On failure, Playwright traces/screenshots are uploaded as the `playwright-artifacts` artifact.

`apps/web`'s `typecheck` script runs `next typegen` first, so route types exist on a clean checkout without a prior `next build`.

### Publish Docker images to GitHub Container Registry

1. In GitHub, open **Actions → CI → Run workflow**, select `main`, and enter the browser-facing HTTPS API origin, such as `https://api.example.com`. The web image embeds that origin at build time for REST and Socket.IO.
2. Wait for the quality, Docker build, and integration/E2E jobs to pass. The publish job then pushes `ghcr.io/noel-0130/noel-flow-api` and `ghcr.io/noel-0130/noel-flow-web` with the full commit SHA as their tag.
3. Copy both image references from the workflow summary after it pulls them by digest. Use those digests for deployment. A rerun with a different API origin can update the web tag for the same commit, but the recorded digests still identify the builds that passed verification.

## Verification Note (2026-12-11, updated 2026-12-12)

Last verified on Node `v22.23.4` / pnpm `9.15.9`; the 2026-12-11 and 2026-12-12 re-checks ran on the sandbox default Node `v26.14.0` (outside the supported range):

- `pnpm install --frozen-lockfile` (pass)
- `prisma validate` and `prisma generate` (pass)
- `prisma migrate status` (8 migrations, up to date), `prisma migrate deploy` (no pending), `prisma migrate diff` (no difference)
- API: `lint` pass, `test` 164/164 pass, `typecheck` and `build` pass on a healthy install (if `typecheck` reports a corrupted `node_modules/.../@nestjs/common/utils/forward-ref.util.d.ts`, reinstall to repair)
- Web: `lint`, `typecheck`, and `next build --webpack` pass
- Notifications: `20261211031210_notifications` applied to dev DB; API + Socket.IO smoke test passed (assignment/status/comment notifications, unread/read-all, auth checks; test data cleaned up)
- E2E (2026-12-12): `pnpm test:e2e` passes against a local PostgreSQL test DB (`devflow_e2e`; 1 test, 15.5s; 35.1s total); 8 migrations applied, global teardown removed 2/2 e2e users, and the local DB has 0 `e2e-*@example.com` rows
- API integration (2026-12-12): `pnpm --filter @devflow/api test:integration` passes 17/17 against the local `devflow_e2e` DB (real Nest HTTP stack + Prisma, mocked Socket.IO gateway); migrations applied once in global setup, and tables are truncated between tests
- CI (2026-12-12): first GitHub run failed on a missing generated Prisma client; an `apps/api` `postinstall` (`prisma generate`) fixed it, and the next run passed both `quality` and `e2e` jobs
- Sentry/Docker pass (2026-12-12): API `lint`, `typecheck`, `build`, and 164/164 tests pass; web `lint`, `typecheck`, `next build --webpack`, and 95/95 Jest tests pass; `docker compose config` validates (images were not rebuilt in this pass). Sentry was not verified against a live project (no DSN configured).

## Known Environment Caveats

- Turbopack fails in this environment with `Invalid symlink ... (os error 22)`; use `--webpack` for both `next build` and `next dev`.
- `next start`/`next dev` may need `--hostname 127.0.0.1` in the sandbox (otherwise `os.networkInterfaces` fails with errno 13).
- The sandbox default Node version may be newer than the supported range; run `nvm use` first.
- `next dev` rewrites `apps/web/next-env.d.ts` to import `.next/dev/types/...`, while `next build` writes `.next/types/...`; treat it as generated and re-run the relevant command instead of hand-editing it.
- Realtime uses Socket.IO's in-memory adapter (single API instance). Redis is only needed once multiple instances are deployed.
