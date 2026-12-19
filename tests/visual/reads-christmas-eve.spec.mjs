import { test, expect } from '@playwright/test';

const books = [
  { slug: 'panda-cake-and-the-christmas-cookie-mix-up', pages: 10, answers: [2, 5, 6, 3, 5, 5, 3, 2, 3, 2] },
  { slug: 'the-little-lantern-that-stayed-awake', pages: 14 },
];

for (const { slug, pages, answers } of books) {
  for (const width of [320, 1280]) {
    test(slug + ' at ' + width, async ({ page }, info) => {
      await page.setViewportSize({ width, height: width === 320 ? 568 : 850 });
      await page.goto('/read/events/christmas/');
      await page.locator('a[href$="' + slug + '/"]').first().click();
      await expect(page.locator('.story-page-card')).toHaveCount(pages);
      await expect(page.locator('.math-question')).toHaveCount(answers?.length ?? 0);
      await expect(page.locator('.story-title-section img[src="./pages/cover.jpg"]')).toBeVisible();
      await page.screenshot({ path: info.outputPath('cover.png') });
      await page.locator('.read-mode-btn').click();
      for (let i = 1; i <= pages; i++) {
        const card = page.locator('#page-' + i);
        await expect(card).toHaveClass(/is-current/);
        await expect.poll(() => card.locator('img').evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
        if (i === 1 || i === pages) await page.screenshot({ path: info.outputPath(i + '.png') });
        if (answers) {
          if (i === 1) {
            await card.getByRole('button', { name: '1', exact: true }).click();
            await expect(card.locator('.math-feedback')).toContainText('Have another go');
          }
          await card.getByRole('button', { name: String(answers[i - 1]), exact: true }).click();
          await expect(card.locator('.math-answer p')).toBeVisible();
        }
        await page.locator('.reader-bar .btn-primary').click();
      }
      await expect(page.locator('body')).not.toHaveClass(/reader-mode/);
      await expect(page.locator('.story-finish-card')).toBeVisible();
    });
  }
}
