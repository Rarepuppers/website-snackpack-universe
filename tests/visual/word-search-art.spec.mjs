import { test, expect } from "@playwright/test";

test.use({ serviceWorkers: "block" });

for (const width of [320, 390, 1280]) {
  test("Word Search highlights shared starts and restores both paths at " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/play/word-search/");
    const food = page.locator('button[data-theme="food"]');
    if (!await food.isVisible()) await page.getByRole("button", { name: /Options/ }).click();
    await food.click();
    await page.goto("/play/word-search/?daily=2027-01-16");
    const board = page.locator("#ws-board");
    const cell = i => board.locator(".ws-cell").nth(i);
    const trails = board.locator(".ws-trail");
    await expect(page.locator(".ws-wrap")).toHaveCSS("--trail-start-blank", /trail-start-blank\.webp/);
    await expect(page.locator(".ws-wrap")).toHaveCSS("--found-highlight", /found-highlight\.webp/);
    expect(await board.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    await cell(66).click();
    await expect(cell(66)).toHaveClass(/ws-start/);
    await cell(22).click();
    await expect(trails).toHaveCount(1);
    await board.scrollIntoViewIfNeeded();
    const from = await cell(66).boundingBox();
    const to = await cell(18).boundingBox();
    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
    await page.mouse.down();
    await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 8 });
    await expect(cell(66)).toHaveClass(/ws-start/);
    await expect(board.locator(".sel")).toHaveCount(5);
    await page.mouse.up();
    await expect(trails).toHaveCount(2);
    await expect(page.locator(".ws-word.done")).toHaveCount(2);
    await expect(board.locator(".ws-start")).toHaveCount(0);
    await page.reload();
    await page.locator("[data-resume]").click();
    await expect(trails).toHaveCount(2);
    await expect(board.locator(".found")).toHaveCount(9);
    await page.locator("#ws-new").click();
    await expect(trails).toHaveCount(0);
  });
}

test.describe("Word Search input and fallbacks", () => {
  test.use({ hasTouch: true, viewport: { width: 320, height: 740 } });
  test("touch cancel, tap and keyboard with unavailable WebP", async ({ page }) => {
    await page.route("**/trail-start-blank.webp", route => route.abort());
    await page.route("**/found-highlight.*", route => route.abort());
    await page.goto("/play/word-search/");
    await page.getByRole("button", { name: /Options/ }).tap();
    await page.locator('button[data-theme="food"]').tap();
    await page.goto("/play/word-search/?daily=2027-01-16");
    await expect(page.locator(".ws-wrap")).toHaveCSS("--trail-start-blank", /trail-start-blank\.png/);
    const cells = page.locator(".ws-cell");
    await cells.nth(66).dispatchEvent("pointerdown", { pointerType: "touch" });
    await cells.nth(66).dispatchEvent("pointercancel", { pointerType: "touch" });
    await expect(page.locator(".ws-start")).toHaveCount(0);
    await cells.nth(66).tap();
    await cells.nth(22).tap();
    await expect(page.locator("#ws-found")).toHaveText("1");
    await expect(page.locator(".ws-word.done")).toHaveCSS("background-color", "rgb(255, 229, 170)");
    await cells.nth(22).press("Control+Home");
    for (let i = 0; i < 6; i++) await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await expect(cells.nth(18)).toHaveClass(/ws-start/);
    for (let i = 0; i < 4; i++) await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await expect(page.locator("#ws-found")).toHaveText("2");
  });
});
