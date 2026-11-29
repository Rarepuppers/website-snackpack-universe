// Loader check: with ?assets=dev/fixture-assets/ the stand-in Cookie and Pantry
// Box GLBs replace the code-built ones. Exercise Phase 1b art and fallbacks
// with the real assets and the empty manifest.
//   node play/labs/snack-drop/dev/make-fixtures.mjs   (once)
//   node play/labs/snack-drop/dev/assets-check.mjs
import { open } from "./browser.mjs";

const { page, base, errors, close } = await open();
let fail = 0;
const ok = (cond, what) => { console.log((cond ? "ok   " : "FAIL ") + what); if (!cond) fail++; };
const state = () => page.evaluate(() => { const v = window.__snackdrop.view; return { cookie: v.fromModel[2], crumb: v.fromModel[0], crate: !!v.crateModel, codeCrate: v.crateGroup.visible }; });

await page.goto(base + "?assets=dev/fixture-assets/&bot=1");
await page.waitForFunction(() => window.__snackdrop && window.__snackdrop.view.crateModel, null, { timeout: 20000 });
await page.waitForTimeout(3000);
let s = await state();
ok(s.cookie && !s.crumb, "fixture Cookie model replaces the code-built one, other tiers keep theirs");
ok(s.crate && !s.codeCrate, "fixture container replaces the code-built crate");
ok(await page.evaluate(() => window.__snackdrop.game.drops > 0), "the game plays with the fixtures");

await page.goto(base + "?assets=dev/empty-assets/&bot=1");
await page.waitForFunction(() => window.__snackdrop && window.__snackdrop.game.drops > 2, null, { timeout: 30000 });
s = await state();
ok(!s.cookie && !s.crate && s.codeCrate, "fallbacks in use with an empty assets folder");
const runnerStart = () => page.evaluate(() => {
  const { view } = window.__snackdrop;
  return ["l", "r"].map((side) => {
    const anchor = view.kitchenModel?.getObjectByName("anchor_run_" + side);
    view.startRunner(side, 0.4);
    const start = view.runner.position.toArray();
    view.stepRunner(0.4);
    const hit = view.runner.position.toArray();
    view.stepRunner(0.86);
    return { start, hit, end: view.runner.position.toArray(), hidden: !view.runner.visible, authored: view.runnerAuthored,
      anchor: anchor && anchor.getWorldPosition(view.runner.position.clone()).toArray() };
  });
});
const fallbackRuns = await runnerStart();
ok(fallbackRuns.every(({ start, end, hidden, authored }, i) =>
  start[0] === (i ? 9.5 : -9.5) && start[2] === 1.4 && end.every((v, j) => v === start[j]) && hidden && !authored),
"the code-built runner starts and exits at the fallback on both sides");
await page.goto(base + "?assets=dev/empty-assets/");
await page.locator('[data-mode="arcade"]').click();
ok(await page.locator('[data-box] img').count() === 0 && await page.locator('[data-start] svg').count() === 5,
"the empty manifest keeps picker labels and tool SVGs");
await page.locator('[data-go="arcade"]').click();
ok(await page.locator('[data-tool="swap"] svg').count() === 1, "the empty manifest keeps the tray SVG");
await page.waitForFunction(() => window.__snackdrop.view.faces.batch.count >= 2);
ok(await page.evaluate(() => window.__snackdrop.view.faces.anchors.length === window.SnackDrop.TIERS.length),
"code-built faces have anchors for every tier");
// The real assets/ folder: whatever is there loads and the game plays.
await page.goto(base + "?bot=1");
await page.waitForFunction(() => window.__snackdrop && window.__snackdrop.game.drops > 2, null, { timeout: 30000 });
const real = await page.evaluate(() => fetch("assets/manifest.json").then((r) => r.json()).then((m) => m.files.length));
ok(true, `the game plays with the real assets folder (${real} files listed)`);
await page.goto(base);
await page.locator('[data-mode="arcade"]').click();
await page.waitForFunction(() => document.querySelectorAll("[data-box] img").length === window.SnackDrop.CONTAINER_ORDER.length &&
  document.querySelectorAll("[data-start] img").length === 5);
ok(await page.locator('[data-box="pantry"]').getByText("Pantry Box").count() === 1 &&
  await page.locator('[data-start="swap"]').getByText("Swap").count() === 1, "authored picker and starting tool icons keep their visible labels");
await page.waitForFunction(() => window.__snackdrop.view.fromModel.every(Boolean) && window.__snackdrop.view.kitchenModel);
const authoredRuns = await runnerStart();
ok(authoredRuns.every(({ start, hit, end, hidden, authored, anchor }, i) =>
  anchor && start.every((v, j) => v === anchor[j] && Math.abs(v - end[j]) < 1e-8) &&
  Math.abs(hit[0]) < Math.abs(start[0]) && Math.sign(hit[0]) === (i ? 1 : -1) && hidden && authored),
"authored Corgi uses each backdrop run anchor and returns after the hit");
ok(await page.evaluate(() => {
  const { view } = window.__snackdrop;
  return view.templates.every((template, tier) => {
    const anchor = template.getObjectByName("face");
    const m = view.faces.anchors[tier].elements;
    const { x, y, z } = anchor.getWorldPosition(view.tmpV);
    const spacing = anchor.getWorldScale(view.tmpS).x;
    return Math.abs(m[0] - spacing) < 1e-7 && Math.abs(m[12] - x) < 1e-7 &&
      Math.abs(m[13] + spacing / 6 - y) < 1e-7 && Math.abs(m[14] - 0.012 - z) < 1e-7;
  });
}), "authored faces use each model's face locator and eye spacing");

await page.locator('[data-go="arcade"]').click();
await page.locator('[data-tool="swap"] img').waitFor();
await page.evaluate(() => {
  const g = window.__snackdrop.game;
  // Leave a tray slot for the rare reward instead of backfilling earlier ones.
  g.nextToolAt = Infinity;
  g.score = window.SnackDrop.SHAKE.quakeScore;
});
await page.waitForFunction(() => {
  const img = document.querySelector('[data-tool="quake"] img');
  return img?.src.includes("tool_earthquake.webp");
});
ok(await page.getByRole("button", { name: "Earthquake" }).count() === 1, "the quake engine key shows authored Earthquake art and label");

await page.locator("#pause").click();
const faces = page.getByRole("button", { name: "Snack faces" });
await faces.click();
await page.waitForFunction(() => window.__snackdrop.view.faces.batch.count === 0);
ok(await faces.getAttribute("aria-pressed") === "false", "faces turn off from the pause menu");
await page.reload();
await page.waitForFunction(() => window.__snackdrop);
ok(await page.evaluate(() => window.__snackdrop.view.faces.enabled === false), "the face setting survives a reload");
for (const [query, authored] of [["", true], ["?assets=dev/empty-assets/", false]]) {
  await page.goto(base + query);
  await page.locator('[data-box="hopper"]').click();
  await page.waitForFunction((authored) => {
    const { game, view } = window.__snackdrop;
    return game.container === "hopper" && view.containerId === "hopper" &&
      !!view.crateModel === authored && !!view.kitchenModel === authored && view.crateGroup.visible !== authored;
  }, authored);
  const picker = page.locator('[data-box="hopper"]');
  ok(await picker.getByText("Full game").count() === 1 && await picker.locator("img").count() === Number(authored),
    `Hopper has the Full game label and ${authored ? "authored art" : "a code-built fallback"}`);
  await page.locator('[data-go="arcade"]').click();
  await page.locator("#view").click({ position: { x: 320, y: 440 } });
  await page.waitForFunction(() => window.__snackdrop.game.drops === 1);
  ok(await page.evaluate(() => {
    const { game, view } = window.__snackdrop;
    return game.container === "hopper" && view.line.position.y === 8.6 && view.line.scale.x < 1 &&
      JSON.parse(window.__snackdrop.gameCode()).container === "hopper";
  }), "Hopper plays with the tapered danger line and appears in game codes");
}
console.log(errors.length ? "errors:\n" + errors.join("\n") : "no page errors");
await close();
process.exit(fail || errors.length ? 1 : 0);
