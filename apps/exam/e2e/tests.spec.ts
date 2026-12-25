import { expect, test, type Page } from '@playwright/test';
import { expectNoSeriousA11yIssues } from './support/axe';
import { storageStateFor } from './support/users';

/** Phase 3: test builder, publish lock and preview (TEST-PLAN TST-09, UI-01, UI-05). */

test.use({ storageState: storageStateFor('teacher') });

const T_DRAFT = '00000000-0000-4000-e000-0000000000e1';
const T_OPEN = '00000000-0000-4000-e000-0000000000e3';

/** A datetime-local value in IST, `hours` from now, whatever zone the browser runs in. */
function istLocal(hours: number): string {
  const d = new Date(Date.now() + hours * 3600_000 + 330 * 60_000);
  return d.toISOString().slice(0, 16);
}

async function createDraft(page: Page, title: string) {
  await page.goto('/t/tests/new');
  await page.getByLabel('Title').fill(title);
  await page.getByRole('button', { name: 'Create and add questions' }).click();
  await expect(page).toHaveURL(/\/t\/tests\/[0-9a-f-]+\?step=questions/);
  await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
}

async function addByHand(page: Page, search: string, number: string) {
  await page.getByRole('tab', { name: 'Pick by hand' }).click();
  await page.getByLabel('Search question text or Q-number').fill(search);
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await page.getByRole('button', { name: new RegExp(`^Add ${number} to `) }).click();
}

test('UI-01: test screens have no serious accessibility problems', async ({ page }) => {
  const paths = [
    '/t/tests',
    '/t/tests/new',
    ...['details', 'questions', 'rules', 'assign', 'review'].map((s) => `/t/tests/${T_DRAFT}?step=${s}`),
    `/t/tests/${T_OPEN}`,
    `/t/tests/${T_OPEN}/preview`,
  ];
  for (const path of paths) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expectNoSeriousA11yIssues(page);
  }
});

test('a published test shows the lock banner and no builder', async ({ page }) => {
  await page.goto(`/t/tests/${T_OPEN}`);
  await expect(page.getByText('Published: questions and marks are locked.')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Next:/ })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^Remove Q-/ })).toHaveCount(0);
});

test('a student cannot open the test builder', async ({ browser }) => {
  const ctx = await browser.newContext({ storageState: storageStateFor('student') });
  const page = await ctx.newPage();
  await page.goto('/t/tests');
  await expect(page).not.toHaveURL(/\/t\/tests/);
  await ctx.close();
});

test.describe('data changes (chromium only)', () => {
  test.beforeEach(({}, testInfo) => {
    test.skip(testInfo.project.name !== 'chromium', 'one browser is enough for flows that change data');
  });

  test('TST-09: build a two-section test, GATE marks, assign B1 and s4, publish, preview', async ({
    page,
  }) => {
    const title = `E2E GATE mock ${Date.now()}`;
    await createDraft(page, title);

    // Section 1 from the bank by hand; section 2 by smart pick.
    await addByHand(page, 'What is 20%', 'Q-1');
    await expect(page.getByRole('button', { name: 'Remove Q-1' })).toBeVisible();
    await page.getByRole('button', { name: '+ Section' }).click();
    await page.getByLabel('Section title').fill('Tamil');
    await addByHand(page, 'vowels', 'Q-3');
    await page.getByRole('tab', { name: 'Smart pick' }).click();
    await page.getByLabel('Subject').selectOption({ label: 'Maths' });
    await page.getByLabel('How many').fill('2');
    await page.getByRole('button', { name: 'Add 2 to Tamil' }).click();
    await expect(page.getByRole('status').filter({ hasText: /Added \d to Tamil/ })).toBeVisible();

    // Rules: GATE preset, a window in IST, a duration.
    await page.getByRole('button', { name: 'Next: rules' }).click();
    await page.getByText('GATE ⅓ negative', { exact: true }).click();
    await page.getByLabel('Opens (IST)').fill(istLocal(1));
    await page.getByLabel('Closes (IST)').fill(istLocal(3));
    await page.getByLabel('Duration in minutes').fill('60');
    await expect(page.getByText(/\+1 \/ −0\.333 each/)).toBeVisible();
    // D21: the results publication time is set with the schedule.
    await page.getByLabel(/Results publish at \(IST\)/).fill(istLocal(4));

    // Assign: batch B1 and s4 directly.
    await page.getByRole('button', { name: 'Next: assign' }).click();
    await page.getByRole('checkbox', { name: 'B1 TNPSC Group 4 Morning' }).check();
    await page.getByLabel('Find by name, email or roll number').fill('Suresh');
    await page.getByRole('button', { name: 'Find', exact: true }).click();
    await page.getByRole('button', { name: 'Add Suresh Student' }).click();

    // Review: the checklist is clear, then publish.
    await page.getByRole('button', { name: 'Next: review & publish' }).click();
    await expect(page.getByText('Everything is in place.')).toBeVisible();
    await expect(page.getByText(/^B1 TNPSC Group 4 Morning \(\d+\), Suresh Student$/)).toBeVisible();
    await page.getByRole('button', { name: 'Publish', exact: true }).click();
    await page.getByRole('button', { name: 'Publish test' }).click();

    await expect(page.getByText('Published: questions and marks are locked.')).toBeVisible();
    await expect(page.getByText('Scheduled', { exact: true })).toBeVisible();
    await expect(page.getByText('Results publish', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: /^Next:/ })).toHaveCount(0);

    // Preview as a student: questions and marks, no answers.
    await page.getByRole('link', { name: 'Preview as student' }).click();
    await expect(
      page.getByText('Nothing is saved and no attempt is created.', { exact: false }),
    ).toBeVisible();
    await expect(page.getByRole('article', { name: 'Question 1' })).toContainText('+1 / −0.333');
    await expect(page.getByRole('heading', { name: 'Tamil' })).toBeVisible();
    await expect(page.locator('body')).not.toContainText('CANARY');
  });

  test('a half-done draft lists what blocks publishing, and Fix goes to the right step', async ({ page }) => {
    await createDraft(page, `E2E checklist ${Date.now()}`);
    await page.getByRole('button', { name: 'Review & publish', exact: true }).click();
    await expect(page.getByText('Add at least one question.')).toBeVisible();
    await expect(page.getByText('Assign at least one batch or student.')).toBeVisible();
    await page
      .getByRole('listitem')
      .filter({ hasText: 'Set when the test opens and closes.' })
      .getByRole('button', { name: 'Fix' })
      .click();
    await expect(page).toHaveURL(/step=rules/);
  });

  test.describe('UI-05: in New York the window is still entered and shown in IST', () => {
    test.use({ timezoneId: 'America/New_York' });

    test('opens at 09:30 IST round-trips', async ({ page }) => {
      await createDraft(page, `E2E IST ${Date.now()}`);
      await page.getByRole('button', { name: 'Rules', exact: true }).click();
      await page.getByLabel('Opens (IST)').fill('2027-01-20T09:30');
      await page.getByLabel('Closes (IST)').fill('2027-01-20T11:00');
      await page.getByRole('button', { name: 'Review & publish', exact: true }).click();
      await expect(page.getByText('20 Jan 2027, 9:30 am IST')).toBeVisible();
      await page.getByRole('button', { name: 'Rules', exact: true }).click();
      await expect(page.getByLabel('Opens (IST)')).toHaveValue('2027-01-20T09:30');
    });
  });
});
