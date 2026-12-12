import { execSync } from 'node:child_process';
import { pnpmCommand } from './pnpm-command';

const e2eDatabaseUrl = process.env.E2E_DATABASE_URL?.trim();

export default function globalTeardown() {
  try {
    execSync(
      `${pnpmCommand} --filter @devflow/api exec node scripts/cleanup-e2e-users.cjs`,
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
