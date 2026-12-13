import { test, expect } from "@playwright/test";

const sources = "arcade-index 2048 cascade checkers connect-4 freecell hearts kakuro mahjong memory-match minesweeper pinball reversi solitaire spades sudoku word-search".split(" ");

test("Brain Games badges match each arcade source and count once per store", async ({page}) => {
  await page.addInitScript(() => {
    window.SP_EVENTS_DEBUG = [];
    document.addEventListener("click", e => e.preventDefault(), true);
  });
  for (const source of sources) {
    await page.goto(source === "arcade-index" ? "/play/" : "/play/" + source + "/");
    await page.waitForFunction(() => window.__spGameEvents);
    const card = page.locator(".brain-offer");
    await card.scrollIntoViewIfNeeded();
    await expect(card).toHaveAttribute("data-arcade-source", source);
    await expect(card.locator("[data-store=apple]")).toHaveAttribute("href", /apps\.apple\.com\/us\/app\/snackpack-brain-games\/id6837927540\?/);
    await expect(card.locator("[data-store=play]")).toHaveAttribute("href", "/go/arcade/" + source + "/braingames/");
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
  test(device + " shows the right store with analytics disabled", async ({browser}) => {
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

test("iOS game prompt and store badge have distinct click counts", async ({browser}) => {
  const page = await browser.newPage({userAgent:"iPhone"});
  await page.clock.setFixedTime(new Date("2026-12-13T12:00:00"));
  await page.addInitScript(() => {
    window.SP_EVENTS_DEBUG = [];
    document.addEventListener("click", e => e.preventDefault(), true);
  });
  await page.goto("/play/solitaire/");
  await page.waitForFunction(() => window.__spGameEvents);
  await page.locator(".brain-offer [data-store=apple]").click();
  await page.evaluate(() => window.SnackPack.celebrate({delay:0}));
  await page.locator(".sp-modal [data-store=apple]").click();
  expect(await page.evaluate(() => window.SP_EVENTS_DEBUG.filter(x => x.includes("/store-"))))
    .toEqual(["/arcade/solitaire/store-badge-apple","/arcade/solitaire/store-modal-apple"]);
  await page.close();
});
