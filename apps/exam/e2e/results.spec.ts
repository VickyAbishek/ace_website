import { expect, test, type Page } from '@playwright/test';
import { freshTest, rpc, writeAttempt } from './support/api';
import { expectNoSeriousA11yIssues } from './support/axe';
import { expectNotFound } from './support/not-found';
import { pageAs, storageStateFor } from './support/users';

/** Phase 5: evaluation, release and results (TEST-PLAN EVL-16, EVL-19, REL-07, SEC-15, UI-01). */

const T_CLOSED = '00000000-0000-4000-e000-0000000000e7';
const T_EVALUATED = '00000000-0000-4000-e000-0000000000e8';
const T_RELEASED = '00000000-0000-4000-e000-0000000000e9';
const s1Attempt = (test: string) => `00000000-0000-4000-f000-${test.slice(-12)}`;
const s2Attempt = (test: string) => `00000000-0000-4000-f001-${test.slice(-12)}`;

test.describe('staff', () => {
  test.use({ storageState: storageStateFor('teacher') });

  test('EVL-19: the dashboard queue lists the closed test to evaluate and the evaluated one to release', async ({
    page,
  }) => {
    await page.goto('/t');
    const queue = page.getByRole('region', { name: /Needs your action/ });
    await expect(
      queue
        .getByRole('listitem')
        .filter({ hasText: 'T-CLOSED Weekly mock 0' })
        .getByRole('link', { name: 'Evaluate' }),
    ).toBeVisible();
    await expect(
      queue
        .getByRole('listitem')
        .filter({ hasText: 'T-EVALUATED Unit test 2' })
        .getByRole('link', { name: 'Review and release' }),
    ).toBeVisible();
    await expect(queue).not.toContainText('T-RELEASED');
    await expectNoSeriousA11yIssues(page);
  });

  test('the Results hub filters by phase', async ({ page }) => {
    await page.goto('/t/results?phase=awaiting');
    await expect(page.getByRole('link', { name: 'T-CLOSED Weekly mock 0' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'T-RELEASED Unit test 1' })).toHaveCount(0);
    await page.goto('/t/results?phase=released');
    await expect(page.getByRole('link', { name: 'T-RELEASED Unit test 1' })).toBeVisible();
    await expectNoSeriousA11yIssues(page);
  });

  test('the evaluation screen of a seeded test passes axe', async ({ page }) => {
    await page.goto(`/t/tests/${T_EVALUATED}/evaluate`);
    await expect(page.getByRole('heading', { level: 1, name: 'Evaluation' })).toBeVisible();
    await expect(page.getByText('Check key?').first()).toBeVisible();
    await expectNoSeriousA11yIssues(page);
  });
});

test.describe('EVL-16 (chromium only: builds its own test)', () => {
  test.use({ storageState: storageStateFor('teacher') });
  test.beforeEach(({}, testInfo) => {
    test.skip(testInfo.project.name !== 'chromium', 'one browser is enough for flows that change data');
  });

  test('blocked during the window; evaluate, fix a key, re-evaluate, release; the student sees the new score', async ({
    page,
    browser,
  }) => {
    test.setTimeout(90_000);
    const t = await freshTest({
      title: `E2E evaluate ${Date.now()}`,
      students: ['student'],
      questions: 4,
      durationMinutes: 1,
      closesInSeconds: 20,
    });
    // The student answers every question right (the owner can read the key), so the scores are exact.
    const ev = await rpc<{ items: { id: string; key: { correct_option_ids: string[] } }[] }>(
      'teacher',
      'get_evaluation',
      { p_test_id: t.id },
    );
    const keyOf = new Map(ev.items.map((i) => [i.id, i.key.correct_option_ids[0] ?? null]));
    await writeAttempt('student', t.id, (item) => keyOf.get(item.id) ?? null);

    await page.goto(`/t/tests/${t.id}/evaluate`);
    await expect(page.getByRole('button', { name: 'Start evaluation' })).toBeDisabled();
    await expect(page.getByText(/Opens for evaluation after/)).toBeVisible();

    // Wait for the window to close, then evaluate.
    await expect(async () => {
      await page.reload();
      await expect(page.getByRole('button', { name: 'Start evaluation' })).toBeEnabled({ timeout: 1000 });
    }).toPass({ timeout: 40_000, intervals: [2000] });
    await page.getByRole('button', { name: 'Start evaluation' }).click();
    await page
      .getByRole('dialog', { name: 'Start evaluation?' })
      .getByRole('button', { name: 'Start evaluation' })
      .click();
    await expect(page.getByText('Evaluated. Check the flagged questions')).toBeVisible();
    await expect(page.getByRole('region', { name: /Scores of 1 student/ })).toContainText(/4\s*\/\s*4/);

    // Change question 1's key to an option the student did not choose; the test now needs re-evaluation.
    await page.getByRole('row').filter({ hasText: /^1/ }).getByRole('button', { name: 'Fix key' }).click();
    const key = page.getByRole('dialog', { name: 'Question 1: correct answer' });
    await key.getByRole('radio', { checked: false }).first().check();
    await key.getByLabel('Reason (kept in the audit log)').fill('Key typo found after the test');
    await key.getByRole('button', { name: 'Save key' }).click();
    await expect(page.getByText('Key corrected')).toBeVisible();
    await expect(page.getByText(/changed after the last evaluation/)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Release results to students' })).toBeDisabled();

    await page.getByRole('button', { name: 'Re-evaluate' }).click();
    await page
      .getByRole('dialog', { name: 'Evaluate again?' })
      .getByRole('button', { name: 'Re-evaluate' })
      .click();
    await expect(page.getByText('(run 2)')).toBeVisible();

    await page.getByRole('button', { name: 'Release results to students' }).click();
    await page
      .getByRole('dialog', { name: 'Release results?' })
      .getByRole('button', { name: 'Release results to students' })
      .click();
    await expect(page.getByText('Results released.')).toBeVisible();
    await expect(page.getByRole('listitem').filter({ hasText: 'Released' })).toHaveAttribute(
      'aria-current',
      'step',
    );

    // The student now sees the re-evaluated score: three right, one wrong.
    const student = await pageAs(browser, 'student');
    await student.goto('/s');
    const row = student.getByRole('row').filter({ hasText: t.title });
    await expect(row.getByRole('link')).not.toHaveText('Awaiting results');
    await row.getByRole('link').click();
    await expect(student.getByRole('heading', { name: 'Your score' })).toBeVisible();
    await expect(student.getByText('3 correct, 1 wrong, 0 not answered')).toBeVisible();
    await student.close();
  });
});

test.describe('student', () => {
  test.use({ storageState: storageStateFor('student') });

  test('REL-07: a released result shows rank, sections and the review; another student’s is not found', async ({
    page,
  }) => {
    await page.goto(`/s/results/${s1Attempt(T_RELEASED)}`);
    await expect(page.getByRole('heading', { name: 'Your score' })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Your score' })).toContainText(/5\.5\s*\/\s*8/);
    await expect(page.getByText('1st')).toBeVisible();
    await expect(page.getByRole('region', { name: 'By section' })).toContainText('Arithmetic');
    const review = page.getByRole('region', { name: 'Answers and explanations' });
    await expect(review.getByText('Correct answer').first()).toBeVisible();
    await expect(review.getByText('Your answer').first()).toBeVisible();
    await expectNoSeriousA11yIssues(page);

    await page.goto(`/s/results/${s2Attempt(T_RELEASED)}`);
    await expectNotFound(page);
    await expect(page.getByRole('region', { name: 'Your score' })).toHaveCount(0);
  });

  test('SEC-15: keys and explanations reach the browser only for the released test', async ({ page }) => {
    const bodies: string[] = [];
    const collect = (p: Page) =>
      p.on('response', async (r) => {
        if (!['document', 'fetch', 'xhr'].includes(r.request().resourceType())) return;
        bodies.push(await r.text().catch(() => ''));
      });
    collect(page);
    await page.goto('/s');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    for (const id of [T_CLOSED, T_EVALUATED]) {
      await page.goto(`/s/results/${s1Attempt(id)}`);
      await expect(page.getByText(/Your score and the answers appear here/)).toBeVisible();
    }
    const hidden = bodies.join('\n');
    expect(hidden).not.toContain('CANARY');
    for (const key of ['correct_option_ids', 'numeric_min', '"explanation"', 'is_correct', 'marks_awarded']) {
      expect(hidden).not.toContain(key);
    }

    // Positive control: the released test's explanations do arrive, so the check above can fail.
    bodies.length = 0;
    await page.goto(`/s/results/${s1Attempt(T_RELEASED)}`);
    await expect(page.getByRole('region', { name: 'Answers and explanations' })).toBeVisible();
    expect(bodies.join('\n')).toContain('CANARY-EXPL-RES');
  });
});
