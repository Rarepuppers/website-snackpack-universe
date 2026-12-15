import { test, expect } from "@playwright/test";

for (const [width, theme] of [[320, "dark"], [390, "cream"], [1280, "light"]]) {
  test("Crossword keeps the clue and grid in sync at " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.addInitScript(t => localStorage.setItem("snackpack.theme.v1", t), theme);
    await page.goto("/play/crossword/?daily=2026-12-01");
    const bar = page.locator(".cw-cluebar");
    const grid = page.locator("#cw-grid");
    const selected = grid.locator(".is-selected");
    async function checkClue() {
      const li = page.locator(".cw-cluelists li.is-active");
      await expect(bar.locator(".cw-badge")).toHaveText(await li.getAttribute("data-num"));
      const dir = await li.getAttribute("data-dir");
      await expect(bar.locator(".cw-direction")).toHaveText(dir === "across" ? "Across →" : "Down ↓");
      await expect(bar.locator(".cw-length")).toHaveText((await grid.locator(".is-active").count()) + " letters");
      await expect(bar.locator(".cw-prompt")).toHaveText((await li.textContent()).replace(/^\d+ /, ""));
      expect(await bar.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    }
    await checkClue();
    await page.locator("#cw-next").click();
    await checkClue();
    await page.locator("#cw-prev").click();
    await checkClue();
    await page.keyboard.press("A");
    await expect(grid.locator(".cw-clet").filter({ hasText: "A" })).toHaveCount(1);
    await page.locator('.cw-key[data-k="B"]').click();
    await checkClue();
    await page.locator(".cw-stage").evaluate(el => el.classList.add("sp-large-pieces"));
    const ten = grid.locator("button").filter({ has: page.locator(".cw-cnum", { hasText: /^10$/ }) });
    await ten.click();
    await page.keyboard.press("W");
    const num = await ten.locator(".cw-cnum").boundingBox();
    const letter = await ten.locator(".cw-clet").boundingBox();
    expect(letter.y).toBeGreaterThanOrEqual(num.y + num.height - 1);
    expect(letter.y + letter.height).toBeLessThanOrEqual((await ten.boundingBox()).y + (await ten.boundingBox()).height);
    // Find an intersection by tapping a cell twice.
    for (const cell of await grid.locator("button").all()) {
      await cell.click();
      const before = await bar.locator(".cw-direction").textContent();
      await cell.click();
      if (await bar.locator(".cw-direction").textContent() !== before) {
        await checkClue();
        await page.keyboard.press("Space");
        await expect(bar.locator(".cw-direction")).toHaveText(before);
        await checkClue();
        return;
      }
    }
    throw new Error("No crossing changed direction");
  });
}
