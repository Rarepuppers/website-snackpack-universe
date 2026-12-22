import {test, expect} from "@playwright/test";

// Cards are dealt and moved with short animations; measure once they land.
const settled = page => page.waitForFunction(() => !document.getAnimations().some(a => a.effect?.target?.closest?.(".lit-card-table, .spi-lift") && a.playState !== "finished"));

for (const width of [320, 390, 1280]) {
  test("Spider Solitaire long runs, destinations and drag size at " + width, async ({page}) => {
    await page.setViewportSize({width, height: 900});
    await page.addInitScript(width => {
      if (width === 1280) localStorage.setItem("sp-cards-large", "1");
      if (width === 320) localStorage.setItem("snackpack.theme.v1", "dark");
      // One completed run, a Q-A run ready to move, six decks left to distribute.
      const card = (r, up=true) => ({s:0, r, up});
      const deck = Array.from({length:78}, (_,i) => card(i%13+1, false));
      const cols = [Array.from({length:12},(_,i)=>card(12-i)), [], [card(13)]];
      for (let n=0;n<7;n++) {
        const pile = deck.splice(0, n===6 ? 6 : 7);
        pile.slice(-3).forEach(c => c.up=true);
        cols.push(pile);
      }
      const payload = {cols, stock:deck, completed:[0], moves:16, seconds:42, started:true, history:[]};
      localStorage.setItem("sp_spider_solitaire_save_suits_1",JSON.stringify({
        schemaVersion:1, gameVersion:1, variant:"suits-1", updatedAt:Date.now(), payload
      }));
    },width);
    await page.goto("/play/spider-solitaire/");
    await page.getByRole("button",{name:"Resume game",exact:true}).click();
    const queen = page.locator('.spi-pile[data-col="0"] .spi-card').first();
    const empty = page.locator('.spi-pile[data-col="1"] .spi-empty');
    await expect(empty).toBeVisible();
    await settled(page);
    const clipped = await page.locator(".spi-pile .spi-card:not(.down)").evaluateAll(cards => cards.some(card => {
      const rect = card.getBoundingClientRect();
      const rank = card.querySelector(".r").getBoundingClientRect();
      const suit = card.querySelector(".card-suit-icon").getBoundingClientRect();
      const bottom = card.nextElementSibling?.getBoundingClientRect().top ?? rect.bottom;
      return rect.left < 0 || rect.right > innerWidth || rank.bottom > bottom || suit.bottom > bottom ||
        (card.nextElementSibling && rank.right > suit.left);
    }));
    expect(clipped).toBe(false);
    await queen.click({position:{x:8,y:8}});
    await expect(page.locator(".spi-pile.destination .spi-empty")).toBeVisible();
    await expect(page.locator('.spi-pile[data-col="2"]')).toHaveClass(/destination/);
    await empty.click();
    await expect(page.locator('.spi-pile[data-col="1"] .spi-card')).toHaveCount(12);
    await page.locator("#spi-undo").click();
    await page.locator("#spi-table").evaluate(el=>el.scrollIntoView({behavior:"instant",block:"center"}));
    await settled(page);
    const start = await queen.boundingBox();
    const end = await page.locator('.spi-pile[data-col="2"] .spi-card').boundingBox();
    await page.mouse.move(start.x+8,start.y+8);
    await page.mouse.down();
    await page.mouse.move(end.x+10,end.y+10,{steps:5});
    const ghost = await page.locator(".spi-drag .spi-card").first().boundingBox();
    expect(ghost.width).toBeCloseTo(start.width,1);
    expect(ghost.height).toBeCloseTo(start.height,1);
    await page.mouse.up();
    await expect(page.locator("#spi-runs")).toHaveText("2/8");
    await expect(page.locator(".spi-done.filled")).toHaveCount(2);
  });
}
test("Spider Solitaire keeps all suits legible through deals, resizing and keyboard play", async ({page}) => {
  await page.goto("/play/spider-solitaire/");
  for (const suits of [2,4]) {
    await page.locator('[data-suits="'+suits+'"]').evaluate(el => el.click());
    await page.locator("#spi-stock").press("Enter");
    await expect(page.locator("#spi-moves")).toHaveText("1");
    await expect(page.locator("#spi-tableau-row .spi-card")).toHaveCount(64);
    for (const width of [390, 810]) {
      await page.setViewportSize({width, height: 844});
      await expect.poll(() => page.locator(".spi-pile").evaluateAll(piles => piles.every(pile => {
        const top = pile.lastElementChild.getBoundingClientRect();
        const beneath = pile.lastElementChild.previousElementSibling;
        const rank = beneath.querySelector(".r").getBoundingClientRect();
        return top.bottom <= pile.getBoundingClientRect().bottom + 1 && rank.bottom <= top.top;
      }))).toBe(true);
    }
    const cards = page.locator(".spi-pile .kbd-target");
    await page.locator('.spi-pile .kbd-target[tabindex="0"]').focus();
    await page.keyboard.press("Home");
    await page.keyboard.press("ArrowRight");
    await expect(cards.nth(1)).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.locator('.spi-pile[data-col="1"] .sel')).toHaveCount(1);
    await expect(cards.nth(1)).toBeFocused();
    await page.keyboard.press("ArrowRight");
    await expect(cards.nth(2)).toBeFocused();
    await page.locator("#spi-undo").click();
    await expect(page.locator("#spi-tableau-row .spi-card")).toHaveCount(54);
  }
});
