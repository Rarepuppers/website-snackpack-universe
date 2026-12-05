import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { levels } from '../levels.js';

const root = fileURLToPath(new URL('../../../../', import.meta.url));
const require = createRequire(join(process.env.PLAYWRIGHT_HOME ?? root, 'package.json'));
const { chromium } = require('playwright');
const types = {
  '.html':'text/html','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript',
  '.json':'application/json','.glb':'model/gltf-binary','.webp':'image/webp',
  '.ogg':'audio/ogg','.woff2':'font/woff2',
};
const server = createServer(async (request, response) => {
  const local = resolve(root, '.' + new URL(request.url, 'http://localhost').pathname);
  if (!local.startsWith(root.endsWith(sep) ? root : root + sep)) { response.writeHead(404).end(); return; }
  try {
    const body = await readFile(local);
    response.writeHead(200, { 'Content-Type': types[extname(local)] ?? 'application/octet-stream' });
    response.end(body);
  } catch { response.writeHead(404).end(); }
});
const remote = process.env.NEAT_PACK_PLAYTEST_URL;
if (!remote) {
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
}
let browser;
try {
  browser = await chromium.launch({ args:['--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({
    viewport:{width:412,height:915}, deviceScaleFactor:1, isMobile:true, hasTouch:true,
  });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const url = remote ?? `http://127.0.0.1:${server.address().port}/play/labs/neat-pack/index.html`;
  const response = await page.goto(url);
  assert.equal(response.status(),200);
  if (remote) assert.match(response.headers()['x-robots-tag'] ?? '',/noindex/i);
  await page.waitForFunction(() => document.documentElement.dataset.ready);
  assert.equal(await page.locator('html').getAttribute('data-ready'),'true',
    await page.locator('#feedback').textContent());
  await page.waitForFunction(() => document.querySelectorAll('#tray img').length === 5);
  console.log('PASS · approved GLB tray thumbnails load');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth),412);
  const board = page.locator('#board');
  const css = await board.boundingBox();

  // Drive an actual touch drag on the first tray item, including a canceled
  // drag and a drop released outside the board.
  const finger = await page.context().newCDPSession(page);
  const source = await page.locator('[data-item="0"]').boundingBox();
  const start = { x:source.x+source.width/2, y:source.y+source.height/2 };
  const project = async (position) => page.evaluate(async ({ width,height, position }) => {
    const THREE = await import('/play/labs/neat-pack/vendor/three.module.min.js');
    const aspect = width/height;
    const half = Math.max(5*.37/aspect,5*.34+.36);
    const camera = new THREE.OrthographicCamera(-half*aspect,half*aspect,half,-half,.1,90);
    camera.position.set(6.9,11.36,6.9);
    camera.lookAt(1.5,.16,1);
    camera.updateMatrixWorld();
    const cell = new THREE.Vector3(...position).project(camera);
    return { x:(cell.x+1)*width/2, y:(1-cell.y)*height/2 };
  },{ ...css,position });
  const target = await project([.5,0,.5]);
  const point = { x:css.x+target.x, y:css.y+target.y };
  const touch = (type,touchPoints=[]) => finger.send('Input.dispatchTouchEvent',{type,touchPoints});
  await touch('touchStart',[start]);
  await touch('touchMove',[point]);
  await page.waitForFunction(() => document.querySelector('#feedback').dataset.kind === 'fit');
  await touch('touchCancel');
  assert.equal(await page.locator('#remaining').textContent(),'0 / 5 packed');

  await touch('touchStart',[start]);
  await touch('touchMove',[point]);
  await touch('touchMove',[{x:point.x,y:css.y-10}]);
  await touch('touchEnd');
  assert.equal(await page.locator('#remaining').textContent(),'0 / 5 packed');

  await touch('touchStart',[start]);
  await touch('touchMove',[point]);
  await touch('touchEnd');
  assert.equal(await page.locator('#remaining').textContent(),'1 / 5 packed');
  const snack = await project([.85,.43,.5]);
  await page.touchscreen.tap(css.x+snack.x,css.y+snack.y);
  assert.equal(await page.locator('#remaining').textContent(),'0 / 5 packed');
  await page.locator('#undo').click();
  assert.equal(await page.locator('#remaining').textContent(),'1 / 5 packed');
  await page.locator('#undo').click();
  assert.equal(await page.locator('#remaining').textContent(),'0 / 5 packed');

  // Cancel a one-finger drag when another finger starts a swivel gesture.
  await touch('touchStart',[{...start,id:0}]);
  await touch('touchMove',[{...point,id:0}]);
  const second = {x:point.x+55,y:css.y-6,id:1};
  await touch('touchStart',[{...point,id:0},second]);
  await touch('touchMove',[{x:point.x+40,y:point.y,id:0},{...second,x:second.x+40}]);
  await touch('touchEnd');
  assert.equal(await page.locator('#remaining').textContent(),'0 / 5 packed');
  assert.match(await board.getAttribute('aria-label'),/view 2 of 4/);

  console.log('PASS · touch release, cancellation, and two-finger gesture suppress unintended drops');

  // Solve every board through the shipped controls, independent of pointer
  // projection. The engine check separately verifies each landing height.
  for (const [index, level] of levels.entries()) {
    await page.locator('#level').selectOption(String(index));
    for (const { id,x,z,rotation,tipped } of level.solution) {
      await page.locator(`[data-item="${id}"]`).press('Enter');
      for (let i=0; i<rotation; i++) await page.locator('#turn').click();
      if (tipped) await page.locator('#tip-item').click();
      await board.focus();
      await page.keyboard.press('ArrowLeft');
      for (let i=0; i<x; i++) await page.keyboard.press('ArrowRight');
      for (let i=0; i<z; i++) await page.keyboard.press('ArrowDown');
      await page.keyboard.press('Enter');
      assert.equal(await page.locator('#remaining').textContent(),
        `${id+1} / ${level.items.length} packed`, `Level ${index+1}, item ${id}`);
    }
    assert.ok(await page.locator('#complete').isVisible());
    await page.locator('#undo').click();
    assert.ok(await page.locator('#complete').isHidden());
  }

  await page.setViewportSize({width:360,height:640});
  await page.locator('#level').selectOption('9');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth),360);
  const restart = await page.locator('#restart').boundingBox();
  assert.ok(restart && restart.y + restart.height <= 640);
  if (process.env.NEAT_PACK_SCREENSHOT) {
    await page.locator('#level').selectOption('5');
    await page.screenshot({ path:process.env.NEAT_PACK_SCREENSHOT });
  }
  assert.deepEqual(errors,[]);
  console.log('PASS · 10 levels via the UI, touch drop/cancel/swivel, lift/undo, and 412 × 915 / 360 × 640 layouts');
} finally {
  await browser?.close();
  if (server.listening) server.close();
}
