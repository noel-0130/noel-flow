import { existsSync } from 'node:fs';
import { defineConfig } from '@playwright/test';
import { pnpmCommand } from './tests/e2e/pnpm-command';

const e2eEnvFile = '.env.e2e';
if (existsSync(e2eEnvFile)) {
  process.loadEnvFile(e2eEnvFile);
}

const webPort = 3100;
const apiPort = 3101;
const webOrigin = `http://127.0.0.1:${webPort}`;
const e2eDatabaseUrl = process.env.E2E_DATABASE_URL?.trim() || undefined;

export default defineConfig({
  testDir: './tests/e2e',
  globalSetup: './tests/e2e/global-setup.ts',
  globalTeardown: './tests/e2e/global-teardown.ts',
  timeout: 120_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  retries: 0,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: webOrigin,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  webServer: [
    {
      command: `${pnpmCommand} --filter @devflow/api exec nest start`,
      url: `http://127.0.0.1:${apiPort}/health`,
      reuseExistingServer: false,
      timeout: 120_000,
      env: {
        PORT: String(apiPort),
        CORS_ORIGIN: webOrigin,
        JWT_SECRET: 'e2e-test-secret',
        ...(e2eDatabaseUrl ? { DATABASE_URL: e2eDatabaseUrl } : {}),
      },
    },
    {
      command: `${pnpmCommand} --filter @devflow/web exec next dev --port ${webPort} --hostname 127.0.0.1 --webpack`,
      url: webOrigin,
      reuseExistingServer: false,
      timeout: 120_000,
      env: {
        NEXT_PUBLIC_API_URL: `http://127.0.0.1:${apiPort}`,
      },
    },
  ],
  projects: [
    {
      name: 'chromium',
      use: { browserName: 'chromium' },
    },
  ],
});
