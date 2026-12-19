<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## DevFlow frontend

- Own the UI, routing, and client state in Next.js. Use the App Router and TypeScript, keep components focused and reusable, and put business rules in the backend.
- Use Tailwind and existing shadcn/ui primitives where appropriate. Cover loading, success, empty, and error states. Check accessibility and responsive behavior for core interactions.
- Call the NestJS REST API through typed contracts and client helpers where available. Use the Socket.IO client for live updates.
- Read the [frontend guide](../../.opencode/skills/frontend-development/SKILL.md) for UI work or the [realtime guide](../../.opencode/skills/realtime-development/SKILL.md) for live updates.
