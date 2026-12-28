import { test, expect } from "@playwright/test";

// /go/* pages exist only to be counted by Cloudflare Web Analytics before they
// hand the visitor on to Google Play. Until 2026-10-24 they redirected from an
// inline script, before the deferred beacon had even run, so Cloudflare
// recorded 0 /go/ views in 28 days and "nobody clicks through to Play" was a
// measurement failure.
//
// The stub beacon reports the way the real one was measured to: one request to
// /cdn-cgi/rum right after window load. Play is stubbed so nothing leaves the
// test machine.

test.use({ userAgent: "Mozilla/5.0 Chrome/130.0" });
const GO = "https://www.snackpackuniverse.com/go/arcade/thirteen/braingames2/";

async function stub(page, { beacon }) {
  // Exercise the live hostname with local fixtures.
  await page.addInitScript(() => Object.defineProperty(navigator, "webdriver", { value: false }));
  await page.route("https://www.snackpackuniverse.com/**", async route => {
    const path = new URL(route.request().url()).pathname;
    const response = await page.request.get("http://127.0.0.1:4173" + path);
    await route.fulfill({ response });
  });
  const events = [];
  await page.route("https://static.cloudflareinsights.com/**", (route) => {
    if (beacon === "blocked") return route.abort();
    return route.fulfill({
      contentType: "application/javascript",
      body: `addEventListener("load", function () {
        var x = new XMLHttpRequest();
        x.open("POST", "https://cloudflareinsights.com/cdn-cgi/rum");
        x.send("{}");
      });`,
    });
  });
  await page.route("https://cloudflareinsights.com/cdn-cgi/rum", (route) => {
    events.push("rum");
    return route.fulfill({ status: 204, headers: { "access-control-allow-origin": "*" } });
  });
  await page.route("https://play.google.com/**", (route) => {
    events.push("play");
    return route.fulfill({ contentType: "text/html", body: "<title>Play stub</title>" });
  });
  return events;
}

for (const campaign of ["thirteen", "thirteen-qr", "thirteen-reminder"]) {
  test(`${campaign} reports the view to Cloudflare and preserves its Play campaign`, async ({ page }) => {
    const events = await stub(page, { beacon: "ok" });
    await page.goto(`https://www.snackpackuniverse.com/go/arcade/${campaign}/braingames2/`, { waitUntil: "commit" });
    await page.waitForURL(/play\.google\.com/, { timeout: 5_000 });
    expect(events).toEqual(["rum", "play"]);
    const playUrl = new URL(page.url());
    expect(playUrl.searchParams.get("id")).toBe("com.snackpackuniverse.braingames2");
    expect(new URLSearchParams(playUrl.searchParams.get("referrer")).get("utm_campaign")).toBe(campaign);
  });
}

test("a blocked beacon does not strand the visitor", async ({ page }) => {
  const events = await stub(page, { beacon: "blocked" });
  const start = Date.now();
  await page.goto(GO, { waitUntil: "commit" });
  await page.waitForURL(/play\.google\.com/, { timeout: 5_000 });
  expect(events).toEqual(["play"]);
  expect(Date.now() - start).toBeLessThan(3_000);
});

test("the page shows a working link while it waits", async ({ page }) => {
  await stub(page, { beacon: "ok" });
  // Hold the beacon's report so the page stays put long enough to read.
  await page.route("https://cloudflareinsights.com/cdn-cgi/rum", () => {});
  await page.addInitScript(() => { window.setTimeout = () => 0; });
  await page.goto(GO);
  const link = page.locator("#go-link");
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute("href", /^https:\/\/play\.google\.com\/store\/apps\/details\?id=com\.snackpackuniverse\.braingames2&referrer=/);
});

// Apps on the App Store: their interstitials send iPhone and iPad visitors to
// Apple and everyone else to Play (build-go-links.mjs APP_STORE).
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";
const IPAD = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15";
const ANDROID = "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";

async function device(browser, ua, touch) {
  const context = await browser.newContext({ userAgent: ua, hasTouch: touch, isMobile: touch && ua !== IPAD });
  if (ua === IPAD) {
    // iPadOS Safari reports a Mac; the page tells them apart by touch points.
    await context.addInitScript(() => {
      Object.defineProperty(navigator, "platform", { get: () => "MacIntel" });
      Object.defineProperty(navigator, "maxTouchPoints", { get: () => 5 });
    });
  }
  const page = await context.newPage();
  await page.route("https://apps.apple.com/**", (route) => route.fulfill({ contentType: "text/html", body: "<title>App Store stub</title>" }));
  await stub(page, { beacon: "ok" });
  return { context, page };
}

for (const [name, ua, touch, expected] of [
  ["iPhone", IPHONE, true, /^https:\/\/apps\.apple\.com\/us\/app\/snackpack-brain-games\/id6837927540$/],
  ["iPad", IPAD, true, /^https:\/\/apps\.apple\.com\/us\/app\/snackpack-brain-games\/id6837927540$/],
  ["Android", ANDROID, true, /^https:\/\/play\.google\.com\/store\/apps\/details\?id=com\.snackpackuniverse\.braingames&/],
]) {
  test(`an ${name} visitor goes to the right store for an app on both`, async ({ browser }) => {
    const { context, page } = await device(browser, ua, touch);
    await page.goto("/go/arcade/hearts/braingames/", { waitUntil: "commit" });
    await page.waitForURL(expected, { timeout: 5_000 });
    await context.close();
  });
}

test("an iPhone visitor reaches the App Store from Thirteen and its printed code", async ({ browser }) => {
  for (const campaign of ["thirteen", "thirteen-qr"]) {
    const { context, page } = await device(browser, IPHONE, true);
    await page.goto(`/go/arcade/${campaign}/braingames2/`, { waitUntil: "commit" });
    await page.waitForURL(/apps\.apple\.com\/us\/app\/thirteen-ludo-brain-games\/id6850524240$/, { timeout: 5_000 });
    await context.close();
  }
});

test("an iPhone visitor reaches Brain Games Vol 3 from Sokoban", async ({ browser }) => {
  const { context, page } = await device(browser, IPHONE, true);
  await page.goto("/go/arcade/sokoban/braingames3/", { waitUntil: "commit" });
  await page.waitForURL(/apps\.apple\.com\/us\/app\/brain-games-3-chess-sudoku\/id6851230003$/, { timeout: 5_000 });
  await context.close();
});

test("an iPhone visitor stays on Play for an app that is not on the App Store", async ({ browser }) => {
  const { context, page } = await device(browser, IPHONE, true);
  await page.goto("/go/app-page/snack-stacker/snackstacker/", { waitUntil: "commit" });
  await page.waitForURL(/play\.google\.com/, { timeout: 5_000 });
  await context.close();
});

test("iPhone players only see compatible badges", { tag: ["@game-typing", "@game-flappy-snacky", "@game-sokoban"] }, async ({ browser }) => {
  const { context, page } = await device(browser, IPHONE, true);
  await page.goto("/play/typing/");
  await expect(page.locator(".brain-offer [data-store]:visible")).toHaveAttribute("href", /id6840190050/);
  await page.goto("/play/flappy-snacky/");
  await expect(page.locator(".brain-offer [data-store]:visible")).toHaveAttribute("href", /id6850524240/);
  await page.goto("/play/sokoban/");
  await expect(page.locator(".brain-offer [data-store]:visible")).toHaveAttribute("href", /id6851230003\?.*ct=arcade-sokoban&/);
  await context.close();
});
