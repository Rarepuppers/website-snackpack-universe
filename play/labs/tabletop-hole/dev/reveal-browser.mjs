// From the website root serve the site locally, then pass the game URL.
import assert from "node:assert/strict";
import { chromium } from "playwright";
const [base, proof] = process.argv.slice(2);
const browser = await chromium.launch({args:["--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
try {
  const page = await browser.newPage({viewport:{width:667,height:320},hasTouch:true});
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on("pageerror", e => { errors.push(e.message); console.error(e.message); });
  await page.route(/cloudflareinsights/,route => route.abort());
  await page.goto(new URL("?level=3&all=1",base).href);
  const play = async () => {
    await page.locator("#go").tap();
    await page.evaluate(() => {
      const {game,TH} = window.__th;
      const rand = TH.rng(3), mem = {};
      while (!game.stage && game.status === "playing") game.step(TH.botInput(game,"careful",rand,mem));
      if (!game.stage) throw Error("Missing reveal");
    });
  };
  await play();
  const skip = page.locator("#skip-reveal");
  await skip.waitFor();
  const state = () => page.evaluate(() => {
    const {game:g} = window.__th;
    return [g.time,g.left,g.eaten,g.stage,g.mass,g.frenzy];
  });
  const first = await state();
  assert.match(await skip.innerText(),/counter/i);
  await page.waitForTimeout(750);
  if (proof) await page.screenshot({path:proof+"-zoom.png"});
  assert.deepEqual(await state(),first);
  await page.locator("#pause").tap();
  await page.locator("#resume").waitFor();
  assert.ok(await skip.isHidden());
  await page.waitForTimeout(1100);
  await page.locator("#resume").tap();
  await skip.waitFor();
  assert.deepEqual(await state(),first);
  await skip.tap();
  await page.waitForFunction(t => window.__th.game.time > t,first[0]);
  assert.ok(await skip.isHidden());
  if (proof) await page.screenshot({path:proof+"-landed.png"});
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.evaluate(() => window.__th.start(2));
  await play();
  await page.waitForFunction(() => window.__th.game.time > window.__th.game.stageAt + .15);
  assert.ok(await skip.isHidden());
  await page.emulateMedia({reducedMotion:"no-preference"});
  await page.evaluate(() => {
    const {game,TH} = window.__th;
    const rand = TH.rng(3), mem = {};
    while (game.status === "playing" && game.time < 200) game.step(TH.botInput(game,"expert",rand,mem));
  });
  await page.locator("#next").tap();
  await page.locator("#go").waitFor();
  assert.equal(await page.evaluate(() => window.__th.game.level.name),"Soda Chain Reaction");
  assert.equal(await page.evaluate(() => window.__th.game.time),0);
  await page.locator("#go").tap();
  await page.waitForFunction(() => window.__th.game.time > 0);
  assert.deepEqual(errors,[]);
  console.log("Wedding Bake freeze, pause, resume, skip, Reduce Motion and Next passed");
} finally { await browser.close(); }
