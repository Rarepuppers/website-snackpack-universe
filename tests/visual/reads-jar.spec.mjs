import { test, expect } from '@playwright/test';

const path = '/read/the-littlest-christmas-jar/';
for (const width of [320, 390, 1280]) {
  test('Play through Fern’s Christmas jar at ' + width, async ({ page }, info) => {
    await page.setViewportSize({width, height:width === 320 ? 568 : 844});
    if (width === 320) await page.emulateMedia({reducedMotion:'reduce'});
    await page.goto('/read/events/christmas/');
    await page.locator('a[href$="the-littlest-christmas-jar/"]').first().click();
    await expect(page).toHaveURL(new RegExp(path));
    await expect(page.locator('.story-page-card')).toHaveCount(12);
    await page.locator('.read-mode-btn').click();
    for (let i = 1; i <= 12; i++) {
      const card = page.locator('#page-' + i);
      await expect(card).toHaveClass(/is-current/);
      const image = card.locator('img');
      await expect.poll(() => image.evaluate(img => img.complete && img.naturalWidth > 0)).toBe(true);
      const rect = await image.boundingBox();
      expect(Math.abs(rect.width - rect.height)).toBeLessThan(1);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      if ([1, 3, 9, 10].includes(i)) await page.screenshot({path:info.outputPath('scene-' + i + '.png')});
      if (i === 5) await card.getByText('Show me').click();
      if (i === 9) {
        for (let n = 0; n < 3; n++) await card.locator('.jar-hit').click();
      } else if (i === 10) {
        for (const spot of await card.locator('.jar-hit').all()) await spot.click();
      } else await card.locator('.jar-hit').first().click();
      await expect(card.getByText('Play again')).toBeVisible();
      if (i === 8) await expect(card.locator('.jar-garland')).toContainText('✓ Berry · ✓ Bell · ✓ Star');
      if (i === 12) {
        await expect(card.locator('.jar-night')).toHaveCount(1);
        await card.getByText('Play again').click();
        await expect(card.locator('.jar-night')).toHaveCount(0);
      }
      await page.locator('.reader-bar .btn-primary').click();
    }
    await expect(page.locator('body')).not.toHaveClass(/reader-mode/);
    await expect(page.locator('.story-finish-card a[href="../one-more-story-before-santa/"]')).toHaveCount(1);
  });
}

test('The print edition and every story page work without scripting', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
  try {
    const page = await context.newPage();
    await page.goto(path);
    await expect(page.locator('.story-page-card:visible')).toHaveCount(12);
    await expect(page.locator('.story-page-card img[alt]')).toHaveCount(12);
    const link = await page.locator('.story-finish-card a[download]').getAttribute('href');
    const pdf = await page.request.get(new URL(link, page.url()).href);
    expect(pdf.ok()).toBe(true);
    expect((await pdf.body()).subarray(0, 5).toString()).toBe('%PDF-');
  } finally {
    await context.close();
  }
});
