# NestJS Conventions (DevFlow)

## Module shape
- `*.module.ts`: wiring only.
- `*.controller.ts`: HTTP boundary, no business rules.
- `*.service.ts`: business logic, orchestration, authorization checks as needed.
- `dto/`: request/response DTOs; validate inputs explicitly.

## Practices
- Prefer constructor injection; keep providers focused.
- Use guards/decorators for authn/authz; do not rely on controllers for deep access checks.
- Map domain errors to consistent HTTP exceptions/responses.
- Keep transactions/db-specific concerns isolated (Prisma service/repository pattern if adopted).
- Avoid circular dependencies; extract shared contracts/utilities only when reused.

## Testing
- Unit test services with mocked dependencies.
- Integration/e2e-style controller/module tests for critical flows and authz.
- Cover forbidden/not-found/validation failures.
