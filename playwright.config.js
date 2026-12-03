import { defineConfig } from "@playwright/test";
import { testAccount } from "./tests/e2e/test-account.js";
process.env.ETIROF_E2E_DB ||= "etirof_e2e_" + Date.now();
export default defineConfig({
  testDir: "./tests/e2e",
  globalTeardown: "./tests/e2e/teardown.js",
  fullyParallel: false,
  workers: 1,
  timeout: 45000,
  use: {
    channel: process.platform === "win32" ? "chrome" : undefined,
    baseURL: "http://localhost:5174",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: [
    {
      command: "npm start",
      cwd: "server",
      url: "http://127.0.0.1:4100/api/health",
      env: {
        PORT: "4100",
        ADMIN_LOGIN: testAccount.login,
        ADMIN_PASSWORD: testAccount.password,
        JWT_SECRET: "synthetic-e2e-secret-not-for-production-000000",
        MONGO_URI: `mongodb://127.0.0.1:27017/${process.env.ETIROF_E2E_DB}?replicaSet=rs0&directConnection=true`,
        APP_URL: "http://localhost:5174",
      },
      reuseExistingServer: false,
      timeout: 45000,
    },
    {
      command: "npm run dev -- --host 127.0.0.1 --port 5174 --strictPort",
      cwd: "client",
      url: "http://localhost:5174",
      env: {
        API_TARGET: "http://127.0.0.1:4100",
        VITE_API_BASE_URL: "http://localhost:4100/api/v1",
      },
      reuseExistingServer: false,
      timeout: 45000,
    },
  ],
});
