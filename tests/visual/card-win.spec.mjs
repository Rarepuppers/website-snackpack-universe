import { test, expect } from "@playwright/test";
// Winning a card game bursts cards over the table. It must never block play.
const GAMES = ["solitaire", "freecell", "spider-solitaire", "pyramid", "tripeaks", "golf-solitaire", "hearts", "spades", "thirteen", "big-two", "rummy-500"];
const win = page => page.evaluate(() => window.SnackPack.celebrate({}));
for (const game of GAMES) {
  test(game + " celebrates a win and clears itself", { tag: "@game-" + game }, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/play/" + game + "/");
    await win(page);
    const party = page.locator(".win-party");
    await expect(party).toHaveCount(1);
    await expect(party.locator("i")).toHaveCount(30);
    await expect(party).toHaveCSS("pointer-events", "none");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await expect(party).toHaveCount(0, { timeout: 4000 });
  });
}
test("reduced motion shows a still ribbon, and a tap clears it", { tag: "@game-solitaire" }, async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/play/solitaire/");
  await win(page);
  await expect(page.locator(".win-ribbon")).toBeVisible();
  await expect(page.locator(".win-party i")).toHaveCount(0);
  await page.keyboard.press("Shift");
  await expect(page.locator(".win-party")).toHaveCount(0);
});
test("the win still counts once with the celebration in front", { tag: "@game-hearts" }, async ({ page }) => {
  await page.goto("/play/hearts/");
  await win(page); await win(page);
  await expect(page.locator(".win-party")).toHaveCount(1);
});
