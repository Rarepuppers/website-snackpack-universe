import { chromium } from "@playwright/test";
import { spawn } from "node:child_process";
import assert from "node:assert/strict";
const port = process.argv.includes("--profile") ? 44573 : 44572;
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
  if (process.argv.includes("--profile")) {
    const test = await browser.newPage({ viewport: { width: 1152, height: 648 }, serviceWorkers: "block" });
    test.on("pageerror", (e) => console.log(e.message));
    let remote = { revision: null };
    await test.addInitScript(() => {
      localStorage.sp_arcade_session = "test-only";
      if (!location.search.includes("exodus=1")) return;
      const buttons = Array.from({ length: 16 }, () => ({ pressed: false }));
      Object.defineProperty(navigator, "getGamepads", { value: () => [{ connected: true, buttons }] });
    });
    await test.route("**/me/**", async (route) => {
      const data = route.request().postDataJSON();
      if (data.action === "write") {
        assert.equal(data.revision, remote.revision);
        assert.equal(data.snapshot.settings, undefined);
        remote = {
          revision: String(Number(remote.revision) + 1),
          snapshot: data.snapshot,
          updated: Date.now(),
        };
      }
      await route.fulfill({ json: remote, headers: { "Access-Control-Allow-Origin": "*" } });
    });
    await test.goto("http://127.0.0.1:" + port + "/play/last-bastion/");
    await test.getByRole("button", { name: "Link progress" }).click({ timeout: 16000 });
    await test.getByRole("button", { name: "Enable cloud saves" }).click();
    await test.getByRole("button", { name: /AFTERMATH/ }).click();
    await test.locator("select").first().waitFor();
    const press = async (i) =>
      test.evaluate(async (b) => {
        const input = navigator.getGamepads()[0].buttons[b];
        input.pressed = true;
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
        input.pressed = false;
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      }, i);
    await press(15);
    assert.equal(await test.locator("select").first().inputValue(), "Long Drop");
    await press(14);
    await test.getByRole("button", { name: /^Deploy/ }).focus();
    await press(0);
    await test.getByRole("button", { name: /^Escort the families/ }).waitFor({ timeout: 5000 });
    for (let i = 0; i < 30 && !remote.snapshot?.exodus; i++) await test.waitForTimeout(100);
    assert.equal(JSON.parse(remote.snapshot.exodus).run.mode, "Campaign");
    assert.equal(
      await test.evaluate(() => JSON.parse(localStorage.getItem("last-bastion-save") || "{}").exodus),
      undefined,
    );
    console.log("Simulated controller and linked profile campaign sync passed");
    await test.close();
  }
  if (!process.argv.includes("--profile") || process.argv.includes("--full")) {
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
    if (process.argv.includes("--scout")) {
      await page.evaluate(() => {
        localStorage.setItem(
          "last-bastion-save",
          JSON.stringify({
            version: 17,
            progress: {
              commandMarksLifetime: 100,
              purchasedArmoryNodeIds: [
                "armory-scattergun",
                "armory-arc-carbine",
                "armory-patrol-blade",
                "armory-scout-clearance",
              ],
            },
          }),
        );
      });
      await page.reload();
      await page.locator("select").nth(1).selectOption("scout", { timeout: 6000 });
      await page.locator("select").nth(3).selectOption("Light touch");
      await page.screenshot({ path: "../.qa-runtime/ex-scout.png" });
      for (const name of ["Deploy", "Escort the families", "Pass the signal", "Horde"]) await click(name);
      await page.waitForFunction(() => window.__combatAccessibilityAudit !== undefined);
      const state = await page.evaluate(() => {
        const sim = window.__qaGame.scene.getScenes(true).find((s) => s.simulation).simulation;
        const s = sim.snapshot();
        return [s.playerMaxShield, s.operation.opening, s.equippedWeapons.length];
      });
      assert.deepEqual(state, [2, true, 2]);
      await page.screenshot({ path: "../.qa-runtime/ex-shield.png" });
      await page.goto("http://127.0.0.1:" + port + "/play/last-bastion/?exodus=1");
      await page.getByRole("button", { name: /Resume Horde/ }).waitFor();
      await page.evaluate(() => localStorage.removeItem("last-bastion-save"));
      await page.reload();
      await page.locator("select").first().selectOption("Weekly");
      await click("Deploy");
      const path = await page.locator(".timeline").innerText();
      await click("Extract");
      await click("Confirm extraction");
      await click("Retry same seed");
      assert.equal(await page.locator(".timeline").innerText(), path);
      await click("Extract");
      await click("Confirm extraction");
      await click("Return to command");
      await page.locator("select").first().selectOption("Campaign");
      await page.reload();
      console.log("Scout kit, interrupted checkpoint and Weekly retry verified");
    }
    await page.screenshot({ path: "../.qa-runtime/ex-deck.png" });
    await page.locator("select").nth(3).selectOption("Lifeline");
    await click("Deploy");
    const full = process.argv.includes("--full");
    for (const repeat of full && process.argv.includes("--repeat") ? [false, true] : [false]) {
      if (repeat) {
        await page.getByRole("heading", { name: "A New Dawn" }).waitFor({ timeout: 5000 });
        assert.match(await page.locator(".station").innerText(), /Lifeline complete/);
        await page.screenshot({ path: "../.qa-runtime/ex-first.png" });
        await click("Return to command");
        await page.reload();
        await page.locator("select").nth(3).selectOption("Light touch");
        await page.locator("select").nth(4).selectOption("Field lab");
        await page.locator("select").nth(5).selectOption("patrol-blade");
        await click("Deploy");
      }
      for (let sector = 0; sector < (full ? 8 : 1); sector++) {
        if (repeat) {
          if (sector === 2) await click("Frozen Relay first");
          if (sector === 4) await click("Fortify");
          await click("Restore the guns");
          if (sector % 2 === 0) await click("Pass the signal");
        } else {
          if (sector === 1) await click("Patch the hull");
          if (sector === 2 || sector === 4)
            await page.screenshot({ path: "../.qa-runtime/ex-fork" + sector + ".png" });
          if (sector === 2) await click("Industrial Foundry first");
          if (sector === 4) await click("Rescue");
          if (sector === 5) await click("Purge the lab");
          if (sector === 7) await click("Board the families");
          await click(sector % 2 === 0 ? "Escort the families" : "Restore the guns");
          if (sector === 0) await click("Tow the workshop");
          if (sector === 2) await click("Board the decoy");
          if (sector === 4) await click("Seal the pod");
          if (sector === 6) await click("Fuel the tug");
        }
        for (const name of [sector === 0 && !repeat ? "Escort" : "Horde", "Champion", "Boss"]) {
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
              sim.snapshot().equippedWeapons[0]?.weaponId,
            ];
            // Accelerate the test battle but leave victory, rewards and persistence to gameplay.
            for (const e of sim.enemies) sim.dealDamage(e.id, 100000, "physical");
            sim.waveElapsedSeconds = 500;
            return report;
          });
          if (repeat && sector === 0 && name === "Horde") assert.equal(result[3], "patrol-blade");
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
    }
    if (full) {
      await page
        .getByRole("heading", { name: process.argv.includes("--repeat") ? "Reclamation" : "A New Dawn" })
        .waitFor({ timeout: 5000 });
      await page.screenshot({ path: "../.qa-runtime/ex-end.png" });
      assert.match(
        await page.locator(".station").innerText(),
        process.argv.includes("--repeat") ? /Previous/ : /Lifeline complete/,
      );
      await click("Return to command");
      await click("Command HQ");
      await click("Workshop");
      await click("Hunter");
      await page.reload();
      await click("Command HQ");
      await page.getByRole("button", { name: /^Hunter ✓/ }).waitFor({ timeout: 3000 });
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
    const challenge = await browser.newPage({
      viewport: { width: 1152, height: 648 },
      serviceWorkers: "block",
    });
    challenge.on("pageerror", (e) => errors.push(e.message));
    await challenge.goto("http://127.0.0.1:" + port + "/play/last-bastion/?exodus=1");
    await challenge.locator("select").first().selectOption("Ironman");
    for (const name of [/^Deploy/, /^Escort the families/, /^Pass the signal/, /^Horde/]) {
      await challenge.getByRole("button", { name }).click({ timeout: 5000 });
    }
    await challenge.waitForFunction(() => window.__combatAccessibilityAudit !== undefined);
    await challenge.reload({ waitUntil: "commit" });
    await challenge.getByRole("heading", { name: "Signal lost" }).waitFor({ timeout: 20000 });
    console.log("Ironman interrupted battle forfeited");
    assert.deepEqual(errors, []);
  }
} finally {
  await browser?.close();
  host.kill();
}
