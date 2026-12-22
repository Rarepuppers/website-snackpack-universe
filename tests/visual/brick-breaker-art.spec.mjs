import { test, expect } from "@playwright/test";

test.use({ serviceWorkers: "block" });

for (const [mode, width, rows] of [["relaxed", 320, 4], ["classic", 390, 5], ["expert", 1280, 6], ["endless", 375, 5]]) {
  test("Brick Breaker wall and paddle in " + mode, async ({ page }) => {
    await page.setViewportSize({ width, height: 840 });
    await page.addInitScript(m => localStorage.setItem("sp_brickbreaker_mode", m), mode);
    await page.goto("/play/brick-breaker/");
    const field = page.locator("#bb-canvas");
    // Endless opens with a diamond. Check its entire silhouette independently of the engine.
    const wall = mode === "endless"
      ? ["...##...", "..####..", ".######.", "########", ".######."]
      : Array(rows).fill("########");
    const pixels = await field.evaluate((canvas, wall) => {
      const ctx = canvas.getContext("2d");
      const brightness = (x, y) => Math.max(...ctx.getImageData(x, y, 1, 1).data.slice(0, 3));
      const pitch = (canvas.width - 5) / 8;
      const bricks = [], gaps = [], edges = [];
      wall.forEach((row, r) => {
        for (let c = 0; c < row.length; c++) {
          const y = 80 + r * 25;
          const samples = row[c] === "#" ? bricks : gaps;
          samples.push(brightness(Math.round(14 + c * pitch), y));
          if (c < 7) edges.push(brightness(Math.round(50 + c * pitch), y));
        }
      });
      return {
        edges, bricks, gaps,
        ball: brightness(195, 506),
        paddle: brightness(175, 520),
        studs: brightness(Math.round(22 + wall[0].indexOf("#") * pitch), 79)
      };
    }, wall);
    expect(Math.max(...pixels.edges)).toBeLessThan(100);
    if (mode === "endless") expect(Math.max(...pixels.gaps)).toBeLessThan(100);
    expect(Math.min(...pixels.bricks)).toBeGreaterThan(110);
    expect(pixels.ball).toBeGreaterThan(240);
    expect(pixels.paddle).toBeGreaterThan(150);
    if (mode !== "relaxed") expect(pixels.studs).toBeGreaterThan(240);
    const art = await page.evaluate(() => performance.getEntriesByType("resource").map(r => r.name));
    for (const sprite of ["brick-red", "brick-gold", "brick-blue", "paddle"]) {
      expect(art.some(url => url.endsWith("/" + sprite + ".webp"))).toBe(true);
    }
  });
}

test("Brick Breaker tough brick loses its dots and clears on the second hit", async ({ page }) => {
  await page.route("**/play/brick-breaker/", async route => {
    const response = await route.fetch();
    const body = (await response.text()).replace("  function finish() {", `
      window.hit = function () {
        st = tick({ ...st, phase: "playing", ballX: 26, ballY: 62, ballVX: 0, ballVY: 2 });
        draw();
        return st.bricks[0].hp;
      };
      function finish() {`);
    await route.fulfill({ response, body });
  });
  await page.goto("/play/brick-breaker/");
  const field = page.locator("#bb-canvas");
  const stud = () => field.evaluate(c => c.getContext("2d").getImageData(22, 79, 1, 1).data[1]);
  expect(await stud()).toBeGreaterThan(230);
  expect(await page.evaluate(() => window.hit())).toBe(1);
  expect(await stud()).toBeLessThan(200);
  expect(await page.evaluate(() => window.hit())).toBe(0);
  expect(await stud()).toBeLessThan(60);
});

test.describe("Brick Breaker on touchscreens", () => {
  test.use({ hasTouch: true, viewport: { width: 320, height: 680 } });
  test("Brick Breaker keeps the paddle playable without shared art", async ({ page }) => {
    await page.route("**/arcade-sprites/png/*", route => route.abort());
    await page.goto("/play/brick-breaker/");
    const field = page.locator("#bb-canvas");
    await page.locator("#bb-start").tap();
    const box = await field.boundingBox();
    const paddle = x => field.evaluate((c, x) => c.getContext("2d").getImageData(x, 520, 1, 1).data[0], x);
    await field.tap({ position: { x: box.width * .25, y: box.height * .6 } });
    await expect.poll(() => paddle(80)).toBeGreaterThan(220);
    await field.dispatchEvent("pointermove", {
      pointerType: "touch", buttons: 1, clientX: box.x + box.width * .8, clientY: box.y + box.height * .6
    });
    await expect.poll(() => paddle(325)).toBeGreaterThan(220);
    expect(await paddle(80)).toBeLessThan(100);
  });
});
