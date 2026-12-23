import { test, expect } from "@playwright/test";

// "SnackPack characters" in Table settings: optional, and off until chosen.
const games = ["freecell", "solitaire", "spider-solitaire", "tripeaks", "golf-solitaire", "pyramid", "hearts", "spades", "rummy-500", "thirteen", "big-two"];
const withPlayers = { hearts: 3, spades: 3, "rummy-500": 1, thirteen: 3, "big-two": 3 };
const names = ["Foxy-Lox", "Hop-Tart", "Nutmeg"];
const NARROW = 320;

for (const slug of games) {
  test(`${slug} shows SnackPack characters only when asked on phone and desktop`, { tag: "@game-" + slug }, async ({ page }) => {
    const fetched = [], errors = [];
    page.on("request", (r) => { if (r.url().includes("card-friends")) fetched.push(r.url()); });
    page.on("pageerror", (e) => errors.push(e.message));
    await page.emulateMedia({ reducedMotion: "reduce" });
    // A fixed shuffle, with picture cards in view for every game.
    await page.addInitScript(() => { let s = 7; Math.random = () => ((s = (1664525 * s + 1013904223) >>> 0) / 4294967296); });
    await page.setViewportSize({ width: NARROW, height: 800 });
    await page.goto(`/play/${slug}/`);
    const court = page.locator("[data-court]").first(), seats = page.locator(".tc-seat:not(.tc-you) .tc-name");
    await expect(court).toBeAttached();
    if (withPlayers[slug]) await expect(seats).not.toContainText(names);
    await expect(page.locator(".cf-friend:visible")).toHaveCount(0);
    expect(fetched, "nothing is downloaded while it is off").toEqual([]);

    await page.getByRole("button", { name: "Table settings" }).click();
    const choice = page.getByRole("switch", { name: "SnackPack characters" });
    await expect(choice).toHaveAttribute("aria-checked", "false");
    await choice.click();
    await page.keyboard.press("Escape");
    const check = async () => {
      if (withPlayers[slug]) await expect.poll(async () => (await seats.allTextContents()).sort()).toEqual(names.slice(0, withPlayers[slug]).sort());
      await page.waitForFunction(() => getComputedStyle(document.querySelector("[data-court]")).getPropertyValue("--friend").includes("card-friends"));
      const inspect = () => page.evaluate(async () => {
        const visible = () => [...document.querySelectorAll("[data-court]")].filter((el) => el.checkVisibility());
        const urls = new Set(visible().map((el) => getComputedStyle(el.matches(".cf-court") ? el.firstElementChild : el).backgroundImage.match(/url\("([^"]+)/)?.[1]));
        const loads = await Promise.all([...urls].map((u) => { const i = new Image(); i.src = u; return i.decode().then(() => true, () => false); }));
        const seen = visible(); // a game may have redrawn its cards while those loaded
        // The rank and at least one suit stay readable on every picture card.
        const suitless = seen.filter((el) => {
          const card = el.closest(".fc-card, .sol-card, .spi-card, .tp-card, .gs-card, .py-card, .py-under, .tc-card");
          const pic = el.matches(".cf-friend") ? el.getBoundingClientRect() : null;
          return ![...card.querySelectorAll(".card-suit-icon")].some((s) => {
            const r = s.getBoundingClientRect();
            return r.width > 4 && s.checkVisibility() && (!pic || r.bottom <= pic.top + 2);
          });
        }).map((el) => el.dataset.court);
        const clipped = [...document.querySelectorAll(".tc-name")].filter((n) => n.scrollWidth > n.clientWidth + 1).map((n) => n.textContent);
        return { hasCards: seen.length > 0, loads, suitless, clipped, sideways: document.documentElement.scrollWidth > innerWidth };
      });
      // The table adjusts seat widths on the next render after a resize.
      await expect.poll(inspect).toMatchObject({
        hasCards: true, loads: expect.not.arrayContaining([false]),
        suitless: [], clipped: [], sideways: false,
      });
    };
    // Exercise the switch on the narrow screen, then verify that the same
    // choice survives both a live resize and a desktop reload.
    await check();
    await page.setViewportSize({ width: 1280, height: 800 });
    await check();
    await page.reload();
    await check();
    await page.setViewportSize({ width: NARROW, height: 800 });
    await check();
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.getByRole("button", { name: "Table settings" }).click();
    await choice.click();
    await page.keyboard.press("Escape");
    await expect(page.locator(".cf-friend:visible")).toHaveCount(0);
    if (withPlayers[slug]) await expect(seats).not.toContainText(names);
    expect(errors).toEqual([]);
  });
}

test("a choice made in one game follows the player to the next", { tag: ["@game-hearts", "@game-thirteen"] }, async ({ page }) => {
  await page.goto("/play/hearts/");
  await page.getByRole("button", { name: "Table settings" }).click();
  await page.getByRole("switch", { name: "SnackPack characters" }).click();
  await page.goto("/play/thirteen/");
  await expect(page.locator(".tc-seat .tc-name")).toHaveText(names);
});
