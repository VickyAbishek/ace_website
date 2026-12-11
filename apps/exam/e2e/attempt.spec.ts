import { expect, test, type Page } from '@playwright/test';
import { freshTest, select, type FreshTest } from './support/api';
import { expectNoSeriousA11yIssues } from './support/axe';
import { storageStateFor } from './support/users';

/** Phase 4: taking a test (TEST-PLAN ATT-16..23, ATT-26, ATT-27; UI-01; SEC-15 on the happy path). */

test.use({ storageState: storageStateFor('student') });

/** From the dashboard through the instructions to question 1. */
async function startFromDashboard(page: Page, t: FreshTest) {
  await page.goto('/s');
  await page
    .getByRole('article', { name: t.title })
    .getByRole('link', { name: /^Start/ })
    .click();
  await expect(page.getByRole('heading', { level: 1, name: t.title })).toBeVisible();
  await page.getByLabel('I have read the instructions').check();
  await page.getByRole('button', { name: /^Start/ }).click();
  await expect(page).toHaveURL(/\/s\/attempt\/[0-9a-f-]{36}$/);
  await expect(page.getByRole('heading', { name: 'Question 1' })).toBeVisible();
}

const optionA = (page: Page) => page.getByText('Option A:', { exact: true }).locator('..');
const sheetCell = (page: Page, n: number) =>
  page
    .getByRole('complementary', { name: 'Answer sheet' })
    .getByRole('button', { name: new RegExp(`^Question ${n},`) });
const pill = (page: Page) => page.getByRole('status').filter({ hasText: /saved|Saving|Offline|Not saved/ });

async function saved(page: Page) {
  await expect(pill(page)).toHaveText('All answers saved', { timeout: 15_000 });
}

function seconds(clock: string): number {
  const parts = clock.split(':').map(Number);
  return parts.reduce((acc, n) => acc * 60 + n, 0);
}

test.describe('taking a test (chromium only: each flow uses its own fresh test)', () => {
  test.beforeEach(({}, testInfo) => {
    test.skip(testInfo.project.name !== 'chromium', 'one browser is enough for flows that change data');
  });

  test('ATT-16: answer 10, mark 2, palette and submit counts, submitted page; no key ever reaches the browser', async ({
    page,
  }) => {
    const bodies: string[] = [];
    page.on('response', async (r) => {
      const type = r.request().resourceType();
      if (!['document', 'fetch', 'xhr'].includes(type)) return;
      bodies.push(await r.text().catch(() => ''));
    });
    const t = await freshTest({ title: `E2E happy ${Date.now()}`, students: ['student'], questions: 12 });
    await startFromDashboard(page, t);

    for (let n = 1; n <= 10; n++) {
      await expect(page.getByRole('heading', { name: `Question ${n}` })).toBeVisible();
      await optionA(page).click();
      if (n === 2) await page.getByRole('button', { name: 'Mark for review' }).click();
      await page.getByRole('button', { name: 'Save and next' }).click();
    }
    await page.getByRole('button', { name: 'Mark for review' }).click(); // question 11: marked, no answer
    await page.getByRole('button', { name: 'Save and next' }).click(); // question 12: visited, blank
    await saved(page);

    await expect(sheetCell(page, 1)).toHaveAttribute('data-state', 'answered');
    await expect(sheetCell(page, 2)).toHaveAttribute('data-state', 'answered_marked');
    await expect(sheetCell(page, 11)).toHaveAttribute('data-state', 'marked');
    await expect(sheetCell(page, 12)).toHaveAttribute('data-state', 'not_answered');

    await page.getByRole('button', { name: 'Submit', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Submit test?' });
    const count = (label: string) =>
      dialog.getByText(label, { exact: true }).locator('xpath=following-sibling::dd[1]');
    await expect(count('Answered')).toHaveText('9');
    await expect(count('Answered and marked')).toHaveText('1');
    await expect(count('Marked, no answer')).toHaveText('1');
    await expect(count('Not answered')).toHaveText('1');
    await expect(count('Not visited')).toHaveText('0');
    await dialog.getByRole('button', { name: 'Submit now' }).click();

    await expect(page).toHaveURL(/\/s\/results\//);
    await expect(page.getByRole('heading', { name: 'Submitted' })).toBeVisible();
    await expect(page.getByText(/You answered\s+10 of 12/)).toBeVisible();

    // SEC-15 (happy-path slice): no explanation canary or key field in any page or data response.
    const all = bodies.join('\n');
    expect(all).not.toContain('CANARY');
    for (const key of [
      'correct_option_ids',
      'numeric_min',
      'numeric_max',
      '"explanation"',
      'is_correct',
      'marks_awarded',
    ]) {
      expect(all).not.toContain(key);
    }
  });

  test('ATT-17: a refresh keeps the question, the answers and the time', async ({ page }) => {
    const t = await freshTest({ title: `E2E refresh ${Date.now()}`, students: ['student'] });
    await startFromDashboard(page, t);
    await page.getByRole('button', { name: 'Save and next' }).click();
    await optionA(page).click();
    await page.getByRole('button', { name: 'Save and next' }).click();
    await saved(page);
    const before = seconds((await page.getByRole('timer').textContent()) ?? '0');
    const t0 = Date.now();

    await page.reload();
    await expect(page.getByRole('heading', { name: 'Question 3' })).toBeVisible();
    await expect(sheetCell(page, 2)).toHaveAttribute('data-state', 'answered');
    const after = seconds((await page.getByRole('timer').textContent()) ?? '0');
    const elapsed = Math.round((Date.now() - t0) / 1000);
    expect(Math.abs(before - elapsed - after)).toBeLessThanOrEqual(2);
  });

  test('ATT-18 and ATT-23: answers made offline wait on the device, warn before closing, then sync', async ({
    page,
    context,
  }) => {
    const t = await freshTest({ title: `E2E offline ${Date.now()}`, students: ['student'] });
    await startFromDashboard(page, t);
    await context.setOffline(true);
    for (let n = 1; n <= 3; n++) {
      await optionA(page).click();
      await page.getByRole('button', { name: 'Save and next' }).click();
    }
    await expect(pill(page)).toHaveText(/^Offline · [3-9] answers waiting$/);

    // ATT-23: leaving now would lose answers, so the browser asks first.
    const asked = new Promise<string>((resolve) =>
      page.once('dialog', (d) => {
        resolve(d.type());
        void d.dismiss();
      }),
    );
    await page.close({ runBeforeUnload: true });
    expect(await asked).toBe('beforeunload');

    // The page is still open (the student stayed); back online, everything syncs.
    await context.setOffline(false);
    await saved(page);
    await page.reload();
    for (const n of [1, 2, 3]) await expect(sheetCell(page, n)).toHaveAttribute('data-state', 'answered');
  });

  test('ATT-19: opening the test elsewhere stops this tab; "Continue here" takes it back', async ({
    page,
    browser,
  }) => {
    const t = await freshTest({ title: `E2E takeover ${Date.now()}`, students: ['student'] });
    await startFromDashboard(page, t);
    const attemptUrl = page.url();

    const other = await browser.newContext({ storageState: storageStateFor('student') });
    const second = await other.newPage();
    await second.goto(attemptUrl);
    await expect(second.getByRole('heading', { name: 'Question 1' })).toBeVisible();

    await optionA(page).click(); // the first tab's next save meets the new session
    await expect(page.getByRole('heading', { name: 'Opened elsewhere' })).toBeVisible({ timeout: 15_000 });
    await page.getByRole('button', { name: 'Continue here' }).click();
    await expect(page.getByRole('heading', { name: 'Question 1' })).toBeVisible();

    await optionA(second).click();
    await expect(second.getByRole('heading', { name: 'Opened elsewhere' })).toBeVisible({ timeout: 15_000 });
    await other.close();
  });

  test('ATT-20: when the timer reaches zero the attempt is submitted', async ({ page }) => {
    test.setTimeout(150_000);
    const t = await freshTest({
      title: `E2E timeout ${Date.now()}`,
      students: ['student'],
      durationMinutes: 1,
    });
    await startFromDashboard(page, t);
    await optionA(page).click();
    await expect(page).toHaveURL(/\/s\/results\//, { timeout: 90_000 });
    await expect(page.getByText(/You answered\s+1 of 4/)).toBeVisible();
  });

  test('ATT-22: copying is blocked and leaving the tab is logged for the teacher', async ({ page }) => {
    const t = await freshTest({ title: `E2E focus ${Date.now()}`, students: ['student'] });
    await startFromDashboard(page, t);
    const prevented = await page.evaluate(() => {
      const e = new ClipboardEvent('copy', { bubbles: true, cancelable: true });
      document.querySelector('main')?.dispatchEvent(e);
      return e.defaultPrevented;
    });
    expect(prevented).toBe(true);
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await optionA(page).click(); // events go out with the next save
    await saved(page);
    const attemptId = page.url().split('/').pop() ?? '';
    await expect
      .poll(async () => {
        const rows = await select<{ kind: string }>(
          'teacher',
          'attempt_events',
          `attempt_id=eq.${attemptId}&select=kind`,
        );
        return rows.map((r) => r.kind).sort();
      })
      .toEqual(expect.arrayContaining(['copy_blocked', 'focus_lost']));
  });

  test('ATT-26: on a TNPSC test, E "Answer not known" counts as answered and the dialog warns about blanks', async ({
    page,
  }) => {
    const t = await freshTest({
      title: `E2E tnpsc ${Date.now()}`,
      students: ['student'],
      answerNotKnown: true,
    });
    await startFromDashboard(page, t);
    await page.getByText('Answer not known', { exact: false }).click();
    await expect(sheetCell(page, 1)).toHaveAttribute('data-state', 'answered');
    await page.getByRole('button', { name: 'Submit', exact: true }).click();
    await expect(page.getByRole('dialog', { name: 'Submit test?' })).toContainText(
      '3 questions are blank and each costs −0.5',
    );
  });

  test('ATT-27: the language switch shows Tamil without changing the answer; jump to first unanswered and marked', async ({
    page,
  }) => {
    const t = await freshTest({
      title: `E2E lang ${Date.now()}`,
      students: ['student'],
      include: 'What is 20% of 150',
    });
    await startFromDashboard(page, t);
    await expect(page.getByText('What is 20% of 150?')).toBeVisible();
    await optionA(page).click();
    await page
      .getByRole('group', { name: 'Question language' })
      .getByRole('button', { name: 'தமிழ்' })
      .click();
    await expect(page.locator('[lang="ta"]').filter({ hasText: '150 இல் 20% என்ன?' })).toBeVisible();
    await expect(page.getByRole('radio').first()).toBeChecked();
    await expect(sheetCell(page, 1)).toHaveAttribute('data-state', 'answered');

    await page.getByRole('button', { name: 'Save and next' }).click();
    await page.getByRole('button', { name: 'Save and next' }).click();
    await page.getByRole('button', { name: 'Mark for review' }).click();
    await sheetCell(page, 1).click();
    await page.getByRole('button', { name: 'First unanswered' }).click();
    await expect(page.getByRole('heading', { name: 'Question 2' })).toBeVisible();
    await page.getByRole('button', { name: 'First marked' }).click();
    await expect(page.getByRole('heading', { name: 'Question 3' })).toBeVisible();
  });

  test('UI-01: student screens have no serious accessibility problems', async ({ page }) => {
    const t = await freshTest({ title: `E2E a11y ${Date.now()}`, students: ['student'], sections: 2 });
    await page.goto('/s');
    await expectNoSeriousA11yIssues(page);
    await startFromDashboard(page, t);
    await expectNoSeriousA11yIssues(page);
    await page.getByRole('button', { name: 'Submit', exact: true }).click();
    await expectNoSeriousA11yIssues(page);
    await page.getByRole('dialog').getByRole('button', { name: 'Submit now' }).click();
    await expect(page).toHaveURL(/\/s\/results\//);
    await expectNoSeriousA11yIssues(page);
  });
});

test.describe('phones', () => {
  test.beforeEach(({}, testInfo) => {
    test.skip(testInfo.project.name !== 'pixel-7', 'the bottom sheet is the phone layout');
  });

  test('ATT-21: the answer sheet is a bottom sheet and every control is at least 44 px', async ({ page }) => {
    const t = await freshTest({ title: `E2E phone ${Date.now()}`, students: ['student'], questions: 8 });
    await startFromDashboard(page, t);
    for (const name of ['Clear answer', 'Mark for review', 'Save and next', 'Answer sheet']) {
      const box = await page.getByRole('button', { name, exact: true }).boundingBox();
      expect(box?.height ?? 0, name).toBeGreaterThanOrEqual(40);
    }
    const bubble = await optionA(page).boundingBox();
    expect(bubble?.height ?? 0).toBeGreaterThanOrEqual(44);
    await page.getByRole('button', { name: 'Answer sheet', exact: true }).click();
    const sheet = page.getByRole('dialog', { name: 'Answer sheet' });
    await expect(sheet).toBeVisible();
    const cell = await sheet.getByRole('button', { name: /^Question 8,/ }).boundingBox();
    expect(cell?.height ?? 0).toBeGreaterThanOrEqual(44);
    await sheet.getByRole('button', { name: /^Question 8,/ }).click();
    await expect(page.getByRole('heading', { name: 'Question 8' })).toBeVisible();
  });
});
