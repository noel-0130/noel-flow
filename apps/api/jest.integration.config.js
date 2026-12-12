/** @type {import('jest').Config} */
module.exports = {
  testEnvironment: "node",
  roots: ["<rootDir>/src"],
  testMatch: ["**/*.integration.spec.ts"],
  setupFiles: ["<rootDir>/src/testing/integration/setup-env.ts"],
  globalSetup: "<rootDir>/src/testing/integration/global-setup.cjs",
  transform: {
    "^.+\\.ts$": [
      "ts-jest",
      { tsconfig: "<rootDir>/tsconfig.integration.json" },
    ],
    "^.+\\.js$": [
      "ts-jest",
      { tsconfig: "<rootDir>/tsconfig.integration.json" },
    ],
  },
  // @nestjs/jwt and @nestjs/passport publish ESM only; transpile them to CJS.
  transformIgnorePatterns: ["/node_modules/(?!@nestjs/jwt|@nestjs/passport)/"],
  clearMocks: true,
  maxWorkers: 1,
  testTimeout: 30000,
};
