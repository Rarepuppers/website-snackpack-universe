import { test, expect } from "@playwright/test";

// The evidence behind the claim, kept as a test rather than a note: cut the
// network and a game that has been opened must still load and still be
// playable. If the worker ever regresses, the FAQ becomes a lie and this is
// what catches it.
test("a game really does play with the network cut", async ({ page, context }) => {
  await page.goto("/play/sudoku/", { waitUntil: "load" });
  const ready = await page.evaluate(async () => {
    if (!("serviceWorker" in navigator)) return false;
    return !!(await navigator.serviceWorker.ready.catch(() => null));
  });
  expect(ready, "the service worker registers and becomes ready").toBe(true);

  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  await page.reload({ waitUntil: "load" });
  await page.waitForFunction(async () => Boolean(await caches.match(location.href)));

  await context.setOffline(true);
  try {
    await page.goto("/play/sudoku/", { waitUntil: "load" });
    const state = await page.evaluate(() => ({
      cells: document.querySelectorAll("#su-board .su-cell").length,
      status: (document.querySelector(".game-status") || {}).textContent || ""
    }));
    expect(state.cells, "the grid is rendered offline").toBe(81);
    expect(state.status.length, "the game is in a playable state offline").toBeGreaterThan(0);
  } finally {
    await context.setOffline(false);
  }
});
