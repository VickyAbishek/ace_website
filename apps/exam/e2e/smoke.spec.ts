import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test.describe('Phase 0 shell', () => {
  test('sign-in page renders with the brand and no console errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    page.on('pageerror', (e) => errors.push(e.message));

    await page.goto('/login');
    await expect(page.getByRole('heading', { level: 1, name: 'Sign in to your tests' })).toBeVisible();
    await expect(page.getByText('ACE Institutes Exams', { exact: true })).toBeAttached();
    expect(errors, 'CSP violations or runtime errors').toEqual([]);
  });

  test('every page carries a strict CSP with a fresh nonce', async ({ request }) => {
    const first = (await request.get('/login')).headers()['content-security-policy'] ?? '';
    const second = (await request.get('/login')).headers()['content-security-policy'] ?? '';
    expect(first).toContain("default-src 'self'");
    expect(first).toContain("frame-ancestors 'none'");
    const nonce = (csp: string) => /'nonce-([^']+)'/.exec(csp)?.[1];
    expect(nonce(first)).toBeTruthy();
    expect(nonce(first)).not.toBe(nonce(second));
  });

  test('role areas send signed-out people to sign-in and remember where they were going', async ({
    page,
  }) => {
    for (const area of ['/s', '/t/tests', '/a/people']) {
      await page.goto(area);
      await expect(page).toHaveURL(`/login?next=${encodeURIComponent(area)}`);
    }
  });

  test('the root sends people to sign-in', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL('/login');
  });

  test('sign-in page has no serious accessibility problems (UI-01)', async ({ page }) => {
    await page.goto('/login');
    const { violations } = await new AxeBuilder({ page }).analyze();
    const serious = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(serious.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
  });
});
