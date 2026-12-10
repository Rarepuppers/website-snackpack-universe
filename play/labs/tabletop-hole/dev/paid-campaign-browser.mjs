// Smoke-test both production chapters through the actual phone-size UI.
// PLAYWRIGHT_HOME=/path/to/website node dev/paid-campaign-browser.mjs <base-url> [proof-directory]
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";

const [base,proof] = process.argv.slice(2);
const { chromium } = createRequire(path.resolve(process.env.PLAYWRIGHT_HOME || ".", "playtest.cjs"))("playwright");
const browser = await chromium.launch({
  args:["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"]
});
try {
  const page = await browser.newPage({viewport:{width:412,height:860},deviceScaleFactor:2,isMobile:true,hasTouch:true});
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("response", response => {
    if (response.status() >= 400 && response.url().includes("/play/labs/tabletop-hole/")) errors.push(response.url());
  });
  await page.route(/cloudflareinsights/, route => route.fulfill({contentType:"text/javascript",body:""}));
  if (proof) await mkdir(proof,{recursive:true});
  const shot = async name => {
    if (proof) await page.screenshot({path:path.join(proof,name + ".png")});
  };
  let releaseCounter;
  const counterReady = new Promise(resolve => { releaseCounter = resolve; });
  await page.route("**/assets/models/counter_harbour.glb",async route => {
    await counterReady;
    await route.continue();
  });
  await page.goto(new URL("?campaign=1&world=harbour",base).href);
  await page.waitForFunction(() => Boolean(window.__th?.view.decor.counter));
  try {
    await page.locator('[data-level="0"]').tap();
    assert.ok(await page.evaluate(() => window.__th.view.tableSurface.visible));
  } finally {
    releaseCounter();
  }
  await page.evaluate(() => window.__th.view.modelsReady);
  assert.ok(await page.evaluate(() => Boolean(window.__th.view.counter) && !window.__th.view.tableSurface.visible),
    "the real counter replaces the fallback after a late model download");
  await page.locator("#back").tap();
  const assets = await page.evaluate(() => ({
    props:Object.keys(window.__th.view.models).sort(),
    expected:Object.keys(window.__th.view.manifest.models).sort(),
    decor:Object.keys(window.__th.view.decor)
  }));
  assert.deepEqual(assets.props,assets.expected,"the playtest route loads both paid-world model sets");
  for (const id of ["harbour_counter","ridge_counter","harbour_board","ridge_board"]) {
    assert.ok(assets.decor.includes(id),id);
  }

  const click = selector => page.locator(selector).tap();
  const finish = async (revealStage = null) => page.evaluate(revealStage => {
    const { TH,game } = window.__th;
    const random = TH.rng(3), memory = {};
    for (let i=0; i<60*200 && game.status === "playing" && (revealStage === null || game.stage < revealStage); i++) {
      game.step(TH.botInput(game,"expert",random,memory));
    }
    return { result:game.result,stage:game.stage };
  },revealStage);
  const getSave = () => page.evaluate(() => JSON.parse(localStorage.getItem("th_proto_v1")));

  for (const world of ["harbour","ridge"]) {
    await click('[data-world="' + world + '"]');
    assert.equal(await page.locator("[data-level]").count(),12);
    assert.equal(await page.locator("[data-level]:enabled").count(),1);
    assert.equal(await page.locator("[data-zen]:enabled").count(),0);
    await shot(world + "-map");
    for (let i=0;i<12;i++) {
      await click('[data-level="' + i + '"]');
      await click("#go");
      if (i === 0) {
        await page.waitForTimeout(200);
        await shot(world + "-counter");
      }
      if (i === 11) {
        assert.equal((await finish(1)).stage,1);
        await shot(world + "-inner-reveal");
        assert.equal((await finish(2)).stage,2);
        await shot(world + "-reveal");
      }
      const { result } = await finish();
      assert.ok(result.stars >= 1,world + " " + i);
      await page.locator("#again").waitFor();
      await click("#menu");
      assert.equal(await page.locator("[data-zen]:enabled").count(),i+1);
    }
    await click('[data-zen="11"]');
    await click("#go");
    assert.equal(await page.locator("#clock-panel").isHidden(),true);
    const zen = (await finish()).result;
    assert.equal(zen.eaten,zen.total);
    await page.getByRole("heading",{name:"Counter cleared!",exact:true}).waitFor();
    await click("#menu");
    await click("#stickers");
    const found = page.locator(".world-stickers img[data-snack]");
    assert.ok(await found.count() > 4,"the campaign records food swallowed across tables");
    await page.locator(".world-stickers img[src^='data:image/png']").first().waitFor({state:"attached"});
    await click("#back");
    await click("#blitz");
    await click("#go");
    const blitz = (await finish()).result;
    assert.ok(blitz.score > 5000);
    await page.locator("#again").waitFor();
    const save = await getSave();
    assert.equal(save.paidBlitz[world],blitz.score);
    assert.equal(save.blitzBest,0);
    await click("#menu");
    console.log(world + ": 12 campaign clears, all Zen unlocks, finale Zen, stickers and saved Blitz best");
  }
  const save = await getSave();
  assert.equal(Object.keys(save.paidBlitz).length,2);
  assert.equal(Object.values(save.stars).filter(Boolean).length,24);
  await page.reload();
  assert.deepEqual((await getSave()).paidBlitz,save.paidBlitz);
  await page.goto(new URL(base).href);
  await page.waitForFunction(() => Boolean(window.__th?.view));
  const route = await page.evaluate(async () => {
    await window.__th.view.modelsReady;
    return { models:Object.keys(window.__th.view.models), paidTabs:document.querySelectorAll("[data-world]").length };
  });
  assert.equal(route.paidTabs,0);
  assert.ok(!route.models.includes("honeypot"));
  assert.deepEqual(errors,[]);
} finally {
  await browser.close();
}
