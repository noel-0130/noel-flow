const { execFileSync } = require("node:child_process");
const { existsSync } = require("node:fs");
const path = require("node:path");

function findRepoRoot(start) {
  let dir = start;

  for (;;) {
    if (existsSync(path.join(dir, "pnpm-workspace.yaml"))) {
      return dir;
    }

    const parent = path.dirname(dir);
    if (parent === dir) {
      throw new Error("Could not locate the repository root");
    }
    dir = parent;
  }
}

function resolveTestDatabaseUrl(repoRoot) {
  const envFile = path.join(repoRoot, ".env.e2e");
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

module.exports = function globalSetup() {
  const repoRoot = findRepoRoot(__dirname);
  const databaseUrl = resolveTestDatabaseUrl(repoRoot);
  const apiRoot = path.join(repoRoot, "apps/api");

  execFileSync(
    process.execPath,
    [require.resolve("prisma/build/index.js"), "migrate", "deploy"],
    {
      cwd: apiRoot,
      stdio: "inherit",
      env: { ...process.env, DATABASE_URL: databaseUrl },
    },
  );
};
