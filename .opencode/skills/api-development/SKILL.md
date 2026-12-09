---
name: api-development
description: Use when designing or implementing DevFlow REST API endpoints, request/response contracts, validation, authz, or API documentation.
---

# API Development

## When to use
- Creating/changing REST endpoints, DTO/contracts, status codes, or API docs.

## Scope
- HTTP contract and endpoint behavior; backend remains authoritative.

## Instructions
1. Inspect existing endpoints/contracts before adding or changing routes.
2. Follow REST resource naming and consistent request/response/error shapes.
3. Validate inputs (DTO/schema); reject invalid data with clear, safe errors.
4. Require authentication and enforce authorization on protected endpoints.
5. Verify workspace/project ownership/membership for scoped resources.
6. Avoid breaking contracts without explicit approval; version or migrate carefully.
7. Document important endpoints and contract changes in `docs/api` when they exist.

## Expected output
- Endpoint/contract changes
- Auth/validation behavior
- Compatibility notes
- Docs/tests updated
