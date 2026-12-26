import { expect } from '@playwright/test';

// Keep a fresh navigation at each size to exercise startup layout. Finish
// on the laptop so the same game can exercise its toolbar without a reload.
export async function checkBoardLayout(page, slug, board, buttons) {
  const original = page.viewportSize();
  for (const [width, height] of [[320, 640], [390, 844], [768, 1024], [1920, 1080], [1280, 800]]) {
    await page.setViewportSize({ width, height });
    await page.goto('/play/' + slug + '/');
    await expect(page.locator('.tb-icon')).toHaveCount(4);
    const where = slug + ' at ' + width + '×' + height;
    const at = await page.evaluate(selector => {
      const { bottom, left, right } = document.querySelector(selector).getBoundingClientRect();
      return { side: document.documentElement.scrollWidth - innerWidth, bottom, left, right };
    }, board);
    expect(at.side, where + ' scrolls sideways').toBe(0);
    // The shortest phones need a scrolling crossword to keep squares readable.
    if (slug !== 'crossword' || height > 640) expect(at.bottom, where).toBeLessThanOrEqual(height);
    expect(at.left, where).toBeGreaterThanOrEqual(0);
    expect(at.right, where).toBeLessThanOrEqual(width);
    const heights = await page.locator('.tb-icon, ' + buttons).evaluateAll(nodes =>
      nodes.map(node => node.getBoundingClientRect().height));
    expect(Math.min(...heights), where + ' shortest control').toBeGreaterThanOrEqual(43);
  }
  await page.setViewportSize(original);
}
