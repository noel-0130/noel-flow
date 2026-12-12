import { execSync } from 'node:child_process';
import { pnpmCommand } from './pnpm-command';

const e2eDatabaseUrl = process.env.E2E_DATABASE_URL?.trim();

export default function globalSetup() {
  if (!e2eDatabaseUrl) return;

  execSync(`${pnpmCommand} --filter @devflow/api exec prisma migrate deploy`, {
    stdio: 'inherit',
    env: { ...process.env, DATABASE_URL: e2eDatabaseUrl },
  });
}
