import { test, expect } from "@playwright/test";
import { openOptions } from "./helpers/options.mjs";

for (const [width, size, theme] of [[320,5,"cream"], [390,10,"cream"], [390,15,"light"], [1280,15,"dark"]]) {
  test("Picross marks and clue alignment " + width + " " + size, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.addInitScript(t => localStorage.setItem("snackpack.theme.v1", t), theme);
    await page.goto("/play/picross/");
    await openOptions(page);
    await page.locator('[data-size="' + size + '"]').click();
    const toggle = page.locator('.sp-options-toggle[aria-expanded="true"]');
    if (await toggle.isVisible()) await toggle.click();
    const cells = page.locator(".pc-cell");
    await expect(cells).toHaveCount(size * size);
    await cells.first().click();
    await page.locator('[data-mark="cross"]').click();
    await cells.nth(1).click();
    await expect(cells.first()).toHaveAccessibleName(/Filled/);
    await expect(cells.nth(1)).toHaveAccessibleName(/Crossed out/);
    await expect(cells.nth(2)).toHaveAccessibleName(/Empty/);
    const checkGrid = async () => {
      const aligned = await page.evaluate(() => {
        const rows = document.querySelectorAll(".pc-rc");
        const cols = document.querySelectorAll(".pc-cc");
        return [...document.querySelectorAll(".pc-cell")].every(cell => {
          const box = cell.getBoundingClientRect();
          const row = rows[cell.dataset.r].getBoundingClientRect();
          const col = cols[cell.dataset.c].getBoundingClientRect();
          return Math.abs(box.x - col.x) < 1 && Math.abs(box.y - row.y) < 1;
        });
      });
      expect(aligned).toBe(true);
    };
    expect(await page.locator("#p-wrap").evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    await checkGrid();
    if (size > 5) {
      await page.locator("#p-zoom").click();
      await checkGrid();
    }
    await page.locator("#p-undo").click();
    await expect(cells.nth(1)).toHaveAccessibleName(/Empty/);
    if (size === 5) {
      await page.locator("#p-undo").click();
      await page.locator("#p-hint").evaluate(hint => {
        for (let i = 0; i < 25 && !document.querySelector("#p-grid.is-solved"); i++) hint.click();
      });
      await expect(page.locator("#p-grid.is-solved .is-fill").first()).toHaveCSS("background-color", "rgb(221, 89, 142)");
    }
  });
}
