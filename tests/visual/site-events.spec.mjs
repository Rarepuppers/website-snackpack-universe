import { test, expect } from "@playwright/test";

// Anonymous GoatCounter counts (play/game-events.js, read/read-events.js).
// window.SP_EVENTS_DEBUG = [] makes both scripts collect event paths instead of
// sending them, so these tests read exactly what production would send.
// Disclosed at /privacy/arcade/ — change that page with anything here.

async function debugPage(page, extra) {
  await page.addInitScript((gpc) => {
    window.SP_EVENTS_DEBUG = [];
    if (gpc) Object.defineProperty(Navigator.prototype, "globalPrivacyControl", { get: () => true });
  }, !!(extra && extra.gpc));
}
const events = (page) => page.evaluate(() => window.SP_EVENTS_DEBUG.slice());
async function hide(page) {
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" });
    document.dispatchEvent(new Event("visibilitychange"));
  });
}

test("a game page counts start, one time band, and a win — not the page view", { tag: "@game-2048" }, async ({ page }) => {
  await debugPage(page);
  await page.goto("/play/2048/");
  await page.waitForFunction(() => window.__spGameEvents === true);
  expect(await events(page)).toEqual([]);

  await page.locator(".game-stage").first().click({ position: { x: 20, y: 20 } });
  await page.evaluate(() => window.SnackPack.celebrate({ delay: 999999 }));
  await page.evaluate(() => window.SnackPack.celebrate({ delay: 999999 })); // within 5 s: one win
  await hide(page);
  await hide(page);
  expect(await events(page)).toEqual(["/arcade/2048/start", "/arcade/2048/win", "/arcade/2048/time-under-1m"]);
});

test("no time band is sent for a game page that was never played", { tag: "@game-2048" }, async ({ page }) => {
  await debugPage(page);
  await page.goto("/play/2048/");
  await page.waitForFunction(() => window.__spGameEvents === true);
  await hide(page);
  expect(await events(page)).toEqual([]);
});

test("today's daily puzzle is counted once", { tag: "@game-sudoku" }, async ({ page }) => {
  await debugPage(page);
  await page.goto("/play/sudoku/?daily=" + new Date().toISOString().slice(0, 10));
  await page.waitForFunction(() => window.__spGameEvents === true && !!window.SnackPackDaily);
  await page.evaluate(() => { window.SnackPackDaily.recordIfDaily("Solved"); window.SnackPackDaily.recordIfDaily("Solved"); });
  expect(await events(page)).toEqual(["/arcade/sudoku/daily"]);
});

test("Global Privacy Control sends nothing", { tag: "@game-2048" }, async ({ page }) => {
  await debugPage(page, { gpc: true });
  await page.addInitScript(() => { Math.random = () => 0.999; });
  await page.goto("/play/2048/");
  await page.waitForTimeout(300);
  await page.locator(".game-stage").first().click({ position: { x: 20, y: 20 } });
  await page.keyboard.press("ArrowUp");
  await expect(page.locator("#g-tiles .g2048-tile")).toHaveCount(3);
  await page.evaluate(() => window.SnackPack.celebrate({ delay: 999999 }));
  await hide(page);
  expect(await events(page)).toEqual([]);
  await page.goto("/guides/thirteen-tien-len-rules/");
  await page.evaluate(() => window.addEventListener("click", (e) => e.preventDefault()));
  await page.getByRole("link", { name: "Practice solo", exact: true }).first().click();
  expect(await events(page)).toEqual([]);
});

test("the Thirteen guide puts the quick rules first and counts one play click", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await debugPage(page);
  await page.goto("/guides/thirteen-tien-len-rules/");
  await page.waitForFunction(() => window.__spGameEvents === true);
  await expect(page).toHaveTitle("Thirteen Card Game Rules: How to Play 13 (Tiến Lên) + PDF");
  await expect(page.locator("#strategy")).toHaveText("Thirteen strategy practice");
  const rules = page.getByRole("heading", { name: "Thirteen rules at a glance" });
  await expect(rules).toBeInViewport();
  await expect(page.getByRole("heading", { name: "Example opening trick" })).toBeVisible();
  expect(await events(page)).toEqual([]);
  await page.getByRole("link", { name: "Print the rules (PDF)" }).click();
  expect(await events(page)).toEqual([]);
  await page.evaluate(() => window.addEventListener("click", (e) => e.preventDefault()));
  const play = page.getByRole("link", { name: "Practice solo", exact: true }).first();
  await expect(play).toHaveAttribute("href", "../../play/thirteen/#solo");
  await play.focus();
  await play.press("Enter");
  await play.click();
  expect(await events(page)).toEqual(["/arcade/thirteen/guide-to-play"]);
});

test("Thirteen counts the store badge and reminder separately", { tag: "@game-thirteen" }, async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('sp_arcade_visit','{"back":true}'));
  await debugPage(page);
  await page.goto("/play/thirteen/");
  await page.waitForFunction(() => window.__spGameEvents === true);
  const badge = page.locator('.brain-offer a[data-store=play]');
  const reminder = page.locator('.sp-suggestion a[data-store=play]');
  await expect(badge).toBeVisible();
  await expect(reminder).toBeHidden();
  await page.evaluate(() => {
    document.getElementById("t-app-reminder").hidden = false;
    window.addEventListener("click", (event) => event.preventDefault());
    window.addEventListener("auxclick", (event) => event.preventDefault());
  });
  await badge.click({ button: "middle" });
  await badge.click();
  // A CPU turn can redraw the table and hide this forced end-of-deal fixture.
  await page.evaluate(() => { document.getElementById("t-app-reminder").hidden = false; });
  await reminder.press("Enter");
  expect((await events(page)).filter(x => x.includes("/store-"))).toEqual([
    "/arcade/thirteen/store-badge-click",
    "/arcade/thirteen/store-reminder-click",
  ]);
});

test("off the production host, nothing is sent", { tag: "@game-2048" }, async ({ page }) => {
  const hits = [];
  page.on("request", (r) => { if (r.url().includes("goatcounter")) hits.push(r.url()); });
  await page.goto("/play/2048/");
  await page.waitForTimeout(300);
  await page.locator(".game-stage").first().click({ position: { x: 20, y: 20 } });
  await page.keyboard.press("ArrowLeft");
  await hide(page);
  expect(await page.evaluate(() => window.__spGameEvents)).toBeUndefined();
  expect(hits).toEqual([]);
});

test("the hub counts the opened tile and where it sat", async ({ page }) => {
  await debugPage(page);
  await page.goto("/play/");
  await page.waitForFunction(() => window.__spGameEvents === true);
  // Keep the page here so the collected events can be read.
  await page.evaluate(() => window.addEventListener("click", (e) => e.preventDefault()));
  const first = page.locator("#games .game-grid a.game-tile").first();
  const href = await first.getAttribute("href");
  const slug = href === "/atlas-quest/" ? "atlas-quest" : href.replace(/^(\.\/|\/play\/)/, "").replace(/\/$/, "");
  await first.click();
  expect((await events(page)).filter(e=>!/(hub|rotation|suggested)-view$/.test(e))).toEqual(["/arcade/"+slug+"/grid-open", "/arcade/hub/" + slug, "/arcade/hub-position/1-5"]);

  const later = page.locator("#games .game-grid a.game-tile").nth(14);
  await later.scrollIntoViewIfNeeded();
  await later.click();
  expect((await events(page)).filter(e=>e.includes("/hub-position/"))[1]).toBe("/arcade/hub-position/13-plus");
});

test("a book counts start, finish, read-to-me and the PDF, each once", async ({ page }) => {
  await debugPage(page);
  await page.addInitScript(() => {
    // Headless speech may be missing; a stub keeps "Read to me" on the page.
    window.speechSynthesis = { getVoices: () => [], speak: () => {}, cancel: () => {}, speaking: false };
    window.SpeechSynthesisUtterance = function (t) { this.text = t; };
  });
  await page.goto("/read/pip-sits/");
  await page.waitForFunction(() => window.__spReadEvents === true);
  await page.waitForTimeout(900);
  expect(await events(page)).toEqual([]); // opening the hero is not reading

  await page.locator("#page-1").scrollIntoViewIfNeeded();
  await expect.poll(() => events(page)).toEqual(["/books/pip-sits/start"]);

  await page.locator("#page-2 .read-aloud-btn").click();
  await page.locator(".story-finish-card").scrollIntoViewIfNeeded();
  await expect.poll(() => events(page)).toContain("/books/pip-sits/finish");
  await page.evaluate(() => window.addEventListener("click", (e) => e.preventDefault()));
  await page.locator('a[href$=".pdf"]').first().click();
  await page.locator('a[href$=".pdf"]').first().click();
  expect((await events(page)).filter(x=>x.startsWith("/books/"))).toEqual(["/books/pip-sits/start", "/books/pip-sits/listen", "/books/pip-sits/finish", "/books/pip-sits/pdf"]);
});

test("the shelf measures visible covers separately from reading", async ({ page }) => {
  await debugPage(page);
  await page.goto("/read/");
  await expect.poll(() => events(page)).toContain("/library/pip-sits/popular-view");
  expect(await page.evaluate(() => window.__spReadEvents)).toBeUndefined();
  expect((await events(page)).some(e=>e.startsWith("/books/"))).toBe(false);
});

test("the bookshelf and printable guide send readers to distinct ABC campaigns", async ({ page }) => {
  await page.route("https://static.cloudflareinsights.com/**", (route) => route.abort());
  await page.route("https://play.google.com/**", (route) => route.fulfill({ body: "Google Play" }));
  for (const [path, campaign] of [
    ["/read/", "read-shelf"],
    ["/guides/free-printable-decodable-readers/", "free-printable-decodable-readers"],
  ]) {
    await page.goto(path);
    const listing = page.waitForURL("https://play.google.com/store/apps/details?**");
    await page.getByRole("link", { name: "Try SnackPack ABC", exact: true }).click();
    await listing;
    const url = new URL(page.url());
    expect(url.searchParams.get("id")).toBe("com.snackpackuniverse.abcalphabet");
    const referrer = new URLSearchParams(url.searchParams.get("referrer"));
    expect(referrer.get("utm_source")).toBe("website");
    expect(referrer.get("utm_campaign")).toBe(campaign);
  }
});

test("the hub leads with the played games and offers a friend row", async ({ page }) => {
  await debugPage(page);
  await page.goto("/play/");
  await page.waitForFunction(() => window.__spGameEvents === true);
  const featured = await page.locator("#games .game-grid a.game-tile").evaluateAll((tiles) =>
    tiles.filter(t => !t.closest("[hidden]")).slice(0, 5).map((t) => new URL(t.href).pathname));
  expect(featured).toEqual(["/play/thirteen/", "/play/2048/", "/play/connect-4/", "/play/snacky-worm/", "/play/hearts/"]);

  const row = page.locator(".arcade-together-grid a");
  await expect(row).toHaveCount(4);
  await page.evaluate(() => window.addEventListener("click", (e) => e.preventDefault()));
  await row.first().click();
  expect((await events(page)).filter(e=>!/(hub|rotation|suggested)-view$/.test(e))).toEqual(["/arcade/hub/connect-4", "/arcade/hub-position/together"]);

  if (await page.isVisible('.hub-filter-toggle')) await page.click('.hub-filter-toggle');
  await page.locator('[data-category="together"]').click();
  const shown = await page.locator("#games .game-grid .game-tile-wrap:not([hidden]) a.game-tile").evaluateAll((t) => t.map((a) => {
    const url = new URL(a.href);
    return url.pathname + url.search;
  }));
  expect(shown).toContain("/play/together/?game=connect-4");
  expect(shown).not.toContain("/play/chess/");
  expect(shown).toContain("/play/together/?game=chess");
  expect(shown).not.toContain("/play/sudoku/");
});

test("the homepage leads with free games and books on fresh and returning visits", async ({ page }) => {
  const games = page.locator(".hero-actions").getByRole("link", { name: "Play free games" });
  const books = page.locator(".hero-actions").getByRole("link", { name: "Read free books" });
  await page.goto("/");
  await expect(games).toHaveAttribute("href", "/play/");
  await expect(books).toHaveAttribute("href", "/read/");
  await page.reload();
  await expect(games).toBeVisible();
  await expect(books).toBeVisible();
  await expect(page.locator('.hero-quick a[href="/play/typing/"]')).toBeVisible();
  await expect(page.locator('.hero-quick a[href="/play/math-facts/"]')).toBeVisible();
});

test("rotation, search and picker count placements without copying queries", async ({ page }) => {
  await debugPage(page);
  await page.goto("/play/");
  await page.waitForFunction(() => window.__spGameEvents);
  await page.evaluate(() => window.addEventListener("click", e => {
    if (e.target.closest("a")) e.preventDefault();
  }));
  const trial = page.locator('.game-grid [data-discovery="rotation"]');
  await expect(trial).toHaveCount(3);
  const id = await trial.first().getAttribute("data-slug");
  await trial.first().click();
  await expect.poll(() => events(page)).toContain("/arcade/" + id + "/rotation-view");
  expect(await events(page)).toContain("/arcade/" + id + "/rotation-open");
  await page.locator(".arcade-search input").fill("Tiến Lên");
  await page.locator('.game-grid [data-slug="thirteen"]').click();
  await expect.poll(() => events(page)).toContain("/arcade/thirteen/search-view");
  await page.locator(".hub-pick").click();
  await page.locator(".hub-picker a").click();
  expect(await events(page)).toEqual(expect.arrayContaining(["/arcade/thirteen/search-open", "/arcade/thirteen/picker-open"]));
  expect((await events(page)).join(" ")).not.toContain("Tiến");
});

test("Thirteen accepts a pasted invite but never follows a different host", { tag: "@game-thirteen" }, async ({ page }) => {
  await page.setViewportSize({width:320,height:720});
  await page.goto("/play/thirteen/#online");
  const input = page.locator("#th-code");
  await input.fill("https://example.org/play/thirteen/?room=ABCDEF");
  await input.press("Enter");
  await expect(page.locator("[data-join] + [data-error]")).toContainText("six letters");
  await input.fill("https://www.snackpackuniverse.com/play/thirteen/?room=abcdef&other=extra");
  await input.press("Enter");
  await expect(page).toHaveURL(/\/play\/thirteen\/\?room=ABCDEF$/);
});

test.describe("Rummy 500 mobile rules", () => {
  test.use({ hasTouch: true, isMobile: true });
  for (const [width, height] of [[320, 568], [390, 844]]) {
    for (const [anchor, pile] of [["rules-and-scoring", "stock"], ["how-to-play", "discard"]]) {
      test(`${anchor} returns to the table at ${width}px`, { tag: "@game-rummy-500" }, async ({ page }) => {
        await page.setViewportSize({ width, height });
        await debugPage(page);
        await page.goto("/play/rummy-500/#" + anchor);
        const link = page.locator("#" + anchor + ' + a[href="#play"]');
        await expect(link).toHaveText("Play Rummy 500");
        await expect(link).toBeInViewport({ ratio: 1 });
        expect((await link.boundingBox()).height).toBeGreaterThanOrEqual(44);
        await link.tap();
        await expect(page).toHaveURL(/#play$/);
        for (const id of ["stock", "discard"]) {
          await expect(page.locator("#rm-" + id)).toBeInViewport({ ratio: 1 });
        }
        const moves = async () => (await events(page)).filter(e => /\/(start|first-draw|first-placement)$/.test(e));
        expect(await moves()).toEqual([]);
        await page.locator("#rm-" + pile).tap();
        await expect.poll(moves).toEqual(["/arcade/rummy-500/start", "/arcade/rummy-500/first-draw"]);
      });
    }
  }
});

test("Vol 3 warm-ups explain each move and count attempts only once", async ({page}) => {
  await debugPage(page);
  await page.setViewportSize({width:320,height:800});
  await page.goto("/apps/snackpack-brain-games-vol-3/?via=vol1#sudoku");
  for (const [id,answer,feedback] of [["sudoku","6","Exactly"],["chess","a8","Mate!"],["backgammon","Both","You win!"]]) {
    const card = page.locator("#"+id);
    await card.locator("button").filter({hasNotText:answer}).first().click();
    await card.getByRole("button",{name:answer,exact:true}).press("Enter");
    await expect(card.getByRole("status")).toContainText(feedback);
    await expect(card.locator('[aria-pressed="true"]')).toHaveText(answer);
    expect((await events(page)).filter(x=>x==="/storefront/vol3/sample/"+id)).toHaveLength(1);
  }
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(320);
  await page.evaluate(()=>document.addEventListener("click",e=>e.preventDefault(),true));
  await page.locator(".shop-offer [data-platform=apple]").click();
  expect((await events(page)).filter(x=>x.startsWith("/storefront/vol3/vol1/"))).toEqual([
    "/storefront/vol3/vol1/view","/storefront/vol3/vol1/apple-tap"
  ]);
});

test("Vol 3 ignores arbitrary campaign values and honours privacy controls", async ({page}) => {
  await debugPage(page);
  await page.goto("/apps/snackpack-brain-games-vol-3/?via=unknown");
  expect(await events(page)).not.toContain("/storefront/vol3/unknown/view");
  await page.evaluate(()=>localStorage.setItem("sp.analytics.off","1"));
  await page.goto("/apps/snackpack-brain-games-vol-3/?via=home");
  await page.locator("#chess button").first().click();
  await expect(page.locator("#chess [role=status]")).not.toBeEmpty();
  expect(await events(page)).toEqual([]);
});
