import { expect, test } from '@playwright/test';
import { expectNoSeriousA11yIssues } from './support/axe';
import { USERS, newPendingPerson, pageAs, signIn, storageStateFor } from './support/users';

test.describe('AUTH-08: each role lands on its own home and stays out of the others', () => {
  const cases = [
    { role: 'student', home: '/s', heading: /^Hello,/, forbidden: ['/t', '/a', '/a/people'] },
    {
      role: 'teacher',
      home: '/t',
      heading: /^Good (morning|afternoon|evening),/,
      forbidden: ['/s', '/a', '/a/people'],
    },
    { role: 'admin', home: '/a', heading: /^Good (morning|afternoon|evening),/, forbidden: ['/s'] },
  ] as const;

  for (const c of cases) {
    test.describe(c.role, () => {
      test.use({ storageState: storageStateFor(c.role) });

      test(`lands on ${c.home}`, async ({ page }) => {
        await page.goto('/');
        await expect(page).toHaveURL(c.home);
        await expect(page.getByRole('heading', { level: 1, name: c.heading })).toBeVisible();
        await expectNoSeriousA11yIssues(page);
      });

      test('is sent home from other areas', async ({ page }) => {
        for (const path of c.forbidden) {
          await page.goto(path);
          await expect(page).toHaveURL(c.home);
        }
      });
    });
  }

  test.describe('admin in the staff area', () => {
    test.use({ storageState: storageStateFor('admin') });
    test('admins can also open the teacher dashboard', async ({ page }) => {
      await page.goto('/t');
      await expect(page).toHaveURL('/t');
    });
  });
});

test.describe('pending and disabled people', () => {
  test.describe('pending', () => {
    test.use({ storageState: storageStateFor('pending') });
    test('a pending person only sees the waiting page', async ({ page }) => {
      for (const path of ['/', '/s', '/a/people']) {
        await page.goto(path);
        await expect(page).toHaveURL('/pending');
      }
      await expect(page.getByRole('heading', { name: 'Waiting for approval' })).toBeVisible();
      await expect(page.getByText(USERS.pending)).toBeVisible();
      await expectNoSeriousA11yIssues(page);
    });
  });

  test.describe('disabled', () => {
    test.use({ storageState: storageStateFor('disabled') });
    test('a disabled person sees the office message and nothing else', async ({ page }) => {
      await page.goto('/s');
      await expect(page).toHaveURL('/disabled');
      await expect(page.getByText('Course finished. Call the office to rejoin.')).toBeVisible();
      await expectNoSeriousA11yIssues(page);
    });
  });
});

test.describe('status changes reach a signed-in person (chromium only: changes shared data)', () => {
  test.beforeEach(({}, testInfo) => {
    test.skip(testInfo.project.name !== 'chromium', 'one browser is enough for flows that change data');
  });

  test('AUTH-09: an approved person moves on from the waiting page by itself', async ({ page, browser }) => {
    test.setTimeout(90_000);
    const { email } = await newPendingPerson('Arun Waiting');
    await signIn(page, email);
    await expect(page).toHaveURL('/pending');

    const admin = await pageAs(browser, 'admin');
    await admin.goto('/a/people');
    const row = admin.getByRole('row', { name: new RegExp(email.replace(/\./g, '\\.')) });
    await row.getByLabel(/^Batch for/).selectOption({ label: 'B1 TNPSC Group 4 Morning' });
    await row.getByRole('button', { name: 'Approve' }).click();
    await expect(row).toBeHidden();

    await expect(page).toHaveURL('/s', { timeout: 45_000 });
    await expect(page.getByRole('heading', { name: 'Hello, Arun' })).toBeVisible();
  });

  test('ADM-16 + AUTH-10: rejected and disabled people see the reason on their next step', async ({
    page,
    browser,
  }) => {
    const { email } = await newPendingPerson('Lakshmi Rejected');
    const byEmail = new RegExp(email.replace(/\./g, '\\.'));
    await signIn(page, email);
    await expect(page).toHaveURL('/pending');

    const admin = await pageAs(browser, 'admin');
    await admin.goto('/a/people');
    const row = admin.getByRole('row', { name: byEmail });
    await row.getByRole('button', { name: 'Reject' }).click();
    const dialog = admin.getByRole('dialog', { name: 'Reject Lakshmi Rejected?' });
    await dialog
      .getByLabel('Message they will see (optional)')
      .fill('This portal is for exam-coaching students.');
    await dialog.getByRole('button', { name: 'Reject' }).click();
    await expect(row).toBeHidden();

    await page.reload();
    await expect(page).toHaveURL('/disabled');
    await expect(page.getByText('This portal is for exam-coaching students.')).toBeVisible();

    // Enable, then disable again from Manage: the next page load shows the new message (AUTH-10).
    await admin.goto('/a/people?tab=disabled');
    const disabledRow = admin.getByRole('row', { name: byEmail });
    await disabledRow.getByRole('button', { name: 'Manage' }).click();
    await admin.getByRole('button', { name: 'Enable account' }).click();
    await expect(disabledRow).toBeHidden(); // moved to Students
    await page.goto('/');
    await expect(page).toHaveURL('/s');

    await admin.goto('/a/people?tab=students');
    const activeRow = admin.getByRole('row', { name: byEmail });
    await activeRow.getByRole('button', { name: 'Manage' }).click();
    await admin.getByLabel('Message they will see (optional)').fill('Fees pending. Call the office.');
    await admin.getByRole('button', { name: 'Disable account' }).click();
    await expect(activeRow).toBeHidden(); // moved to Disabled

    await page.reload();
    await expect(page).toHaveURL('/disabled');
    await expect(page.getByText('Fees pending. Call the office.')).toBeVisible();
  });

  test('AUTH-11: signing out clears the session, and Back does not show the dashboard', async ({ page }) => {
    await signIn(page, USERS.student);
    await expect(page).toHaveURL('/s');
    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page).toHaveURL('/login');
    await page.goBack();
    await expect(page.getByRole('heading', { name: /^Hello,/ })).toBeHidden();
    await page.goto('/s');
    await expect(page).toHaveURL('/login?next=%2Fs');
  });
});

test.describe('SEC-14: signed-in pages are never cached', () => {
  test.use({ storageState: storageStateFor('admin') });
  test('role pages send Cache-Control: no-store', async ({ page }) => {
    for (const path of ['/a', '/a/people', '/t']) {
      const response = await page.goto(path);
      expect(response?.headers()['cache-control'] ?? '', path).toMatch(/no-store/);
    }
  });
});
