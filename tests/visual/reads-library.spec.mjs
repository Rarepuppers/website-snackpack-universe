import { expect, test } from "@playwright/test";
test.use({ serviceWorkers: "block", viewport:{width:390,height:844} });
test.beforeEach(async ({page}) => {
  await page.addInitScript(() => { window.SP_EVENTS_DEBUG = []; });
});
test("readers can choose an activity and find printables privately", async ({page}) => {
  await page.goto("/read/");
  expect(await page.locator(".library-actions a").evaluateAll(links=>links.map(a=>a.getAttribute("href"))))
    .toEqual(["#books","/read/collections/","/read/colouring/","/for-teachers/"]);
  await page.locator(".library-actions a").first().click();
  for (const query of ["dinosaur","coloring","handwriting","PDF","worksheets"]) {
    await page.locator("#read-search").fill(query);
    await expect(page.locator('#resource-results a[href="/read/colouring/"]')).toBeVisible();
    expect(new URL(page.url()).searchParams.has("q")).toBe(false);
  }
  const paths = await page.evaluate(()=>window.SP_EVENTS_DEBUG);
  expect(paths).toContain("/library/shelf/choose-read");
  expect(JSON.stringify(paths)).not.toContain("handwriting");
  await page.goto("/read/?type=phonics");
  await expect(page.locator(".read-library-card:visible")).toHaveCount(20);
});
test("colouring remains available outside the calendar and can be customised",async ({page})=>{
  await page.clock.setFixedTime(new Date("2027-05-10T12:00:00Z"));
  await page.goto("/read/");
  await page.locator(".colouring-fallback").first().click();
  await expect(page.locator("[data-sheet]")).toHaveCount(8);
  for (const width of [320,390,1366]) {
    await page.setViewportSize({width,height:840});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
  }
  await page.locator('[data-sheet="letters"] a[href*="editor"]').first().click();
  await page.locator("#add-centre").click();
  const download = page.waitForEvent("download");
  await page.locator("#download-pdf").click();
  expect((await download).suggestedFilename()).toMatch(/\.pdf$/);
  expect(await page.evaluate(()=>window.SP_EVENTS_DEBUG)).toContain("/library/letters/custom-pdf-ready");
});
for (const opt of ["gpc","dnt","local"]) test("library respects "+opt,async ({page})=>{
  await page.addInitScript(key=>{
    if(key==="local") localStorage.setItem("sp.analytics.off","1");
    else Object.defineProperty(navigator,key==="gpc"?"globalPrivacyControl":"doNotTrack",{value:key==="gpc"?true:"1"});
  },opt);
  await page.goto("/read/");
  await page.locator(".library-actions a").first().click();
  expect(await page.evaluate(()=>window.SP_EVENTS_DEBUG.filter(s=>s.startsWith("/library/")))).toEqual([]);
});
