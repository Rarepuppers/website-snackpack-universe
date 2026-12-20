// Plays the game in headless Chromium with the bot and screenshots each
// screen: pier, drop, reel and results in the Lily Pond; the Spot, Orders,
// Guide, Gear and Settings sheets; a cast in each Full Game water (Kelp,
// Lantern Garden at night, Midnight Deep); and all four tanks with
// decorations. Fails on any page error.
//   node play/labs/lilyhook-bay/dev/shots.mjs <out-dir> [--landscape]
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

const TYPES = { ".html": "text/html", ".mjs":"text/javascript", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".woff2": "font/woff2", ".png": "image/png" };
const server = http.createServer((req, res) => {
  const file = path.join(site, decodeURIComponent(req.url.split("?")[0]));
  if (!file.startsWith(site) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { "content-type": TYPES[path.extname(file)] || "application/octet-stream" });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${server.address().port}/play/labs/lilyhook-bay/index.html?fresh&fps`;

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
// Finish the 900 ms splash on a 10 ms frame, before the first physics step.
// A non-finite hook poisons the camera even if later HUD depths look fine.
const fast = await browser.newPage({viewport:{width:360,height:720}});
await fast.route(/cloudflareinsights/, r=>r.fulfill({body:"",contentType:"text/javascript"}));
await fast.addInitScript(()=>{
  const queue=[];
  window.requestAnimationFrame=fn=>queue.push(fn);
  window.drawAt=t=>queue.splice(0).forEach(fn=>fn(t));
});
await fast.goto(base);
const valid = await fast.evaluate(()=>{
  const b=window.__bb, t=performance.now();
  window.drawAt(t);
  b.debug.seed=2;
  b.cast(.92);
  for(let i=1;i<=9;i++)window.drawAt(t+i*99);
  window.drawAt(t+901);
  return b.mode==="fishing" && b.g.t===0 && Number.isFinite(Number(document.querySelector("#depth").textContent));
});
await fast.close();
if(!valid)throw Error("Splash before first physics step produced an invalid depth");
console.log("Fast-frame splash OK");
if(process.argv.includes("--splash-only")){
  await browser.close(); server.close(); process.exit(0);
}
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
  const B = window.__bb, s = B.save, BB = window.LilyhookBay;
  BB.DECOS.forEach((d) => { s.decos[d.id] = 1; });
  const fill = (id, sps, decos) => { s.tanks[id].fish = sps.map((sp, i) => ({ sp, size: i % 4, pers: i % 6, rare: i === 1 })); decos.forEach((d, i) => { s.tanks[id].deco[i] = d; }); };
  BB.WATERS.forEach((w) => w.species.slice(0, 6).forEach((sp) => { s.guide[sp] = { n: 1, best: 1, rare: false }; }));
  fill("bowl", ["minnow", "perch", "koi", "sunny"].filter((x) => BB.BY_ID[x]), BB.DECOS.filter((d) => d.set === "pond").slice(0, 3).map((d) => d.id));
  fill("galleon", BB.WATER_BY_ID.kelp.species.slice(0, 7), BB.DECOS.filter((d) => d.set === "galleon" || d.set === "kelp").slice(0, 6).map((d) => d.id));
  fill("zen", BB.WATER_BY_ID.lantern.species.slice(0, 6), BB.DECOS.filter((d) => d.set === "zen" || d.set === "lantern").slice(0, 5).map((d) => d.id));
  fill("abyss", BB.WATER_BY_ID.deep.species.concat(BB.WATER_BY_ID.kelp.species.slice(0,5)), BB.DECOS.filter((d) => d.set === "abyss").map((d) => d.id));
});
for (const [i, id] of ["bowl", "galleon", "zen", "abyss"].entries()) {
  await ev((t) => { window.__bb.toDock(); window.__bb.openTank(t); }, id);
  await page.waitForTimeout(2200);
  await shot(`${13 + i}-tank-${id}`);
}
await sheet("17-decorate", () => window.__bb.openDecorate());

// Photo frames: unlock them all, show the sheet, then render each framed photo.
await ev(() => { const B = window.__bb, BB = window.LilyhookBay; BB.FRAMES.forEach((f) => { B.save.frames[f.id] = 1; }); B.save.frame = "lantern";
  window.__photos = []; HTMLAnchorElement.prototype.click = function () { if (this.download) window.__photos.push(this.href); }; });
await sheet("18-photo", () => window.__bb.openPhoto());
for (const f of await ev(() => window.LilyhookBay.FRAMES.map((x) => x.id))) {
  await ev((id) => { window.__bb.save.frame = id; window.__bb.openPhoto(); document.querySelector("#snap").click(); }, f);
  await page.waitForFunction((n) => window.__photos.length >= n, (await ev(() => window.__photos.length)) + 1);
  const png = await ev(() => window.__photos[window.__photos.length - 1]);
  fs.writeFileSync(path.join(out, `19-frame-${f}.png`), Buffer.from(png.split(",")[1], "base64"));
  console.log("frame", f);
}

// Surface ripple: find the water top on screen and drag along it.
for (const id of ["bowl", "galleon", "zen", "abyss"]) {
  const y = await ev((t) => { window.__bb.toDock(); window.__bb.openTank(t); for (let y = 0.95; y > -0.6; y -= 0.02) if (window.__bb.ripple(0, y)) { for (let i = 1; i < 6; i++) window.__bb.ripple(i * 0.06, y); return y; } return null; }, id);
  console.log(`ripple ${id}: ${y == null ? "none" : "at screen y " + y.toFixed(2)}`);
  if (y == null) errors.push(`ripple: no water surface found in ${id}`);
}
await ev(() => { window.__bb.toDock(); window.__bb.openTank("galleon"); const y = [...Array(80).keys()].map((i) => 0.95 - i * 0.02).find((v) => window.__bb.ripple(0, v)); for (let i = 1; i < 8; i++) window.__bb.ripple(i * 0.07 - 0.25, y); });
await page.waitForTimeout(700);
await shot("20-ripple");

// Tilt steering: calibrate at 0, tilt right and the hook follows.
await ev(() => { const B = window.__bb; B.toDock(); B.setWater("lily", "clear"); B.debug.auto = false; B.debug.seed = 7; });
await ev(() => window.__bb.wantTilt(true));
await ev(() => { for(let i=0;i<5;i++)window.__bb.motion(.05);window.__bb.cast(.5); });
await page.waitForFunction(() => window.__bb.mode === "fishing");
const x0 = await ev(() => window.__bb.g.hook.x);
await ev(() => { window.held=setInterval(()=>window.__bb.motion(.35),40); });
await page.waitForTimeout(900);
const x1 = await ev(() => window.__bb.g && window.__bb.g.hook.x);
console.log(`tilt: hook ${x0.toFixed(2)} -> ${x1 == null ? "done" : x1.toFixed(2)}`);
if (x1 == null || x1 < x0 + 1.5) errors.push(`tilt: hook did not follow (${x0} -> ${x1})`);
await ev(()=>{
  const b=window.__bb;
  clearInterval(window.held);
  b.toDock();b.setWater("kelp","clear");b.cast(.6);
  if(b.tilt.zero!==.05)throw Error("Held turn recalibrated");
  b.toDock();b.wantTilt(false);
});

// Comfort settings: larger text and reduce motion.
await ev(() => { const s = window.__bb.save.settings; s.big = true; s.calm = true; s.tilt = true; });
await sheet("21-settings-big", () => { document.body.classList.add("big", "calm"); window.__bb.openSettings(); });
const fps = await ev(() => document.querySelector("#fps").textContent);
console.log(`caught ${caught}, harmony ${await ev(() => window.__bb.R.harmony)}, stats: ${fps}`);
await browser.close(); server.close();
if (errors.length) { console.error("PAGE ERRORS:\n" + errors.join("\n")); process.exit(1); }
console.log("OK, no page errors");
