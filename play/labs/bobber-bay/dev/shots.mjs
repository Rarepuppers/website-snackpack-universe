// Plays the prototype in headless Chromium with the bot and screenshots each
// screen: pier, drop, reel, results, Guide, Gear and the bowl. Fails on any
// page error.
//   node play/labs/bobber-bay/dev/shots.mjs <out-dir> [--landscape]
// Needs Playwright from a website checkout with node_modules (PLAYWRIGHT_HOME overrides).
import { createRequire } from "node:module";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const site = path.resolve(here, "../../../..");
let chromium;
for (const home of [process.env.PLAYWRIGHT_HOME, site, path.resolve(site, "../..")].filter(Boolean)) {
  try { ({ chromium } = createRequire(path.join(home, "x.js"))("playwright")); break; } catch { /* next */ }
}
if (!chromium) { console.error("Playwright not found. Set PLAYWRIGHT_HOME."); process.exit(2); }
const out = path.resolve(process.argv[2] || "shots");
fs.mkdirSync(out, { recursive: true });
const landscape = process.argv.includes("--landscape");

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".woff2": "font/woff2", ".png": "image/png" };
const server = http.createServer((req, res) => {
  const file = path.join(site, decodeURIComponent(req.url.split("?")[0]));
  if (!file.startsWith(site) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { "content-type": TYPES[path.extname(file)] || "application/octet-stream" });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${server.address().port}/play/labs/bobber-bay/index.html?fresh&fps`;

const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const errors = [];
const page = await browser.newPage({ viewport: landscape ? { width: 860, height: 412 } : { width: 412, height: 860 }, deviceScaleFactor: 1 });
page.setDefaultTimeout(120000);
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => { if (m.type() === "error" && !m.text().includes("GL Driver")) errors.push(m.text()); });
await page.route(/cloudflareinsights/, (r) => r.fulfill({ contentType: "text/javascript", body: "" }));

const shot = async (name) => { await page.screenshot({ path: path.join(out, name + ".png") }); console.log("shot", name); };
await page.goto(base);
await page.waitForFunction(() => window.__bb);
await page.waitForTimeout(1200);
await shot("1-pier");

// Give the bot a deep line so one cast shows every depth band.
await page.evaluate(() => { const B = window.__bb; B.save.up.line = 4; B.save.up.hook = 3; B.debug.auto = true; B.debug.seed = 20261217; B.cast(0.92); });
await page.waitForFunction(() => window.__bb.g && (window.__bb.g.hook.d > 12 || window.__bb.g.phase !== "drop"));
await shot("2-drop");
await page.waitForFunction(() => window.__bb.g && (window.__bb.g.phase !== "drop" && window.__bb.g.hook.d < window.__bb.g.deepest - 4 || window.__bb.mode === "results"));
await shot("3-reel");
await page.waitForFunction(() => window.__bb.mode === "results");
await page.waitForTimeout(300);
await shot("4-results");
const caught = await page.evaluate(() => window.__bb.g.caught.length);
await page.evaluate(() => window.__bb.results());
await page.waitForFunction(() => window.__bb.mode === "dock");
await page.evaluate(() => window.__bb.openGuide()); await page.waitForTimeout(200); await shot("5-guide");
await page.evaluate(() => { document.querySelector("#close").click(); window.__bb.save.pearls = 500; window.__bb.openGear(); }); await page.waitForTimeout(200); await shot("6-gear");
await page.evaluate(() => { document.querySelector("#close").click(); window.__bb.openBowl(); });
await page.waitForTimeout(2500); await shot("7-bowl");
const fps = await page.evaluate(() => document.querySelector("#fps").textContent);
console.log(`caught ${caught}, bowl ${await page.evaluate(() => window.__bb.save.bowl.length)}, stats: ${fps}`);
await browser.close(); server.close();
if (errors.length) { console.error("PAGE ERRORS:\n" + errors.join("\n")); process.exit(1); }
console.log("OK, no page errors");
