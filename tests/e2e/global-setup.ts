import { execSync } from 'node:child_process';

const e2eDatabaseUrl = process.env.E2E_DATABASE_URL?.trim();

export default function globalSetup() {
  if (!e2eDatabaseUrl) return;

  execSync('npx pnpm@9.15.9 --filter @devflow/api exec prisma migrate deploy', {
    stdio: 'inherit',
    env: { ...process.env, DATABASE_URL: e2eDatabaseUrl },
  });
}
