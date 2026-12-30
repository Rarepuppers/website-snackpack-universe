import { waitForPaint } from "./helpers/paint.mjs";
import { focusedGames, gameTags } from "./helpers/focused-games.mjs";
import { existsSync, readFileSync } from "node:fs";
import { test, expect } from "@playwright/test";

// The daily hub is a retention surface, and a card that 404s or opens a game
// with no puzzle is invisible until someone clicks it. crossword, kakuro and
// picross all had working, deterministic daily puzzles that the hub simply did
// not link — three free entries nobody could find.

const grids = { crossword: "#cw-grid", kakuro: "#k-grid", picross: "#pc-grid, #p-grid, .pc-grid" };
const dailyGames = [...readFileSync("play/daily/index.html", "utf8").matchAll(/data-game="([^"]+)"/g)]
  .map(match => match[1]);

// Keep each journey below 20 destinations instead of sharing a single
// timeout across the entire catalogue. Each card belongs to one group,
// even when the hub changes its display order or a grid link disappears.
const required = [...new Set([...dailyGames, ...Object.keys(grids)])];
const groups = Math.max(1, Math.ceil(required.length / 19));
for (let group = 0; group < groups; group++) {
  const ids = required.filter((_, index) => index % groups === group);
  const tags = gameTags(ids.filter(id => existsSync("play/" + id + "/index.html")));
  test(`daily hub: working daily puzzles ${group + 1} of ${groups}`, { tag: tags }, async ({ page }) => {
    await page.goto("/play/daily/", { waitUntil: "load" });
    const hub = page.url();
    const cards = await page.evaluate(() =>
      [...document.querySelectorAll(".dl-card")].map((a) => ({
        game: a.dataset.game,
        href: a.getAttribute("href"),
        title: a.querySelector("h3").textContent
      })));
    expect(cards.length).toBeGreaterThan(14);
    if (!focusedGames) expect(cards.map(c => c.game).sort()).toEqual([...required].sort());

    const bad = [];
    for (const game of ids) {
      if (focusedGames && !focusedGames.includes(game)) continue;
      const links = cards.filter(c => c.game === game);
      expect(links, game + " daily link").toHaveLength(1);
      const [c] = links;
      const errors = [];
      const onErr = (e) => errors.push(String(e));
      page.on("pageerror", onErr);
      const url = new URL(c.href, hub);
      const grid = grids[c.game];
      if (grid) {
        expect(url.pathname).toBe('/play/' + c.game + '/');
        expect(url.searchParams.has('daily'), c.game + ' has a daily link').toBe(true);
      }
      const resp = await page.goto(url.href);
      await waitForPaint(page);
      const ok = await page.evaluate(() => {
        const stage = document.querySelector(".game-stage");
        return !!stage && stage.getBoundingClientRect().height > 100;
      });
      if (grid) {
        const cells = await page.locator(grid).first().locator('*').count();
        expect(cells, c.game + ' renders a grid').toBeGreaterThan(10);
      }
      page.off("pageerror", onErr);
      if (!resp || resp.status() >= 400) bad.push(`${c.game}: HTTP ${resp && resp.status()}`);
      else if (!ok) bad.push(`${c.game}: no stage rendered`);
      else if (errors.length) bad.push(`${c.game}: ${errors[0].slice(0, 90)}`);
    }
    expect(bad).toEqual([]);
  });
}

test('calendar, weekly progress, resume and replay',{tag:'@game-math-cages'},async({page})=>{
 await page.goto('/play/math-cages/')
 await page.click('#hint')
 await page.goto('/play/daily/')
 await expect(page.locator('#journal a[href*="math-cages"]').first()).toBeVisible()
 await expect(page.locator('.quest progress')).toBeVisible()
 await page.getByLabel('Previous month').click()
 await page.locator('.dates button').first().click()
 const date=await page.locator('.archive h2').innerText()
 const expected=await page.locator('.dl-card[data-replayable]').evaluateAll((cards,date)=>cards.map(card=>{
  const url=new URL(card.href)
  url.searchParams.set('daily',date)
  return url.href
 }),date)
 const picks=page.locator('.archive .pick')
 expect(await picks.evaluateAll(links=>links.map(link=>link.href))).toEqual(expected)
 await page.locator('.archive .pick[href*="/math-cages/"]').click()
 await expect(page.locator('#score')).not.toBeEmpty()
})
