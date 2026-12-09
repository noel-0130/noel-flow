---
name: code-review
description: Use when reviewing DevFlow code changes for bugs, security, maintainability, missing tests, or unrelated modifications.
---

# Code Review

## When to use
- Before commit/PR approval, or when asked to review a diff/implementation.

## Scope
- Review only. Do not modify code unless explicitly requested.

## Instructions
1. Inspect `git status` and the relevant diff; identify unrelated files.
2. Review for correctness, regressions, security/authz, error handling, and maintainability.
3. Check test coverage and verification evidence; note untested paths.
4. Prioritize findings by severity (high/medium/low) with file/line references.
5. Keep summary brief; focus on actionable issues and missing verification.

## Expected output
- Findings (severity-ordered) with file references
- Open questions/assumptions
- Test/verification gaps
- Brief change summary (secondary)
