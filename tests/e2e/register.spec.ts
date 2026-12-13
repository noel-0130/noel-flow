import { expect, test } from '@playwright/test';

const password = 'Password123!';
const email = `e2e-register-${Date.now()}@example.com`;

test('create account from the login page and reject a duplicate email', async ({
  page,
}) => {
  await page.goto('/login');
  await page.getByRole('link', { name: 'Create one' }).click();

  await expect(page).toHaveURL(/\/register$/);
  await expect(
    page.getByRole('heading', { name: 'Create your account' }),
  ).toBeVisible();

  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Create account' }).click();

  // Successful registration signs the user in and lands on the workspace list.
  await expect(page).toHaveURL(/\/workspaces$/);
  await expect(page.getByText(email)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible();

  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/login$/);

  // Registering the same email again surfaces the API conflict message.
  await page.goto('/register');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Create account' }).click();

  await expect(page.getByText('Email is already registered')).toBeVisible();
  await expect(page).toHaveURL(/\/register$/);
});
