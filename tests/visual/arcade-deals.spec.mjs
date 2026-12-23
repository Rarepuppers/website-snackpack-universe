import { test, expect } from "@playwright/test";
import { openOptions } from "./helpers/options.mjs";

test.use({ serviceWorkers: "block", viewport: { width: 320, height: 640 } });

test("Word Search resumes a real shared-start selection and accepts the other in reverse", { tag: "@game-word-search" }, async ({page})=>{
  await page.goto("/play/word-search/");
  await openOptions(page);
  await page.locator('button[data-theme="food"]').click();
  await page.goto("/play/word-search/?daily=2027-01-16");
  const tap = i => page.locator('.ws-cell[data-i="'+i+'"]').click();
  await tap(66);
  await tap(22);
  await expect(page.locator("#ws-found")).toHaveText("1");
  await page.reload();
  await page.locator("[data-resume]").click();
  await expect(page.locator("#ws-found")).toHaveText("1");
  await tap(18);
  await tap(66);
  await expect(page.locator("#ws-found")).toHaveText("2");
});

test("Pyramid restores a single King removal and keeps the next daily separate", { tag: "@game-pyramid" }, async ({page})=>{
  await page.goto("/play/pyramid/?daily=2026-12-16");
  await page.locator('#py-pyramid [aria-label^="K of"][aria-label$="exposed"]').first().click();
  await page.reload();
  await page.locator("[data-resume]").click();
  await expect(page.locator("#py-cleared")).toHaveText("1/28");
  await page.goto("/play/pyramid/?daily=2026-12-17");
  await expect(page.locator("#py-cleared")).toHaveText("0/28");
  await expect(page.locator("[data-resume]")).toHaveCount(0);
});

test("Word Search scores shared starts independently across saves and 365 days", { tag: "@game-word-search" }, async ({ page }) => {
  await page.route("**/play/word-search/**", async route => {
    const response = await route.fetch();
    const body = (await response.text()).replace("function resumeVariant()", `
      window.words = {
        start(day, name) { dailyActive = true; dailySeed = day; theme = name; reset(); },
        commit, resumeState, restoreState
      };
      function resumeVariant()`);
    await route.fulfill({ response, body });
  });
  await page.goto("/play/word-search/");
  const count = await page.evaluate(() => {
    const first = Date.UTC(2026, 11, 15) / 86400000;
    const w = window.words;
    // Suppress celebration overlays while replaying the bank.
    window.SnackPack.celebrate = () => {};
    window.SnackPackShare = null;
    let boards = 0;
    for (const name of ["animals", "food", "nature", "space"]) {
      for (let day = first; day < first + 365; day++) {
        w.start(day, name);
        const paths = Object.values(w.resumeState().placements);
        for (const path of paths) w.commit([...path].reverse());
        if (w.resumeState().found.length !== paths.length ||
            !document.querySelector("#ws-status").textContent.includes("All words found"))
          throw Error(name + " " + day);
        boards++;
      }
    }
    return boards;
  });
  expect(count).toBe(1460);
  await page.evaluate(() => {
    const w = window.words;
    w.start(Date.UTC(2027, 0, 16) / 86400000, "food");
    const old = w.resumeState();
    delete old.foundPaths;
    w.restoreState({ ...old, found: ["PIZZA", "PEACH"] });
  });
  await expect(page.locator("#ws-found")).toHaveText("1");
  await page.evaluate(() => {
    const w = window.words;
    const paths = w.resumeState().placements;
    w.commit(paths.PEACH);
    w.commit(paths.PIZZA);
    w.restoreState(JSON.parse(JSON.stringify(w.resumeState())));
  });
  await expect(page.locator("#ws-found")).toHaveText("2");
});

test("Pyramid Classic clears all 30 daily deals using legal hints and stock draws", { tag: "@game-pyramid" }, async ({ page }) => {
  test.setTimeout(120000);
  for (let day = 0; day < 30; day++) {
    const date = new Date(Date.UTC(2026, 11, 16 + day)).toISOString().slice(0, 10);
    await page.goto("/play/pyramid/?daily=" + date, { waitUntil: "domcontentloaded" });
    await expect(page.locator("#py-status")).toContainText("Verified");
    const result = await page.evaluate(() => {
      const get = selector => document.querySelector(selector);
      for (let i = 0; i < 130 && get("#py-cleared").textContent !== "28/28"; i++) {
        get("#py-hint").click();
        const cards = [...document.querySelectorAll(".py-board .hinted")];
        if (!cards.length) get("#py-draw").click();
        else for (const card of cards) {
          // The first selection rebuilds the board.
          get(card.id ? "#" + card.id : '[data-idx="' + card.dataset.idx + '"]').click();
        }
      }
      return get("#py-cleared").textContent;
    });
    expect(result, date).toBe("28/28");
  }
});
