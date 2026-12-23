import { test, expect } from "@playwright/test";

const face = el => el.evaluate(node => getComputedStyle(node, "::before").backgroundImage);
async function localGame(page, width) {
  await page.setViewportSize({ width, height: 900 });
  await page.addInitScript(() => localStorage.setItem("sp_connect4_players", "2"));
  await page.goto("/play/connect-4/");
}

for (const [width, moves] of [
  [320, [0, 1, 0, 1, 0, 1, 0]],
  [390, [0, 1, 1, 2, 4, 2, 2, 3, 4, 3, 5, 3, 3]],
  [1280, [0, 0, 1, 1, 2, 2, 3]]
]) {
  test("Connect 4 winning discs at " + width, async ({ page }) => {
    await localGame(page, width);
    const reduce = width === 320;
    await page.emulateMedia({ reducedMotion: reduce ? "reduce" : "no-preference" });
    const board = page.locator("#c-board");
    const buttons = page.locator(".c4-col-btn");
    if (!reduce) await page.addStyleTag({ content: ".c4-cell.is-drop::before { animation-play-state: paused; }" });
    for (const col of moves) await buttons.nth(col).click();
    if (!reduce) {
      // Inspect the last drop at its first frame, before the winning rings appear.
      const start = await board.evaluate((el, col) => {
        const disc = [...el.querySelectorAll(".c4-cell")].find((cell, i) => i % 7 === col && cell.classList.contains("is-win-line"));
        const animation = disc.getAnimations({ subtree: true }).find(a => a.animationName === "c4-drop");
        const y = new DOMMatrix(getComputedStyle(disc, "::before").transform).m42;
        return disc.getBoundingClientRect().bottom + y - el.getBoundingClientRect().top;
      }, moves.at(-1));
      expect(start).toBeCloseTo(6, 0);
    }
    const line = board.locator(".is-win-line");
    await expect(line).toHaveCount(4);
    await expect(page.locator("#c-status")).toContainText("Player 1 wins");
    expect(await face(line.first())).toContain("connect-red.webp");
    expect(await face(board.locator(".is-p2").first())).toContain("connect-yellow.webp");
    const styles = await line.evaluateAll(nodes => nodes.map(el => [
      getComputedStyle(el, "::before").animationName,
      getComputedStyle(el, "::after").animationName,
      getComputedStyle(el, "::after").boxShadow
    ]));
    for (const [drop, ring, shadow] of styles) {
      expect(drop).toBe(reduce ? "none" : "c4-drop");
      expect(ring).toBe(reduce ? "none" : "c4-win-pop");
      expect(shadow).not.toBe("none");
    }
  });
}

test("Connect 4 custom colours match the legend, including swapped discs", async ({ page }) => {
  await localGame(page, 1280);
  await page.locator(".c4-col-btn").nth(3).click();
  await page.locator(".c4-col-btn").nth(4).click();
  const first = page.locator(".is-p1"), second = page.locator(".is-p2");
  const picker = page.locator("#c-you-sw");
  await page.getByRole("button", { name: "Game settings" }).click();
  await picker.locator('[data-id="amber"]').click();
  await page.locator('#c-cpu-sw [data-id="red"]').click();
  expect(await face(first)).toContain("connect-yellow");
  expect(await face(second)).toContain("connect-red");
  for (const id of ["blue", "purple", "pink", "teal"]) {
    await picker.locator('[data-id="' + id + '"]').click();
    expect(await face(first)).not.toContain("connect-");
    expect(await face(first)).toBe(await face(page.locator("#c-key-you")));
    await expect(page.locator("#c-key-you")).toContainText(id);
  }
});

test("Connect 4 restart cancels a pending CPU move", async ({ page }) => {
  await page.clock.install();
  await page.goto("/play/connect-4/");
  await page.locator(".c4-col-btn").first().click();
  await page.locator("#c-new").click();
  await page.clock.runFor(450);
  await expect(page.locator(".c4-cell.is-drop")).toHaveCount(0);
});
