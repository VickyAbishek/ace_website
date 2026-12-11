import { test as setup } from '@playwright/test';
import { USERS, signIn, storageStateFor, type SeededRole } from './support/users';

for (const role of Object.keys(USERS) as SeededRole[]) {
  setup(`sign in as ${role}`, async ({ page }) => {
    await signIn(page, USERS[role]);
    await page.context().storageState({ path: storageStateFor(role) });
  });
}
