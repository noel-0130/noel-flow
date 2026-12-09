---
name: security-review
description: Use when reviewing DevFlow changes or features for authentication, authorization, input validation, data exposure, or other security risks.
---

# Security Review

## When to use
- Auth/authz changes, API/data access, realtime rooms, file/config changes, or pre-merge security checks.

## Scope
- Review and recommendations only unless explicitly asked to implement fixes. No destructive external testing.

## Instructions
1. Inspect relevant diff/code paths and trust boundaries.
2. Check authentication, authorization, and workspace/project ownership enforcement.
3. Review input validation/sanitization, error handling, and sensitive-data exposure.
4. Check secrets handling, logging, dependency/config risks, and common web vulns (OWASP-style).
5. Prioritize findings by severity with evidence and file references.
6. Recommend minimal, safe fixes and verification/tests.

## Expected output
- Findings ordered by severity
- Affected files/locations
- Recommended fixes
- Residual risk/testing gaps
