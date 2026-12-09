# Prisma Conventions (DevFlow)

## Schema
- Use clear model/field names aligned with domain terms (workspace, project, issue, member).
- Define explicit relations and `@relation` fields; use appropriate onDelete/onUpdate behavior.
- Use unique constraints for natural keys (e.g., emails, scoped slugs) where required.
- Add timestamps (`createdAt`, `updatedAt`) consistently.

## Migrations
- Review generated SQL/migration intent before applying.
- Treat drops, renames, type narrowing, and non-null changes as potentially destructive.
- Plan data backfills before enforcing new constraints.
- Never run destructive migrations without explicit user approval.
