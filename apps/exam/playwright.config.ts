import { defineConfig, devices } from '@playwright/test';

const PORT = 3100;
const FULL_MATRIX = process.env.E2E_FULL === '1'; // nightly: adds WebKit (TEST-PLAN §8)

/** E2E runs against a production build (`next build && next start`), never `next dev` (TEST-PLAN §1). */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    trace: 'retain-on-failure',
    timezoneId: 'Asia/Kolkata',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'pixel-7', use: { ...devices['Pixel 7'] } },
    ...(FULL_MATRIX ? [{ name: 'iphone-14', use: { ...devices['iPhone 14'] } }] : []),
  ],
  webServer: {
    command: `pnpm build && pnpm start --port ${PORT}`,
    url: `http://127.0.0.1:${PORT}/login`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
