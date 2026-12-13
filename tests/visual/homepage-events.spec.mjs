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

test("the iOS lineup sits below the Christmas banner and links all eleven apps to Apple", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.clock.setFixedTime(new Date("2026-11-29T18:00:00Z"));
  await page.goto("/");
  const christmas = page.getByRole("link", { name: /Christmas in the Woods/ });
  const ios = page.getByRole("region", { name: "SnackPack on iOS" });
  await expect(christmas).toBeVisible();
  await expect(ios.locator("li")).toHaveCount(11);
  await expect(ios.getByText("Coming soon", { exact: true })).toHaveCount(0);
  await expect(ios.getByRole("link", { name: "Tabletop Hole", exact: true })).toHaveAttribute("href", "/apps/tabletop-hole/");
  const apple = ios.locator('a[href^="https://apps.apple.com/"]');
  await expect(apple).toHaveCount(11);
  expect(await apple.evaluateAll(links=>links.every(a=>{
    const params = new URL(a.href).searchParams;
    return params.get("pt")==="129847440" && params.get("ct")==="web-home-"+a.dataset.app;
  }))).toBe(true);
  expect(await apple.evaluateAll((links) => links.map((a) => new URL(a.href).pathname.match(/id(\d+)$/)[1]))).toEqual([
    "6846215690", "6843783063", "6844840293", "6843791834", "6843481209", "6843532176", "6842694663", "6839986643", "6837927540", "6839158143", "6840190050",
  ]);
  const android = page.getByRole("region", { name: "New on Google Play" });
  await expect(android.getByRole("link", { name: "Get Neat Pack on Google Play" })).toHaveAttribute("href", "/go/home/home/neatpack/");
  await expect(android.getByRole("link", { name: "Get Snack Stacker on Google Play" })).toHaveAttribute("href", "/go/home/home/snackstacker/");
  await expect(android.getByRole("link", { name: "Get Tilt Survivors on Google Play" })).toHaveAttribute("href", "/go/home/home/tiltsurvivors/");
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
    ["2026-12-26T04:59:00Z", "christmas"],
    ["2026-12-26T05:01:00Z", "new-year"],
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
