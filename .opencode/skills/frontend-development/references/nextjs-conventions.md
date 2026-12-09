# Next.js Conventions (DevFlow)

## Structure (when present)
- Use App Router conventions under `apps/web/src/app`.
- Keep route segments small; extract reusable UI to `components/`.
- Keep API calls in a typed client/service layer, not scattered in presentation components.

## UI
- Use Tailwind utility classes consistently; avoid ad-hoc styling systems.
- Prefer shadcn/ui primitives for common controls/dialogs/forms.
- Show explicit loading/empty/error/success states.

## Data/auth
- Handle 401/403/404/validation errors gracefully.
- Never rely on frontend checks for authorization; backend remains authoritative.
- Avoid leaking secrets/tokens in logs or client bundles.
