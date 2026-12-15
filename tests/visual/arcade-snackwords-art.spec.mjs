import { test, expect } from "@playwright/test";

test.use({serviceWorkers: "block"});
for (const format of ["webp", "png", "css"]) {
  test("SnackWords keeps duplicate-letter feedback with " + format, async ({page}) => {
    await page.setViewportSize({width: 390, height: 844});
    await page.route("**/snackwords/words.js", route => route.fulfill({
      contentType: "application/javascript",
      body: 'window.SnackWordsData = { ANSWERS: "APPLE", DICT: "ALLEY" };'
    }));
    if (format !== "webp") await page.route("**/word-game-tiles/png/*.webp", route => route.abort());
    if (format === "css") await page.route("**/word-game-tiles/png/*.png", route => route.abort());
    await page.goto("/play/snackwords/");
    const stage = page.locator(".sw-stage");
    if (format === "css") {
      await page.waitForLoadState("networkidle");
      await expect(stage).not.toHaveClass(/sw-painted/);
    } else {
      await expect(stage).toHaveClass(/sw-painted/);
    }
    await page.locator('[data-key="A"]').click();
    await page.keyboard.type("LLEY");
    await page.locator('[data-key="ENTER"]').click();
    const cells = page.locator(".sw-row").first().locator(".sw-cell");
    const states = ["correct","present","absent","present","absent"];
    for (const [i,state] of states.entries()) {
      await expect(cells.nth(i)).toHaveAttribute("data-state", state);
      if (format !== "css") await expect(cells.nth(i)).toHaveCSS("background-image", new RegExp("tile-"+state+"-blank[.]"+format));
    }
    await expect(page.locator('[data-key="L"]')).toHaveAttribute("data-state", "present");
    if (format !== "css") {
      for (const [letter, state] of [["A","correct"],["L","present"],["Y","absent"],["T","key"]]) {
        await expect(page.locator('[data-key="'+letter+'"]')).toHaveCSS("background-image", new RegExp("keyboard-"+state+"-blank[.]"+format));
      }
    }
    await page.keyboard.type("AP");
    await page.locator('[data-key="BACK"]').click();
    await page.keyboard.type("PPLE");
    await page.keyboard.press("Enter");
    await expect(page.locator("#sw-done-msg")).toContainText("Solved in 2");
    await expect(page.locator("[data-next]")).toHaveCount(0);
    await page.reload();
    await expect(page.locator("#sw-done-msg")).toContainText("Solved in 2");
  });
}

test("SnackWords fits the real daily puzzle on a narrow dark screen", async ({page}) => {
  await page.setViewportSize({width:320, height:800});
  await page.addInitScript(() => localStorage.setItem("snackpack.theme.v1", "dark"));
  await page.goto("/play/snackwords/");
  await expect(page.locator(".sw-stage")).toHaveClass(/sw-painted/);
  await expect(page.locator(".sw-cell")).toHaveCount(30);
  await expect(page.locator(".sw-key")).toHaveCount(28);
  const clipped = await page.locator(".sw-key, .sw-cell").evaluateAll(items => items.some(item => {
    const rect = item.getBoundingClientRect();
    return rect.left < 0 || rect.right > innerWidth || item.scrollWidth > item.clientWidth + 1;
  }));
  expect(clipped).toBe(false);
  await page.keyboard.type("A");
  await expect(page.locator("[data-next]")).toHaveCount(1);
  await page.keyboard.press("Backspace");
  await expect(page.locator(".sw-cell").first()).toHaveAttribute("data-next", "");
});
