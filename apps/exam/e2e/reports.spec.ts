import { expect, test } from '@playwright/test';
import { insertRow } from './support/api';
import { expectNoSeriousA11yIssues } from './support/axe';
import { expectNotFound } from './support/not-found';
import { storageStateFor } from './support/users';

/** Phase 6: reports (TEST-PLAN RPT-05 download, RPT-06 empty states, RPT-08 UI slice; PLAN §8.7, §8.1a lookup). */

const T_OPEN = '00000000-0000-4000-e000-0000000000e3';
const T_CLOSED = '00000000-0000-4000-e000-0000000000e7';
const T_RELEASED = '00000000-0000-4000-e000-0000000000e9';
const B1 = '00000000-0000-4000-b000-0000000000b1';
const S1 = '00000000-0000-4000-a000-000000000021';

test.describe('teacher', () => {
  test.use({ storageState: storageStateFor('teacher') });

  test('the test report ranks students, shows the distribution and passes axe', async ({ page }) => {
    await page.goto(`/t/tests/${T_RELEASED}/report`);
    await expect(page.getByRole('heading', { level: 1, name: 'T-RELEASED Unit test 1' })).toBeVisible();
    const table = page.getByRole('region', { name: 'Students (first attempts)' });
    await expect(table.getByRole('row').nth(1)).toContainText('Selvi Student');
    await expect(table.getByRole('row').nth(1)).toContainText('5.5 / 8');
    await expect(page.getByRole('figure')).toContainText('Students by percentage scored');
    await expectNoSeriousA11yIssues(page);
  });

  test('RPT-05: the student table downloads as CSV with a BOM', async ({ page }) => {
    const res = await page.request.get(`/t/tests/${T_RELEASED}/report/export`);
    expect(res.status()).toBe(200);
    expect(res.headers()['content-type']).toContain('text/csv');
    expect(res.headers()['content-disposition']).toContain('t-released-unit-test-1-students.csv');
    const body = await res.body();
    expect([...body.subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    const text = body.toString('utf8');
    expect(text).toContain('Rank,Name,Roll no,Score');
    expect(text).toContain('1,Selvi Student,R001,5.5,8,68.8');
  });

  test('item analysis shows each question with its option distribution', async ({ page }) => {
    await page.goto(`/t/tests/${T_RELEASED}/report/items`);
    await expect(page.getByRole('listitem').filter({ hasText: 'Q1' })).toContainText('Correct');
    await expect(page.getByText('✓ key').first()).toBeVisible();
    await expectNoSeriousA11yIssues(page);
  });

  test('RPT-08: an unevaluated test shows counts only and cannot be exported', async ({ page }) => {
    await page.goto(`/t/tests/${T_CLOSED}/report`);
    await expect(
      page.getByText('Scores and statistics appear here once the test is evaluated.'),
    ).toBeVisible();
    await expect(page.getByRole('link', { name: 'Download CSV' })).toHaveCount(0);
    expect((await page.request.get(`/t/tests/${T_CLOSED}/report/export`)).status()).toBe(409);
  });

  test('RPT-06: a test with zero attempts has an empty state', async ({ page }) => {
    await page.goto(`/t/tests/${T_OPEN}/report`);
    await expect(page.getByText('Nobody has submitted this test yet.')).toBeVisible();
  });

  test('the Results hub finds a student and opens their report with the trend', async ({ page }) => {
    await page.goto('/t/results');
    await page.getByRole('textbox', { name: 'Name, roll number or email' }).fill('R001');
    await page.getByRole('button', { name: 'Find' }).click();
    await page.getByRole('link', { name: 'Selvi Student' }).click();
    await expect(page).toHaveURL(`/t/people/${S1}`);
    await expect(page.getByRole('heading', { name: 'Score trend' })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Tests' })).toContainText('T-RELEASED Unit test 1');
    await expectNoSeriousA11yIssues(page);
  });

  test("the batch report shows B1's tests and the topic heatmap", async ({ page }) => {
    await page.goto('/t/batches');
    await page.getByRole('link', { name: /^B1 / }).click();
    await expect(page).toHaveURL(`/t/batches/${B1}`);
    await expect(page.getByRole('region', { name: 'Tests' })).toContainText('T-RELEASED Unit test 1');
    await expect(
      page.getByRole('region', { name: 'Topic heatmap' }).getByRole('rowheader', { name: 'Whole batch' }),
    ).toBeVisible();
    await expectNoSeriousA11yIssues(page);
  });
});

test.describe('teacher2', () => {
  test.use({ storageState: storageStateFor('teacher2') });

  test("RPT-03: another teacher's report is not found", async ({ page }) => {
    await page.goto(`/t/tests/${T_RELEASED}/report`);
    await expectNotFound(page);
    await expect(page.getByRole('region', { name: /score/i })).toHaveCount(0);
    expect((await page.request.get(`/t/tests/${T_RELEASED}/report/export`)).status()).toBe(404);
  });
});

test.describe('admin', () => {
  test.use({ storageState: storageStateFor('admin') });

  test('RPT-06: a batch with no tests has an empty state', async ({ page }, testInfo) => {
    const batch = await insertRow<{ id: string }>('admin', 'batches', {
      name: `E2E empty batch ${testInfo.project.name} ${Date.now()}`,
    });
    await page.goto(`/t/batches/${batch.id}`);
    await expect(page.getByText('No tests have been assigned to this batch yet.')).toBeVisible();
    await expect(page.getByText('Nothing evaluated yet.')).toBeVisible();
  });
});
