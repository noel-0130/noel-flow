# DevFlow navigation implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Give authenticated users a consistent way to switch workspaces and open projects on desktop and mobile.

**Architecture:** AppShell owns the responsive layout and reads the active route. A navigation component uses the current API client for workspace and project links. Keep the notification menu mounted once.

**Tech Stack:** Next.js App Router, TypeScript, Tailwind CSS, Jest, Docker Compose.

**Spec:** [Approved navigation design](../specs/2026-12-15-navigation-design.md)

## Global constraints

Keep the 90rem content cap, role checks and existing URLs. Use installed packages. No schema or seed changes.

## Review focus

- Switching workspaces must hide stale project links.
- Empty or unavailable project lists must leave navigation usable.
- Long names must fit narrow headers.
- Keyboard users must be able to dismiss the drawer.
- Repeated navigation labels must not break notification browser tests.

## Task 1 — Route-aware sidebar and breadcrumbs

Completed on 2026-12-15. Five shell tests failed before implementation. The targeted suites passed after the change. Workspace edits trigger a navigation refresh because the existing page updates in place.

- [x] Extend apps/web/src/components/app-shell.test.tsx with workspace switching, correct project destinations, active breadcrumbs, empty and failed list cases. Run the suite against the old shell to reproduce missing navigation.
- [x] Update app-shell.tsx and add workspace navigation in the same directory. Resolve names from workspacesApi.list and projectsApi.list. Ignore stale responses and refresh after workspace or project changes.
- [x] Verify the tests, including notification and sign-out controls. Scope ambiguous tests/e2e/notifications.spec.ts locators to main content where needed.

## Task 2 — Responsive layout and verification

Completed locally on 2026-12-15. The desktop sidebar uses 240px and collapses fully. Chrome checks used mocked API responses. Review found a clipped landscape notification list, fixed by constraining the panel height. Verification results are in STATUS.md. Commit pending approval.

- [x] Test collapse, drawer dismissal and focus return. Apply shared typography, spacing and indigo controls through globals.css and ui.tsx. Truncate long labels and keep board scrolling local.
- [x] Run targeted tests then web Jest, lint and typecheck. Rebuild with `docker compose up -d --build --no-deps web`. Check desktop and mobile where browser tooling permits.
- [x] Record verification in docs/development/STATUS.md, inspect the diff and request explicit commit approval.
