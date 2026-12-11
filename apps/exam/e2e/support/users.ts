import { expect, type Browser, type Page } from '@playwright/test';

/** Seeded logins (supabase/seed.sql). The password works only with the local/CI email provider. */
export const PASSWORD = 'local-e2e-password';
export const USERS = {
  admin: 'admin.a@example.com',
  teacher: 'teacher.t1@example.com',
  teacher2: 'teacher.t2@example.com',
  student: 'student.s1@example.com',
  pending: 'pending.p1@example.com',
  disabled: 'disabled.d1@example.com',
} as const;
export type SeededRole = keyof typeof USERS;

export const storageStateFor = (role: SeededRole) => `e2e/.auth/${role}.json`;

/** Sign in through the test form on /login, as a person would. */
export async function signIn(page: Page, email: string, password = PASSWORD) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in with password' }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

/**
 * A brand-new person who signs up and is therefore pending, so flows that change someone's status never
 * touch the shared seeded users. Uses the public signup endpoint, exactly like a stranger would.
 */
export async function newPendingPerson(name: string): Promise<{ email: string }> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error('Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY');
  const email = `e2e.${Date.now()}.${Math.random().toString(36).slice(2, 8)}@example.com`;
  const res = await fetch(`${url}/auth/v1/signup`, {
    method: 'POST',
    headers: { apikey: key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: PASSWORD, data: { full_name: name } }),
  });
  if (!res.ok) throw new Error(`signup failed: ${res.status} ${await res.text()}`);
  return { email };
}

export async function pageAs(browser: Browser, role: SeededRole): Promise<Page> {
  const context = await browser.newContext({ storageState: storageStateFor(role) });
  return context.newPage();
}
