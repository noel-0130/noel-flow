---
name: frontend-development
description: Use when implementing or modifying Next.js frontend pages, layouts, components, forms, client state, or frontend tests in DevFlow.
---

# Frontend Development

## When to use
- Adding/changing `apps/web` UI, routing, forms, API integration, or client-side behavior.

## Scope
- Frontend code and frontend tests only; coordinate with api-development for contracts.

## Instructions
1. Inspect existing Next.js/Tailwind/shadcn patterns before editing.
2. Use TypeScript; keep components focused and reusable.
3. Separate presentation from data/business logic (hooks/services/utilities as appropriate).
4. Use Tailwind consistently; prefer existing shadcn/ui primitives when suitable.
5. Handle loading, success, empty, and error states for async flows.
6. Integrate APIs via typed contracts/client; do not trust client-only authorization.
7. Ensure basic accessibility (labels, keyboard/focus, semantics) and responsive behavior.
8. Add/update tests where configured; run targeted verification.

## References
- Load `references/nextjs-conventions.md` for App Router/UI conventions.

## Expected output
- UI/components changed
- State/error/accessibility considerations
- Verification performed
- Known gaps
