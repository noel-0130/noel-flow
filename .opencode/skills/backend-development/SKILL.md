---
name: backend-development
description: Use when implementing or modifying NestJS backend modules, controllers, services, DTOs, guards, or backend tests in DevFlow.
---

# Backend Development

## When to use
- Adding/changing `apps/api` NestJS behavior, endpoints, guards, or services.

## Scope
- NestJS backend code and backend tests only; coordinate with database/api/realtime/background-jobs skills as needed.

## Instructions
1. Inspect existing module patterns before editing; follow established NestJS structure.
2. Keep controllers thin: routing, DTO binding, guards/decorators, response mapping only.
3. Put business logic in services; keep modules cohesive and DI-friendly.
4. Use DTOs/class-validator patterns for input validation; keep backend validation authoritative.
5. Enforce authentication/authorization and workspace/project membership in service/guard layers as appropriate.
6. Handle errors consistently; return safe messages, no secrets/internal leaks.
7. Add/update Jest unit/integration tests for success, failure, and authz cases.
8. Run targeted tests first; report only executed verification.

## References
- Load `references/nestjs-conventions.md` for module/error/DTO conventions.

## Expected output
- Files changed and why
- Validation/authz decisions
- Tests run (or not run) with results
- Follow-ups/risks
