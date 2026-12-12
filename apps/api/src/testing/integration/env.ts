import { existsSync } from "node:fs";
import { dirname, join } from "node:path";

function findRepoRoot(start: string): string {
  let dir = start;

  for (;;) {
    if (existsSync(join(dir, "pnpm-workspace.yaml"))) {
      return dir;
    }

    const parent = dirname(dir);
    if (parent === dir) {
      throw new Error("Could not locate the repository root");
    }
    dir = parent;
  }
}

export function resolveTestDatabaseUrl(repoRoot: string): string {
  const envFile = join(repoRoot, ".env.e2e");
  if (existsSync(envFile)) {
    process.loadEnvFile(envFile);
  }

  const url = (
    process.env.TEST_DATABASE_URL || process.env.E2E_DATABASE_URL
  )?.trim();

  if (!url) {
    throw new Error(
      "Integration tests need TEST_DATABASE_URL or E2E_DATABASE_URL (see .env.e2e.example)",
    );
  }

  const database = new URL(url).pathname.replace(/^\//, "");
  if (!/_(test|e2e)$/.test(database)) {
    throw new Error(
      `Refusing to run integration tests against database "${database}": the name must end with _test or _e2e`,
    );
  }

  return url;
}

export function loadIntegrationEnv(): void {
  const repoRoot = findRepoRoot(__dirname);
  const databaseUrl = resolveTestDatabaseUrl(repoRoot);

  process.env.DATABASE_URL = databaseUrl;
  process.env.JWT_SECRET ??= "integration-test-secret";
}
