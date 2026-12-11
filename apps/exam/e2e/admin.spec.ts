import { expect, test } from '@playwright/test';
import { expectNoSeriousA11yIssues } from './support/axe';
import { storageStateFor } from './support/users';

test.use({ storageState: storageStateFor('admin') });

test('UI-01: every admin screen has no serious accessibility problems', async ({ page }) => {
  for (const path of [
    '/a/people',
    '/a/people?tab=students',
    '/a/people/import',
    '/a/batches',
    '/a/taxonomy',
    '/a/audit',
  ]) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expectNoSeriousA11yIssues(page);
  }
});

test.describe('data changes (chromium only)', () => {
  test.beforeEach(({}, testInfo) => {
    test.skip(testInfo.project.name !== 'chromium', 'one browser is enough for flows that change data');
  });

  test('ADM-12: bulk import 50 students, see 2 errors, fix them, commit', async ({ page }) => {
    const run = Date.now();
    const line = (i: number, email = `bulk.${run}.${i}@example.com`) =>
      `${email},Bulk Student ${i},BULK-${run}-${i},,student,B1 TNPSC Group 4 Morning`;
    const rows = Array.from({ length: 50 }, (_, i) => line(i + 1));
    const broken = [...rows];
    broken[9] = line(10, 'not-an-email');
    broken[19] = `bulk.${run}.20@example.com,Bulk Student 20,,,student,No Such Batch`;
    const header = 'email,full_name,roll_no,phone,role,batches';

    await page.goto('/a/people/import');
    await page.getByLabel('Or paste the rows').fill([header, ...broken].join('\n'));
    await page.getByRole('button', { name: 'Check file' }).click();
    await expect(page.getByText('2 with errors')).toBeVisible();
    await expect(page.getByText('Email is missing or not valid.')).toBeVisible();
    await expect(page.getByText('No open batch named "No Such Batch".')).toBeVisible();
    await expect(page.getByRole('button', { name: /^Save/ })).toBeDisabled();

    await page.getByLabel('Or paste the rows').fill([header, ...rows].join('\n'));
    await page.getByRole('button', { name: 'Check file' }).click();
    await expect(page.getByText('50 new')).toBeVisible();
    await page.getByRole('button', { name: 'Save 50 people' }).click();
    await expect(page.getByText('Done. Everyone in the file can now sign in with Google.')).toBeVisible();

    await page.goto(`/a/people?tab=students&q=bulk.${run}.`);
    await expect(page.getByRole('row')).toHaveCount(51); // header + 50
  });

  test('batches: create one, add a member, archive it', async ({ page }) => {
    const name = `E2E batch ${Date.now()}`;
    await page.goto('/a/batches');
    await page.getByLabel('Name').fill(name);
    await page.getByLabel('Exam category').selectOption({ label: 'SSC CGL' });
    await page.getByRole('button', { name: 'Create batch' }).click();
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();

    await page.getByLabel('Add a teacher or student by email').fill('student.s4@example.com');
    await page.getByRole('button', { name: 'Add', exact: true }).click();
    await expect(page.getByRole('row', { name: /Suresh Student/ })).toBeVisible();

    await page.getByRole('button', { name: 'Archive batch' }).click();
    await expect(page.getByText('Archived. Pickers no longer offer this batch.')).toBeVisible();

    await page.goto('/a/people');
    await expect(page.getByLabel('Filter by batch').locator('option', { hasText: name })).toHaveCount(0);

    await page.goto('/a/audit?entity=batches');
    await expect(page.getByRole('cell', { name: new RegExp(name) }).first()).toBeVisible();
  });

  test('taxonomy: add a subject and a topic; duplicates are refused', async ({ page }) => {
    const subject = `E2E Subject ${Date.now()}`;
    await page.goto('/a/taxonomy');
    await page.getByLabel('New subject').fill(subject);
    await page.getByRole('button', { name: 'Add subject' }).click();
    await expect(page.getByText('Subject added.')).toBeVisible();

    const topicInput = page.getByLabel(`New topic in ${subject}`);
    await topicInput.fill('Algebra');
    await page.locator('form', { has: topicInput }).getByRole('button', { name: 'Add topic' }).click();
    await expect(page.getByRole('list', { name: `Topics in ${subject}` }).getByText('Algebra')).toBeVisible();

    await page.getByLabel('New subject').fill(subject.toUpperCase());
    await page.getByRole('button', { name: 'Add subject' }).click();
    await expect(page.getByText('That name is already used. Choose another.')).toBeVisible();
  });
});
