import { expect, type Page } from '@playwright/test';

/**
 * A page the person may not see shows the not-found screen and is kept out of search results.
 * Pages stream behind a loading skeleton, so the HTTP status is already 200 by the time the page finds
 * the record missing (DECISIONS D23); the check is therefore on what the person gets, not on the status.
 * Route handlers (exports) do not stream: check those for a real 404.
 */
export async function expectNotFound(page: Page): Promise<void> {
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
  await expect(page.locator('meta[name="robots"][content*="noindex"]').first()).toBeAttached();
}
