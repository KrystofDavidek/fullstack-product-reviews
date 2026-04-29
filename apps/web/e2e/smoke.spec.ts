import { test, expect } from '@playwright/test';

test('register, login, leave a review, see it', async ({ page }) => {
  const email = `smoke-${Date.now()}@example.com`;
  const password = 'password1';

  await page.goto('/register');
  await page.getByLabel('Name').fill('Smoke');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: /Create account/i }).click();
  await page.waitForURL('**/me');

  await page.goto('/products');
  await page.locator('a[href^="/products/product-"]').first().click();
  await page.getByRole('link', { name: /Write (a|the first) review/i }).click();
  await page.getByRole('radio', { name: '5 stars' }).click();
  await page.getByLabel('Title').fill('Smoke title');
  await page.getByLabel('Your review').fill('Smoke body content');
  await page.getByRole('button', { name: /Submit review/i }).click();

  await expect(page.getByRole('heading', { name: 'Smoke title' }).first()).toBeVisible();
});
