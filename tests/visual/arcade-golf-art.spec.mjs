import { test, expect } from "@playwright/test";

// Cards are dealt and moved with short animations; measure once they land.
const settled = page => page.waitForFunction(() => !document.getAnimations().some(a => a.effect?.target?.closest?.(".lit-card-table, .spi-lift") && a.playState !== "finished"));

for (const width of [320,390,620,621,1280]) {
  test("Golf Solitaire shows every rank and both piles at " + width, async ({page}) => {
    await page.setViewportSize({width,height:844});
    if (width === 320) await page.addInitScript(() => localStorage.setItem("snackpack.theme.v1","dark"));
    await page.goto("/play/golf-solitaire/?daily=20801");
    await page.evaluate(() => document.fonts.ready);
    const board = page.locator(".gs-board");
    const cards = page.locator("#gs-cols .gs-card");
    const draw = page.locator("#gs-draw");
    const waste = page.locator("#gs-waste [data-face]");
    await expect(cards).toHaveCount(35);
    await expect(draw).toHaveText("16");
    await settled(page);
    const stock = await draw.boundingBox();
    expect(stock.width).toBeGreaterThanOrEqual((await cards.first().boundingBox()).width);
    expect(stock.width).toBeGreaterThanOrEqual(48);
    expect((await waste.boundingBox()).width).toBeCloseTo(stock.width,1);
    async function checkLayout() {
      await settled(page);
      const issues = await board.evaluate(el => {
        const table = el.getBoundingClientRect();
        return [...el.querySelectorAll(".gs-card:not(.under)")].filter(card => {
          const box = card.getBoundingClientRect();
          const rank = card.querySelector(".r").getBoundingClientRect();
          const suit = card.querySelector(".card-suit-icon").getBoundingClientRect();
          const end = card.nextElementSibling?.getBoundingClientRect().top ?? box.bottom;
          return box.left < Math.max(0,table.left) || box.right > Math.min(innerWidth,table.right) ||
            rank.bottom > end || suit.bottom > end || (rank.right > suit.left && rank.bottom > suit.top);
        }).map(card => card.getAttribute("aria-label"));
      });
      expect(issues).toEqual([]);
    }
    await checkLayout();
    await page.locator('[name=sp-card-back][value=classic-navy]').evaluate(el => el.click());
    await expect(draw).toHaveCSS("background-image",/classic-navy/);
    await draw.press("Enter");
    await expect(draw).toBeFocused();
    await draw.dispatchEvent("keydown", {key:"Enter", repeat:true});
    await expect(draw).toHaveText("15");
    await checkLayout();
    await page.locator("#gs-undo").click();
    await expect(draw).toHaveText("16");
    for (let i = 0; i < 16 && !await page.locator(".gs-card.playable").count(); i++) {
      await draw.click();
    }
    await page.locator("#gs-hint").click();
    const hint = page.locator(".gs-card.hinted");
    const name = await hint.getAttribute("aria-label");
    await hint.press("Enter");
    await expect(waste).toHaveAttribute("aria-label",name);
    await expect(cards).toHaveCount(34);
    await checkLayout();
  });
}
