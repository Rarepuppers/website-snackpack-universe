// Builds a sample jar through the real event log, then screenshots it in
// every mood, mid-replay and on the tray. Fails on page errors, and checks
// that a rebuild from the log gives the same ground (replay is exact).
//   node play/labs/little-jar-worlds/dev/shots.mjs <out-dir> [--q=low]
// Needs Playwright from a website checkout with node_modules (PLAYWRIGHT_HOME overrides).
import { createRequire } from "node:module";
import assert from "node:assert/strict";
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
const q = (process.argv.find((a) => a.startsWith("--q=")) || "--q=high").slice(4);
fs.mkdirSync(out, { recursive: true });

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".woff2": "font/woff2", ".png": "image/png", ".webp": "image/webp" };
const server = http.createServer((req, res) => {
  const file = path.join(site, decodeURIComponent(req.url.split("?")[0]));
  if (!file.startsWith(site) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { "content-type": TYPES[path.extname(file)] || "application/octet-stream" });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${server.address().port}/play/labs/little-jar-worlds/index.html?q=${q}`;

const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const errors = [];
const chaptersMode = process.argv.includes("--chapters");
const loop = process.argv.includes("--life") || process.argv.includes("--story") || chaptersMode;
const page = await browser.newPage({ viewport: loop ? {width:360,height:780} : { width: 412, height: 860 }, deviceScaleFactor: loop ? 1 : 2 });
page.setDefaultTimeout(120000);
page.on("pageerror", (e) => { console.error(e); errors.push(String(e)); });
page.on("console", (m) => { if (m.type() === "error" && !m.text().includes("GL Driver")) errors.push(m.text()); });
await page.route(/cloudflareinsights/, (r) => r.fulfill({ contentType: "text/javascript", body: "" }));

await page.goto(base);
await page.waitForFunction(() => window.__ljw);
await page.waitForTimeout(600);
await page.screenshot({ path: path.join(out, "0-empty.png") });

if(process.argv.includes("--plus")){await (await import("./plus.mjs")).plus(page,out);} else if(process.argv.includes("--life")){await (await import("./life.mjs")).testLife(page,out);} else if (process.argv.includes("--homes")) {
  const {gallery}=await import("./homes-gallery.mjs");
  await gallery(page,out);
} else if (process.argv.includes("--glass")) {
  await page.evaluate(()=>{
    document.querySelector("#menu").click();
    document.querySelector("#shelf").click();
    document.querySelector('[data-slot="1"]').click();
    const L=window.__ljw;
    L.groupUp();L.push({k:"add",id:L.nextId(),t:"tree",x:0,z:0});
  });
  for(let i=0;i<10;i++){
    await page.evaluate(shape=>{
      document.querySelector("#menu").click();
      document.querySelector("#glass").click();
      document.querySelectorAll("[data-glass]")[shape].click();
      if(window.__ljw.stage.shape!==shape || window.__ljw.props.size!==1) throw Error("Glass switch failed");
    },i);
    await page.waitForTimeout(350);
    await page.screenshot({path:path.join(out,"glass-"+i+".png")});
  }
  await page.reload();
  await page.waitForFunction(()=>window.__ljw);
  assert.equal(await page.evaluate(()=>window.__ljw.stage.shape),9);
} else if (process.argv.includes("--gallery")) {
  const png = await page.evaluate(async () => {
    const {meshes} = await import("./woodland-mesh.js");
    const {PROPS,renderThumbs} = window.__ljw;
    const thumbs = renderThumbs(Object.keys(meshes));
    const cv=document.createElement("canvas");
    cv.width=960; cv.height=822;
    const ctx=cv.getContext("2d");
    ctx.fillStyle="#efe9dc"; ctx.fillRect(0,0,960,822);
    ctx.fillStyle="#33412a"; ctx.font="bold 30px Georgia";
    ctx.fillText("Mossy Woodland",22,45);
    ctx.font="16px system-ui"; ctx.fillText("Daylight study   /   Triangles across all stages",22,74);
    ["#6c873c","#b2c95d","#6e4230","#dc5842","#ffb74a","#b7f4eb"].forEach((c,i)=>{
      ctx.fillStyle=c; ctx.beginPath(); ctx.arc(624+i*54,49,22,0,Math.PI*2); ctx.fill();
    });
    ctx.textAlign="center";
    for (const [i,[id,m]] of Object.entries(meshes).entries()) {
      const x=129+234*(i%4), y=102+236*Math.floor(i/4);
      ctx.fillStyle="#fffcf5"; ctx.beginPath(); ctx.roundRect(x-110,y,220,222,18); ctx.fill();
      const img=new Image(); img.src=thumbs[id]; await img.decode();
      ctx.drawImage(img,x-80,y+3,160,160);
      ctx.fillStyle="#33412a"; ctx.font="bold 18px system-ui"; ctx.fillText(PROPS[id].name,x,y+177);
      ctx.font="15px system-ui"; ctx.fillText(m.triangles+" tris"+(m.stages>1?" · 3 stages":""),x,y+202);
    }
    return cv.toDataURL().split(",")[1];
  });
  fs.writeFileSync(path.join(out,"gallery.png"),Buffer.from(png,"base64"));
} else if (chaptersMode) {
  const { chapters } = await import("./chapters.mjs");
  await chapters(page,out);
} else if (loop) {
  const { story } = await import("./story.mjs");
  await story(page,out);
} else {
// Real input: pour sand by dragging in the jar, drag a fern from the tray, undo both.
const jarAt = await page.evaluate(() => { const v = window.__ljw.stage.orbit.target.clone(); v.y = 0.1; v.project(window.__ljw.stage.camera); return [(v.x * 0.5 + 0.5) * innerWidth, (-v.y * 0.5 + 0.5) * innerHeight]; });
await page.click("[data-tool=sand]");
await page.mouse.move(jarAt[0], jarAt[1]);
await page.mouse.down();
for (let i = 0; i < 30; i++) { await page.mouse.move(jarAt[0] + Math.sin(i / 5) * 60, jarAt[1] + Math.cos(i / 5) * 20); await page.waitForTimeout(30); }
await page.mouse.up();
const poured = await page.evaluate(() => window.__ljw.log.filter((e) => e.k === "pour").length);
assert.ok(poured > 5, `dragging in the jar should pour (got ${poured})`);
await page.click("[data-tab=props]");
const fern = await page.locator("[data-prop=fern]").boundingBox();
await page.mouse.move(fern.x + fern.width / 2, fern.y + fern.height / 2);
await page.mouse.down();
for (let i = 1; i <= 10; i++) { await page.mouse.move(fern.x + (jarAt[0] - fern.x) * i / 10, fern.y + (jarAt[1] - 40 - fern.y) * i / 10); await page.waitForTimeout(20); }
await page.mouse.up();
assert.equal(await page.evaluate(() => window.__ljw.props.size), 1, "dragging a fern from the tray should place it");
await page.click("#undo"); await page.click("#undo");
assert.equal(await page.evaluate(() => window.__ljw.log.length), 0, "two undos should empty the log");
await page.click("[data-tab=ground]");

// Build: soil base, sand band, pebble path, moss hills, then props.
const summary = await page.evaluate(() => {
  const L = window.__ljw;
  const pour = (m, pts, ticks) => { L.groupUp(); for (const [x, z] of pts) for (let i = 0; i < ticks; i++) L.push({ k: "pour", m, x, z }); };
  const ring = (r, n) => Array.from({ length: n }, (_, i) => [Math.cos(i / n * 6.283) * r, Math.sin(i / n * 6.283) * r]);
  pour("pebbles", [[0, 0], ...ring(0.45, 6), ...ring(0.8, 10)], 14);
  pour("sand", [[0, 0], ...ring(0.5, 8), ...ring(0.82, 12)], 16);
  pour("soil", [[0, 0], ...ring(0.45, 8), ...ring(0.8, 12)], 26);
  pour("soil", [[-0.35, -0.3], [-0.45, -0.1], [-0.2, -0.45]], 40);
  pour("moss", [[0, 0], ...ring(0.35, 8), ...ring(0.7, 12), [-0.35, -0.3]], 18);
  let id = L.nextId();
  const add = (t, x, z, extra = {}) => { L.groupUp(); const ev = { k: "add", id: id++, t, x, z, r: 0.4, ...extra }; if (extra.p != null) { delete ev.x; delete ev.z; } L.push(ev); return ev.id; };
  add("tree", -0.4, -0.3);
  add("pine", 0.45, -0.35);
  add("fern", -0.55, 0.3);
  const stump = add("stump", 0.25, 0.25);
  add("mug", 0, 0, { p: stump, s: 0 });
  const log = add("log", -0.05, 0.45, { r: 0.2 });
  // Fern arrives independently of the construction log.
  add("toadstool", 0.55, 0.15);
  add("glowshrooms", -0.2, 0.05);
  add("lantern", 0.1, -0.5);
  add("rock", 0.6, 0.45);
  add("flowers", -0.65, -0.05);
  add("stone", 0.05, 0.05);
  add("vine", 0, 0, { p: "jar", s: 2 });
  add("hanglantern", 0, 0, { p: "jar", s: 9 });
  L.updateOrder();
  return { props: L.props.size, log: L.log.length, height: L.ground.maxHeight().toFixed(3), moss: L.ground.coverage("moss").toFixed(2), order: L.orderState() };
});
console.log("built", JSON.stringify(summary));
assert.ok(summary.props >= 14, "props placed");
assert.deepEqual(summary.order, [true, true, true, true], "Fern's postcard should be complete");

// replay is exact: rebuild from the log and compare heights
const same = await page.evaluate(() => {
  const L = window.__ljw, a = Array.from(L.ground.H);
  L.rebuild();
  const b = Array.from(L.ground.H);
  return a.every((v, i) => Math.abs(v - b[i]) < 1e-9);
});
assert.ok(same, "rebuild from the log changes the ground");
assert.deepEqual(await page.evaluate(()=>window.__ljw.saveState.stamps), ["welcome"]);
await page.waitForTimeout(300);

const moods = ["morning", "golden", "rain", "dusk"];
for (let i = 0; i < 4; i++) {
  await page.evaluate((v) => { const L = window.__ljw; L.stage.setMood(v, true); }, i);
  await page.waitForTimeout(700);
  await page.screenshot({ path: path.join(out, `${i + 1}-${moods[i]}.png`) });
}
// closer look through the glass at the layers
await page.evaluate(() => { const o = window.__ljw.stage.orbit; o.dist = 4.6; o.pol = 1.32; o.az = 1.2; window.__ljw.stage.setMood(1, true); });
await page.waitForTimeout(500);
await page.screenshot({ path: path.join(out, "5-close.png") });
// things tray
await page.evaluate(() => { const o = window.__ljw.stage.orbit; o.dist = 7.4; o.pol = 1.18; o.az = 0.35; document.querySelector("[data-tab=props]").click(); });
await page.waitForTimeout(300);
await page.screenshot({ path: path.join(out, "6-things.png") });
// replay halfway
await page.evaluate(() => window.__ljw.startReplay());
await page.waitForTimeout(4200);
await page.screenshot({ path: path.join(out, "7-replay.png") });
// frame stats from the page's own counter (swiftshader: not phone speed)
const stats = await page.evaluate(() => ({ calls: window.__ljw.stage.renderer.info.render.calls, tris: window.__ljw.stage.renderer.info.render.triangles, fps: window.__ljw.perf.samples.slice(-3) }));
console.log("render", JSON.stringify(stats));
}
await browser.close();
server.close();
if (errors.length) { console.error("page errors:\n" + errors.join("\n")); process.exit(1); }
console.log("ok", out);
