import { defineConfig, devices } from '@playwright/test';
const baseURL = `http://127.0.0.1:${process.env.WEB_PORT || 5180}`;
export default defineConfig({
  testDir: './tests/e2e', fullyParallel: false,
  use: { baseURL, trace: 'retain-on-failure' },
  webServer: { command: 'npm run dev', url: baseURL, reuseExistingServer: !process.env.CI },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
