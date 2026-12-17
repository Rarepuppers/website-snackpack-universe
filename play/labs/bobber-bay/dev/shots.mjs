// Plays the game in headless Chromium with the bot and screenshots each
// screen: pier, drop, reel and results in the Lily Pond; the Spot, Orders,
// Guide, Gear and Settings sheets; a cast in each Full Game water (Kelp,
// Lantern Garden at night, Midnight Deep); and all four tanks with
// decorations. Fails on any page error.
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
const ev = (f, a) => page.evaluate(f, a);
const castIn = async (name, water, weather, prep) => {
  await ev(([w, x, p]) => { const B = window.__bb; B.toDock(); B.setWater(w, x); B.debug.auto = true; B.debug.seed = 20261217; if (p) Object.assign(B.save.up, p); B.cast(0.92); }, [water, weather, prep]);
  await page.waitForFunction(() => window.__bb.g && (window.__bb.g.hook.d > 14 || window.__bb.g.phase !== "drop"));
  await shot(name + "-drop");
  await page.waitForFunction(() => window.__bb.g && (window.__bb.g.phase !== "drop" && window.__bb.g.hook.d < window.__bb.g.deepest - 4 || window.__bb.mode === "results"));
  await shot(name + "-reel");
  await page.waitForFunction(() => window.__bb.mode === "results");
  await page.waitForTimeout(300);
};
await page.goto(base);
await page.waitForFunction(() => window.__bb);
await page.waitForTimeout(1200);
await shot("01-pier");

await castIn("02-lily", "lily", "clear", { line: 3, hook: 3 });
await shot("03-results");
const caught = await ev(() => window.__bb.g.caught.length);
await ev(() => window.__bb.results());
await page.waitForFunction(() => window.__bb.mode === "dock");
const sheet = async (name, fn) => { await ev(fn); await page.waitForTimeout(250); await shot(name); await ev(() => window.__bb.closeSheet()); };
await sheet("04-spot", () => window.__bb.openSpot());
await sheet("05-orders", () => window.__bb.openOrders());
await sheet("06-guide", () => window.__bb.openGuide("lily"));
await sheet("07-gear", () => { window.__bb.save.pearls = 2500; window.__bb.openGear(); });
await sheet("08-settings", () => window.__bb.openSettings());

// Full Game waters (the labs page opens them with ?full; here via the hook).
await ev(() => window.__bb.setFull(true));
await castIn("09-kelp", "kelp", "rain", { line: 5, hook: 4, lantern: 2 });
await ev(() => window.__bb.results());
await castIn("10-lantern-night", "lantern", "night", { line: 7, lantern: 3 });
await ev(() => window.__bb.results());
await castIn("11-deep", "deep", "clear", { line: 8, hook: 5, lantern: 5 });
await shot("12-deep-results");
await ev(() => window.__bb.results());

// Tanks: give each a few fish and a set of decorations.
await ev(() => {
  const B = window.__bb, s = B.save, BB = window.BobberBay;
  BB.DECOS.forEach((d) => { s.decos[d.id] = 1; });
  const fill = (id, sps, decos) => { s.tanks[id].fish = sps.map((sp, i) => ({ sp, size: i % 4, pers: i % 6, rare: i === 1 })); decos.forEach((d, i) => { s.tanks[id].deco[i] = d; }); };
  BB.WATERS.forEach((w) => w.species.slice(0, 6).forEach((sp) => { s.guide[sp] = { n: 1, best: 1, rare: false }; }));
  fill("bowl", ["minnow", "perch", "koi", "sunny"].filter((x) => BB.BY_ID[x]), BB.DECOS.filter((d) => d.set === "pond").slice(0, 3).map((d) => d.id));
  fill("galleon", BB.WATER_BY_ID.kelp.species.slice(0, 7), BB.DECOS.filter((d) => d.set === "galleon" || d.set === "kelp").slice(0, 6).map((d) => d.id));
  fill("zen", BB.WATER_BY_ID.lantern.species.slice(0, 6), BB.DECOS.filter((d) => d.set === "zen" || d.set === "lantern").slice(0, 5).map((d) => d.id));
  fill("abyss", BB.WATER_BY_ID.deep.species.slice(0, 8), BB.DECOS.filter((d) => d.set === "abyss").map((d) => d.id));
});
for (const [i, id] of ["bowl", "galleon", "zen", "abyss"].entries()) {
  await ev((t) => { window.__bb.toDock(); window.__bb.openTank(t); }, id);
  await page.waitForTimeout(2200);
  await shot(`${13 + i}-tank-${id}`);
}
await sheet("17-decorate", () => window.__bb.openDecorate());
const fps = await ev(() => document.querySelector("#fps").textContent);
console.log(`caught ${caught}, harmony ${await ev(() => window.__bb.R.harmony)}, stats: ${fps}`);
await browser.close(); server.close();
if (errors.length) { console.error("PAGE ERRORS:\n" + errors.join("\n")); process.exit(1); }
console.log("OK, no page errors");
