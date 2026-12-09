---
name: realtime-development
description: Use when implementing Socket.IO gateways, real-time events, room access, or live update flows in DevFlow.
---

# Realtime Development

## When to use
- Adding/changing Socket.IO gateways, event names/payloads, room joins, or live UI sync.

## Scope
- Real-time transport and event contracts; coordinate with backend/frontend/security skills.

## Instructions
1. Inspect existing gateway/event patterns and auth flow before changes.
2. Implement Socket.IO through NestJS gateways; keep event names/payloads explicit and consistent.
3. Authenticate connections where required; authorize before joining rooms or emitting scoped data.
4. Scope broadcasts to authorized rooms/users; never leak sensitive data.
5. Handle connect/disconnect/reconnect and idempotent client updates.
6. Use Redis adapter only when multi-instance deployment requires it.
7. Document event contracts and add tests for authz/critical event flows.

## Expected output
- Events/payloads added or changed
- Auth/room access rules
- Failure/reconnect considerations
- Verification performed
