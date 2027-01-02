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
  await page.addInitScript(()=>localStorage.setItem('sp_arcade_visit','{"back":true}'));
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

for (const [device,store] of [["iPhone","apple"],["Android","play"]]) {
  test("Thirteen offers the right app on " + device, { tag: "@game-thirteen" }, async ({browser}) => {
    const page = await browser.newPage({userAgent: device, viewport: {width: 375, height: 830}});
    await page.clock.setFixedTime(new Date("2026-12-13T18:00:00"));
    await page.addInitScript(() => document.addEventListener("click", e => e.preventDefault(), true));
    await page.goto("/play/thirteen/");
    const card = page.locator(".brain-offer");
    await expect(card).toBeVisible();
    await expect(card.locator("[data-store]:visible")).toHaveAttribute("data-store", store);
    await expect(card.locator("p:visible").filter({hasText: "Brain Games Vol 2 includes Standard Thirteen"})).toHaveCount(1);
    await page.evaluate(async () => {
      document.querySelector("#after-game").hidden = false;
      await window.SnackPack.roundComplete();
    });
    const reminder = page.locator("#t-app-reminder");
    await expect(reminder).toBeVisible();
    await expect(reminder.locator("[data-store]:visible")).toHaveAttribute("data-store", store);
    await expect(reminder.locator("strong:visible")).toHaveCount(1);
    await page.close();
  });
}

test("only Thirteen suggests its app after a first finished game", { tag: ["@game-thirteen", "@game-2048"] }, async ({browser}) => {
  for (const game of ["thirteen", "2048"]) {
    const context = await browser.newContext({userAgent: "Android", viewport: {width: 375, height: 830}});
    const page = await context.newPage();
    const finish = () => page.evaluate(async () => {
      document.querySelector("#after-game").hidden = false;
      window.SnackPack.resetOffer();
      await window.SnackPack.roundComplete();
    });
    const prompt = page.locator(".sp-suggestion");
    await page.clock.setFixedTime(new Date("2026-12-13T18:00:00"));
    await page.goto("/play/" + game + "/");
    await finish();
    await expect(prompt).toBeVisible({visible: game === "thirteen"});
    if (game === "thirteen") {
      await finish();
      await expect(prompt).toBeHidden();
      await page.clock.setFixedTime(new Date("2026-12-21T18:00:00"));
      await finish();
      await expect(prompt).toBeVisible();
      await prompt.locator("[data-hide]").click();
      await page.clock.setFixedTime(new Date("2027-03-21T18:00:00"));
      await finish();
      await expect(prompt).toBeHidden();
    }
    await context.close();
  }
});

test("suggestion counts require a visible tab and ignore non-play keys", { tag: "@game-2048" }, async ({browser}) => {
  const page = await browser.newPage({userAgent:"Android", viewport:{width:390,height:844}});
  await page.clock.setFixedTime(new Date("2026-12-13T12:00:00"));
  await page.addInitScript(() => {
    window.SP_EVENTS_DEBUG = [];
    document.addEventListener("click", e => e.preventDefault(), true);
  });
  await page.addInitScript(()=>localStorage.setItem('sp_arcade_visit','{"back":true}'));
  await page.goto("/play/2048/");
  await page.waitForFunction(() => window.__spGameEvents);
  await page.keyboard.press("Control");
  await page.keyboard.press("Shift");
  await page.keyboard.press("PageDown");
  const events = () => page.evaluate(() => window.SP_EVENTS_DEBUG.filter(x => /\/(start|offer-.+|store-.+)$/.test(x)));
  expect(await events()).toEqual([]);
  await page.keyboard.press("ArrowUp");
  await page.evaluate(async () => {
    document.querySelector("#after-game").hidden = false;
    await window.SnackPack.roundComplete();
    window.SnackPack.resetOffer();
    await window.SnackPack.roundComplete();
    Object.defineProperty(document, "hidden", {value:true, configurable:true});
    document.dispatchEvent(new Event("visibilitychange"));
  });
  const prompt = page.locator(".sp-suggestion");
  await prompt.scrollIntoViewIfNeeded();
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  expect(await events()).toEqual(["/arcade/2048/start","/arcade/2048/offer-eligible"]);
  await page.evaluate(() => {
    delete document.hidden;
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect.poll(events).toContain("/arcade/2048/offer-shown");
  await prompt.locator("[data-store=play]").evaluate(a => {a.click();a.click();});
  await prompt.locator("[data-hide]").click();
  expect(await events()).toEqual(["start","offer-eligible","offer-shown","store-result-play","offer-hide"].map(s=>"/arcade/2048/"+s));
  await page.close();
});

test("privacy signals suppress arcade counts", { tag: "@game-2048" }, async ({page}) => {
  await page.addInitScript(() => {
    window.SP_EVENTS_DEBUG = [];
    Object.defineProperty(navigator,"doNotTrack",{value:"yes"});
  });
  await page.goto("/play/2048/");
  await page.keyboard.press("ArrowLeft");
  expect(await page.evaluate(()=>window.SP_EVENTS_DEBUG)).toEqual([]);
});

test("volume three offers match each mobile store and stay out of classroom mode", async ({browser}) => {
  for (const [device,store] of [["iPhone","apple"],["iPad","apple"],["Android","play"]]) {
    const page = await browser.newPage({userAgent:device, viewport:{width:390,height:844}});
    for (const slug of ["chess","backgammon","killer-sudoku"]) {
      await page.goto("/play/"+slug+"/");
      const badge = page.locator(".brain-offer [data-store]:visible");
      await expect(badge).toHaveAttribute("data-store",store);
      const url = new URL(await badge.getAttribute("href"));
      if (store === "apple") {
        expect(url.pathname).toContain("id6851230003");
        expect(url.searchParams.get("ct")).toBe("arcade-"+slug);
      } else {
        expect(url.searchParams.get("id")).toBe("com.snackpackuniverse.braingames3");
      }
    }
    await page.goto("/play/chess/?classroom=1");
    await expect(page.locator(".brain-offer")).toBeHidden();
    await page.close();
  }
});
