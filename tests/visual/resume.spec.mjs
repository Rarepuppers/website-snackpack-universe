import { waitForSave } from "./helpers/save.mjs";
import { test, expect } from "@playwright/test";
import { openOptions } from "./helpers/options.mjs";

async function fresh(page, path) {
  await page.goto(path, { waitUntil: "domcontentloaded" });
}

async function expectResumeAfterReload(page) {
  await waitForSave(page);
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.getByRole("button", { name: "Resume game" })).toBeVisible();
}

test("Solitaire offers a saved game after drawing", { tag: "@game-solitaire" }, async ({ page }) => {
  await fresh(page, "/play/solitaire/");
  await page.locator('#sol-stock [data-act="draw"]').click();
  await expectResumeAfterReload(page);
});

test("Spider Solitaire offers a saved game after dealing", { tag: "@game-spider-solitaire" }, async ({ page }) => {
  await fresh(page, "/play/spider-solitaire/");
  await page.locator("#spi-stock").click();
  await expectResumeAfterReload(page);
});

test("FreeCell offers a saved game after a legal move", { tag: "@game-freecell" }, async ({ page }) => {
  await fresh(page, "/play/freecell/");
  await page.locator('#fc-cascades [data-type="cascade"][data-i="0"] .fc-card').last().click();
  await expect(page.locator("#fc-moves")).toHaveText("1");
  await expectResumeAfterReload(page);
});

test("Thirteen offers a saved game after play advances", { tag: "@game-thirteen" }, async ({ page }) => {
  await fresh(page, "/play/thirteen/");
  await expect(page.locator("#t-hand .th-card").first()).toBeVisible();
  const selectable = page.locator("#t-hand .th-card").first();
  if (await selectable.isEnabled()) await selectable.click();
  await expectResumeAfterReload(page);
});

test("Water Sort saves a legal pour and restores the exact board", { tag: "@game-water-sort" }, async ({ page }) => {
  await fresh(page, "/play/water-sort/?daily=2026-08-29");
  const source = page.locator("#ws-board .ws-tube:not(.is-complete)").first();
  await source.click();
  const target = page.locator("#ws-board .ws-tube.is-target").first();
  await expect(target).toBeVisible();
  await target.click();
  await expect(page.locator("#ws-moves")).toHaveText("1");
  const movedLabels = await page.locator("#ws-board .ws-tube").evaluateAll((nodes) => nodes.map((node) => node.getAttribute("aria-label")));
  await expectResumeAfterReload(page);
  await page.getByRole("button", { name: "Resume game" }).click();
  await expect(page.locator("#ws-moves")).toHaveText("1");
  await expect.poll(() => page.locator("#ws-board .ws-tube").evaluateAll((nodes) => nodes.map((node) => node.getAttribute("aria-label")))).toEqual(movedLabels);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.locator("#ws-moves")).toHaveText("0");
});

test("Water Sort daily board is deterministic and patterns are available", { tag: "@game-water-sort" }, async ({ page }) => {
  await fresh(page, "/play/water-sort/?daily=2026-08-29");
  const first = await page.locator("#ws-board .ws-tube").evaluateAll((nodes) => nodes.map((node) => node.getAttribute("aria-label")));
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect.poll(() => page.locator("#ws-board .ws-tube").count()).toBe(8);
  const second = await page.locator("#ws-board .ws-tube").evaluateAll((nodes) => nodes.map((node) => node.getAttribute("aria-label")));
  expect(second).toEqual(first);
  await page.getByRole("button", { name: "Game settings" }).click();
  await page.getByRole("switch", { name: /Colour patterns/ }).click();
  await expect(page.locator("#ws-stage")).toHaveClass(/is-patterned/);
  await expect(page.getByRole("switch", { name: /Colour patterns/ })).toHaveAttribute("aria-checked", "true");
});

test("Water Sort verifies a solution and builds every difficulty", { tag: "@game-water-sort" }, async ({ page }) => {
  await fresh(page, "/play/water-sort/?daily=2026-08-29");
  const sizes = { Easy: 6, Classic: 8, Hard: 11, Expert: 14 };
  for (const [name, count] of Object.entries(sizes)) {
    await openOptions(page);
    await page.locator("#tb-options").getByRole("button", { name, exact: true }).click();
    await expect(page.locator("#ws-board")).toHaveAttribute("data-solution-verified", "true");
    await expect(page.locator("#ws-board .ws-tube")).toHaveCount(count);
  }
});
