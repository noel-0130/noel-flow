import { defineConfig } from '@playwright/test';

const webPort = 3100;
const apiPort = 3101;

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  retries: 0,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: `http://127.0.0.1:${webPort}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  webServer: [
    {
      command: `PORT=${apiPort} CORS_ORIGIN=http://127.0.0.1:${webPort} JWT_SECRET=e2e-test-secret npx pnpm@9.15.9 --filter @devflow/api exec nest start`,
      url: `http://127.0.0.1:${apiPort}/health`,
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      command: `NEXT_PUBLIC_API_URL=http://127.0.0.1:${apiPort} npx pnpm@9.15.9 --filter @devflow/web exec next dev --port ${webPort} --hostname 127.0.0.1 --webpack`,
      url: `http://127.0.0.1:${webPort}`,
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
  projects: [
    {
      name: 'chromium',
      use: { browserName: 'chromium' },
    },
  ],
});
