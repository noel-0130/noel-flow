# DevFlow — Development Status

## Project

- **Name:** DevFlow
- **Phase:** Phase 10 — Dockerization complete; Phase 11 CI implemented, registry publishing/CD pending; Phase 12 production deployment pending (Playwright notifications e2e green with user cleanup; GitHub Actions CI green on `main`; HTTP controller tests cover all resource controllers plus DB-backed auth/issues/comments integration tests; web Jest unit tests 95/95 and run in CI; Docker Compose stack for db+redis+api+web with image builds in CI; Sentry instrumentation wired for API and web, env-gated and not yet verified against a live Sentry project; production deployment pending)
- **Last updated:** 2026-12-15

## Current Implementation Status

- **Implemented:** Repo/docs foundation; monorepo baseline (pnpm/turbo/shared configs); minimal `apps/web` (Next.js + TS + Tailwind) and `apps/api` (NestJS + TS) initialized; basic health-check communication (`GET /health` + web status fetch); Prisma foundation in `apps/api` (Prisma schema datasource/generator, `PrismaModule/PrismaService`, env placeholder/scripts); auth (`User` model with global `Role`, register/login/refresh/logout/me endpoints, JWT access tokens, rotating hashed refresh tokens with revocation, bcrypt hashing, `@Roles`/`RolesGuard`, DTO validation, global `ValidationPipe`); workspaces/projects backend (`Workspace`, `WorkspaceMember` with `WorkspaceRole`, `Project` models; workspace CRUD + members, nested project CRUD, membership + role authorization; workspace member management: add existing user by email, change member role, remove member, with OWNER/ADMIN rules); issue tracking backend (`Issue` model with `IssueStatus`/`IssuePriority`/`IssueType`, per-project atomic numbering via `Project.issueCounter`, nested issue CRUD under projects, filters/search/pagination, assignee membership validation, reporter tracking, OWNER/ADMIN issue deletion). Migrations `init_user`, `auth_refresh_tokens`, `workspaces_projects`, `issues`, `comments` applied to the dev database (Render Postgres); auth, workspace/project, member-management, and issue flows smoke-tested. Web UI (`apps/web`): login/register with client auth provider and token auto-refresh, protected app shell, workspaces list/create/detail, project create/edit/delete, member list/add/role-change/remove, workspace rename/delete, and a project issue page (list with status/priority/type/assignee/search filters + pagination, create/edit modals, role-gated delete) plus a List/Board toggle with a Kanban board (columns by issue status, native drag-and-drop moves with optimistic updates/rollback); Socket.IO realtime gateway (JWT handshake auth, project rooms with membership checks, scoped `issue:created`/`issue:updated`/`issue:deleted` events) with a web live indicator and live board/list updates — all with loading/empty/error states; issue comments (author-attributed, member-visible, oldest-first list, create/edit by author, delete by author or OWNER/ADMIN, realtime `comment:created`/`comment:updated`/`comment:deleted` events, comments UI inside the issue modal). Activity log/feed (issue/comment events with actor + change metadata, transactional writes, project and per-issue endpoints with type filters/pagination, scoped `activity:created` realtime events, and a live issue-modal activity timeline). `Activity` model/enum and the `activity` + `add_comment_activity_types` migrations match the dev database. Tooling: API ESLint config wired (`apps/api/eslint.config.mjs`) and Playwright e2e scaffold added (root `playwright.config.ts`, `tests/e2e/notifications.spec.ts`, root `test:e2e` script); API/web `lint` pass, API tests 164/164 pass (including HTTP-level controller integration tests for auth, notifications, workspaces, projects, issues, comments, and activity), DB-backed Jest integration tests pass 17/17 against PostgreSQL (real Prisma/auth/guards; auth, issues, comments, notifications), and the Playwright notifications e2e is green with global user cleanup and `E2E_DATABASE_URL` auto-loaded from `.env.e2e` for a local test database. CI: `.github/workflows/ci.yml` runs lint/typecheck/API tests/web tests/web build, builds both Docker images, and runs Playwright e2e against a `postgres:16` service container (green on `main`), with an optional `E2E_DATABASE_URL` secret override. Sentry monitoring: `@sentry/node` in the API (initialized before Nest, global 5xx exception filter, flush on graceful shutdown) and `@sentry/nextjs` in the web app (`instrumentation` files + `withSentryConfig`, client/server/edge), with 20% default trace sampling, DSN-gated (disabled when unset), and source map upload only when `SENTRY_AUTH_TOKEN` is set. Docker: monorepo-aware API/web images and a `docker-compose.yml` running db+redis+api+web, with the API applying `prisma migrate deploy` on start.
- **Not implemented:** Email-based invites/pending invitations, ownership transfer, notification preferences/digests, password reset/email verification, Socket.IO Redis adapter for multi-instance scaling, background jobs, CD/deployment automation.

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
- [x] Add Jest (`ts-jest`) config for `apps/api` and `AuthService` unit tests (register/login/findById success + failure paths); `tsconfig.build.json` excludes specs from builds.
- [x] Add refresh-token flow: opaque 32-byte tokens stored as SHA-256 hashes, 15m access tokens / 7d refresh tokens, rotation on refresh, logout revocation, expired/revoked reuse rejection.
- [x] Add global `Role` enum (`USER`/`ADMIN`), `User.role`, `@Roles` decorator, and `RolesGuard` for authorization.
- [x] Add `auth_refresh_tokens` migration (additive) and apply via `migrate deploy`.
- [x] Extend tests: `AuthService` (refresh rotation/rejection/logout/role) + `RolesGuard`; 17/17 pass via `pnpm test`; typecheck/build pass.
- [x] Smoke test full flow: register → me → refresh (rotate) → old refresh reuse 401 → logout → refresh 401; test user/tokens removed.
- [x] Add Phase 5 backend models: `Workspace`, `WorkspaceMember` (`WorkspaceRole` OWNER/ADMIN/MEMBER), `Project`; applied `workspaces_projects` migration.
- [x] Add workspace APIs (create/list/get/update/delete/members) with auto-slug + owner membership.
- [x] Add nested project APIs (`/workspaces/:workspaceId/projects`) with key normalization/uniqueness.
- [x] Add `WorkspaceMemberGuard` + `@WorkspaceRoles` membership/role enforcement (non-member 403, unknown workspace 404).
- [x] Add tests for workspaces/projects services and membership guard; 41/41 pass; typecheck/build pass.
- [x] Smoke test workspaces/projects (owner CRUD, outsider 403, duplicate key 409, delete 204); test data removed.
- [x] Add workspace member management: `POST /workspaces/:id/members` (add existing user by email), `PATCH /workspaces/:id/members/:memberId` (role change), `DELETE /workspaces/:id/members/:memberId`; OWNER/ADMIN gating with rules (only OWNER assigns/removes admins; OWNER membership immutable).
- [x] Add tests for member add/role-change/remove rules; 51/51 pass; typecheck/build pass.
- [x] Smoke test member management (add MEMBER/ADMIN, admin cannot assign/remove admin, duplicate 409, role change, remove 204); test data removed.
- [x] Add web auth UI: typed API client with token refresh on 401, localStorage token store, auth context, login/register pages, protected app shell.
- [x] Add web workspaces UI (list/create/detail) and project create/edit/delete with loading, empty, and error states.
- [x] Verify web: `lint` and `typecheck` pass; `next build --webpack` passes; route smoke check (`/` 307 to `/workspaces`, auth pages 200, protected shell loads).
- [x] Add web member management UI (`/workspaces/:id/members`): member list, add existing user by email, role change (owner-only admin assignment), remove with confirmation; role-aware controls.
- [x] Add web workspace settings: rename modal and owner-only delete with confirmation; project delete remains role-gated.
- [x] Verify web member/settings UI: `lint`, `typecheck`, and `next build --webpack` pass (new route generated).
- [x] Add Phase 6 issue models: `Issue` with `IssueStatus` (BACKLOG/TODO/IN_PROGRESS/IN_REVIEW/DONE), `IssuePriority` (LOW/MEDIUM/HIGH/URGENT), `IssueType` (TASK/BUG/STORY), `Project.issueCounter`; applied additive `issues` migration.
- [x] Add nested issue APIs (`/workspaces/:workspaceId/projects/:projectId/issues`): create with atomic per-project numbering, list with status/priority/type/assignee/search filters + pagination, get, update (including assignee connect/disconnect), OWNER/ADMIN delete.
- [x] Validate assignee is a workspace member on create/update; issue lookups scoped to their project (cross-project 404).
- [x] Add `IssuesService` unit tests; 62/62 API tests pass; typecheck/build pass.
- [x] Smoke test issues (numbering, defaults, filters, pagination, assignee rules, project scoping, member 403 on delete, owner delete 204); test data removed.
- [x] Add typed web issue client (`Issue*` types, `issuesApi` list/create/update/remove, `projectsApi.get`).
- [x] Add project issue page (`/workspaces/:id/projects/:id`): issue list with status/priority/type/assignee/search filters and pagination, create/edit modals, assignee selection, OWNER/ADMIN delete confirmation, and loading/empty/error states; linked from project cards.
- [x] Verify web issue UI: `lint`, `typecheck`, and `next build --webpack` pass (new route generated); route and dev smoke checks pass.
- [x] Add Socket.IO realtime backend: `RealtimeModule`/`RealtimeGateway` with JWT handshake auth, `project:join` room access (project-in-workspace + membership checks), and scoped `issue:created`/`issue:updated`/`issue:deleted` emissions; `IssuesService` emits after create/update/delete.
- [x] Add `RealtimeGateway` unit tests plus updated issue-service emit assertions; 73/73 API tests pass; typecheck/build pass.
- [x] Add web Kanban board: List/Board toggle on the project page, columns by issue status, native HTML5 drag-and-drop with optimistic status updates and rollback, board loading/empty/error states, and a 100-issue board limit note.
- [x] Add web realtime: typed socket factory (`socket.io-client`), project-room join, live issue event handlers, and a connection status indicator.
- [x] Verify Phase 7: web `lint`/`typecheck`/`next build --webpack` pass; Socket.IO smoke test (two clients, JWT auth, room join, created/updated/deleted broadcasts, unauthenticated rejection) passes; test data removed.
- [x] Phase 8 (increment 1): add `Comment` model and additive `comments` migration (applied to dev DB); nested comment APIs (list/create/update/delete) with issue/project scoping, author edit, author or OWNER/ADMIN delete, 1–5000 char trimmed bodies.
- [x] Add realtime comment events and `CommentsService`/gateway tests (85/85 API tests); web comment client, issue-modal comments UI (list/compose/edit/delete), loading/empty/error states, and live comment updates.
- [x] Verify comments increment: API tests/typecheck/build, web lint/typecheck/`next build --webpack`, and Socket.IO smoke (create/update/delete broadcasts, 403 edit/delete by non-author, owner moderation, blank-body 400); test data removed.
- [x] Reconcile repo with the dev DB: restore `Activity` model/enum plus additive `activity` and `add_comment_activity_types` migrations (0 activity rows, schema-only); `prisma migrate status`/`deploy` clean and `prisma migrate diff` reports no difference.
- [x] Refresh `docs/development/SETUP.md` to current setup; verify on Node 22.23.4 / pnpm 9.15.9 (API 85/85 tests, typecheck/build; web lint/typecheck/`next build --webpack`).
- [x] Add Phase 8 activity feed backend: `ActivityService`/controller with project and per-issue listing (type filter, pagination, workspace/project/issue scoping), transactional logging for issue create/update and comment create/update/delete, and scoped `activity:created` realtime emissions.
- [x] Add activity feed tests (service scoping/pagination, issue/comment logging with no-op skips, gateway emission); 93/93 API tests pass; typecheck/build pass.
- [x] Add web activity timeline to the issue modal (loading/empty/error/retry states, live `activity:created` updates); web lint/typecheck/`next build --webpack` pass.
- [x] Smoke test activity feed (issue create/update, comment create/edit/delete, type filter, 401/403/404 cases); test data cleanly removed.
- [x] Add Phase 8 in-app notifications (schema + migration `20261211031210_notifications` applied, notification service/controller/module, issue/comment triggers, realtime user-room delivery, web notifications menu/API/types). Verified: API 98/98 tests pass, API typecheck/build pass, web lint/typecheck pass, web `next build --webpack` passes; API+Socket.IO smoke test passed against migrated dev DB (test data cleaned up).

- [x] Add Phase 9 tooling groundwork: wire API ESLint (`apps/api/eslint.config.mjs`) and add a Playwright e2e scaffold (root `playwright.config.ts`, `tests/e2e/notifications.spec.ts`, `test:e2e` script); `apps/api`/`apps/web` lint pass and API 98/98 tests pass. The e2e scaffold initially timed out at 60s (fixed in later items).
- [x] Track `apps/web/AGENTS.md` (Next.js 16 agent rules regenerated by `next dev`); local `.vscode/` settings are ignored via `.gitignore`.
- [x] Make the Playwright notifications e2e green: fixed the issue modal (max-height + scrollable body so footer actions stay reachable), raised the test timeout to 120s, corrected the spec's status-save/member-dialog/comment selectors, and added global teardown cleanup for `e2e-*@example.com` users plus `E2E_DATABASE_URL` migrate/setup support. Added a local PostgreSQL `devflow_e2e` test DB, auto-loaded from the gitignored `.env.e2e` (committed `.env.e2e.example`). Verified 1/1 e2e pass (15.5s; 35.1s total) against the local DB with 8 migrations and 2/2 users cleaned up; web `lint`/`typecheck`/`next build --webpack` pass.
- [x] Add GitHub Actions CI (`.github/workflows/ci.yml`): a `quality` job runs `pnpm lint`/`pnpm typecheck`/API tests/`next build --webpack`; an `e2e` job runs Playwright against a `postgres:16` service container (optional `E2E_DATABASE_URL` secret override) and uploads traces on failure. Web `typecheck` now runs `next typegen` first so route types exist on a clean checkout.
- [x] Verify CI on GitHub: the first run failed because a fresh checkout had no generated Prisma client (typecheck and e2e compile errors: `Module '"@prisma/client"' has no exported member ...`). Added an `apps/api` `postinstall` (`prisma generate`) so installs generate the client; the next run is green (`quality` + `e2e`).
- [x] Add controller integration tests (Jest + `@nestjs/testing` + Supertest): shared HTTP test app with the production `ValidationPipe` settings and a fake JWT guard (401 without a bearer token); specs for `AuthController`, `NotificationsController`, and `IssuesController` (delegation, status codes, DTO validation, user scoping, and real `WorkspaceMemberGuard` role checks for member vs. OWNER/ADMIN delete). API tests are now 121/121; lint/typecheck/build pass.
- [x] Extend HTTP-level controller integration tests to the remaining resource controllers: `WorkspacesController` (CRUD, member management, OWNER/ADMIN role gates), `ProjectsController` (CRUD, ADMIN-only delete, DTO validation), `CommentsController` (pagination, author-scoped create/update, requester role forwarded for moderation), and `ActivityController` (project/issue feeds, type and pagination validation). Together with the earlier specs, all resource controllers now have HTTP coverage; API tests are 164/164 and lint/typecheck/build pass.
- [x] Add DB-backed Jest integration tests: a separate `test:integration` config boots the real `AppModule` over SuperTest against PostgreSQL (only the Socket.IO gateway is stubbed), applies migrations in global setup, and truncates tables between tests. Coverage: auth (bcrypt persistence, duplicate email, login, refresh rotation/revocation, `/auth/me`), issues (sequential numbering/defaults, filters, assignment/status activity + notifications, non-member 403/400, OWNER-only delete), and comments/notifications (activity + notification writes, author-only edit, moderation delete, mark-read/read-all). 17/17 pass locally; CI runs this in the database job.

- [x] Verify Docker Compose on the Windows laptop (2026-12-15): `docker compose up -d --build` built both application images and started all four services; PostgreSQL and Redis healthy, web returned HTTP 200 at `http://localhost:3000`, and `GET http://localhost:3001/health` returned `status: ok`. User confirmed the app works. Automated test suites were not rerun during this verification.

- [x] Add and run the explicit local demo seed (2026-12-15): API `seed:demo` command and `prisma/seed-demo.cjs`, documented in `SETUP.md`. Created **DevFlow Demo Studio** for the user-confirmed existing owner account: five projects, four demo teammates, 150 issues (30 per project; six per status in each project), 300 teammate comments, 570 activity entries, and 705 notifications (174 unread for the owner at seed time). Verified syntax, rejection of missing opt-in/remote targets/unregistered owner, and a second run with unchanged counts. Authenticated API smoke checks passed for all five project issue lists, status distribution, sample comments, activity feeds, and owner notifications; database checks confirmed five memberships and no self-notifications. Existing application test suites were not rerun for this seed-only change.

- [x] Polish shared desktop layout (2026-12-15): authenticated header and content use a single 1440px maximum-width container with matching responsive gutters; workspace cards use three columns on wide screens; issue filters stack below the wide-desktop breakpoint and give search more room; Kanban columns grow to fill wide screens while retaining a 256px minimum and local horizontal scrolling. Long board titles wrap, list badges retain their width, and header email truncates. Verified in the rebuilt Docker web image: targeted ESLint, typecheck, production webpack build, and 8/8 existing app-shell/workspace tests pass (`NODE_ENV=test`). Web HTTP 200 and API health `ok`; browser visual review across viewport sizes remains pending.

- [x] Phase 13.1 (2026-12-15) added a collapsible workspace sidebar, workspace switcher, project shortcuts, breadcrumbs, a mobile drawer and a notification bell. The web Docker build, lint, typecheck and 103 Jest tests passed. Headless Chrome with mocked data verified desktop navigation at 1440px, drawer open and Escape dismissal at 375px, and scrolling to the final notification at 812×375. The live Playwright flow was not run.

- [x] Stabilize the Playwright comment assertion (2026-12-15). The original text locator matched the draft and the posted comment during realtime delivery. The paragraph locator ignored the draft and matched one posted comment in Chrome. The full notifications spec passed three consecutive runs without retries using Playwright 1.66, Chrome and isolated Docker services with a temporary dev origin override.

- [x] Phase 13.2 (2026-12-15) added workspace and project search, creation dialogs, colored initials, skeletons, project grid/list views and role-aware project actions. `GET /workspaces/:workspaceId/projects` now includes `issueCount` and `completedIssueCount` per project, counting current issues and DONE issues respectively. Progress reflects the latest list fetch. No migration required.
- [x] Verified Phase 13.2 with 168 API and 106 web Jest tests, both lint/typecheck runs, Docker builds and the Playwright collaboration spec in Chrome against an isolated database. A separate desktop/mobile browser check confirmed 50% progress with one of two issues done, search, list switching and the mobile edit dialog.

- [x] Phase 13.3 (2026-12-16) redesigned Kanban column headers and issue cards. On phones, the shared issue toolbar keeps title search visible and groups the four dropdowns behind a Filters button with an applied count.
- [x] Verified the web production build (webpack), lint, typecheck and 106 Jest tests. In Chrome with mocked API data at 375px and 1440px, checked long titles, empty columns, title search, priority filtering/reset and ticket status edits, plus desktop drag-and-drop. At 375px the first sample card moved from 858px to 547px below the viewport top.

- [x] Phase 13.4 (2026-12-16) unified the create and edit ticket fields, placed properties beside the description on desktop and paired the property controls on phones. Long comment text wraps inside the dialog. Chrome checks with mocked API data at 375×667 and 1440×900 verified create, edit, unassign, footer visibility and zero horizontal overflow with a long description and comment history. Web lint, typecheck, webpack production build and 106 Jest tests passed.

- [x] Phase 13.5 (2026-12-16) redesigned login and registration with a shared responsive layout, the workspace logo, persistent registration password guidance and accessible error alerts. Chrome checks with mocked API responses at 375×667 and 1440×900 covered switching pages, error recovery, successful submission and the redirect to workspaces for both flows. Web lint, typecheck, webpack production build and 106 Jest tests passed.

## Pending Tasks (planned roadmap)

- [x] Fix notification ticket navigation (2026-12-15): notification links now carry `?issue=<id>`, and the project page fetches that ticket through the existing scoped issue endpoint and opens its form with comments/activity independently of list pagination or filters. Added loading, unavailable-ticket error/retry, cancellation of stale requests, same-project ticket switching, and query cleanup on close/save/delete while preserving unrelated parameters. Regression tests reproduced the original missing ticket link/modal before the fix. Verified targeted ESLint, typecheck, all 99 web Jest tests (14 suites), Docker webpack production build/restart, and HTTP 200 for a seeded ticket URL. Browser end-to-end clicking was not executed.

- [ ] Phase 2 follow-up: decide default web build bundler (`next build --webpack` verified; Turbopack build hit OS symlink error in this environment).
- [x] Phase 3 follow-up: set real `DATABASE_URL` (user-managed) and apply the initial `init_user` Prisma migration.
- [x] Phase 4: Authentication and authorization (core: register/login/refresh/logout/me, rotating refresh tokens, global roles + guard).
- [x] Phase 5: Workspace and project management (backend + web UI: auth, workspaces, projects, members, settings).
- [x] Phase 6: Issue tracking (backend + project issue web UI).
- [x] Phase 7: Kanban boards and real-time updates (backend + web board/realtime UI).
- [x] Phase 8: Collaboration (comments, activity feed, and in-app notifications complete).
- [x] Phase 9: Testing and monitoring (Playwright notifications e2e green with user cleanup; GitHub Actions CI green on `main`; HTTP controller tests cover all resource controllers plus DB-backed auth/issues/comments integration tests; web Jest unit tests 95/95 passing and run in CI; Sentry instrumentation wired for API and web, env-gated; live Sentry project verification still pending).
- [x] Phase 10: Dockerization (monorepo-aware Dockerfiles for API and web built from the repo root; docker-compose.yml runs postgres, redis, api, and web; API applies Prisma migrations on start; full stack built and verified end-to-end — `/health` 200, web `/` 200, register/login persisted to Postgres).
- [ ] Phase 11: CI/CD (GitHub Actions CI green on `main`; Docker images build in CI and the Compose stack runs locally; registry publishing and CD automation still pending).
- [ ] Phase 12: Production deployment.

- [x] Issue detail pages and compact previews. List, Kanban, and notifications open a dedicated issue URL with edit controls, comments, and activity. Desktop hover and keyboard focus reveal a compact preview. Previously shared issue links redirect to the detail page.
- [x] Add a rich-text issue description editor with headings, font and size options, bold, italic, lists, and alignment. Issue create and update accept an optional validated `descriptionDoc` JSON document and return it with a derived plain-text `description`. Existing plain-text descriptions remain editable. Migration `20261217140000_issue_description_document` adds a nullable PostgreSQL JSONB column, verified on an isolated test database.

- [x] Issue descriptions open in read view. The pencil opens inline editing with Save and Cancel. The toolbar adds undo, redo, underline, strikethrough, inline code, code blocks, quotes, dividers, and clear formatting.

- [x] Polish the issue and description controls with grouped editor actions, consistent icon sizing, keyboard focus and active states, and wrapping controls on narrow screens.

## Important Technical Decisions

- Stack baseline: Next.js + TS + Tailwind + shadcn/ui; NestJS + TS REST + Socket.IO; PostgreSQL + Prisma; Redis + BullMQ; Jest + Playwright + Sentry; pnpm + Turborepo + GitHub Actions.
- Monorepo structure planned (`apps/web`, `apps/api`, `packages/*`, `docs/*`, `tests/e2e`, `infrastructure/*`) but only phase-needed directories created.
- Docker: Monorepo-aware Dockerfiles for both API and web, built from the repository root so pnpm `workspace:*` packages resolve; docker-compose.yml runs postgres, redis, api, and web with named PostgreSQL and Redis volumes. The API applies `prisma migrate deploy` on startup; web builds with webpack to avoid pnpm/Turbopack symlink issues. `.dockerignore` excludes `node_modules`, build output, and env files. Dockerization approved and implemented in this phase.
- Sentry: `@sentry/node` initialized first in the API (`src/instrument.ts`) with a global exception filter that reports only 5xx failures and a flush-on-shutdown handler; `@sentry/nextjs` uses `src/instrumentation.ts`, `src/instrumentation-client.ts`, `sentry.server.config.ts`, `sentry.edge.config.ts`, and `withSentryConfig`. Default trace sampling is 20%; reporting stays disabled without a DSN, and source map upload/release creation require `SENTRY_AUTH_TOKEN`.
- Official commit format: `<type>(<module>): <short description>`; no ticket IDs; no auto-commits.
- AI workflow requires inspect -> plan -> explicit approval -> implement -> verify -> diff review -> commit approval.
- Prisma pinned to stable v6 in `apps/api`; migrations must be reviewed/approved before applying. Applied migrations via `migrate diff` + `migrate deploy` (no shadow DB required on managed Postgres).

## Known Limitations

- Issue tracking, Kanban board, scoped realtime updates, issue comments, activity feed, and in-app notifications are implemented (notifications migration applied; API/socket smoke-tested).
- The workspace settings UI renames by name only; slug editing is API-only.
- Workspace roles are `OWNER`/`ADMIN`/`MEMBER`; global `USER`/`ADMIN` remains for account-level authorization.
- Adding a member requires an existing account (email lookup); there are no pending invitations, email delivery, or ownership transfer yet.
- Browser auth tokens are stored in `localStorage` (simple, but XSS-exposed) pending an httpOnly-cookie proxy.
- No password reset/email verification; refresh-token reuse detection is a basic reject (no session-wide revocation).
- Tests cover service and guard unit logic, plus HTTP-level controller integration tests for all resource controllers: auth, notifications, workspaces, projects, issues, comments, and activity (mocked services/Prisma, no DB). DB-backed Jest integration tests run the real Nest HTTP stack and Prisma against PostgreSQL for auth, issues, and comments/notifications. A Playwright e2e spec covers the notifications collaboration flow, and 13 web Jest suites (95 tests) cover libs/components and run in CI.
- Sentry is wired but has not been verified against a live Sentry project; the web DSN must be present at build time (`NEXT_PUBLIC_SENTRY_DSN`), and source map upload requires `SENTRY_AUTH_TOKEN`.
- Docker images run as root and Compose uses local-only default secrets/credentials; both are intended for local/evaluation use, not hardened production hosting.
- Realtime uses Socket.IO's in-memory adapter (single API instance); the Redis adapter is needed only when scaling to multiple instances.
- The Kanban board loads up to 100 issues per project (pagination is list-view only); narrow filters to work with larger projects.
- Comments are plain text (no mentions, attachments, or reactions); the issue modal lists up to the API default of 50 comments (no comment pagination in the UI yet).
- Activity metadata stores field-level summaries (description edits record the field only, not old/new text); the issue modal shows the latest 50 activities, and no `ISSUE_DELETED` event exists (deleting an issue cascades its activity).
- `@nestjs/jwt` v12 is ESM-only; Jest 29 cannot load it directly, so unit tests mock `@nestjs/jwt` (runtime unaffected).
- Turbopack fails in this environment with `Invalid symlink: Invalid argument (os error 22)`; use `--webpack` for both `next build` and `next dev`.
- In this sandbox, `next start`/`next dev` need `--hostname 127.0.0.1` (otherwise `os.networkInterfaces` fails with errno 13).
- CI (`.github/workflows/ci.yml`) is green on `main`; the e2e job uses a `postgres:16` service container, and the optional `E2E_DATABASE_URL` repository secret is not configured.
- Playwright e2e uses `E2E_DATABASE_URL` from the gitignored `.env.e2e` (local PostgreSQL `devflow_e2e` verified); without it, it falls back to the dev DB. The Render dev DB was intermittently unreachable (`P1001`) during earlier local runs.
- Notifications list can transiently fail if an issue is deleted while the query loads (Prisma required-relation race: `Field issue is required to return data, got null`). The e2e closes browser contexts before deleting its workspace to avoid triggering it; no backend retry/handling yet.

## Next Recommended Task

- Phase 11 adds a manual GHCR publish run on `main`, gated by all CI jobs. It requires a browser-facing HTTPS API origin, tags both images with the commit SHA, and verifies and records their digests. Live publishing verification is pending until the workflow lands on `main`.
- Choose a Phase 12 hosting target and API origin, then verify a publish run and plan production deployment. Live Sentry verification remains pending (`SENTRY_DSN`, `NEXT_PUBLIC_SENTRY_DSN`, plus `SENTRY_AUTH_TOKEN`/`SENTRY_ORG`/`SENTRY_PROJECT` for source maps).
