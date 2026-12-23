import { test, expect } from "@playwright/test";
import { openOptions } from "./helpers/options.mjs";

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

test("Klondike moves once, undoes, and remembers manual selection", { tag: "@game-solitaire" }, async ({page}) => {
  await page.goto("/play/solitaire/?deal=2167");
  const columns = page.locator("#sol-tableau-row .sol-pile");
  const first = columns.first().locator(".sol-card");
  await first.tap();
  await expect(page.locator("#sol-moves")).toHaveText("1");
  await expect(first).toHaveCount(0);
  await page.locator("#sol-undo").tap();
  await page.locator("#sol-hint").tap();
  await expect(columns.nth(4)).toHaveClass(/legal/);
  await expect(page.locator("#sol-moves")).toHaveText("0");
  const settings = page.getByRole("button", { name: "Table settings", exact: true });
  await settings.tap();
  await page.locator("#sol-smart").tap();
  await page.reload();
  await settings.tap();
  await expect(page.locator("#sol-smart")).toHaveAttribute("aria-checked","false");
  await page.keyboard.press("Escape");
  await first.tap();
  await expect(page.locator("#sol-moves")).toHaveText("0");
  await columns.nth(4).locator(".sol-card").last().tap();
  await expect(page.locator("#sol-moves")).toHaveText("1");
});

test("Klondike leaves ambiguous kings selected and undoes the entire finish", { tag: "@game-solitaire" }, async ({page}) => {
  await page.goto("/play/solitaire/");
  await page.locator('#sol-stock [data-act="draw"]').tap();
  await page.evaluate(() => window.dispatchEvent(new Event("pagehide")));
  await page.goto("/play/daily/");
  await page.evaluate(() => {
    const key = Object.keys(localStorage).find(k => k.includes("solitaire") && k.includes("save"));
    const entry = JSON.parse(localStorage.getItem(key));
    const foundations = Array.from({length:4},(_,s)=>Array.from({length:13},(_,i)=>({r:i+1,s,up:true})));
    const tableau = [[foundations[0].pop()],[foundations[1].pop()],[],[],[],[],[]];
    Object.assign(entry.payload,{moves:80,seconds:174,stock:[],waste:[],foundations,tableau,history:[]});
    localStorage.setItem(key,JSON.stringify(entry));
  });
  await page.goto("/play/solitaire/");
  await page.locator("[data-resume]").tap();
  const cards = page.locator("#sol-tableau-row .sol-card");
  await cards.first().tap();
  await expect(page.locator(".sol-pile.legal")).toHaveCount(6);
  await expect(page.locator("#sol-moves")).toHaveText("80");
  await page.locator("#sol-finish").tap();
  await expect(page.locator("#after-game")).toBeVisible();
  await expect(cards).toHaveCount(0);
  await page.locator("#sol-undo").tap();
  await expect(cards).toHaveCount(2);
  await expect(page.locator("#after-game")).toBeHidden();
  await expect(page.locator("#sol-moves")).toHaveText("80");
});

test("Rummy 500 prevents immediately discarding a pickup", { tag: "@game-rummy-500" }, async ({page}) => {
  await page.goto("/play/rummy-500/");
  const discard = page.locator("#rm-discard");
  await expect(discard).toBeEnabled();
  const name = (await discard.getAttribute("aria-label")).match(/^Take the (.+) from the discard pile$/)[1];
  await discard.tap();
  await page.locator("#rm-hand").getByRole("button",{name,exact:true}).tap();
  await expect(page.locator("#rm-discard-btn")).toBeDisabled();
  await expect(page.getByText(/Discard a different card/)).toBeVisible();
});

for (const width of [320,375,390,430,1280]) {
  test("Klondike board and cancelled drag at " + width, { tag: "@game-solitaire" }, async ({page}) => {
    await page.setViewportSize({width,height:800});
    await page.goto("/play/solitaire/?deal=2167");
    const columns = page.locator("#sol-tableau-row .sol-pile");
    const card = columns.first().locator(".sol-card");
    const last = await columns.last().boundingBox();
    expect(last.x + last.width).toBeLessThanOrEqual(width);
    const box = await card.boundingBox();
    if (width < 500) expect(box.y).toBeLessThan(330);
    await page.mouse.move(box.x+10,box.y+10);
    await page.mouse.down();
    await page.mouse.move(box.x+60,box.y+20);
    await page.evaluate(() => window.dispatchEvent(new PointerEvent("pointercancel")));
    await page.mouse.up();
    await expect(page.locator(".sol-pile.legal")).toHaveCount(0);
    await expect(page.locator("#sol-moves")).toHaveText("0");
    await card.dragTo(columns.nth(4).locator(".sol-card").last());
    await expect(page.locator("#sol-moves")).toHaveText("1");
  });
}

test("Klondike Draw 3 recycle retains order and counts the first draw only once", { tag: "@game-solitaire" }, async ({page}) => {
  await page.addInitScript(() => { window.SP_EVENTS_DEBUG = [] });
  await page.goto("/play/solitaire/?deal=2167");
  await openOptions(page);
  await page.locator('[data-draw="3"]').click();
  const draw = page.locator('#sol-stock [data-act="draw"]');
  await draw.tap();
  const top = page.locator("#sol-waste [data-face]").last();
  const first = await top.getAttribute("data-face");
  for (let i=1; i<8; i++) await draw.tap();
  await page.locator('#sol-stock [data-act="recycle"]').tap();
  await draw.tap();
  await expect(top).toHaveAttribute("data-face",first);
  await expect(page.locator("#sol-moves")).toHaveText("0");
  const events = await page.evaluate(() => window.SP_EVENTS_DEBUG);
  expect(events.filter(x => x.endsWith("/first-draw"))).toHaveLength(1);
  expect(events.filter(x => x.endsWith("/first-placement"))).toHaveLength(0);
});
