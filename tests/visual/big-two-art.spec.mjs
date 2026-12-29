import { test, expect } from "@playwright/test";

for (const [width, theme] of [[320, "dark"], [390, "cream"], [1280, "light"]]) {
  test("Big Two preserves 13 cards and a five-card flush at " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.addInitScript(t => localStorage.setItem("snackpack.theme.v1", t), theme);
    await page.goto("/play/big-two/?daily=20806");
    const hand = page.locator("#t-hand");
    const cards = hand.locator("button");
    const order = () => cards.evaluateAll(els => els.map(el => el.dataset.id));
    await expect(cards).toHaveCount(13);
    await expect(page.locator(".bt-suits")).toBeVisible();
    await expect(page.locator(".bt-suits .card-suit-icon")).toHaveCount(4);
    await expect.poll(() => page.locator(".bt-suits .card-suit-icon").evaluateAll(icons => icons.every(el =>
      getComputedStyle(el).backgroundImage !== "none" || getComputedStyle(el, "::before").content !== "none"
    ))).toBe(true);
    const original = await order();
    expect(original[0]).toBe("3-2");
    const rows = await cards.evaluateAll(els => [...new Set(els.map(el => el.offsetTop))].map(y => els.filter(el => el.offsetTop === y).length));
    expect(rows).toEqual(width < 600 ? [7, 6] : [13]);
    expect(await hand.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    await cards.first().focus();
    await page.keyboard.press("Enter");
    await expect(cards.first()).toBeFocused();
    await expect(cards.first()).toHaveAttribute("aria-pressed", "true");
    for (const id of ["9-2", "12-2", "13-2", "1-2"]) await hand.locator('[data-id="' + id + '"]').click();
    await expect(page.locator("#t-play")).toBeEnabled();
    await expect(page.locator("#t-combohint")).toContainText(/flush/i);
    await page.locator("#t-sort").click();
    const sorted = await order();
    expect(sorted).not.toEqual(original);
    expect(sorted.slice(0, 6).every(id => id.endsWith("-2"))).toBe(true);
    await expect(hand.locator('[aria-pressed="true"]')).toHaveCount(5);
    await page.reload();
    await page.locator("[data-resume]").click();
    expect(await order()).toEqual(sorted);
    await expect(hand.locator(".is-selected")).toHaveCount(5);
    await page.locator("#t-sort").click();
    expect(await order()).toEqual(original);
    await page.clock.install();
    await page.clock.pauseAt(new Date(Date.now() + 1000));
    await page.locator("#t-play").click();
    await expect(cards).toHaveCount(8);
    if (width < 600) expect(await cards.evaluateAll(els => els.filter(el => el.offsetTop === els[0].offsetTop).length)).toBe(4);
    const trick = page.locator("#t-tablecards .th-card");
    await expect(trick).toHaveCount(5);
    await expect(page.locator(".bt-suits")).toBeHidden();
    expect(await trick.evaluateAll(els => new Set(els.map(el => el.offsetTop)).size)).toBe(1);
    await page.clock.resume();
  });
}

test.describe("Big Two touch controls", () => {
  test.use({ hasTouch: true, viewport: { width: 320, height: 640 } });
  test("Big Two rejects the wrong opener and clears selections on restart", async ({ page }) => {
    // Bare daily links must open today’s deal, not day zero.
    await page.clock.setFixedTime(new Date("2026-12-19T12:00:00Z"));
    await page.goto("/play/big-two/?daily");
    const hand = page.locator("#t-hand");
    const card = hand.locator('[data-id="2-0"]');
    await card.tap();
    await expect(card).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("#t-play")).toBeDisabled();
    await card.tap();
    await expect(card).toHaveAttribute("aria-pressed", "false");
    await hand.locator('[data-id="3-2"]').tap();
    await expect(page.locator("#t-play")).toBeEnabled();
    await page.locator("#t-sort").tap();
    await page.locator("#t-new").tap();
    await expect(hand.locator(".is-selected")).toHaveCount(0);
    await expect(page.locator("#t-sort")).toHaveText("Sort by suit");
  });
});

test("Big Two skips a passed seat after a raise and deals it back in next round", async ({page}) => {
  await page.goto("/play/big-two/?daily=20806");
  const turns = await page.evaluate(() => {
    const {applyPlay, applyPass, identifyCombo} = window.__bigTwo;
    const players = [3, 4, 5, 6].map(value => ({hand: [{value, suit:2, id:value+"-2"}, {value:9}]}));
    const state = {players, passed: [], currentPlayer:0, isFirstTurn:true};
    const play = i => applyPlay(state, i, identifyCombo([players[i].hand[0]]));
    play(0);
    applyPass(state, 1);
    play(2);
    play(3);
    applyPass(state, 0);
    const next = state.currentPlayer;
    applyPass(state, 2);
    return [next, state.currentPlayer, state.passed, state.lastCombo];
  });
  expect(turns).toEqual([2, 3, [], null]);
});
