import { test, expect } from "@playwright/test";
// One background for every game, chosen in Table settings or Game settings.
// The separate tabletop popover also has a Table settings button.
const gear = (page) => page.locator(".tb-bar").getByRole("button", { name: /^(Table|Game) settings$/ });
const table = (page) => page.evaluate(() => document.documentElement.dataset.table);

test("a background follows the player, or stays with one game", { tag: ["@game-hearts", "@game-chess", "@game-sudoku"] }, async ({ page }) => {
  await page.goto("/play/chess/");
  expect(await table(page)).toBe("plain");
  await gear(page).click();
  for (const group of ["Tables", "Themes", "Plain colours"]) await expect(page.getByRole("group", { name: group, exact: true })).toBeVisible();
  await page.getByRole("radio", { name: "Coral reef" }).check();
  await expect(page.locator("main > section:has(.game-stage)")).toHaveCSS("background-image", /coral-reef\.webp/);
  await page.goto("/play/hearts/");
  await expect(page.locator(".lit-card-table")).toHaveCSS("background-image", /coral-reef\.webp/);
  await gear(page).click();
  await page.getByRole("switch", { name: /Use for every game/ }).click();
  await page.getByRole("radio", { name: "Oat" }).check();
  expect(await table(page)).toBe("oat");
  await page.goto("/play/sudoku/");
  expect(await table(page)).toBe("reef");
  await page.goto("/play/hearts/");
  expect(await table(page)).toBe("oat");
});

test("a table saved for card games before this stays with card games", { tag: ["@game-hearts", "@game-chess"] }, async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("sp-table-all", "walnut"));
  await page.goto("/play/hearts/");
  expect(await table(page)).toBe("walnut");
  await page.goto("/play/chess/");
  expect(await table(page)).toBe("plain");
});

test("Mix it up changes on each visit", { tag: "@game-hearts" }, async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("sp-table-every", "mix"));
  let last;
  for (let i = 0; i < 4; i++) {
    await page.goto("/play/hearts/");
    const now = await table(page);
    expect(["mix", "plain", last]).not.toContain(now);
    last = now;
  }
});

test("every background has its pictures and fits a phone", { tag: ["@game-chess", "@game-solitaire"] }, async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  for (const game of ["chess", "solitaire"]) {
    await page.goto(`/play/${game}/`);
    await gear(page).click();
    const bad = await page.evaluate(async () => {
      const missing = [], load = (src) => { const i = new Image(); i.src = src; return i.decode().then(() => {}, () => missing.push(src)); };
      for (const input of document.querySelectorAll('input[name="sp-table"]')) {
        input.click();
        const art = getComputedStyle(document.documentElement).getPropertyValue("--bg-art").match(/"(.+)"/);
        const swatch = input.nextElementSibling.src;
        await Promise.all([art && load(art[1]), swatch && load(swatch)]);
      }
      return { missing, wide: document.documentElement.scrollWidth > innerWidth };
    });
    expect(bad).toEqual({ missing: [], wide: false });
  }
});

test("page colour in settings matches the header button", { tag: "@game-chess" }, async ({ page }) => {
  await page.goto("/play/chess/");
  await gear(page).click();
  await page.getByRole("button", { name: "Dark", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.getByRole("button", { name: "Dark", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

test("sound starts on, except on class links and 2048, and a saved choice wins", { tag: ["@game-chess", "@game-typing", "@game-2048"] }, async ({ page }) => {
  const muted = async (path) => { await page.goto(path); await page.waitForFunction(() => window.SnackPackAudio); return page.evaluate(() => window.SnackPackAudio.isMuted()); };
  expect(await muted("/play/chess/")).toBe(false);
  expect(await muted("/play/typing/?daily=today&classroom=1")).toBe(true);
  expect(await muted("/play/2048/")).toBe(true);
  await page.evaluate(() => localStorage.setItem("snackpack.arcade.audio.muted.v1", "1"));
  expect(await muted("/play/chess/")).toBe(true);
});

test("Help me pick offers games from the current filter", { tag: "@game-arcade-index" }, async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/play/");
  await expect(page.locator('[data-slug="connect-4"] .tile-people')).toContainText("1–2");
  await page.getByRole("button", { name: "Filters" }).click();
  await page.getByRole("button", { name: "Soccer", exact: true }).click();
  const soccer = await page.locator('.game-tile-wrap:visible h3').allTextContents();
  await page.getByRole("button", { name: "Help me pick" }).click();
  const box = page.locator(".hub-picker"), seen = new Set();
  for (let i = 0; i < soccer.length; i++) {
    seen.add(await box.locator("h3").textContent());
    await box.getByRole("button", { name: "Another" }).click();
  }
  expect([...seen].sort()).toEqual(soccer.map((s) => s.trim()).sort());
  await box.getByRole("link", { name: "Play" }).click();
  await expect(page).not.toHaveURL(/\/play\/$/);
});
