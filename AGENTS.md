# AGENTS.md

## Project Identity

- **Project name:** DevFlow
- **Purpose:** A Jira-inspired project management and issue tracking platform for software development teams. Personal portfolio project demonstrating practical software engineering, clean architecture, maintainable code, testing, and modern workflows.
- **Intended users:** Software development teams (project managers, developers, team leads).
- **Main functionality (planned):** Workspace management, project management, issue tracking, Kanban boards, collaboration (comments/activity/notifications), and real-time updates.
- **Current implementation status:** Repository foundation only. No application features are implemented yet; planned functionality above is not yet delivered.

### Approved Technology Stack

| Area | Technology |
|---|---|
| Frontend | Next.js, TypeScript, Tailwind CSS, shadcn/ui |
| Backend | NestJS, TypeScript, REST API, Socket.IO |
| Database/Data Access | PostgreSQL, Prisma ORM |
| Background Processing | Redis, BullMQ |
| Testing/Quality | Jest, Playwright, Sentry |
| Dev Tools | pnpm, Turborepo, GitHub Actions |
| Infrastructure | Docker, Docker Compose |

### Monorepo Architecture (planned)

```text
devflow/
├── AGENTS.md
├── README.md
├── package.json
├── pnpm-workspace.yaml
├── turbo.json
├── .gitignore
├── .opencode/skills/          # Project-local OpenCode skills
├── apps/
│   ├── web/                   # Next.js frontend
│   └── api/                   # NestJS backend
├── packages/
│   ├── contracts/             # Shared API/types contracts
│   ├── api-client/            # Typed API client
│   ├── eslint-config/
│   └── typescript-config/
├── docs/
│   ├── architecture/
│   ├── database/
│   ├── api/
│   ├── decisions/
│   └── development/
├── tests/e2e/
└── infrastructure/
    ├── docker/
    └── deployment/
```

Only create directories/files needed for the current phase. Do not create empty app source or unnecessary placeholders.

## Architecture Responsibilities

- **Next.js (`apps/web`):** Frontend UI, pages/layouts, user interactions, presentation/state, calls backend REST API, handles Socket.IO client events.
- **NestJS (`apps/api`):** Backend business logic, REST endpoints, authentication/authorization, database orchestration, Socket.IO gateways.
- **PostgreSQL:** Primary relational store for users, workspaces, projects, issues, comments, and related data.
- **Prisma:** ORM/schema/migrations and typed database access layer.
- **Socket.IO:** Real-time communication (issue/board/notification updates) via NestJS gateways.
- **Redis:** Backing for BullMQ and caching where appropriate; Socket.IO adapter only when multi-instance scaling requires it.
- **BullMQ:** Asynchronous jobs/queues, retries, failure handling.
- **Sentry:** Error monitoring and debugging visibility.

## Backend Development Rules

- Follow NestJS module architecture; keep modules cohesive.
- Keep controllers thin (HTTP mapping/validation/guards only). Put business logic in services.
- Use DTOs for request validation and typed contracts.
- Use guards/decorators for authentication and authorization; enforce workspace/project access on the backend.
- Separate concerns (controller/service/repository/data-access integration). Avoid unnecessary abstractions.
- Backend validation is authoritative; never trust client input.
- Handle errors consistently; do not leak internal details.

## Frontend Development Rules

- Use TypeScript and Next.js conventions (App Router patterns when adopted).
- Build focused, reusable components; keep complex business logic out of presentation components.
- Use Tailwind CSS consistently and shadcn/ui for appropriate UI primitives.
- Handle loading, success, empty, and error states for async flows.
- Integrate with backend through typed API contracts/client where available.
- Follow accessibility and responsive basics for core interactions.

## Database Rules

- Use Prisma for schema and database access; review existing schema before changes.
- Maintain correct relations, constraints, and referential integrity.
- Add indexes only when justified by query patterns.
- Review migration impact and data safety before applying.
- Avoid unnecessary schema changes.
- **Never execute destructive migrations without explicit approval.**

## API Rules

- Follow REST conventions and consistent resource naming.
- Use consistent request/response structures and error formats.
- Validate incoming data (DTOs/schema validation).
- Enforce authentication and authorization on every protected endpoint.
- Verify workspace/project ownership and membership for scoped resources.
- Do not expose internal implementation details or sensitive data.
- Document important endpoints and contract changes.

## Real-time Communication Rules

- Use Socket.IO through NestJS gateways.
- Define clear event names and payload contracts; version/change carefully.
- Authenticate connections where required; validate authorization before joining rooms or emitting scoped data.
- Handle connect/disconnect/reconnect behavior gracefully.
- Avoid broadcasting sensitive information; scope events to authorized rooms/users.
- Use Redis adapter only when multi-instance deployment requires it.

## Background Job Rules

- Use BullMQ for asynchronous/background work only.
- Define clear queue names and job responsibilities; keep job payloads minimal and explicit.
- Handle retries, backoff, failure states, and duplicate/idempotent execution where appropriate.
- Do not use background jobs for operations requiring immediate synchronous response.
- Keep job processing observable (logs/status) without leaking sensitive data.

## Security Rules

- Never expose secrets/credentials; never hardcode API keys.
- Validate and sanitize incoming data on the backend.
- Enforce authorization on backend; never rely solely on frontend checks.
- Verify workspace/project ownership and membership for resource access.
- Avoid logging passwords, tokens, or sensitive personal data.
- Follow least privilege and secure defaults.

## Testing Rules

- Use Jest for unit/integration tests; Playwright for end-to-end tests.
- Test success and failure scenarios, edge cases, and auth/authz behavior.
- Add regression tests for resolved bugs.
- Run targeted tests before broader suites.
- Do not claim tests passed unless they were executed.

## Docker Policy

Dockerization is implemented (Phase 10): `apps/api/Dockerfile`, `apps/web/Dockerfile`, `.dockerignore`, and `docker-compose.yml` at the repository root.

- Keep images monorepo-aware: build from the repository root so pnpm `workspace:*` packages resolve.
- The API image applies `prisma migrate deploy` on start; review migration impact before changing that behavior.
- Do not add new deployment infrastructure (Kubernetes, cloud manifests, registries) without an approved phase or explicit request.
- Do not commit real secrets in Compose; use environment overrides for local values.

## Git Commit Strategy

Use the official DevFlow commit message format:

```text
<type>(<module>): <short description>
```

Examples:

```text
feat(auth): implement user login
feat(issues): add issue creation
feat(boards): implement kanban drag and drop
fix(auth): resolve token expiration issue
refactor(users): simplify user service
test(issues): add issue creation tests
docs(api): document authentication endpoints
chore(deps): update project dependencies
```

Allowed commit types:

- `feat`: New feature
- `fix`: Bug fix
- `refactor`: Code restructuring without changing behavior
- `test`: Adding or updating tests
- `docs`: Documentation changes
- `chore`: Maintenance and tooling changes
- `perf`: Performance improvements
- `style`: Formatting changes without affecting functionality

Commit rules:

1. Do not require ticket IDs. DevFlow is currently a personal project without a ticket numbering system.
2. Group related changes belonging to one task into one logical commit whenever practical.
3. Separate unrelated tasks into separate commits.
4. Use lowercase module names and concise descriptions.
5. Start descriptions with an action verb when practical.
6. Do not create unnecessary commits for every individual file or module.
7. Never commit automatically.

Approval workflow:

Before creating a commit:

1. Inspect `git status`.
2. Review the complete relevant Git diff.
3. Identify unrelated or untracked files.
4. Summarize the changes to be committed.
5. Propose the commit message using the official format.
6. Wait for explicit approval.
7. Commit only the approved changes.

Never include unrelated files in a task commit.

Do not amend, squash, reset, or rewrite existing commits without explicit approval.

## AI Agent Operating Workflow

All coding agents must follow this workflow:

```text
Understand Task
  -> Inspect Repository
  -> Analyze Requirements
  -> Prepare Implementation Plan
  -> Present Plan to User
  -> Wait for Approval
  -> Implement Approved Changes
  -> Run Tests and Verification
  -> Review Git Diff
  -> Report Results
  -> Request Commit Approval
  -> Commit Approved Changes
```

Mandatory rules:

- Never assume unstated requirements; ask when essential details are missing.
- Do not implement significant changes before user approval.
- Do not silently add unrelated features or refactor unrelated code.
- Do not install dependencies without explaining reason and obtaining approval.
- Do not perform destructive operations without approval.
- Do not commit or push without explicit approval.
- Do not claim tests passed if they were not executed.
- Report incomplete work honestly.
- For small/low-risk tasks, a concise plan is sufficient, but approval requirements still apply.

## Token and Context Efficiency

- Inspect only relevant files; use targeted searches instead of reading the whole repo.
- Avoid unnecessary command output and repeated information.
- Use modular skills for specialized tasks; load skill references only when needed.
- Implement in small logical batches; run targeted tests first.
- Avoid unnecessary subagent delegation.
- Keep plans and completion reports concise.
- Preserve important progress/decisions in `docs/development/STATUS.md`.
- Do not claim exact token savings.
