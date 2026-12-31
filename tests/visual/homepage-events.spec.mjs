import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

test.use({ timezoneId: "America/New_York" });

test("the homepage promotes Thanksgiving from a week before the fourth Thursday", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-11-19T04:59:00Z"));
  await page.goto("/");
  await expect(page.locator(".hero-card picture")).toBeVisible();
  await expect(page.getByRole("link", { name: "Browse holidays and events" })).toBeVisible();

  await page.clock.setFixedTime(new Date("2026-11-19T05:01:00Z"));
  await page.reload();
  const feature = page.getByRole("link", { name: /Thanksgiving at the Harvest Table/ });
  await expect(feature).toBeVisible();
  await feature.click();
  await expect(page).toHaveURL(/\/read\/events\/thanksgiving\/$/);
  await expect(page.getByRole("heading", { name: "Thanksgiving stories" })).toBeVisible();
  await page.getByRole("link", { name: "Everybody Brought Potatoes", exact: true }).click();
  const next = page.locator(".story-next").filter({ hasText: "Next Thanksgiving story" });
  await next.getByRole("link", { name: /Corgi-on-the-Cob and the Harvest Table/ }).click();
  await expect(page.locator(".story-next").filter({ hasText: "Next Thanksgiving story" })).toHaveCount(0);
});

test("the hero changes at local midnight in an open tab even with Classic selected", async ({ page }) => {
  const beforeMidnight = new Date("2026-11-27T04:59:55Z");
  await page.clock.install({ time: beforeMidnight });
  await page.clock.pauseAt(beforeMidnight);
  await page.addInitScript(() => localStorage.setItem("snackpack.seasonal-appearance.v1", "classic"));
  await page.goto("/");
  await expect(page.locator("[data-home-feature='thanksgiving']")).toBeVisible();
  await expect(page.locator("[data-home-feature='christmas']")).toBeHidden();

  await page.clock.fastForward(6_000);
  await expect(page.locator("[data-home-feature='thanksgiving']")).toBeHidden();
  const christmas = page.getByRole("link", { name: /Christmas in the Woods/ });
  await expect(christmas).toBeVisible();
  await expect(christmas.locator(".home-event-art")).toHaveCSS("background-image", /christmas\/banner-720w\.webp/);
  await christmas.click();
  await expect(page).toHaveURL(/\/read\/events\/christmas\/$/);
});

test("the iOS lineup sits below the Christmas banner and links each listed iOS app to its Apple listing", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.clock.setFixedTime(new Date("2026-11-29T18:00:00Z"));
  await page.goto("/");
  const christmas = page.getByRole("link", { name: /Christmas in the Woods/ });
  const ios = page.getByRole("region", { name: "SnackPack on iOS" });
  await expect(christmas).toBeVisible();
  const catalog = JSON.parse(readFileSync(new URL("../../data/app-catalog.json", import.meta.url), "utf8"));
  const apps = catalog.filter(app => app.apple);
  // Phones show four apps from each list. "See all apps" leads to the rest.
  await expect(ios.locator("li:visible")).toHaveCount(4);
  await expect(page.getByRole("region", { name: "New on Google Play" }).locator("li:visible")).toHaveCount(4);
  await expect(ios.getByText("Coming soon", { exact: true })).toHaveCount(0);
  await expect(ios.getByRole("link", { name: "Tabletop Hole", includeHidden: true, exact: true })).toHaveAttribute("href", "/apps/tabletop-hole/");
  // Read all rows in one browser round trip. Compare by slug, independent of display order.
  await expect(ios.locator('a[href^="https://apps.apple.com/"]')).toHaveCount(apps.length);
  const links = await ios.locator("li").evaluateAll(rows => rows.map(row => {
    const store = row.querySelector('a[data-platform="apple"]');
    return [store?.dataset.app, row.querySelector('a[href^="/apps/"]')?.getAttribute("href"), store?.href];
  }));
  const expectedLinks = apps.map(({slug, apple}) => {
    const expected = new URL(apple);
    expected.searchParams.set("pt", "129847440");
    expected.searchParams.set("ct", ("web-home-" + slug).slice(0, 40));
    expected.searchParams.set("mt", "8");
    return [slug, "/apps/" + slug + "/", expected.href];
  });
  expect(links.sort()).toEqual(expectedLinks.sort());
  const android = page.getByRole("region", { name: "New on Google Play" });
  await expect(android.getByRole("link", { name: "Get Neat Pack on Google Play", includeHidden: true })).toHaveAttribute("href", "/go/home/home/neatpack/");
  await expect(android.getByRole("link", { name: "Get Snack Stacker on Google Play", includeHidden: true })).toHaveAttribute("href", "/go/home/home/snackstacker/");
  await expect(android.getByRole("link", { name: "Get Tilt Survivors on Google Play", includeHidden: true })).toHaveAttribute("href", "/go/home/home/tiltsurvivors/");
  expect((await ios.boundingBox()).y).toBeGreaterThan((await christmas.boundingBox()).y);
});

test("the active banner fits at 320px and 200% text on dark mode", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 850 });
  await page.clock.setFixedTime(new Date("2027-11-18T18:00:00Z"));
  await page.addInitScript(() => localStorage.setItem("snackpack.theme.v1", "dark"));
  await page.goto("/");
  await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
  const banner = page.getByRole("link", { name: /Thanksgiving at the Harvest Table/ });
  await expect(banner).toBeVisible();
  await banner.focus();
  await expect(banner).toBeFocused();
  expect(await banner.evaluate(element => element.scrollWidth <= element.clientWidth + 1
    && document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
});

test("the New Year banner takes over after Christmas and lasts through January 7", async ({ page }) => {
  const dates = [
    ["2026-12-25T04:59:00Z", "christmas"],
    ["2026-12-25T05:01:00Z", "greeting"],
    ["2026-12-27T04:59:00Z", "greeting"],
    ["2026-12-27T05:01:00Z", "new-year"],
    ["2027-12-26T04:59:00Z", "christmas"],
    ["2027-12-26T05:01:00Z", "new-year"],
    ["2027-01-08T04:59:00Z", "new-year"],
    ["2027-01-08T05:01:00Z", null],
  ];
  for (const [date, event] of dates) {
    await page.clock.setFixedTime(new Date(date));
    await page.goto("/");
    await expect(page.locator(".home-event-feature:visible")).toHaveCount(event ? 1 : 0);
    if (event) await expect(page.locator(`[data-home-feature='${event}']`)).toBeVisible();
  }
  await expect(page.locator(".hero-card picture")).toBeVisible();
  await page.clock.setFixedTime(new Date("2027-01-01T14:00:00Z"));
  await page.goto("/");
  await page.getByRole("link", { name: /New Year around the World/ }).click();
  await expect(page).toHaveURL(/\/read\/events\/new-year\/$/);
  await expect(page.getByRole("heading", { name: "Midnight around the world" })).toBeVisible();
});

test.describe("with JavaScript disabled", () => {
  test.use({ javaScriptEnabled: false });

  test("the studio art and holiday bookshelf link are available", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(".hero-card picture")).toBeVisible();
    await expect(page.locator(".home-event-feature:visible")).toHaveCount(0);
    await page.getByRole("link", { name: "Browse holidays and events" }).click();
    await expect(page).toHaveURL(/\/read\/events\/$/);
  });
});

test.describe("2027 countdown from Sydney", () => {
  test.use({ timezoneId: "Australia/Sydney" });

  test("an open homepage flips at New York midnight", async ({ page }) => {
    await page.clock.install({ time: new Date("2027-01-01T04:59:55Z") });
    await page.clock.pauseAt(new Date("2027-01-01T04:59:59Z"));
    await page.goto("/");
    const art = page.locator('[data-home-feature="new-year"] .home-event-art');
    await expect(page.getByRole("timer")).toHaveText("00:00:01");
    await expect(art).toHaveCSS("background-image", /2027-countdown.webp/);
    await page.clock.fastForward(1000);
    await expect(art).toHaveCSS("background-image", /2027-celebration.webp/);
    await expect(page.getByRole("timer")).toHaveCount(0);
  });
});
