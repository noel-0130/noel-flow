# Verification and infrastructure

## Testing and monitoring

- Use Jest for unit and integration tests and Playwright for end-to-end tests. Cover success, failure, edge cases, and authentication and authorization where relevant. Add regression coverage for fixed bugs.
- Run targeted checks first and report only results from checks you ran. See the [testing guide](../../.opencode/skills/testing/SKILL.md) and [local test commands](../development/SETUP.md#tests-and-checks).
- Use Sentry for error monitoring. See the [environment setup](../development/SETUP.md#environment-variables) for configuration.

## Docker and deployment

- Build both images from the repository root so pnpm `workspace:*` dependencies resolve. See the [API Dockerfile](../../apps/api/Dockerfile), [web Dockerfile](../../apps/web/Dockerfile), [build context exclusions](../../.dockerignore), and [Compose configuration](../../docker-compose.yml).
- The API image applies `prisma migrate deploy` on startup. Review migration impact before changing startup behavior. Obtain explicit approval before running a destructive migration.
- Keep real credentials out of Compose and use environment overrides for local values.
- Add deployment infrastructure such as Kubernetes, cloud manifests, or registries only within an approved phase or by explicit request.
- See the [Docker Compose setup](../development/SETUP.md#run-with-docker-compose) for local commands.
