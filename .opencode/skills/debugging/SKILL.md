---
name: debugging
description: Use when investigating a bug, failing test, regression, or unexpected DevFlow behavior and proposing a focused fix.
---

# Debugging

## When to use
- Reported defect, failing test, runtime error, or inconsistent behavior.

## Scope
- Diagnosis and focused remediation planning/fix (after approval for significant changes).

## Instructions
1. Reproduce the issue and capture the exact symptom/error.
2. Inspect relevant code, logs, config, and recent diffs; form hypotheses.
3. Identify root cause with evidence; avoid speculative fixes.
4. Explain cause and minimal fix options before significant changes.
5. After approval, implement the smallest safe fix.
6. Add/update regression tests and run targeted verification.
7. Report remaining risks or unverified cases.

## Expected output
- Symptom and reproduction
- Root cause
- Proposed/applied fix
- Verification and regression coverage
