import {test,expect} from "@playwright/test";
test("arcade artwork, New badges and favourite buttons stay separate", async ({page}) => {
  await page.goto("/play/");
  const tile = page.locator('.game-tile-wrap:has([data-slug="chess-puzzles"])');
  await expect(tile).toBeVisible();
  for(const width of [320,360,361,390,720,721,768,1280]) {
    await page.setViewportSize({width,height:844});
    await page.evaluate(() => document.fonts.ready);
    const overlaps = await page.locator(".game-tile-wrap:has(.game-badge-new)").evaluateAll(items => {
      const conflicts = (a,b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
      return items.filter(item => {
        const rect = selector => item.querySelector(selector).getBoundingClientRect();
        const badge = rect(".game-badge-new");
        return conflicts(badge,rect(".game-favourite")) || conflicts(badge,rect(".game-icon"));
      }).map(item => item.querySelector("h3").textContent);
    });
    expect(overlaps, String(width)).toEqual([]);
  }
});
