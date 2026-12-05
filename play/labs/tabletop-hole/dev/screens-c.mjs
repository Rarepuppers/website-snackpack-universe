/**
 * Capture the Batch C UI review matrix from this worktree and a Git baseline.
 * PLAYWRIGHT_HOME=/path/to/website-checkout node dev/screens-c.mjs <out-dir> [baseline-ref]
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdir, readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const site = fileURLToPath(new URL("../../../../",import.meta.url));
const prefix = "/play/labs/tabletop-hole/";
const out = path.resolve(process.argv[2] || "proof-c");
const baseline = process.argv[3] || "codex/tabletop-hole-art-b";
const require = createRequire(path.join(process.env.PLAYWRIGHT_HOME || site,"package.json"));
const { chromium } = require("playwright");
const before = new Map(["index.html","style.css","app.js"].map(name => [
  name,execFileSync("git",["show",`${baseline}:${prefix.slice(1)}${name}`],{cwd:site}),
]));
const MIME = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json",
  ".glb":"model/gltf-binary", ".png":"image/png", ".webp":"image/webp", ".woff2":"font/woff2" };

const server = createServer(async (request,response) => {
  try {
    const url = new URL(request.url,"http://localhost");
    const raw = decodeURIComponent(url.pathname);
    const old = raw.startsWith("/before/");
    const local = old ? raw.slice("/before".length) : raw;
    const target = path.resolve(site,`.${local}`);
    if (!target.startsWith(path.resolve(site)+path.sep)) throw new Error("Outside checkout");
    const original = old && local.startsWith(prefix) && before.get(local.slice(prefix.length));
    const body = original || await readFile(target);
    response.writeHead(200,{"content-type":MIME[path.extname(local)] || "application/octet-stream"});
    response.end(body);
  } catch {
    response.writeHead(404).end();
  }
});

await mkdir(out,{recursive:true});
await new Promise((resolve,reject) => server.once("error",reject).listen(0,"127.0.0.1",resolve));
const origin = `http://127.0.0.1:${server.address().port}`;
const errors = new Set();
let browser;
try {
  browser = await chromium.launch({args:["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
  for (const viewport of [{width:412,height:860},{width:360,height:640}]) {
    for (const colorScheme of ["light","dark"]) {
      for (const variant of ["before","after"]) {
        const dir = path.join(out,`${viewport.width}x${viewport.height}`,colorScheme,variant);
        await mkdir(dir,{recursive:true});
        const page = await browser.newPage({viewport,colorScheme,deviceScaleFactor:1,reducedMotion:"reduce"});
        page.on("pageerror",error => errors.add(error.message));
        page.on("response",response => { if (response.status() >= 400) errors.add(`${response.status()} ${response.url()}`); });
        await page.route(/cloudflareinsights/,route => route.fulfill({body:"",contentType:"text/javascript"}));
        await page.goto(`${origin}${variant === "before" ? "/before" : ""}${prefix}index.html?gfx=mid`);
        await page.waitForFunction(() => window.__th?.view);
        await page.evaluate(() => window.__th.view.modelsReady);
        if (variant === "after") {
          for (const name of ["Breakfast Rush","The Wedding Bake","Bakery Hills in Miniature"]) {
            const label = page.locator(".level-copy strong").filter({hasText:name});
            await label.waitFor({state:"visible"});
            assert.ok(await label.isVisible(),`Level label is visible: ${name}`);
            assert.ok((await label.boundingBox()).width > 85,`Level label has room to render: ${name}`);
          }
          assert.equal(await page.locator("[data-map-stop]").count(),3);
          assert.equal(await page.locator("[data-map-stop]:disabled").count(),2);
          assert.ok(await page.locator("#settings").isVisible());
        }
        await take("01-home");
        await page.click("#settings");
        await take("02-settings");
        await page.locator('[data-key="sound"] [data-v="false"]').click();
        const sound = await page.evaluate(() => JSON.parse(localStorage.getItem("th_proto_v1")).settings.sound);
        assert.equal(sound,false);
        await page.click("#done");
        await page.click(variant === "after" ? "[data-map-stop='0']" : "[data-level='0']");
        await take("03-start");
        await page.click("#go");
        await page.waitForSelector("#hud:not([hidden])");
        await take("04-hud");
        await page.click("#pause");
        await take("06-pause");
        const pausedAt = await elapsed();
        await page.waitForTimeout(130);
        assert.equal(await elapsed(),pausedAt);
        await page.click("#resume");
        await page.waitForFunction(time => window.__th.game.time > time,pausedAt);
        await page.evaluate(fastForward, false);
        await page.waitForSelector("#frenzy.on");
        await take("05-hud-frenzy");
        const won = await page.evaluate(fastForward,true);
        assert.equal(won,3);
        await page.waitForSelector("#menu");
        await take("07-results");
        await page.click("#next");
        assert.equal(await page.locator("#sheet-title").textContent(),"The Wedding Bake");
        await page.click("#back");
        assert.equal(await page.locator("[data-level='1']:enabled").count(),1);
        await page.close();
        console.log(`${viewport.width}×${viewport.height} ${colorScheme} ${variant}: seven captures`);

        function elapsed() {
          return page.evaluate(() => window.__th.game.time);
        }
        async function take(name) {
          const ready = {
            "01-home":"[data-level='0']", "02-settings":"#done", "03-start":"#go",
            "04-hud":"#pause", "05-hud-frenzy":"#frenzy.on", "06-pause":"#quit", "07-results":"#menu",
          };
          await page.locator(ready[name]).waitFor({state:"visible"});
          await page.evaluate(async () => {
            await document.fonts.ready;
            await Promise.all([...document.images].map(image => image.decode()));
            // Give freshly decoded glyphs and newly mounted dialog controls a composited frame.
            await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
          });
          if (variant === "after") {
            const problems = await page.evaluate(() => {
              const active = document.querySelector(".veil.on .sheet");
              const visible = [...document.querySelectorAll("button")].filter(button =>
                button.getClientRects().length && getComputedStyle(button).visibility === "visible");
              const small = visible.filter(button => button.getBoundingClientRect().height < 44).map(button => button.id || button.textContent);
              return { small, overflow: active && active.scrollHeight > active.clientHeight + 1 };
            });
            assert.deepEqual(problems.small,[],`Touch target in ${name}`);
            assert.ok(!problems.overflow,`Sheet scrolls at ${name} ${viewport.width}×${viewport.height}`);
          }
          await page.screenshot({path:path.join(dir,`${name}.png`),animations:"disabled"});
        }
      }
    }
  }
  assert.deepEqual([...errors],[]);
} finally {
  await browser?.close();
  server.close();
}

function fastForward(toEnd) {
  const { game,TH } = window.__th;
  const session = window.__menuProofBot ||= { rand:TH.rng(7), memory:{} };
  for (let step=0; step<9000 && game.status === "playing" && (toEnd || game.hole.tier < 2 || game.frenzy <= .8); step++) {
    game.step(TH.botInput(game,"expert",session.rand,session.memory));
  }
  return game.result?.stars;
}
