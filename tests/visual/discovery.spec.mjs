import { test, expect } from "@playwright/test";

for (const width of [390,1280]) {
  test("discovery at " + width, async ({page}, info) => {
    await page.setViewportSize({width,height:844});
    const trackers = [];
    page.on("request", r => { if (/^https:\/\/[^/]*(cloudflareinsights|goatcounter)/.test(r.url())) trackers.push(r.url()); });
    await page.clock.setFixedTime(new Date("2026-12-12T21:00:00Z"));
    for (const path of ["/","/play/","/read/"]) {
      await page.goto(path);
      await page.evaluate(() => document.fonts.ready);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      const logo = page.locator(".studio-logo img");
      expect(await logo.evaluate(img => img.currentSrc.includes("horizontal"))).toBe(width > 1000);
      expect(await page.locator(".hero-preview img, .pick-row img").evaluateAll(imgs => imgs.every(img => img.naturalWidth > 0))).toBe(true);
      if (process.env.DISCOVERY_CAPTURE) await page.screenshot({path:".qa-"+width+"-"+(path.split("/")[1]||"home")+".png"});
      if (path === "/play/") {
        await expect(page.locator(".arcade-tools input")).toBeInViewport();
        await expect(page.locator("#daily-challenge-date")).toContainText("UTC");
        await page.locator(".arcade-tools input").fill("Thirteen");
        await expect(page.locator(".arcade-together")).toBeHidden();
      }
      if (path === "/read/") {
        await expect(page.locator("#read-search")).toBeInViewport();
        await page.locator("#read-search").fill("Pip Sits");
        await expect(page.locator(".read-season")).toBeHidden();
        await expect(page.locator(".read-library-card:visible").first()).toBeVisible();
      }
    }
    expect(trackers).toEqual([]);
  });
}

test("homepage counts use fixed labels and respect local opt-out", async ({page}) => {
  await page.addInitScript(() => { window.SP_EVENTS_DEBUG = []; });
  await page.goto("/?q=private");
  await page.evaluate(() => {
    document.addEventListener("click", e => e.preventDefault());
    document.querySelector(".hero-actions a").click();
    document.querySelector(".pick-row a").click();
  });
  expect(await page.evaluate(() => window.SP_EVENTS_DEBUG)).toEqual(["/home/destination/play","/home/pick/thirteen"]);
  await page.goto("/privacy/");
  await page.locator("#site-counts").click();
  await page.goto("/");
  await page.evaluate(() => {
    document.addEventListener("click", e => e.preventDefault());
    document.querySelector(".hero-actions a").click();
  });
  expect(await page.evaluate(() => window.SP_EVENTS_DEBUG)).toEqual([]);
});

test("a favourite stays local and can be removed", async ({page}) => {
  await page.goto("/read/pip-sits/");
  await page.getByRole("button",{name:"Add to favourites"}).click();
  await page.goto("/read/");
  await page.getByRole("button",{name:"Favourites",exact:true}).click();
  await expect(page.locator(".read-library-card:visible")).toHaveCount(1);
  await page.locator(".read-library-card:visible").click();
  await page.getByRole("button",{name:"Remove from favourites"}).click();
  await page.goto("/read/");
  await page.getByRole("button",{name:"Favourites",exact:true}).click();
  await expect(page.locator(".read-library-card:visible")).toHaveCount(0);
});
