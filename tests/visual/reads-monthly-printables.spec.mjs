import { expect, test } from "@playwright/test";

test.use({ timezoneId: "Australia/Sydney" });

const shelf = (page) => page.locator("[data-monthly-printables]");
const months = (page) => shelf(page).locator("[data-printable-month]:visible .read-event-step");

test("December and January downloads work from the reading shelves", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-08T12:00:00+11:00"));
  await page.setViewportSize({ width: 320, height: 800 });
  for (const route of ["/read/", "/read/events/", "/read/events/christmas/", "/read/events/new-year/"]) {
    await page.goto(route, { waitUntil: "domcontentloaded" });
    await expect(months(page)).toHaveText(["December 2026", "January 2027"]);
    await expect(shelf(page).getByRole("link", { name: "Download February 2027 A4 PDF" })).toHaveCount(0);
    expect(await shelf(page).evaluate((node) => node.scrollWidth <= node.clientWidth + 1)).toBe(true);
  }

  for (const month of ["December 2026", "January 2027"]) {
    for (const paper of ["A4", "US Letter"]) {
      const link = shelf(page).getByRole("link", { name: `Download ${month} ${paper} PDF` });
      const download = page.waitForEvent("download");
      await link.click();
      expect(await (await download).failure()).toBeNull();
    }
  }
});

test("the shelf rolls forward at local midnight across the year boundary", async ({ page }) => {
  const beforeMidnight = new Date("2026-12-31T23:59:58+11:00");
  await page.clock.install({ time: beforeMidnight });
  // Hold the clock, or a slow page load runs it past midnight.
  await page.clock.pauseAt(beforeMidnight);
  await page.goto("/read/events/", { waitUntil: "domcontentloaded" });
  await expect(months(page)).toHaveText(["December 2026", "January 2027"]);
  await page.clock.runFor(2500);
  await expect(months(page)).toHaveText(["January 2027", "February 2027"]);
});

test("February rolls into March and its story includes the download", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2027-02-17T12:00:00+11:00"));
  await page.goto("/read/events/", { waitUntil: "domcontentloaded" });
  await expect(months(page)).toHaveText(["February 2027", "March 2027"]);
  const href = await shelf(page).getByRole("link", { name: "Download February 2027 US Letter PDF" }).getAttribute("href");
  const response = await page.request.get(href);
  expect(response.ok()).toBe(true);
  expect((await response.body()).subarray(0, 5).toString()).toBe("%PDF-");
  await shelf(page).getByRole("link", { name: "Read the story" }).first().click();
  await expect(page).toHaveURL(/\/read\/panda-cakes-market-basket\/$/);
  await expect(page.locator(".story-finish-card").getByRole("link", { name: "Download February 2027 A4 PDF" })).toBeVisible();

  await page.clock.setFixedTime(new Date("2027-03-01T00:01:00+11:00"));
  await page.goto("/read/events/", { waitUntil: "domcontentloaded" });
  await expect(months(page)).toHaveText(["March 2027"]);
});

test("a printable view and download are counted once and separately from the book PDF", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-08T12:00:00+11:00"));
  await page.addInitScript(() => { window.SP_EVENTS_DEBUG = []; });
  await page.goto("/read/dough-mino-and-the-parcel-mix-up/", { waitUntil: "domcontentloaded" });
  const link = shelf(page).getByRole("link", { name: "Download December 2026 A4 PDF" });
  await link.scrollIntoViewIfNeeded();
  await link.click();
  await link.click();
  const monthlyEvents = () => page.evaluate(() => window.SP_EVENTS_DEBUG.filter(path => path.startsWith("/printables/")).sort());
  await expect.poll(monthlyEvents).toEqual(["/printables/2026-12/book/download", "/printables/2026-12/book/view"]);
  expect(await page.evaluate(() => window.SP_EVENTS_DEBUG.some(path => path.endsWith("/pdf")))).toBe(false);
});
