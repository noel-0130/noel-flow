# DevFlow API instructions

- NestJS owns business logic, REST, auth and authorization, Prisma data access, and Socket.IO gateways. Keep modules cohesive and controllers thin. Use DTOs, guards and decorators at the HTTP boundary, put business logic in services, and keep data access focused.
- PostgreSQL is the primary store. Use Prisma for schema, migrations, and data access. Review the relevant schema and migration impact before changing or applying migrations.
- Keep REST resource naming, request and response shapes, and safe error handling consistent. Verify workspace and project ownership and membership for scoped resources, and document important endpoint and contract changes.

| Task | Read |
| --- | --- |
| NestJS modules, controllers, or services | [Backend development](../../.opencode/skills/backend-development/SKILL.md) |
| REST endpoints, DTOs, or contracts | [API development](../../.opencode/skills/api-development/SKILL.md) |
| PostgreSQL schema, access, or migrations | [Database management](../../.opencode/skills/database-management/SKILL.md) |
| Socket.IO events, rooms, or reconnects | [Realtime development](../../.opencode/skills/realtime-development/SKILL.md) |
| Redis and BullMQ queues or workers | [Background jobs](../../.opencode/skills/background-jobs/SKILL.md) |
