// Run from the game directory with website Playwright installed. No FPS inference here.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { once } from 'node:events';

const require = createRequire(resolve(process.env.PLAYWRIGHT_HOME || '.', 'package.json'));
const { chromium } = require('playwright');
const models = JSON.parse(readFileSync('models.json'));
const assets = readdirSync('assets', { recursive: true }).map(f => 'assets/'+f).filter(f => !f.endsWith('/.gitattributes') && statSync(f).isFile());
const bytes = file => statSync(file).size;
const sum = files => files.reduce((n, f) => n + bytes(f), 0);
const within = (n, limit, label) => assert(n <= limit, label+' '+n+' > '+limit);
const islands = Object.values(models).map(m => m.island).filter(Boolean);
const kit = assets.filter(f => /^assets\/kit\//.test(f));
assert(kit.includes(models.kit.model) && kit.includes(models.kit.palette));
console.log('Harbour kit', sum(kit), 'bytes');
within(sum(kit), 150000, 'kit bytes');
within(sum(assets.filter(f => /\.(ogg|m4a|aac|wav|mp3)$/i.test(f))), 4000000, 'audio bytes');
within(sum(assets), 25000000, 'total bytes');
console.log('Runtime assets', sum(assets), 'bytes');
for (const file of assets.filter(f => f.endsWith('.glb'))) {
  const b = readFileSync(file);
  assert.equal(b.toString('ascii',0,4), 'glTF');
  assert.equal(b.readUInt32LE(8), b.length);
  const gltf = JSON.parse(b.subarray(20,20+b.readUInt32LE(12)));
  const parts = gltf.meshes.flatMap(m => m.primitives);
  const triangles = parts.reduce((n,p) => n + gltf.accessors[p.indices ?? p.attributes.POSITION].count/3, 0);
  if (islands.includes(file)) {
    within(b.length, 250000, file);
    assert(gltf.extensionsRequired.includes('EXT_meshopt_compression'));
    assert(parts.every(p => p.attributes.TEXCOORD_1 != null));
  } else if (file.startsWith('assets/props/')) {
    within(triangles, 600, file);
  } else if (!kit.includes(file)) {
    within(b.length, 120000, file);
  }
  console.log(file, b.length, 'bytes', triangles, 'triangles');
}
const ids = require(resolve('levels.js')).map(l => l.id);
assert.equal(islands.length, ids.length);
const region = sum(ids.flatMap(id => Object.values(models[id])));
console.log('Region', region, 'bytes, mean', region/ids.length);
within(region, ids.length*500000, 'region bytes');
for (const id of ids) {
  for (const key of ['island','day','gold','shore']) assert(assets.includes(models[id][key]), id+' '+key);
}

// Serve only the game. The renderer validates decoded texture dimensions and
// shore dimensions. Turning off autoReset counts shadow, scene and post together.
const root = resolve('.');
const server = createServer((req,res) => {
  const path = new URL(req.url,'http://localhost').pathname;
  const file = resolve('.'+(path === '/' ? '/index.html' : path));
  if (!file.startsWith(root+'/') || path.startsWith('/.')) return res.writeHead(403).end();
  try {
    const data = readFileSync(file);
    const types = { js:'text/javascript', html:'text/html', css:'text/css', webp:'image/webp', png:'image/png' };
    res.setHeader('Content-Type', types[file.split('.').pop()] || 'application/octet-stream');
    res.end(data);
  } catch { res.writeHead(404).end(); }
});
server.listen(0,'127.0.0.1');
await once(server,'listening');
let browser;
try {
  browser = await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const page = await browser.newPage({viewport:{width:448,height:875}});
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (/Shader Error/.test(m.text())) errors.push(m.text()); });
  const base = 'http://127.0.0.1:'+server.address().port+'/?solve=1&level=';
  await page.goto(base+'8');
  await page.waitForFunction(() => window.TTDebug?.view.kit && TTDebug.view.baked);
  console.log('Kit', await page.evaluate(async () => {
    const { checkSockets } = await import('./dev/kit-check.js');
    const { view:v } = TTDebug;
    const bolts = locked => {
      const uv = v.pieceShape(1,1,'S',0,locked).attributes.uv;
      return Array.from({length:uv.count}, (_,i) => Math.floor(16*uv.getX(i)));
    };
    if (!bolts(false).includes(10) || !bolts(true).includes(4) || bolts(true).includes(10)) throw Error('Bolt palette');
    for (const ok of [true,false]) {
      v.setGhostPiece(1,1,'C',2,ok);
      v.render();
    }
    v.setGhostPiece(0,0,null);
    // Every par route must connect through both termini, with two
    // matched ends at each intervening piece. Removing a piece closes the gap.
    for (const def of TT_LEVELS) {
      const level = TT.parseLevel(def);
      const layout = {...TT.solve(level).best, ...level.locked};
      const mask = v.kit.connections(level, layout);
      for (const step of TT.tracePath(level, layout).steps) {
        let expected = 0;
        for (const edge of [step.entry,step.exit]) if (edge != null) expected |= 1 << edge;
        if (mask[TT.key(step.x,step.y)] !== expected) throw Error('Open joint '+level.id);
      }
    }
    const open = v.station.children[0].geometry.index.count;
    v.setLayout({});
    if (v.station.children[0].geometry.index.count <= open) throw Error('Missing station end cap');
    return checkSockets(v.kit.shapes);
  }));
  // Exercise in-place transitions as well as fresh entry. Use a small render
  // target for software WebGL. Draw counts are independent of pixel density.
  await page.evaluate(() => TTDebug.view.renderer.setPixelRatio(.5));
  for (const mood of ['day','gold']) for (const [index,id] of ids.entries()) {
    await page.evaluate(([n,mood]) => {
      history.replaceState(null,'','?mood='+mood+'&level='+n);
      TTDebug.load(n);
      TTDebug.fill();
    },[index+1,mood]);
    await page.waitForFunction(name => TTDebug.view.baked?.map.image.src.endsWith(name)
      && TTDebug.view.toys.group.visible, models[id][mood], {timeout:30000});
    const stats = await page.evaluate(() => {
      const {view:v, go, stepTo} = TTDebug;
      const info = v.renderer.info;
      info.autoReset = false;
      let calls = 0, triangles = 0;
      function sample() {
        info.reset(); v.render();
        calls = Math.max(calls,info.render.calls);
        triangles = Math.max(triangles,info.render.triangles);
      }
      sample(); go();
      for (let t=1; t<=7; t++) { stepTo(t); v.update(.1); sample(); }
      info.autoReset = true;
      return {calls,triangles};
    });
    console.log(id,mood,stats);
    within(stats.calls,80,'draws');
    within(stats.triangles,120000,'triangles');
  }
  await page.evaluate(() => { TTDebug.load(8); TTDebug.load(1); });
  await page.waitForFunction(() => TTDebug.view.baked?.map.image.src.endsWith('hh-1-gold.webp'));
  await page.goto(base+'1&baked=0', {waitUntil:'networkidle'});
  assert(await page.evaluate(() => !TTDebug.view.baked && !TTDebug.view.kit && TTDebug.view.terrain.visible));
  await page.route('**/hh-8-day.webp', r => r.abort());
  await page.goto(base+'8', {waitUntil:'networkidle'});
  assert(await page.evaluate(() => !TTDebug.view.baked && TTDebug.view.terrain.visible));
  await page.route('**/harbour.glb', r => r.abort());
  await page.goto(base+'12&kit=1', {waitUntil:'networkidle'});
  assert(await page.evaluate(() => !TTDebug.view.kit && TTDebug.view.pieceMeshes.size === 11));
  assert.deepEqual(errors,[]);
} finally {
  await browser?.close();
  server.close();
}
