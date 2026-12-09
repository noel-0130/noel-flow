---
name: testing
description: Use when writing or running Jest/Playwright tests, adding regression coverage, or verifying DevFlow changes.
---

# Testing

## When to use
- Any code change needing verification, bug fix regression, or new test coverage.

## Scope
- Test design/execution and reporting; use Jest for unit/integration, Playwright for e2e.

## Instructions
1. Inspect existing test setup and nearby tests before adding new ones.
2. Choose the smallest effective level: unit > integration > e2e.
3. Cover success, failure, edge cases, and auth/authorization behavior.
4. Add regression tests for fixed bugs.
5. Run targeted tests first, then broader suites only when justified.
6. Do not claim tests passed unless executed; report exact commands/results.

## Expected output
- Tests added/updated
- Commands run
- Pass/fail summary
- Gaps not covered
