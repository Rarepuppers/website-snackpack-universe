import {test, expect} from "@playwright/test";

for (const [width, theme, format] of [[320, "dark", "webp"], [390, "cream", "webp"], [1280, "light", "png"], [740, "cream", "numeric"]]) {
  test("Dice Score keeps held dice and score choices visible at " + width, async ({page}) => {
    const height = width === 740 ? 360 : 844;
    await page.setViewportSize({width, height});
    await page.addInitScript(theme => {
      localStorage.setItem("snackpack.theme.v1", theme);
      localStorage.setItem("sp_five_dice_mode", "2p");
    }, theme);
    if (format !== "webp") await page.route("**/board-games/png/dice-*.webp", route => route.abort());
    if (format === "numeric") await page.route("**/board-games/png/dice-*.png", route => route.abort());
    await page.goto("/play/five-dice/");
    const tray = page.locator(".fd-tray");
    const dice = page.locator(".fd-die");
    if (format !== "numeric") await expect(page.locator(".fd-painted")).toHaveCount(1);
    else await page.waitForLoadState("networkidle");
    await expect(dice.first()).toHaveText("?");
    await page.locator("#fd-roll").click();
    await dice.first().focus();
    await page.keyboard.press("Space");
    await expect(dice.first()).toBeFocused();
    const held = await dice.first().getAttribute("aria-label");
    await page.locator("#fd-roll").click();
    await expect(dice.first()).toHaveAttribute("aria-label", held);
    await expect(dice.first()).toHaveAttribute("aria-pressed", "true");
    const icon = dice.first().locator(".fd-face");
    await expect(icon).toHaveCSS("background-image", format === "numeric" ? "none" : new RegExp("dice-[1-6][.]"+format));
    await expect(page.locator(".fd-box.is-open")).toHaveCount(13);
    await expect(page.locator(".fd-cat .fd-face")).toHaveCount(6);
    await expect(page.locator(".fd-box.is-open.is-zero").first()).toBeEnabled();
    const last = page.locator(".fd-box.is-open").last();
    await last.evaluate(el => el.scrollIntoView({block:"center", behavior:"instant"}));
    if (width > 760) {
      // Side by side: the dice and all 13 boxes are on one screen.
      await page.evaluate(() => window.scrollTo(0, 0));
      for (const part of [tray, page.locator(".fd-card")]) await expect(part).toBeInViewport({ ratio: 1 });
    } else if (height > 480) {
      const header = await page.locator(".topbar").boundingBox();
      const box = await tray.boundingBox();
      expect(box.y).toBeGreaterThanOrEqual(header.height - 1);
      const heading = await page.locator("#fd-col-0").boundingBox();
      expect(heading.y).toBeGreaterThanOrEqual(box.y + box.height - 1);
      expect(heading.y + heading.height).toBeLessThan((await last.boundingBox()).y);
    } else await expect(tray).toHaveCSS("position","static");
    await last.click();
    await expect(page.locator(".fd-box.is-scored")).toHaveCount(1);
    await expect(page.locator("#fd-col-1")).toHaveClass(/is-current/);
    await expect(dice.first()).toHaveText("?");
  });
}
