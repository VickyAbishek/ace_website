import { readFileSync, writeFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { expectNoSeriousA11yIssues } from './support/axe';
import { pageAs, storageStateFor } from './support/users';

/** Phase 2: question bank and import (TEST-PLAN QB-10, QB-12, IMP-07, UI-01). */

test.use({ storageState: storageStateFor('teacher') });

const fixture = (name: string) => `e2e/fixtures/${name}`;

test('UI-01: question bank screens have no serious accessibility problems', async ({ page }) => {
  for (const path of ['/t/questions', '/t/questions/new', '/t/questions/import']) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expectNoSeriousA11yIssues(page);
  }
});

test('QB-10: Tamil text uses the Tamil font and its glyphs are available (no tofu)', async ({ page }) => {
  await page.goto('/t/questions?q=20%25');
  await page.getByRole('link', { name: 'Edit Q-1', exact: true }).click();
  await page.getByRole('group', { name: 'Preview language' }).getByRole('button', { name: /Tamil/ }).click();
  const tamil = page.locator('[lang="ta"]').filter({ hasText: '150 இல் 20% என்ன?' }).first();
  await expect(tamil).toBeVisible();
  const font = await tamil.evaluate(async (el) => {
    await document.fonts.ready;
    return {
      family: getComputedStyle(el).fontFamily,
      loaded: document.fonts.check('16px "Noto Sans Tamil Variable"', 'இ'),
    };
  });
  expect(font.family).toContain('Noto Sans Tamil');
  expect(font.loaded).toBe(true);
});

test.describe('data changes (chromium only)', () => {
  test.beforeEach(({}, testInfo) => {
    test.skip(testInfo.project.name !== 'chromium', 'one browser is enough for flows that change data');
  });

  async function newQuestion(
    page: Page,
    type: 'One correct answer' | 'More than one correct answer' | 'Number answer',
    stem: string,
  ) {
    await page.goto('/t/questions/new');
    // One correct answer is the default; the other types sit behind "Other answer types".
    if (type !== 'One correct answer') {
      await page.getByRole('button', { name: 'Other answer types' }).click();
      await page.getByRole('radio', { name: type }).click();
    }
    await page.getByLabel('Question', { exact: true }).fill(stem);
    await page.getByLabel('Subject', { exact: true }).selectOption({ label: 'Maths' });
  }

  test('QB-12: create each type with maths and an image, search, filter, edit, duplicate as t2, archive', async ({
    page,
    browser,
  }) => {
    const run = Date.now();
    const single = `E2E single ${run}: if $x^2 = 9$, x is`;

    // Single correct, with maths and an uploaded image.
    await newQuestion(page, 'One correct answer', single);
    const chooser = page.waitForEvent('filechooser');
    await page
      .getByRole('toolbar', { name: 'Question: formatting' })
      .getByRole('button', { name: 'Image' })
      .click();
    await (await chooser).setFiles(fixture('diagram.png'));
    await expect(page.getByLabel('Question', { exact: true })).toHaveValue(
      /!\[image\]\(media:[0-9a-f-]{36}\.png\)/,
    );
    for (const [i, text] of ['2', '3', '4', '9'].entries())
      await page.getByLabel(`Option ${'ABCD'[i]}`, { exact: true }).fill(text);
    await page.getByRole('radio', { name: 'Option B is correct' }).click();
    await expect(page.locator('section[aria-labelledby="preview-h"] .katex').first()).toBeVisible();
    await expect(page.locator('section[aria-labelledby="preview-h"] img')).toBeVisible();
    await page.getByRole('button', { name: 'Save question' }).click();
    await expect(page.getByText(/Question saved as Q-\d+/)).toBeVisible();
    const editUrl = page.url().split('?')[0]!;

    // Multiple correct.
    await newQuestion(page, 'More than one correct answer', `E2E multiple ${run}: primes`);
    for (const [i, text] of ['2', '3', '4', '9'].entries())
      await page.getByLabel(`Option ${'ABCD'[i]}`, { exact: true }).fill(text);
    await page.getByRole('checkbox', { name: 'Option B is correct' }).click();
    await page.getByRole('button', { name: 'Save question' }).click();
    await expect(page.getByText(/Question saved as Q-\d+/)).toBeVisible();

    // Numeric, with a decimal comma first (refused with a clear message), then a dot.
    await newQuestion(page, 'Number answer', `E2E numeric ${run}: $\\sqrt{2}$ to two places`);
    await page.getByLabel('From').fill('1,41');
    await page.getByRole('button', { name: 'Save question' }).click();
    await expect(page.getByText('Use a dot for decimals, for example 0.5.').first()).toBeVisible();
    await page.getByLabel('From').fill('1.41');
    await page.getByLabel('to', { exact: true }).fill('1.42');
    await page.getByRole('button', { name: 'Save question' }).click();
    await expect(page.getByText(/Question saved as Q-\d+/)).toBeVisible();

    // Search and filter.
    await page.goto(`/t/questions?q=${encodeURIComponent(`E2E multiple ${run}`)}`);
    await expect(page.getByRole('row')).toHaveCount(2); // header + one
    await page.goto(`/t/questions?q=${encodeURIComponent(`E2E`)}&type=numeric&owner=me`);
    await expect(page.getByRole('cell', { name: new RegExp(`E2E numeric ${run}`) })).toBeVisible();
    await expect(page.getByRole('cell', { name: new RegExp(`E2E single ${run}`) })).toHaveCount(0);

    // Edit (an unused question keeps version 1).
    await page.goto(editUrl);
    await page.getByLabel('Option D', { exact: true }).fill('-3');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByText('Saved.', { exact: true })).toBeVisible();

    // t2 sees it read-only and duplicates it.
    const t2 = await pageAs(browser, 'teacher2');
    await t2.goto(editUrl);
    await expect(t2.getByText('This question belongs to another teacher.')).toBeVisible();
    await expect(t2.getByRole('button', { name: /^Save/ })).toHaveCount(0);
    await t2.getByRole('button', { name: 'Duplicate' }).click();
    await expect(t2.getByText(/This is your copy/)).toBeVisible();
    await expect(t2.getByLabel('Option D', { exact: true })).toHaveValue('-3');
    await t2.context().close();

    // Archive: gone from the bank, listed under Archived.
    await page.goto(editUrl);
    await page.getByRole('button', { name: 'Archive' }).click();
    await expect(page.getByText(/This question is archived/)).toBeVisible();
    await page.goto(`/t/questions?q=${encodeURIComponent(`E2E single ${run}`)}&owner=me`);
    await expect(page.getByText('No questions match these filters.', { exact: false })).toBeVisible();
    await page.goto(`/t/questions?view=archived&q=${encodeURIComponent(`E2E single ${run}`)}`);
    await expect(page.getByRole('cell', { name: new RegExp(`E2E single ${run}`) })).toBeVisible();
  });

  test('IMP-07: templates download; a file with a bad row is fixed and imported', async ({
    page,
  }, testInfo) => {
    // Fresh question text per run, so a second local run is not all duplicates.
    const run = Date.now();
    const copy = (name: string) => {
      const path = testInfo.outputPath(name);
      writeFileSync(path, readFileSync(fixture(name), 'utf8').replace(/\?,/g, ` (${run})?,`));
      return path;
    };
    const bad = copy('questions-legacy.csv');
    const fixed = copy('questions-legacy-fixed.csv');

    await page.goto('/t/questions/import');
    const csv = page.waitForEvent('download');
    await page.getByRole('button', { name: 'CSV template' }).click();
    expect((await csv).suggestedFilename()).toBe('ace-questions-template.csv');
    const xlsx = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Excel template' }).click();
    expect((await xlsx).suggestedFilename()).toBe('ace-questions-template.xlsx');

    await page.getByLabel('Choose a file').setInputFiles(bad);
    await expect(page.getByText('old 2025 format recognised')).toBeVisible();
    await expect(page.getByText('1 error', { exact: true })).toBeVisible();
    await expect(page.getByText('This question has one correct answer: put a single letter in "correct", for example B.')).toBeVisible();
    await expect(page.getByRole('button', { name: /^Import \d+ questions?$/ })).toBeDisabled();

    await page.getByLabel('Upload fixed file').setInputFiles(fixed);
    await expect(page.getByText('Every row can be imported.')).toBeVisible();
    const button = page.getByRole('button', { name: /^Import \d+ questions?$/ });
    const n = Number((await button.textContent())!.match(/\d+/)![0]);
    expect(n).toBeGreaterThan(0);
    await button.click();
    await expect(page.getByRole('heading', { name: new RegExp(`Imported ${n} question`) })).toBeVisible();

    // The same file again: every row is now a possible duplicate, skipped by default.
    await page.getByRole('button', { name: 'Import another file' }).click();
    await page.getByLabel('Choose a file').setInputFiles(fixed);
    await expect(page.getByText(/possible duplicates?$/).first()).toBeVisible();
    await expect(page.getByText(/Looks like Q-\d+/).first()).toBeVisible();
  });
  test('IMP-08: a misspelt subject, topic and category are each fixed once for every row', async ({
    page,
  }, testInfo) => {
    const run = Date.now();
    const path = testInfo.outputPath('typos.csv');
    const header = 'categories,subject,topic,question,option_a,option_b,option_c,option_d,correct';
    const lines = [1, 2, 3].map(
      (i) => `TNPSC Grp 4,Mths,Percentges,E2E typo ${run} #${i}: 10% of ${i * 100}?,${i * 10},${i},${i * 5},0,A`,
    );
    writeFileSync(path, [header, ...lines].join('\n'));

    await page.goto('/t/questions/import');
    // A file chosen before the page is interactive is lost; a working download shows it is ready.
    const template = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Excel template' }).click();
    await template;
    await page.getByLabel('Choose a file').setInputFiles(path);
    const fixes = page.getByRole('region', { name: /names? we don.t recognise/ });
    await expect(fixes).toBeVisible();
    // A teacher matches names but cannot create subjects or topics.
    await expect(fixes.getByRole('button', { name: /^Create/ })).toHaveCount(0);

    await fixes.getByRole('button', { name: 'Use “Maths”' }).click();
    // With the subject known, its misspelt topic shows up, already matched to its closest name.
    await fixes.getByRole('button', { name: 'Use “Percentages”' }).click();
    await fixes.getByRole('button', { name: 'Use “TNPSC Group 4”' }).click();
    await expect(fixes).toBeHidden();
    await expect(page.getByText('Every row can be imported.')).toBeVisible();
    await page.getByRole('button', { name: 'Import 3 questions' }).click();
    await expect(page.getByRole('heading', { name: 'Imported 3 questions' })).toBeVisible();
  });
});
