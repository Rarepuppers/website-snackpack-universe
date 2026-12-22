import {test, expect} from "@playwright/test";

// Cards are dealt and moved with short animations; measure once they land.
const settled = page => page.waitForFunction(() => !document.getAnimations().some(a => a.effect?.target?.closest?.(".lit-card-table, .spi-lift") && a.playState !== "finished"));

for (const width of [320,390,620,621,1280]) {
  test("TriPeaks ranks and stock at " + width, async ({page}) => {
    await page.setViewportSize({width, height:844});
    await page.goto("/play/tripeaks/?daily=2026-10-17");
    await page.evaluate(() => document.fonts.ready);
    const cards = page.locator("#tp-peaks .tp-card");
    await expect(cards).toHaveCount(28);
    const stock = page.locator("#tp-draw");
    await expect(stock).toHaveText("23");
    await settled(page);
    await page.locator(".tp-board").evaluate(el => el.scrollIntoView({block:"center",behavior:"instant"}));
    const clipped = await cards.evaluateAll(cards => cards.filter(card => {
      const box = card.getBoundingClientRect();
      const rank = card.querySelector(".r").getBoundingClientRect();
      const suit = card.querySelector(".card-suit-icon").getBoundingClientRect();
      const centre = document.elementFromPoint(suit.x + suit.width / 2, suit.y + suit.height / 2);
      return !card.contains(centre) || box.left < 0 || box.right > innerWidth ||
        [rank.left+1, rank.right-1].some(x => !card.contains(document.elementFromPoint(x, rank.bottom-1)));
    }).map(card => card.dataset.idx));
    expect(clipped).toEqual([]);
    await page.locator("#tp-hint").click();
    const hinted = page.locator(".tp-card.hinted");
    await expect(hinted).toHaveCount(1);
    const rank = await hinted.locator(".r").textContent();
    await hinted.click();
    await expect(page.locator("#tp-waste [data-face] .r")).toHaveText(rank);
    await expect(cards).toHaveCount(27);
    await page.locator("#tp-undo").click();
    await expect(cards).toHaveCount(28);
    const target = await stock.boundingBox();
    expect(target.width).toBeGreaterThanOrEqual(44);
    const back = await stock.evaluate(el => getComputedStyle(el).backgroundImage);
    expect(back).toContain("emerald-arcade");
    const choices = await page.locator("[name=sp-card-back]").evaluateAll(backs => {
      const images = new Set();
      for (const back of backs) {
        back.click();
        images.add(getComputedStyle(document.querySelector("#tp-draw")).backgroundImage);
      }
      return {options: backs.length, images: images.size};
    });
    expect(choices.options).toBeGreaterThan(1);
    expect(choices.images).toBe(choices.options);
    await stock.click();
    await expect(stock).toHaveText("22");
    await page.locator("#tp-undo").click();
    await expect(stock).toHaveText("23");
  });
}
