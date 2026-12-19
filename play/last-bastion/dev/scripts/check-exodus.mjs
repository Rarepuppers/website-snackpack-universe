import { chromium } from "@playwright/test";
import { spawn } from "node:child_process";
import assert from "node:assert/strict";
const port = 44572;
const host = spawn(process.execPath, ["scripts/serve-static.mjs"], {
  env: { ...process.env, PORT: String(port) },
  cwd: "../../..",
  windowsHide: true,
  stdio: "ignore",
});
let browser;
try {
  for (let n = 0; n < 100; n++) {
    if (host.exitCode !== null) throw Error("Local server stopped");
    if (
      await fetch("http://127.0.0.1:" + port + "/play/last-bastion/", { method: "HEAD" }).then(
        (r) => r.ok,
        () => false,
      )
    )
      break;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, serviceWorkers: "block" });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("**/game-assets/game.js", async (route) => {
    const response = await route.fetch();
    const body = await response.text();
    await route.fulfill({
      response,
      body: body.replace(
        /postBoot:([\w$]+)=>\{/,
        (_, arg) => "postBoot:" + arg + "=>{window.__qaGame=" + arg + ";",
      ),
    });
  });

  page.on("pageerror", (err) => console.log(err.message));
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.url());
  });
  const click = async (name) =>
    page.getByRole("button", { name: new RegExp("^" + name) }).click({ timeout: 7000 });
  await page.goto("http://127.0.0.1:" + port + "/play/last-bastion/?exodus=1");
  await page.screenshot({ path: "../.qa-runtime/ex-deck.png" });
  await click("Deploy");
  const full = process.argv.includes("--full");
  for (let sector = 0; sector < (full ? 8 : 1); sector++) {
    await click(sector % 2 === 0 ? "Escort the families" : "Restore the guns");
    for (const name of ["Horde", "Champion", "Boss"]) {
      await page.reload();
      await page.waitForSelector(".ex-bridge");
      await page.screenshot({ path: "../.qa-runtime/ex-" + name + ".png" });
      await click(name);
      await page.waitForFunction(() => window.__combatAccessibilityAudit !== undefined, null, {
        timeout: 15000,
      });
      if (name === "Boss" || name === "Champion")
        await page.screenshot({ path: "../.qa-runtime/ex-contact" + sector + name + ".png" });
      const result = await page.evaluate(() => {
        const scene = window.__qaGame.scene.getScenes(true).find((s) => s.simulation);
        const sim = scene.simulation;
        const report = [
          sim.expeditionEncounter?.exodus,
          sim.enemies.map((e) => [e.type, e.mutation]),
          sim.spawnQueue.length,
        ];
        // Accelerate the test battle but leave victory, rewards and persistence to gameplay.
        for (const e of sim.enemies) sim.dealDamage(e.id, 100000, "physical");
        sim.waveElapsedSeconds = 500;
        return report;
      });
      console.log(sector, name, result[0].title);
      assert.ok(result[1].length || result[2]);
      for (let i = 0; i < 45; i++) {
        await page.waitForTimeout(300);
        if (page.url().endsWith("?exodus=1")) break;
        if (await page.locator("[data-id=exit]").isVisible())
          await page.locator("[data-id=exit]").click({ timeout: 1500 });
        else await page.keyboard.press("1");
      }
      await page.waitForSelector(".ex-bridge");
      if (name === "Horde") {
        await click("Inventory");
        await page.locator(".weapon").first().waitFor({ timeout: 3000 });
        await click("Route");
      }
      assert.ok(page.url().endsWith("?exodus=1"));
    }
  }
  if (full) {
    await page.getByRole("heading", { name: "A New Dawn" }).waitFor({ timeout: 5000 });
    await page.screenshot({ path: "../.qa-runtime/ex-end.png" });
    await click("Return to command");
    await click("Command HQ");
    await click("Workshop");
    await click("Hunter");
    await page.reload();
    await click("Command HQ");
    await page.getByRole("button", { name: /^Hunter ✓/ }).waitFor({timeout:3000});
  }
  await page.setViewportSize({ width: 960, height: 540 });
  if (full) {
    await click("Operations");
    await page.locator("select").first().selectOption("Long Drop");
    await click("Deploy");
    assert.equal(await page.locator(".timeline span").count(), 7);
    await page.screenshot({ path: "../.qa-runtime/ex-long.png" });
    await click("Extract");
    await click("Confirm extraction");
    await click("Return to command");
    await page.locator("select").first().selectOption("Custom");
    await page.locator("select").nth(4).selectOption("scattergun");
    await click("Deploy");
    await click("Combat");
    await page.waitForFunction(() => window.__combatAccessibilityAudit !== undefined);
    assert.equal(
      await page.evaluate(
        () =>
          window.__qaGame.scene
            .getScenes(true)
            .find((s) => s.simulation)
            .simulation.snapshot().equippedWeapons[0]?.weaponId,
      ),
      "scattergun",
    );
  }
  const challenge=await browser.newPage({ viewport: {width:1152,height:648}, serviceWorkers:"block" });
  challenge.on("pageerror", (e) => errors.push(e.message));
  await challenge.goto("http://127.0.0.1:"+port+"/play/last-bastion/?exodus=1");
  await challenge.locator("select").first().selectOption("Ironman");
  for(const name of [/^Deploy/, /^Escort the families/, /^Horde/]){
    await challenge.getByRole("button",{name}).click({timeout:5000});
  }
  await challenge.waitForFunction(()=>window.__combatAccessibilityAudit!==undefined);
  await challenge.reload({waitUntil:"commit"});
  await challenge.getByRole("heading",{name:"Signal lost"}).waitFor({timeout:20000});
  console.log("Ironman interrupted battle forfeited");
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  host.kill();
}
