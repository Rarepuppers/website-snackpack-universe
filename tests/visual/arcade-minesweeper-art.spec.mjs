import { test, expect } from "@playwright/test";

for (const [width, theme] of [[320, "dark"], [390, "cream"], [1280, "light"]]) {
  test("Minesweeper flags and result at " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 860 });
    await page.goto("/play/minesweeper/?logic=1&daily=20801");
    await page.locator("html").evaluate((el, t) => el.dataset.theme = t, theme);
    const grid = page.locator("#ms-grid");
    const cells = grid.locator(".ms-cell");
    await expect(cells).toHaveCount(81);
    expect(await grid.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    await expect(cells.nth(40)).toHaveText("★");
    await cells.nth(40).click();
    // This verified deal has mines at 1 and 5, and a safe corner at 0.
    await cells.nth(1).click({ button: "right" });
    await cells.nth(40).press("Control+Home");
    await expect(cells.first()).toBeFocused();
    await page.keyboard.press("f");
    await expect(grid.locator(".is-flag")).toHaveCount(2);
    await expect(grid.locator(".is-wrong")).toHaveCount(0);
    await expect(page.locator("#ms-mines")).toHaveText("8");
    await cells.nth(5).click();
    await expect(cells.nth(5)).toHaveAccessibleName(/Mine hit/);
    await expect(cells.first()).toHaveAccessibleName(/Incorrect flag/);
    await expect(cells.nth(1)).toHaveAccessibleName(/Flagged mine/);
    await expect(grid.locator(".is-mine")).toHaveCount(9);
    await expect(grid.locator(".is-wrong")).toHaveCount(1);
    const sprite = i => cells.nth(i).evaluate(el => getComputedStyle(el, "::after").backgroundImage);
    expect(await sprite(0)).toContain("mine-wrong-flag");
    expect(await sprite(1)).toContain("mine-flag-red");
    expect(await sprite(5)).toContain("mine-hit");
    await page.locator("#ms-new").click();
    await expect(grid.locator(".is-wrong, .is-hit, .is-flag, .is-open")).toHaveCount(0);
  });
}

test.describe("Minesweeper on a narrow touchscreen", () => {
  test.use({ hasTouch: true, viewport: { width: 320, height: 760 } });
  test("Flag mode reaches the last column on both wide boards", async ({ page }) => {
    await page.goto("/play/minesweeper/");
    for (const [level, cols] of [["intermediate", 16], ["expert", 30]]) {
      const mode = page.locator('[data-diff="' + level + '"]');
      if (!await mode.isVisible()) await page.getByRole("button", { name: /^Options/ }).tap();
      await mode.tap();
      const grid = page.locator("#ms-grid");
      const cells = grid.locator(".ms-cell");
      await expect(cells).toHaveCount(16 * cols);
      expect(await grid.evaluate(el => el.scrollWidth > el.clientWidth)).toBe(true);
      await page.locator("#ms-flagmode").tap();
      const last = cells.nth(cols - 1);
      await last.tap();
      await expect(last).toHaveAccessibleName(/Flagged/);
      await last.tap();
      await expect(last).toHaveAccessibleName(/Covered/);
    }
  });
});
