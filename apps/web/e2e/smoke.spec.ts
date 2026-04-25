import { test, expect } from '@playwright/test';

test('register, login, leave a review, see it', async ({ page }) => {
  const email = `smoke-${Date.now()}@example.com`;
  const password = 'password1';

  await page.goto('/register');
  await page.getByPlaceholder('name').fill('Smoke');
  await page.getByPlaceholder('email').fill(email);
  await page.getByPlaceholder('password (min 8)').fill(password);
  await page.getByRole('button', { name: /Create account/i }).click();
  await page.waitForURL('**/me');

  await page.goto('/products');
  const firstProduct = page.locator('a').filter({ hasText: /Product/ }).first();
  await firstProduct.click();
  await page.getByRole('link', { name: /Write a review/i }).click();
  await page.locator('select').selectOption('5');
  await page.getByPlaceholder('title').fill('Smoke title');
  await page.getByPlaceholder('body').fill('Smoke body content');
  await page.getByRole('button', { name: /Submit/i }).click();

  await expect(page.getByText('Smoke title')).toBeVisible();
});
