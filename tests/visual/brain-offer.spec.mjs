import { focusedGames, gameTags } from "./helpers/focused-games.mjs";
import { test, expect } from "@playwright/test";

const sources = "arcade-index tripeaks 2048 cascade checkers connect-4 freecell hearts kakuro mahjong memory-match minesweeper pinball reversi solitaire spades sudoku word-search".split(" ");

test("Brain Games badges match each arcade source and count once per store", { tag: gameTags(sources) }, async ({page}) => {
  await page.addInitScript(() => {
    window.SP_EVENTS_DEBUG = [];
    document.addEventListener("click", e => e.preventDefault(), true);
  });
  for (const source of sources) {
    if (focusedGames && !focusedGames.includes(source)) continue;
    await page.goto(source === "arcade-index" ? "/play/" : "/play/" + source + "/");
    await page.waitForFunction(() => window.__spGameEvents);
    const card = page.locator(".brain-offer");
    await card.scrollIntoViewIfNeeded();
    await expect(card).toHaveAttribute("data-arcade-source", source);
    await expect(card.locator("[data-store=apple]")).toHaveAttribute("href", /apps\.apple\.com\/us\/app\/snackpack-brain-games\/id6837927540\?/);
    await expect(card.locator("[data-store=play]")).toHaveAttribute("href", "https://play.google.com/store/apps/details?id=com.snackpackuniverse.braingames&referrer=utm_source%3Dwebsite%26utm_medium%3Darcade%26utm_campaign%3D" + source);
    for (const store of ["apple","play"]) {
      const badge = card.locator("[data-store=" + store + "] img");
      await expect(badge).toBeVisible();
      await badge.evaluate(img => { img.click(); img.click(); });
    }
    expect(await page.evaluate(() => window.SP_EVENTS_DEBUG.filter(x => x.includes("/store-"))))
      .toEqual(["apple","play"].map(store => "/arcade/" + source + "/store-badge-" + store));
  }
});

for (const [device,store] of [["iPhone","apple"],["iPad","apple"],["Android","play"]]) {
  test(device + " shows the right store with analytics disabled", { tag: "@game-solitaire" }, async ({browser}) => {
    const page = await browser.newPage({ userAgent: device === "iPad" ? "Macintosh" : device,
      viewport: {width: device === "iPad" ? 1024 : 375, height: 830} });
    await page.addInitScript(ipad => {
      window.SP_EVENTS_DEBUG = [];
      if (ipad) {
        Object.defineProperty(navigator,"platform",{value:"MacIntel"});
        Object.defineProperty(navigator,"maxTouchPoints",{value:5});
      }
      Object.defineProperty(navigator,"globalPrivacyControl",{value:true});
      document.addEventListener("click", e => e.preventDefault(), true);
    }, device === "iPad");
    await page.goto("/play/solitaire/");
    await expect(page.locator(".brain-offer [data-store]:visible")).toHaveAttribute("data-store",store);
    await expect(page.locator(".brain-codes")).toBeHidden();
    await page.locator(".brain-offer [data-store]:visible").click();
    expect(await page.evaluate(() => window.SP_EVENTS_DEBUG)).toEqual([]);
    await page.close();
  });
}

test("iOS game prompt and store badge have distinct click counts", { tag: "@game-2048" }, async ({browser}) => {
  const page = await browser.newPage({userAgent:"iPhone"});
  await page.clock.setFixedTime(new Date("2026-12-13T12:00:00"));
  await page.addInitScript(() => {
    window.SP_EVENTS_DEBUG = [];
    document.addEventListener("click", e => e.preventDefault(), true);
  });
  await page.goto("/play/2048/");
  await page.waitForFunction(() => window.__spGameEvents);
  await page.evaluate(async () => {
    document.querySelector("#after-game").hidden = false;
    await window.SnackPack.roundComplete();
    window.SnackPack.resetOffer();
    await window.SnackPack.roundComplete();
  });
  await page.locator(".sp-suggestion [data-store=apple]").click();
  await page.locator(".brain-offer [data-store=apple]").click();

  expect(await page.evaluate(() => window.SP_EVENTS_DEBUG.filter(x => x.includes("/store-"))))
    .toEqual(["/arcade/2048/store-result-apple","/arcade/2048/store-badge-apple"]);
  await page.close();
});

test("every arcade card and footer matches its destination", { tag: "@game-all" }, async ({page}) => {
  test.setTimeout(120000);
  const fs = await import("node:fs");
  const {apps,games} = JSON.parse(fs.readFileSync("data/arcade-offers.json","utf8"));
  expect(Object.keys(games)).toHaveLength(55);
  // Lilyhook has its own badges outside the Brain Games catalog.
  const destinations = { "lilyhook-bay": {}, ...games };
  for (const game of focusedGames ?? []) expect(destinations).toHaveProperty(game);
  for (const [source,{app,appleApp}] of Object.entries(destinations)) {
    if (focusedGames && !focusedGames.includes(source)) continue;
    if (["last-bastion","atlas-quest"].includes(source)) continue;
    const hub = source === "arcade-index";
    await page.goto(hub ? "/play/" : "/play/"+source+"/");
    const tip = page.locator(".foot-support a");
    await expect(tip).toHaveAttribute("href","https://buy.stripe.com/14A00k7Gi4TF3wl6AL0VO04?client_reference_id=play-"+(hub?"hub":source)+"-badge");
    const card = page.locator(".brain-offer");
    await expect(card).toHaveCount(app ? 1 : 0);
    if (source === "lilyhook-bay") {
      await expect(page.locator('.store-badge-link[data-store="apple"]')).toHaveAttribute("href", /\/id6849797308\?.*ct=arcade-lilyhook-bay&/);
      await expect(page.locator('.store-badge-link[data-store="play"]')).toHaveAttribute("href", "/go/arcade/lilyhook-bay/bobberbay/");
    }
    if (!app) continue;
    const {play} = apps[app];
    const {apple} = apps[appleApp ?? app];
    const url = new URL(await card.locator("[data-store=play]").getAttribute("href"));
    expect(url.origin+url.pathname).toBe("https://play.google.com/store/apps/details");
    expect(url.searchParams.get("id")).toBe(play);
    expect(url.searchParams.get("referrer")).toBe("utm_source=website&utm_medium=arcade&utm_campaign="+source);
    const ios = card.locator("[data-store=apple]");
    await expect(ios).toHaveCount(apple ? 1 : 0);
    if (apple) await expect(ios).toHaveAttribute("href",new RegExp("/id"+apple+"[?].*ct="+(hub ? source : "arcade-"+source)+"&"));
  }
});

for (const [device,store,app] of [["iPhone","apple","Snackpack Brain Games has Hearts"],["Android","play","Brain Games Vol 2 includes Standard Thirteen"]]) {
  test("Thirteen offers the right app on " + device, { tag: "@game-thirteen" }, async ({browser}) => {
    const page = await browser.newPage({userAgent: device, viewport: {width: 375, height: 830}});
    await page.clock.setFixedTime(new Date("2026-12-13T18:00:00"));
    await page.addInitScript(() => document.addEventListener("click", e => e.preventDefault(), true));
    await page.goto("/play/thirteen/");
    const card = page.locator(".brain-offer");
    await expect(card).toBeVisible();
    await expect(card.locator("[data-store]:visible")).toHaveAttribute("data-store", store);
    await expect(card.locator("p:visible").filter({hasText: app})).toHaveCount(1);
    await expect(card.locator("[data-store-copy]:visible")).toHaveCount(1);
    await page.evaluate(async () => {
      document.querySelector("#after-game").hidden = false;
      await window.SnackPack.roundComplete();
      window.SnackPack.resetOffer();
      await window.SnackPack.roundComplete();
    });
    const reminder = page.locator("#t-app-reminder");
    await expect(reminder).toBeVisible();
    await expect(reminder.locator("[data-store]:visible")).toHaveAttribute("data-store", store);
    await expect(reminder.locator("strong:visible")).toHaveCount(1);
    await page.close();
  });
}
