import { existsSync } from 'node:fs';
import { defineConfig, devices } from '@playwright/test';

// Locally the Supabase URL and key live in .env.local; CI sets them in the job environment.
if (existsSync('.env.local')) process.loadEnvFile('.env.local');

// E2E_PORT lets the suite run beside another app on 3100.
const PORT = Number(process.env.E2E_PORT ?? 3100);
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
    // Signs in each seeded role once and saves the session (TEST-PLAN §1 storageState per role).
    { name: 'setup', testMatch: /global\.setup\.ts/ },
    { name: 'chromium', use: { ...devices['Desktop Chrome'] }, dependencies: ['setup'] },
    { name: 'pixel-7', use: { ...devices['Pixel 7'] }, dependencies: ['setup'] },
    ...(FULL_MATRIX ? [{ name: 'iphone-14', use: { ...devices['iPhone 14'] }, dependencies: ['setup'] }] : []),
  ],
  webServer: {
    command: `pnpm build && pnpm start --port ${PORT}`,
    url: `http://127.0.0.1:${PORT}/login`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
    env: { EXAM_PASSWORD_LOGIN: 'on' }, // seeded test logins (local and CI only)
  },
});
