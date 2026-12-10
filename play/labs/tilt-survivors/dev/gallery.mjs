// Staged captures of every hero, crumb, tray and boss in the real renderer.
//   PLAYWRIGHT_HOME=<website checkout> node dev/gallery.mjs <out dir> [assets dir]
// The optional assets dir replaces this checkout's assets, to preview new art.
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";

const { chromium } = createRequire(path.join(process.env.PLAYWRIGHT_HOME || process.cwd(), "x.js"))("playwright");
const game = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const root = path.resolve(game, "../../..");
const out = path.resolve(process.argv[2] || "gallery");
const assets = path.resolve(process.argv[3] || path.join(game, "assets"));
const prefix = "/play/labs/tilt-survivors/assets/";
fs.mkdirSync(out, { recursive: true });

const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };
const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split("?")[0]);
  const base = url.startsWith(prefix) ? assets : root;
  const file = path.join(base, url.startsWith(prefix) ? url.slice(prefix.length) : url);
  if (!file.startsWith(base) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "content-type": types[path.extname(file)] || "application/octet-stream" });
  fs.createReadStream(file).pipe(res);
});
await new Promise((done) => server.listen(0, "127.0.0.1", done));
const url = `http://127.0.0.1:${server.address().port}/play/labs/tilt-survivors/index.html`;
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route(/cloudflareinsights/, (route) => route.abort());
  await page.goto(url);
  await page.click("#go-survivors");
  const loaded = await page.evaluate(() => window.__ts.renderer.artReady);
  for (const kind of ["hero_", "crumb_", "boss_", "tray_"]) console.log(kind, loaded.filter((f) => f.includes(kind)).length, "loaded");
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(out, "survivors-menu.png") });
  await page.click("#play");
  await page.waitForTimeout(400);
  await page.evaluate(() => { window.__ts.renderer.adaptQuality = () => {}; window.requestAnimationFrame = () => 0; });
  await page.waitForTimeout(200);
  for (const [table, hero, boss] of [["bistro", "corgi", "donut"], ["bistro", "ted", "meatball"], ["picnic", "waffle", "centipede"],
    ["picnic", "panda", "noodle"], ["freezer", "pork", "mould"], ["freezer", "fox", "popper"]]) {
    await page.evaluate(({ table, hero, boss }) => {
      const { renderer: r } = window.__ts, TS = window.TiltSurvivors;
      const g = TS.createGame({ seed: 3, mode: "survivors", table, character: hero });
      r.setTable(table); r.setHero(hero, null);
      Object.assign(g.player, { x: 4.5, px: 4.5, y: 6.2, py: 6.2, hx: 0.6, hy: -0.8 });
      const crumb = (type, x, y, extra) => g.crumbs.push(Object.assign({ id: g.crumbs.length + 1, type, x, y, px: x, py: y, vx: 1, vy: 0,
        r: TS.CRUMBS[type].r, hp: 1, maxHp: 1, state: "live", t: 1, mode: "", mt: 0, dx: 1, dy: 0, frozen: 0, champ: false }, extra));
      TS.CRUMB_TYPES.forEach((type, i) => crumb(type, 1 + (i % 6) * 1.4, i < 6 ? 8.4 : 7.4));
      crumb("roll", 8, 7.4, { champ: true, hp: 3, maxHp: 3 });
      for (let i = 0; i < 24; i++) crumb("roll", 1 + (i % 12) * 0.63, i < 12 ? 4.9 : 4.3);
      TS.TRAY_KINDS.forEach((kind, id) => g.trays.push({ id, kind, x: 1 + (id % 3) * 3.2, y: id < 3 ? 2.9 : 1.2, t: 1, life: 14 }));
      for (let i = 0; i < 8; i++) g.cubes.push({ id: i, x: 1 + i, y: 3.7, px: 1 + i, py: 3.7, t: 0 });
      const B = TS.BOSSES[boss], b = { id: 99, kind: boss, x: 4.5, y: 11, px: 4.5, py: 11, r: B.r, hp: B.hp, maxHp: B.hp, parts: B.parts,
        partsLeft: B.parts, state: "live", t: 3, mode: "", mt: 2, cd: 0, dx: 0, dy: -1, a: -1.57, segs: [], arms: [], rot: 0.3, z: 0 };
      if (boss === "centipede") for (let i = 0; i < 7; i++) b.segs.push({ x: 4.5 + Math.sin(i) * 0.5, y: 11.5 + i * 0.5, r: 0.38 });
      if (boss === "noodle") for (let i = 0; i < 6; i++) { const a = 0.3 + i / 6 * 6.283; b.arms.push({ alive: true, pts: [1.05, 1.55, 2.05].map((d) => ({ x: 4.5 + Math.cos(a) * d, y: 11 + Math.sin(a) * d })) }); }
      g.bosses.push(b);
      r.resize();
      for (let i = 0; i < 3; i++) r.render(g, 0.016, { alpha: 1, trackQuality: false });
    }, { table, hero, boss });
    await page.screenshot({ path: path.join(out, `${table}-${hero}-${boss}.png`) });
  }
  // A grey copy shows whether shapes differ without colour.
  await page.addStyleTag({ content: "html { filter: grayscale(1); }" });
  await page.screenshot({ path: path.join(out, "greyscale.png") });
} finally {
  await browser.close();
  server.close();
}
console.log(errors.length ? "page errors:\n" + errors.join("\n") : "no page errors", "->", out);
if (errors.length) process.exit(1);
