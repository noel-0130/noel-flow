---
name: database-management
description: Use when reviewing or changing PostgreSQL/Prisma schema, relations, indexes, or migrations for DevFlow.
---

# Database Management

## When to use
- Prisma schema/model/relation/index/migration work, or data integrity review.

## Scope
- Database schema and data-access design. No destructive migration execution without explicit approval.

## Instructions
1. Inspect current Prisma schema and related services before changing models.
2. Model relations, constraints, and required/optional fields explicitly; preserve referential integrity.
3. Add indexes only for justified query patterns; avoid premature indexing.
4. Assess migration impact (data loss, locking, backfill, nullability, defaults).
5. Prefer safe, reversible changes; flag destructive actions and stop for approval.
6. Update affected contracts/services/tests/docs when schema changes.
7. Do not execute destructive migrations without explicit approval.

## References
- Load `references/prisma-conventions.md` for schema/migration conventions.

## Expected output
- Schema changes and rationale
- Migration impact/risk notes
- Approval needed (especially destructive)
- Verification performed
