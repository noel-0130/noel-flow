# DevFlow

DevFlow is a Jira-inspired project management and issue tracking platform for software development teams. It is a personal portfolio project focused on practical software engineering, clean architecture, maintainable code, testing, and modern development workflows.

## Project Objectives
- Demonstrate a real-world, full-stack monorepo architecture.
- Practice clean NestJS/Next.js boundaries, typed contracts, and safe data modeling.
- Build collaboration and real-time workflow features incrementally.
- Maintain strong documentation, testing, and security habits.

## Current Project Status
**Phase 2 — Application initialization (minimal baseline).**
- Implemented: root agent instructions (`AGENTS.md`), modular OpenCode skills, dev docs, monorepo baseline (pnpm/turbo/shared configs), minimal Next.js web app, minimal NestJS API app, basic `/health` connectivity check.
- Not implemented: product features (workspaces/projects/issues/boards/collaboration/auth), database schema/Prisma integration, realtime gateways, background jobs, automated tests/CI, Docker runtime.

> All product features below are **planned** unless explicitly marked implemented.

## Planned Features
- **Workspace management (planned):** workspaces, membership, roles/access.
- **Project management (planned):** projects within workspaces, project-level access.
- **Issue tracking (planned):** create/update/assign issues, priorities, statuses, details.
- **Kanban boards (planned):** board view and issue movement.
- **Collaboration (planned):** comments, activity history, notifications.
- **Real-time updates (planned):** live issue/board/notification updates via Socket.IO.

## Approved Technology Stack
| Area | Technology |
|---|---|
| Frontend | Next.js, TypeScript, Tailwind CSS, shadcn/ui |
| Backend | NestJS, TypeScript, REST API, Socket.IO |
| Database/Data Access | PostgreSQL, Prisma ORM |
| Background Processing | Redis, BullMQ |
| Testing/Quality | Jest, Playwright, Sentry |
| Dev Tools | pnpm, Turborepo, GitHub Actions |
| Infrastructure | Docker, Docker Compose (deferred) |

## High-Level Architecture (planned)
- **`apps/web` (Next.js):** UI, pages/layouts, user interactions, API/Socket.IO client integration.
- **`apps/api` (NestJS):** REST API, business logic, auth/authz, Prisma data access, Socket.IO gateways.
- **PostgreSQL + Prisma:** relational data model and migrations.
- **Redis + BullMQ:** async/background processing.
- **Socket.IO:** real-time collaboration/board updates.
- **Sentry:** error monitoring.

## Repository Structure
```text
.
├── AGENTS.md
├── README.md
├── .nvmrc
├── package.json
├── pnpm-workspace.yaml
├── turbo.json
├── pnpm-lock.yaml
├── .opencode/
│   └── skills/                  # Modular OpenCode skills
├── apps/
│   ├── web/                     # Next.js (minimal scaffold + health display)
│   └── api/                     # NestJS (minimal scaffold + /health)
├── packages/
│   ├── eslint-config/
│   └── typescript-config/
├── docs/
│   └── development/
│       ├── STATUS.md
│       └── SETUP.md
├── .gitignore
└── LICENSE
```

Planned (not created yet): `packages/contracts`, `packages/api-client`, `docs/{architecture,database,api,decisions}`, `tests/e2e`, `infrastructure/{docker,deployment}`.

## Development Roadmap
1. **Phase 1 — Monorepo foundation:** pnpm workspace, Turborepo, conventions, shared configs.
2. **Phase 2 — Application initialization:** Next.js + NestJS, TypeScript, frontend-backend communication.
3. **Phase 3 — Database foundation:** PostgreSQL + Prisma + initial schema.
4. **Phase 4 — Auth & authorization:** registration/login/logout, sessions/tokens, protected routes.
5. **Phase 5 — Workspace & project management:** workspaces, members, projects, access.
6. **Phase 6 — Issue tracking:** issue CRUD/details, assignment, priority/status.
7. **Phase 7 — Kanban & real-time updates:** board UI, issue movement, Socket.IO sync.
8. **Phase 8 — Collaboration:** comments, activity history, notifications, sprints.
9. **Phase 9 — Testing & monitoring:** Jest, Playwright, Sentry.
10. **Phase 10 — Dockerization:** Dockerfiles/Compose (deferred until designated phase).
11. **Phase 11 — CI/CD:** GitHub Actions tests/build/deploy workflows.
12. **Phase 12 — Production deployment:** deploy frontend/backend/db/Redis and verify.

## Development Docs
- `docs/development/STATUS.md` — current progress and next task
- `docs/development/SETUP.md` — planned local setup and env guidance
- `AGENTS.md` — permanent AI/engineering rules and workflow
