---
name: feature-planning
description: Use when analyzing a DevFlow feature request, user story, or technical task before implementation to produce requirements, scope, risks, and an approved implementation plan.
---

# Feature Planning

## When to use
- New feature, enhancement, or non-trivial bug fix needs scoping before coding.
- Requirements are ambiguous or cross frontend/backend/database/realtime/jobs.

## Scope
- Planning and analysis only. Do not implement code, install deps, or change schema.

## Instructions
1. Inspect relevant repo files and `docs/development/STATUS.md`; confirm what is planned vs implemented.
2. Restate the task and identify missing requirements/assumptions.
3. Define acceptance criteria (functional, authz, error/empty states, tests).
4. Identify affected components: `apps/web`, `apps/api`, Prisma/PostgreSQL, Socket.IO, BullMQ/Redis, docs, tests.
5. Identify dependencies, edge cases, and technical/security/migration risks.
6. Select relevant skills (backend/frontend/database/api/realtime/background-jobs/testing/security-review/docs).
7. Produce a small, ordered implementation plan with verification steps and a commit grouping suggestion.
8. Ask only essential clarification questions; otherwise state assumptions.

## References
- Load `references/planning-template.md` when you need the full output template.

## Expected output
- Task understanding
- Acceptance criteria
- Affected components
- Recommended skills
- Implementation sequence
- Risks and assumptions
- Questions requiring clarification
