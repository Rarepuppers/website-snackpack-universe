// Q14 replay, in the real page: lose a run on purpose (full gas), open "Watch the
// last 3 s", and check the rebuilt run matches the original at the moment it ended
// (same status, reason, loads kept, truck within 1 cm) and the results card returns.
//   node play/labs/snack-haul/dev/replay-check.mjs <out-dir> [width] [height]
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
const out = path.resolve(process.argv[2] || "replay-shots");
const W = Number(process.argv[3] || 996), H = Number(process.argv[4] || 448);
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
await page.goto(`http://127.0.0.1:${server.address().port}/play/labs/snack-haul/index.html?full=1`);
await page.waitForFunction(() => window.__snackHaul && window.__snackHaul.assets.done, null, { timeout: 30000 });
let failures = 0;
async function check(id, truck) {
  const orig = await page.evaluate(([id, truck]) => {
    const Hk = window.__snackHaul, SH = Hk.SH, save = Hk.save(), st = Hk.state;
    save.ghostOn = false; save.upgrades = {}; save.lassos = 0; save.truck = truck; if (!save.trucks.includes(truck)) save.trucks.push(truck);
    Hk.startDelivery(SH.findDelivery(id));
    const g = st.game;
    // Flat out, with a dab of brake now and then, so the pedal record has more than one run.
    let n = 0;
    while (g.status === "driving" && n < 60 * 120) { g.step({ gas: n % 240 < 225, brake: n % 240 >= 228 }); n++; }
    st.mode = "result"; Hk.finishDelivery(g);
    const p = g.truck.getPosition();
    return { status: g.status, reason: g.reason, live: g.live(), time: g.time, x: p.x, y: p.y, button: !!document.querySelector('#sheet [data-act="replay"]'), card: document.getElementById("sheet").innerHTML.length };
  }, [id, truck]);
  console.log(id, truck, "original", JSON.stringify(orig));
  if (orig.status === "done" || !orig.button) { console.log("  no loss or no replay button"); failures++; return; }
  await page.evaluate((end) => {
    document.querySelector('#sheet [data-act="replay"]').click();
    const R = window.__snackHaul.state.replay, g = R.game, step = g.step.bind(g);
    window.__seen = null;
    g.step = (i) => { const r = step(i); if (!window.__seen && g.time >= end - 1e-9) { const p = g.truck.getPosition(); window.__seen = { status: g.status, reason: g.reason, live: g.live(), time: g.time, x: p.x, y: p.y }; } return r; };
  }, orig.time);
  await page.waitForTimeout(1600);
  await page.screenshot({ path: path.join(out, id + "-replay.png") });
  const mid = await page.evaluate(() => ({ mode: window.__snackHaul.state.mode, veil: document.getElementById("veil").classList.contains("on"), hint: document.getElementById("hint").textContent }));
  await page.waitForFunction(() => window.__snackHaul.state.mode === "result", null, { timeout: 15000 });
  const after = await page.evaluate(() => ({ seen: window.__seen, card: document.getElementById("sheet").innerHTML.length, veil: document.getElementById("veil").classList.contains("on"), drive: document.getElementById("drive").hidden }));
  await page.screenshot({ path: path.join(out, id + "-after.png") });
  const s = after.seen, ok = s && s.status === orig.status && s.reason === orig.reason && s.live === orig.live && Math.abs(s.time - orig.time) < 1e-9 && Math.hypot(s.x - orig.x, s.y - orig.y) < 0.01 && after.card === orig.card && after.veil && after.drive && mid.mode === "replay" && !mid.veil;
  console.log("  mid", JSON.stringify(mid), "\n  replay", JSON.stringify(after), ok ? "MATCH" : "MISMATCH");
  if (!ok) failures++;
}
for (const [id, truck] of [["chilli-3", "buggy"], ["market-4", "pickup"], ["frost-4", "van"]]) await check(id, truck);
console.log("errors", JSON.stringify(errors), failures ? "FAIL " + failures : "PASS");
await browser.close(); server.close();
process.exit(failures || errors.length ? 1 : 0);
