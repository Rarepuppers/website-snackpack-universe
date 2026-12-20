// Plays real stages in a real browser and screenshots each moment that
// matters: menu, aim guide, a live shot, the Snack Rush and the result card.
// Fails on page errors, a stage that never finishes, or a game that cannot
// start (the arcade pinball's recorded failure: green tests, unplayable game).
//
//   node play/labs/peg-pop-pinball/dev/shots.mjs <out-dir> [--stage=bh-01,hh-12] [--all]
//
// With no --stage it plays one stage per gimmick and each boss (--all plays all 42).
//
// Needs Playwright from a website checkout with node_modules (PLAYWRIGHT_HOME overrides).
import { createRequire } from 'node:module';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const site = path.resolve(here, '../../../..');
let chromium;
for (const home of [process.env.PLAYWRIGHT_HOME, site, path.resolve(site, '../..')].filter(Boolean)) {
  try { ({ chromium } = createRequire(path.join(home, 'x.js'))('playwright')); break; } catch { /* next */ }
}
if (!chromium) { console.error('Playwright not found. Set PLAYWRIGHT_HOME to a website checkout.'); process.exit(2); }
const out = path.resolve(process.argv[2] || 'shots');
const only = (process.argv.find((a) => a.startsWith('--stage=')) || '').slice(8).split(',').filter(Boolean);
// Software GL often takes longer to draw a frame than the entire peg entrance.
// In batch mode run the app's real frame loop at fixed timesteps between captures.
// Skip GPU submission only. Never use this mode for frame time claims.
const batch = process.argv.includes('--batch');
const playAll = process.argv.includes('--all');
const SAMPLE = ['bh-01', 'bh-12', 'hh-02', 'hh-12', 'cr-04', 'cr-06', 'cr-12', 'cc-06'];
fs.mkdirSync(out, { recursive: true });

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp' };
const server = http.createServer((req, res) => {
  const file = path.join(site, decodeURIComponent(req.url.split('?')[0]));
  if (!file.startsWith(site) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}/play/labs/peg-pop-pinball/index.html`;

const browser = await chromium.launch({ args: process.env.PEG_METAL ? ['--use-angle=metal','--ignore-gpu-blocklist'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const errors = [];
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true });
page.setDefaultTimeout(120000);
page.on('pageerror', (e) => { console.error(e); errors.push(String(e)); });
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('GL Driver')) errors.push(m.text()); });
await page.route(/cloudflareinsights/, (r) => r.fulfill({ contentType: 'text/javascript', body: '' }));

if (batch) await page.addInitScript(() => {
  window.MediaRecorder = undefined; // Real-time capture is exercised separately.
  const request = window.requestAnimationFrame.bind(window);
  let callback, now;
  window.requestAnimationFrame = (fn) => {
    if (fn.name !== 'frame') return request(fn);
    callback = fn;
    now ??= performance.now();
    return 0;
  };
  window.drawSteps = (n, play = false, needShot = true, needRush = true) => {
    const p = window.__pp, renderer = p.R.renderer, submit = renderer.render;
    if (!callback) throw new Error('No game frame');
    try {
      renderer.render = () => {};
      for (let i = 0; i < n; i++) {
        if (play) window.botStep();
        const w = p.S.world;
        if (i === n - 1 && (!play || (needShot && w.phase === 'shot') || (needRush && w.rush) || p.S.screen === 'result')) renderer.render = submit;
        callback(now += 1000 / 60);
      }
      const state = p.state();
      if (renderer.render !== submit && ((needShot && state.phase === 'shot') || (needRush && state.rush))) {
        renderer.render = submit;
        callback(now += 1000 / 60);
      }
      return p.state();
    } finally { renderer.render = submit; }
  };
});
await page.goto(`${base}?all&q=low&speed=${batch ? 1 : process.env.SPEED || 4}`);
await page.waitForFunction(() => window.__pp?.S.world);
if (batch) await page.evaluate(() => window.drawSteps(90));
await page.waitForTimeout(800);
await page.screenshot({ path: path.join(out, '0-menu.png') });
for (const [btn, name] of [['go-kit', '0-kit'], ['kit-back', null], ['go-settings', '0-settings'], ['settings-back', null]]) {
  await page.click(`#${btn}`);
  await page.waitForTimeout(300);
  if (name) await page.screenshot({ path: path.join(out, `${name}.png`) });
}
for (const w of ['bakery', 'harbour', 'ridge', 'cellar']) {
  await page.click(`.w-${w}`);
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(out, `0-world-${w}.png`) });
  await page.click('#world-back');
}

// The page bot: aims with the same guide a player sees, flips near the tips.
const installBot = () => page.evaluate(() => {
  const P = window.__pp;
  clearInterval(window.__botTimer);
  window.botStep = () => {
    const w = P.S.world;
    if (!w || P.S.screen !== 'play') return;
    if (w.phase === 'aim' && !P.S.slowmo && !P.S.run.outcome) {
      if (P.S.pendingShot) return;
      P.aim(P.bestAim());
      if (window.drawSteps) { P.shoot(); return; }
      P.S.pendingShot = true;
      setTimeout(() => { P.shoot(); P.S.pendingShot = false; }, 150);
      return;
    }
    for (const side of ['left', 'right']) {
      const px = side === 'left' ? 162 : 338;
      const near = w.balls.some((b) => b.alive && b.vy > 0 && b.y > 760 && b.y < 826 && (side === 'left' ? b.x - px : px - b.x) > 20 && (side === 'left' ? b.x - px : px - b.x) < 80);
      P.hold(side, near);
    }
  };
  if (!window.drawSteps) window.__botTimer = setInterval(window.botStep, 30);
});

// Optional repeat captures for stages the ordinary bot lost before Snack Rush.
if (process.argv.includes('--assist')) {
  await page.click('#go-settings');
  await page.click('#set-assist');
  await page.click('#settings-back');
}
const host = process.argv.find(a => a.startsWith('--host='))?.slice(7);
if (host) {
  if (!['mabel','comb','pete','dot','nora','yolanda'].includes(host)) throw Error('Unknown host');
  await page.click('#go-kit');
  await page.click('.host-' + host);
  await page.click('#kit-back');
}
const stages = await page.evaluate(() => window.__pp.STAGES.map((s) => s.id));
const wanted = only.length ? only : playAll ? stages : SAMPLE;
const results = [];
for (const id of stages) {
  if (!wanted.includes(id)) continue;
  await page.evaluate((sid) => window.__pp.startStage(window.__pp.STAGES.find((s) => s.id === sid), 'campaign'), id);
  if (!batch) await page.evaluate(() => new Promise(resolve => {
    let elapsed = 0, last = performance.now();
    function tick(t) {
      elapsed += Math.min(50, t - last);
      last = t;
      if (elapsed >= 1150) resolve(); else requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }));
  // Show the aim guide toward the right before the bot takes over.
  await page.evaluate(() => window.__pp.aim(0.45));
  if (batch) await page.evaluate(() => window.drawSteps(80));
  else await page.waitForTimeout(200);
  if (await page.locator('#banner.show').count()) errors.push(id + ': stale banner at entry');
  await page.screenshot({ path: path.join(out, `${id}-1-aim.png`) });
  await installBot();
  let shotSaved = false;
  let rushSaved = false;
  const t0 = Date.now();
  for (;;) {
    if (!batch) await page.waitForTimeout(250);
    const st = batch ? await page.evaluate(([shot, rush]) => window.drawSteps(75, true, shot, rush), [!shotSaved, !rushSaved]) : await page.evaluate(() => window.__pp.state());
    if (!shotSaved && st.phase === 'shot' && !st.rush && (batch || Date.now() - t0 > 2500)) {
      await page.screenshot({ path: path.join(out, `${id}-2-shot.png`) });
      shotSaved = true;
    }
    if (!rushSaved && st.rush) {
      if (!batch) await page.waitForTimeout(500);
      await page.screenshot({ path: path.join(out, `${id}-3-rush.png`) });
      rushSaved = true;
    }
    if (st.screen === 'result') {
      if (!batch) await page.waitForTimeout(400);
      await page.screenshot({ path: path.join(out, `${id}-4-result.png`) });
      console.log('captured', id, st.outcome);
      results.push({ id, ...st, seconds: Math.round((Date.now() - t0) / 1000) });
      break;
    }
    if (Date.now() - t0 > 240000) { errors.push(`${id}: stage did not finish in 4 minutes`); break; }
  }
  await page.evaluate(() => clearInterval(window.__botTimer));
}

const frames = await page.evaluate(() => window.__pp.frames());
const sorted = frames.slice().sort((a, b) => a - b);
console.table(results);
if (!batch) console.log(`frame dt p50 ${(sorted[sorted.length >> 1] * 1000).toFixed(1)} ms, p95 ${(sorted[Math.floor(sorted.length * 0.95)] * 1000).toFixed(1)} ms (software GL: not a device number)`);
await browser.close();
server.close();
if (errors.length) { console.error('ERRORS:\n' + errors.join('\n')); process.exit(1); }
console.log(`ok, screenshots in ${out}`);
