import { test, expect } from '@playwright/test';

const slug = 'dough-mino-and-the-last-slice';

test('Dough Mino keeps the eight illustrations and seven fraction answers in order', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/read/?type=maths#numbers');
  await page.locator('.read-library-card').filter({ hasText: 'Dough Mino and the Last Slice' }).click();
  await expect(page).toHaveURL(new RegExp('/read/' + slug + '/$'));
  await expect(page.locator('.foot-note')).toContainText('A SnackPack Studios story for the web.');
  const pictures = page.locator('.story-title-grid picture img, .story-page-card picture img');
  await expect(pictures).toHaveCount(8);
  for (const img of await pictures.all()) {
    await img.scrollIntoViewIfNeeded();
    await img.evaluate(el => el.decode());
    const box = await img.boundingBox();
    expect(box.width / box.height).toBeCloseTo(1.5, 1);
  }
  for (const [index, answer] of ['4', '5', '6', '16', '2', '2', '7'].entries()) {
    const card = page.locator('#page-' + (index + 1));
    await expect(card.locator('.math-choices button')).toHaveCount(4);
    const choice = card.getByRole('button', { name: answer, exact: true });
    await choice.click();
    await expect(choice).toHaveClass(/is-right/);
    await expect(card.locator('.math-answer')).toHaveAttribute('open', '');
  }
  await expect(page.locator('.story-discussion li')).toHaveCount(3);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});
