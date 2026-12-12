import { execSync } from 'node:child_process';

const e2eDatabaseUrl = process.env.E2E_DATABASE_URL?.trim();

export default function globalTeardown() {
  try {
    execSync(
      'npx pnpm@9.15.9 --filter @devflow/api exec node scripts/cleanup-e2e-users.cjs',
      {
        stdio: 'inherit',
        env: {
          ...process.env,
          ...(e2eDatabaseUrl ? { DATABASE_URL: e2eDatabaseUrl } : {}),
        },
      },
    );
  } catch (error) {
    console.warn(
      '[e2e] cleanup failed:',
      error instanceof Error ? error.message : error,
    );
  }
}
