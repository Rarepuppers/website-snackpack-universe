import { test, expect } from "@playwright/test";

// The tip line in the finished-game card. Saturday, so school hours do not apply.
const games = (...ids) => ({ tag: ids.map(id => "@game-" + id) });
const day = 86400000;
const start = new Date("2026-12-26T12:00:00").getTime();
const state = page => page.evaluate(() => JSON.parse(localStorage.getItem("sp_arcade_offers_v1") || "{}"));

const saved = page => page.evaluate(() => navigator.locks.request("sp_arcade_offers_v1", () => {}));

async function open(page, game = "hearts", when = start) {
  // Let the last page finish saving before its clock moves.
  if (page.url().startsWith("http")) await saved(page);
  await page.clock.setFixedTime(when);
  await page.addInitScript(() => localStorage.setItem('sp_arcade_visit','{"back":true}'));
  await page.goto("/play/" + game + "/");
  await page.waitForFunction(() => window.__spGameEvents);
  await page.keyboard.press("Shift"); // a finish only counts once someone has played
}
async function finish(page, times = 1) {
  for (let i = 0; i < times; i++) {
    await page.clock.setFixedTime((await page.evaluate(() => Date.now())) + 60000);
    await page.evaluate(() => { window.SnackPackShare.result({ game: "Test", headline: "Done" }); });
    await saved(page);
  }
}
test.beforeEach(async ({ context }) => {
  await context.addInitScript(() => {
    window.SP_EVENTS_DEBUG = [];
    document.addEventListener("click", e => { if (e.target.closest("a")) e.preventDefault(); }, true);
  });
});

test("tip line: third finished game, inside the card, then not for a week", games("hearts", "sudoku"), async ({ page }) => {
  await open(page);
  const line = page.locator(".sp-share .sp-tip-line");
  await finish(page, 2);
  await expect(line).toHaveCount(0);
  await finish(page);
  await line.scrollIntoViewIfNeeded();
  await expect(line).toBeVisible();
  await expect(line.locator("a")).toHaveAttribute("href", /buy\.stripe\.com\/.*client_reference_id=play-hearts-finish$/);
  await expect.poll(async () => (await state(page)).last).toBe("tip");
  await finish(page);
  await expect(line).toBeHidden();
  await open(page, "sudoku", start + 6.3 * day);
  await finish(page);
  await expect(line).toHaveCount(0);
  await open(page, "sudoku", start + 8 * day);
  await finish(page);
  await expect(line).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
});

test("tip line: Not now rests 30 days, a tip link a year, Don't ask again for good", games("hearts"), async ({ page }) => {
  const line = page.locator(".sp-tip-line");
  let now = start;
  await open(page);
  await finish(page, 3);
  await line.getByRole("button", { name: "Not now" }).click();
  await expect(line).toBeHidden();
  await open(page, "hearts", now += 29 * day);
  await finish(page);
  await expect(line).toHaveCount(0);
  await open(page, "hearts", now += 7 * day);
  await finish(page);
  await line.getByRole("link").click();
  await expect(line).toBeHidden();
  await open(page, "hearts", now += 364 * day);
  await finish(page);
  await expect(line).toHaveCount(0);
  await open(page, "hearts", now += 5 * day); // a Saturday or Sunday either way
  await page.clock.setFixedTime(new Date(now).setHours(18));
  await finish(page);
  await line.getByRole("button", { name: "Don’t ask again" }).click();
  await open(page, "hearts", now + 900 * day);
  await page.clock.setFixedTime(new Date(now + 900 * day).setHours(18));
  await finish(page);
  await expect(line).toHaveCount(0);
});

test("tip line: a footer tip rests it too", games("hearts"), async ({ page }) => {
  await open(page);
  await page.locator(".foot-support a").click();
  await finish(page, 3);
  await expect(page.locator(".sp-tip-line")).toHaveCount(0);
});

test("tip line: never in class, school hours, 2048 or the learning games", games("hearts", "typing", "math-facts", "2048"), async ({ page }) => {
  const seed = () => localStorage.setItem("sp_arcade_offers_v1", '{"finishes":3}');
  await page.addInitScript(seed);
  const weekday = new Date("2026-12-28T10:00:00").getTime();
  for (const [path, when] of [["2048", start], ["typing", start], ["math-facts", start], ["hearts", weekday]]) {
    await open(page, path, when);
    await finish(page);
    await expect(page.locator(".sp-tip-line")).toHaveCount(0);
  }
  await page.goto("/play/hearts/?classroom=1");
  await page.keyboard.press("Shift");
  await finish(page);
  await expect(page.locator(".sp-tip-line")).toHaveCount(0);
});

test("tip line: takes turns with the app suggestion", games("connect-4"), async ({ browser }) => {
  const page = await browser.newPage({ userAgent: "iPhone", viewport: { width: 375, height: 830 } });
  await page.addInitScript(() => { window.SP_EVENTS_DEBUG = []; });
  const app = page.locator(".sp-suggestion"), line = page.locator(".sp-tip-line");
  const round = async () => {
    await page.evaluate(async () => {
      window.SnackPack.resetOffer();
      document.querySelector("#after-game").hidden = false;
      await window.SnackPack.roundComplete();
    });
    await finish(page);
  };
  await open(page, "connect-4");
  await round(); await round();
  await expect(app).toBeVisible();
  await round();
  await expect(line).toHaveCount(0);
  await open(page, "connect-4", start + 8 * day);
  await round();
  await expect(app).toBeHidden();
  await line.scrollIntoViewIfNeeded();
  await expect.poll(async () => (await state(page)).last).toBe("tip");
  await open(page, "connect-4", start + 21 * day);
  await round();
  await expect(app).toBeVisible();
  await expect(line).toHaveCount(0);
  await page.close();
});

test("a second Rummy 500 finish offers Vol 2 inline and a dismissal applies across games", {tag:"@game-rummy-500"}, async ({browser})=>{
  const page=await browser.newPage({userAgent:'iPhone',viewport:{width:390,height:844}})
  await page.addInitScript(()=>{ window.SP_EVENTS_DEBUG=[] })
  await open(page,'rummy-500')
  await finish(page)
  const row=page.locator('.sp-share .sp-suggestion')
  await expect(row).toHaveCount(0)
  await finish(page)
  await expect(row.locator('a')).toHaveAttribute('href',/id6850524240.*ct=arcade-rummy-500-result/)
  await row.getByText('Not now').click()
  await saved(page)
  await open(page,'solitaire',start+8*day)
  await finish(page,3)
  await expect(page.locator('.sp-tip-line')).toHaveCount(0)
  await page.close()
})
test("support is voluntary and omitted from classroom navigation", games("arcade-index"),async({page})=>{
  await page.setViewportSize({width:390,height:844})
  await page.goto('/play/')
  const panel=page.locator('#support-arcade')
  await expect(panel).not.toBeVisible()
  await page.locator('[data-support]').click({timeout:4000})
  await expect(panel).toBeVisible()
  await expect(panel.locator('a')).toHaveAttribute('href',/client_reference_id=play-hub-support$/)
  await panel.getByText('Maybe later').click()
  await expect(panel).not.toBeVisible()
  await page.goto('/play/?classroom=1')
  await expect(page.locator('[data-support]')).not.toBeVisible()
})

test("a first visit stays quiet across games, then Game Night can suggest support", games("rummy-500", "oware"),async({page})=>{
  await page.clock.setFixedTime(start)
  await page.goto('/play/rummy-500/')
  await page.keyboard.press('Shift')
  await finish(page,4)
  await expect(page.locator('.sp-tip-line')).toHaveCount(0)
  const table = async () => {
    await page.goto('/play/together/oware/')
    await page.waitForFunction(()=>!!window.SnackPack?.askTip)
    await page.keyboard.press("Shift")
    await page.evaluate(()=>window.SnackPack.askTip(document.querySelector('main'),'oware'))
    await saved(page)
  }
  await table()
  await expect(page.locator('.sp-tip-line')).toHaveCount(0)
  await page.clock.setFixedTime(start+day)
  await table()
  await expect(page.locator('.sp-tip-line a')).toHaveAttribute('href',/play-game-night-finish$/)
  await page.locator('.sp-tip-line').getByText('Don’t ask again').click()
  await saved(page)
  await page.clock.setFixedTime(start+365*day)
  await table()
  await expect(page.locator('.sp-tip-line')).toHaveCount(0)
})
