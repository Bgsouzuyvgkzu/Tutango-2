import { defineConfig, devices } from '@playwright/test';
const baseURL = `http://127.0.0.1:${process.env.WEB_PORT || 5180}`;
export default defineConfig({
  testDir: './tests/e2e', fullyParallel: false,
  use: { baseURL, trace: 'retain-on-failure' },
  webServer: {
    command: 'npm run dev', url: baseURL, reuseExistingServer: !process.env.CI,
    // The loopback-only preview lets browser acceptance exercise the real grant and
    // director API. No provider is present; tests must author or intercept teaching.
    env: {
      ...process.env,
      OMNIROUTE_BASE_URL: 'http://127.0.0.1:20128/v1',
      OMNIROUTE_API_KEY: 'playwright-local-only',
      OMNIROUTE_TUTOR_MODEL: 'playwright-authored-stream',
      LOCAL_TUTOR_PREVIEW: 'true',
      TUTANGO_E2E: 'true',
    },
  },
  projects: [
    { name: 'chromium', grepInvert: /@serial-vault/, use: { ...devices['Desktop Chrome'] } },
    {
      name: 'chromium-vault',
      grep: /@serial-vault/,
      dependencies: ['chromium'],
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
