// The website is a demo of the app. This checks what it offers, that saves
// from the earlier full version open safely, and that every ending links on.
//   node play/labs/snack-drop/dev/check-demo.mjs [screenshot folder]
import assert from "node:assert/strict";
import { open } from "./browser.mjs";

const shots = process.argv[2];
const { page, base, errors, close } = await open({ touch: true });
const text = () => page.locator("#sheet").innerText();
const snap = async (name) => shots && page.screenshot({ path: `${shots}/${name}.png` });
const cta = () => page.locator("#sheet .app-offer a", { hasText: "Get the full game" });
const act = (name) => page.locator(`#sheet [data-act="${name}"]`).first().click();
try {
  await page.goto(base);
  await page.locator("#sheet .modes").waitFor();
  assert.deepEqual(await page.locator("#sheet [data-mode]").evaluateAll((all) => all.map((b) => b.dataset.mode)), ["classic", "arcade"]);
  assert.equal(await page.locator("#sheet [data-box], #sheet [data-go=daily], #sheet [data-go=pro]").count(), 0);
  assert.match(await cta().getAttribute("href"), /^\/go\/arcade\/.*snackstacker\/$|play\.google\.com/);
  await snap("home");

  // Orders: three only, and the last one hands over to the app.
  await act("orders");
  const ids = await page.locator("#sheet [data-order]").evaluateAll((all) => [...new Set(all.map((b) => b.dataset.order))]);
  assert(ids.every((id) => ["donut", "chain", "counters"].includes(id)), ids.join());
  assert.equal(await cta().count(), 1);
  assert.doesNotMatch(await text(), /Lunch Pair|Midnight/);
  await snap("orders");

  // Solve the third Order with real drops: it must hand over to the app.
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem("sp_snackdrop_v1")) ?? { v: 1 };
    s.orders = { version: 1, completed: { donut: { drops: 3 }, chain: { drops: 1 } }, runs: {} };
    localStorage.setItem("sp_snackdrop_v1", JSON.stringify(s));
  });
  await page.goto(base);
  await act("orders");
  await page.locator('#sheet [data-order="counters"]').click();
  for (const aim of [-2.4, 2.4]) {
    await page.waitForFunction(() => window.__snackdrop.game.canDrop());
    await page.evaluate((x) => window.__snackdrop.game.drop(x), aim);
  }
  await page.locator("#sheet .app-offer", { hasText: "last demo Order" }).waitFor();
  assert.equal(await page.locator("#sheet [data-order]").count(), 0);
  await snap("third-order");

  // A finished run ends on the same button.
  const endRun = async (mode) => {
    await page.goto(base);
    await page.locator(`#sheet [data-mode="${mode}"]`).click();
    await page.locator(`#sheet [data-go="${mode}"]`).first().click();
    await page.evaluate(() => { window.__snackdrop.game.status = "over"; });
    await page.locator("#sheet .result-summary").waitFor();
    assert.equal(await cta().count(), 1);
    assert.doesNotMatch(await text(), /for Pro in/);
    await snap(`result-${mode}`);
    const skip = page.locator("#sheet [data-act=skip-initials]");
    if (await skip.count()) await skip.click();
  };
  await endRun("classic");
  await endRun("arcade");

  // A save from the earlier full website: another crate, Pro and a Daily Drop.
  const before = await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem("sp_snackdrop_v1"));
    s.container = "cooler"; s.mode = "pro"; s.bests["cooler:classic"] = { score: 3000, rules: 99 };
    s.orders = { version: s.orders?.version ?? 1, completed: { donut: { drops: 3 }, chain: { drops: 1 }, counters: { drops: 2 }, lunch: { drops: 4 } }, runs: {} };
    localStorage.setItem("sp_snackdrop_v1", JSON.stringify(s));
    return s.bests;
  });
  await page.goto(base);
  await page.locator("#sheet .modes").waitFor();
  assert.equal(await page.evaluate(() => window.__snackdrop.save.container), "pantry");
  assert.deepEqual(await page.evaluate(() => window.__snackdrop.save.bests), before);
  await page.goto(base + "?dev=1");
  await page.locator("#sheet .modes").waitFor();
  assert.equal(await page.locator("#sheet [data-mode]").count(), 3);
  assert((await page.locator("#sheet [data-box]").count()) > 1);
  assert.deepEqual(errors, []);
  console.log("Demo: two modes, the Pantry Box and three Orders; endings link to the app; old saves open and keep their scores.");
} finally { await close(); }
