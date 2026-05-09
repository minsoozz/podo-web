import { expect, test } from '@playwright/test';

const webBaseURL = process.env.E2E_WEB_BASE_URL ?? 'http://127.0.0.1:19006';

const publicRoutes = [
  '/home',
  '/explore',
  '/calendar',
  '/more',
  '/support',
  '/auth/login',
];

test.describe('desktop and mobile viewport smoke checks', () => {
  for (const route of publicRoutes) {
    test(`${route} has no horizontal overflow or console errors`, async ({ page }) => {
      const consoleErrors: string[] = [];
      page.on('console', (message) => {
        if (message.type() === 'error') {
          consoleErrors.push(message.text());
        }
      });

      await page.goto(`${webBaseURL}${route}`);
      await expect(page.locator('body')).toBeVisible({ timeout: 10_000 });

      const viewport = await page.evaluate(() => ({
        bodyScrollWidth: document.body.scrollWidth,
        documentScrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));

      expect(viewport.bodyScrollWidth).toBeLessThanOrEqual(viewport.innerWidth + 1);
      expect(viewport.documentScrollWidth).toBeLessThanOrEqual(viewport.innerWidth + 1);
      expect(consoleErrors).toEqual([]);
    });
  }
});
