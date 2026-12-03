// Graphics wave 1 review: one road per region on Low and High, driven by the bot to
// a set distance with the camera settled, plus the time each route takes to build.
// SHOTS_DATE=2027-01-15 previews another date (Bakery Hills is snowy in December).
// Writes <out>/<tier>-<road>.png and sheet-<tier>.png (needs ffmpeg).
//   node play/labs/snack-haul/dev/wave1-shots.mjs <out-dir> [road,road,...] [steps]
import { createRequire } from "node:module";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const site = path.resolve(here, "../../../..");
const repo = path.resolve(site, "..");
let chromium;
for (const home of [process.env.PLAYWRIGHT_HOME, path.join(repo, "website-keeping-up"), site, repo].filter(Boolean)) {
  try { ({ chromium } = createRequire(path.join(home, "x.js"))("playwright")); break; } catch { /* try the next */ }
}
if (!chromium) { console.error("Playwright not found. Set PLAYWRIGHT_HOME."); process.exit(2); }
const out = path.resolve(process.argv[2] || "wave1-shots");
const W = 996, H = 448;
fs.mkdirSync(out, { recursive: true });

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".glb": "model/gltf-binary", ".ogg": "audio/ogg", ".png": "image/png", ".webp": "image/webp" };
const server = http.createServer((req, res) => {
  const file = path.join(site, decodeURIComponent(req.url.split("?")[0]));
  if (!file.startsWith(site) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { "content-type": TYPES[path.extname(file)] || "application/octet-stream" });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => { if (m.type() === "error" && !/cloudflareinsights|CORS/.test(m.text())) errors.push(m.text()); });
await page.route(/cloudflareinsights/, (r) => r.fulfill({ contentType: "text/javascript", body: "" }));
await page.goto(`http://127.0.0.1:${server.address().port}/play/labs/snack-haul/index.html?full=1${process.env.SHOTS_DATE ? "&date=" + process.env.SHOTS_DATE : ""}`);
await page.waitForFunction(() => window.__snackHaul && window.__snackHaul.assets.done, null, { timeout: 30000 });
const roads = (process.argv[3] || "bakery-2,dunes-3,harbour-3,frost-3,chilli-2,market-2").split(",");
const steps = Number(process.argv[4] || 700);
const builds = {};
for (const q of ["low", "high"]) for (const id of roads) {
  const ms = await page.evaluate(([q, id, steps, atX]) => {
    const Hk = window.__snackHaul, SH = Hk.SH, save = Hk.save(), st = Hk.state, w = Hk.world();
    Object.assign(save, { ghostOn: false, lassos: 0, truck: "pickup", tutorial: 5, quality: q });
    save.upgrades = { engine: 3, suspension: 3, tyres: 3, straps: 3, tank: 3 };
    w.setQuality(q);
    const t0 = performance.now();
    const delivery = SH.findDelivery(id) || SH.winterDelivery(id) || SH.findOrder(id);
    if (!delivery) throw new Error("Unknown road " + id);
    if (delivery.truck && !save.trucks.includes(delivery.truck)) save.trucks.push(delivery.truck);
    Hk.startDelivery(delivery);
    if (st.mode !== "drive" || st.game.delivery.id !== id) throw new Error("Road unavailable " + id);
    const built = performance.now() - t0;
    st.mode = "paused";
    const g = st.game;
    // SHOTS_X=<metres> drives on until the truck reaches that point instead (steps caps it).
    if (atX) { let n = 0; while (n++ < 30000 && g.status === "driving" && g.truck.getPosition().x < atX) g.step(SH.botInput(g, 6)); steps = 150; }
    for (let n = 0; n < steps && g.status === "driving"; n++) { g.step(SH.botInput(g, 6)); if (n > steps - 150 && n % 2) { g.events.length = 0; w.frameGame(g, 1 / 30); } }
    document.getElementById("toast").classList.remove("on"); document.getElementById("hint").classList.remove("on");
    return Math.round(built);
  }, [q, id, steps, Number(process.env.SHOTS_X || 0)]);
  builds[q + " " + id] = ms;
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(out, q + "-" + id + ".png") });
}
console.log("build ms", JSON.stringify(builds));
console.log("errors", JSON.stringify(errors));
await browser.close(); server.close();
const { execFileSync } = await import("node:child_process");
for (const q of ["low", "high"]) {
  const ins = roads.flatMap((id) => ["-i", path.join(out, q + "-" + id + ".png")]);
  const pairs = Math.ceil(roads.length / 2), f = [];
  for (let i = 0; i < pairs; i++) f.push(roads[2 * i + 1] ? `[${2 * i}][${2 * i + 1}]hstack[r${i}]` : `[${2 * i}]pad=iw*2:ih[r${i}]`);
  f.push(Array.from({ length: pairs }, (_, i) => `[r${i}]`).join("") + `vstack=inputs=${pairs},scale=1400:-1`);
  try { execFileSync("ffmpeg", ["-v", "error", "-y", ...ins, "-filter_complex", pairs > 1 ? f.join(";") : f[0].replace(/\[r0\]$/, ",scale=1400:-1"), path.join(out, "sheet-" + q + ".png")]); } catch (e) { console.log("sheet skipped", String(e).slice(0, 80)); }
}
process.exit(errors.length ? 1 : 0);
