import { test, expect } from "@playwright/test";
import fs from "node:fs";

const html = fs.readFileSync("play/thirteen/index.html", "utf8");

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const st = window.setTimeout;
    window.setTimeout = (f, d, ...a) => st(f, Math.min(d || 0, 5), ...a);
  });
});

test("a game on Easy plays to a result, lands in Easy's record, and the level is remembered", async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto("/play/thirteen/");
  await expect(page.locator('.seg [data-level="normal"]')).toHaveAttribute("aria-pressed", "true");
  await page.locator('.seg [data-level="easy"]').evaluate((b) => b.click());
  await expect(page.locator('.seg [data-level="easy"]')).toHaveAttribute("aria-pressed", "true");
  const status = page.locator("#t-status");
  for (let k = 0; k < 4000; k++) {
    if (/win/.test(await status.textContent())) break;
    if (!(await page.locator("#t-play").isDisabled()) || !(await page.locator("#t-pass").isDisabled()) || /Your move/.test(await status.textContent())) {
      // Our turn: pass if we may, else lead the lowest card (3♠ on the first turn).
      if (!(await page.locator("#t-pass").isDisabled())) { await page.locator("#t-pass").click(); continue; }
      const spade3 = page.locator('#t-hand [aria-label="3 of spades"]');
      await ((await spade3.count()) ? spade3 : page.locator("#t-hand .th-card").first()).click();
      if (!(await page.locator("#t-play").isDisabled())) await page.locator("#t-play").click();
      continue;
    }
    await page.waitForFunction(() => /win|Your move/.test(document.querySelector("#t-status").textContent)
      || !!document.querySelector("#t-play:enabled, #t-pass:enabled"));
  }
  await expect(status).toContainText(/win/);
  const rec = await page.evaluate(() => JSON.parse(localStorage.getItem("sp_thirteen_record_easy")));
  expect(rec.won + rec.lost).toBe(1);
  expect(await page.locator("#t-record").textContent()).toBe(`${rec.won}–${rec.lost}`);
  await page.reload();
  await expect(page.locator('.seg [data-level="easy"]')).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#t-record")).toHaveText(`${rec.won}–${rec.lost}`);
  // Other levels keep their own record.
  await page.locator('.seg [data-level="sharp"]').evaluate((b) => b.click());
  await expect(page.locator("#t-record")).toHaveText("0–0");
});

test("solo players can select cards by keyboard and preview a legal opening", async ({ page }) => {
  // An unshuffled deck deals the 3 of spades to the human player.
  await page.addInitScript(() => { Math.random = () => 0.999; window.SP_EVENTS_DEBUG = []; });
  await page.setViewportSize({ width: 320, height: 650 });
  await page.goto("/guides/thirteen-tien-len-rules/");
  await page.getByRole("link", {name: "Practice solo", exact:true}).first().click();
  await expect(page.locator("#t-hand")).toBeInViewport();
  const hand = page.locator("#t-hand button");
  const opener = page.getByRole("button", { name: "3 of spades", exact: true });
  const suggest = page.getByRole("button", { name: "Hint" });
  await expect(opener).toHaveAttribute("aria-pressed", "false");
  await expect(suggest).toBeInViewport({ratio:1});
  await opener.focus();
  await page.keyboard.press("Enter");
  await expect(opener).toBeFocused();
  await expect(opener).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Space");
  await expect(opener).toHaveAttribute("aria-pressed", "false");
  await suggest.click();
  await expect(opener).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#t-play")).toBeEnabled();
  await expect(page.locator("#t-combohint")).toContainText("Suggested:");
  await expect(page.locator("#t-play")).toHaveText(/^Play ./);
  await expect(hand).toHaveCount(13);
  await suggest.click();
  await page.locator("#t-play").click();
  const steps = await page.evaluate(() => window.SP_EVENTS_DEBUG.filter(e => /solo-|first-move/.test(e)));
  expect(steps).toEqual(["/arcade/thirteen/solo-select","/arcade/thirteen/solo-hint","/arcade/thirteen/first-move"]);
  await page.goto("/play/thirteen/?daily=2026-11-18");
  await expect(page.locator("#t-suggest")).toBeHidden();
});

test("cards picked while a computer is thinking stay picked for your turn", async ({ page }) => {
  await page.clock.install();
  await page.addInitScript(() => {
    localStorage.setItem("sp_thirteen_save_random_standard_normal", JSON.stringify({
      schemaVersion: 1, gameVersion: 1, updatedAt: Date.now(), variant: "random-standard-normal",
      payload: {
        phase: "playing", mode: "standard", currentPlayer: 3, winner: null, lastCombo: null, lastPlayerIdx: null,
        isFirstTurn: false, roundStarter: 3, passed: [], selected: [],
        players: [[10, 11], [4, 6], [5, 7], [8, 9]].map((values, id) => ({
          id, name: id === 0 ? "You" : "CPU " + id, hand: values.map((value) => ({ value, suit: 0, id: value + "-0" })),
        })),
      },
    }));
  });
  await page.goto("/play/thirteen/");
  await page.clock.pauseAt(Date.now() + 60_000);
  await page.getByRole("button", { name: "Resume game" }).click();
  const jack = page.getByRole("button", { name: "Jack of spades" });
  await jack.click();
  await expect(page.locator("#t-play")).toBeDisabled();
  await expect(page.locator("#t-combohint")).toHaveText("Picked for your turn: Single.");
  await page.clock.runFor(1_200);
  await expect(page.locator("#t-status")).toContainText("Your move");
  await expect(jack).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#t-play")).toBeEnabled();
});

test("Thirteen offers the Android app once, after two completed solo deals", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-13T12:00:00"));
  await page.addInitScript(() => Object.defineProperty(navigator, "userAgent", {value:"Android"}));
  await page.setViewportSize({ width: 375, height: 812 });
  await page.addInitScript(() => {
    window.SP_EVENTS_DEBUG = [];
    if (new URLSearchParams(location.search).has("fresh")) return;
    const variant = "random-standard-normal";
    const cpuTurn = new URLSearchParams(location.search).has("cpu");
    localStorage.setItem("sp_thirteen_save_random_standard_normal", JSON.stringify({
      schemaVersion: 1, gameVersion: 1, updatedAt: Date.now(), variant,
      payload: {
        phase: "playing", mode: "standard", currentPlayer: cpuTurn ? 1 : 0,
        winner: null, lastCombo: null, lastPlayerIdx: null, isFirstTurn: false,
        roundStarter: 0, passed: [], selected: [],
        players: [6, 7, 8, 9].map((value, id) => ({
          id, name: id === 0 ? "You" : "CPU " + id, hand: [{ value, suit: 0, id: value + "-0" }],
        })),
      },
    }));
  });
  await page.addInitScript(() => localStorage.setItem('sp_arcade_visit','{"back":true}'));
  const reminder = page.locator(".sp-suggestion");
  await page.goto("/play/thirteen/?fresh");
  await page.getByRole("button", { name: "New game" }).click();
  await expect(reminder).toBeHidden();
  for (let deal = 1; deal <= 4; deal++) {
    await page.goto("/play/thirteen/" + (deal === 2 ? "?cpu" : ""));
    await expect(reminder).toBeHidden();
    await page.getByRole("button", { name: "Resume game" }).click();
    if (deal !== 2) {
      await page.getByRole("button", { name: "6 of spades" }).click();
      await page.locator("#t-play").click();
    }
    await expect(page.locator("#t-status")).toContainText(/win/);
    await expect(page.locator("#after-game")).toBeVisible();
    const counts = await page.evaluate(() => window.SP_EVENTS_DEBUG);
    expect(counts.filter(e => e.endsWith("/first-move"))).toHaveLength(deal === 2 ? 0 : 1);
    expect(counts.filter(e => e.endsWith("/round-finish"))).toHaveLength(1);
    if (deal === 3) {
      await page.locator("[data-invite]").click();
      await expect(page.locator(".th-friends-dialog")).toBeVisible();
      await page.keyboard.press("Escape");
    }
    await expect(page).toHaveURL(/\/play\/thirteen\//);
    expect(page.context().pages()).toHaveLength(1);
    if (deal === 2) await expect(reminder).toBeVisible();
    expect(await page.evaluate(() => window.SP_EVENTS_DEBUG.filter((event) => event === "/arcade/thirteen/app-reminder-shown"))).toHaveLength(deal === 2 ? 1 : 0);
    if (deal === 2) {
      const link = reminder.getByRole("link", { name: "Get it on Google Play" });
      await expect(link).toHaveAttribute("href", /play\.google\.com.*braingames2.*thirteen-reminder/);
      await expect(link).toHaveAttribute("target", "_blank");
      await page.context().route("https://play.google.com/**", (route) => route.fulfill({ body: "Store handoff" }));
      const [handoff] = await Promise.all([page.waitForEvent("popup"), link.click()]);
      await expect(handoff).toHaveURL(/play\.google\.com.*thirteen-reminder/);
      expect(await page.evaluate(() => window.SP_EVENTS_DEBUG.filter((event) => event.includes("/store-"))))
        .toEqual(["/arcade/thirteen/store-reminder-click"]);
      await handoff.close();
      await reminder.getByRole("button", { name: "Maybe later" }).click();
      await expect(page.locator("[data-replay]")).toBeFocused();
    }
    await expect(reminder).toBeHidden();
    await expect(page.getByRole("dialog", { name: "Support SnackPack Studios" })).toHaveCount(0);
  }
});

test("the rules table's Classic claims match the engine", () => {
  const E = (() => {
    const engine = html.slice(html.indexOf("// ════ Engine"), html.indexOf("// ════ UI"));
    return new Function("location", engine + "; return { rankValue, identifyCombo, canBeat };")({ search: "" });
  })();
  const c = (value, suit = 0) => ({ value, suit, id: value + "-" + suit });
  // Highest card: 2 in Standard, Ace in Classic (the 2 is the lowest).
  expect(E.rankValue(c(2), "standard")).toBeGreaterThan(E.rankValue(c(1), "standard"));
  expect(E.rankValue(c(2), "classic")).toBeLessThan(E.rankValue(c(3), "classic"));
  expect(E.rankValue(c(1), "classic")).toBeGreaterThan(E.rankValue(c(13), "classic"));
  // 2s in runs: never in Standard, allowed in Classic.
  expect(E.identifyCombo([c(2), c(3, 1), c(4, 2)], "standard")).toBeNull();
  expect(E.identifyCombo([c(2), c(3, 1), c(4, 2)], "classic")?.type).toBe("sequence");
  // Bombs chop 2s in Standard only.
  const two = E.identifyCombo([c(2, 3)], "standard");
  expect(E.canBeat(two, E.identifyCombo([c(2, 2)], "standard"), "standard")).toBe(true);
  const pairs = [c(6), c(6, 1), c(7, 2), c(7, 3), c(8), c(8, 1)];
  expect(E.canBeat(E.identifyCombo(pairs, "standard"), two, "standard")).toBe(true);
  expect(E.canBeat(E.identifyCombo(pairs, "classic"), E.identifyCombo([c(1, 3)], "classic"), "classic")).toBe(false);
  // The page says so.
  expect(html).toContain("the 2 is the <em>lowest</em>");
});

// Search leaders first (Thirteen, 2048), then what classes open, then Hearts (R1, 26 Nov).
test("leaving a linked Daily switches to the casual save without discarding the Daily", async ({ page }) => {
  await page.addInitScript(() => {
    Math.random = () => 0.999;
    const date = new URLSearchParams(location.search).get("daily");
    const day = Math.floor(Date.parse(date + "T00:00:00Z") / 86400000);
    const payload = {
      phase: "playing", mode: "standard", currentPlayer: 0,
      winner: null, lastCombo: null, lastPlayerIdx: null, isFirstTurn: false,
      roundStarter: 0, passed: [], selected: [],
      players: [6, 7, 8, 9].map((value, id) => ({
        id, name: id === 0 ? "You" : "CPU " + id, hand: [{ value, suit: 0, id: value + "-0" }],
      })),
    };
    for (const [variant, key] of [
      ["random-standard-normal", "sp_thirteen_save_random_standard_normal"],
      ["featured-" + day + "-standard-normal", "sp_thirteen_save_featured_" + day + "_standard_normal"],
    ]) localStorage.setItem(key, JSON.stringify({ schemaVersion: 1, gameVersion: 1, variant, updatedAt: Date.now(), payload }));
  });
  await page.goto("/play/thirteen/?daily=2026-11-18&featured=1&fixture=1");
  const dailyKey = "sp_thirteen_save_featured_" + Math.floor(Date.parse("2026-11-18") / 86400000) + "_standard_normal";
  const resume = page.getByRole("button", { name: "Resume game" });
  await expect(resume).toBeVisible();
  await page.getByRole("button", { name: "New game" }).click();
  await expect(page).toHaveURL(/\/play\/thirteen\/\?fixture=1$/);
  await expect(page.locator("#t-daily")).toHaveAttribute("aria-pressed", "false");
  await expect(resume).toHaveCount(1);
  await resume.click();
  await expect(page.getByRole("button", { name: "6 of spades" })).toBeVisible();
  expect(await page.evaluate((key) => localStorage.getItem(key), dailyKey)).not.toBeNull();
  await page.locator('.tb-mode').click();
  await page.locator('.seg [data-mode="standard"]').click();
  await expect(page.getByRole("button", { name: "6 of spades" })).toBeVisible();
});
