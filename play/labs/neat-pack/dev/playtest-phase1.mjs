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
  await page.addInitScript(() => {
    const play = HTMLMediaElement.prototype.play;
    window.playedCues = [];
    HTMLMediaElement.prototype.play = function () {
      const file = this.src;
      const result = play.call(this);
      result.then(() => window.playedCues.push(file.split('/').at(-1)), () => {});
      return result;
    };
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
  const project = async (position, size = [3,3,1]) => page.evaluate(async ({ position,size }) => {
    const THREE = await import('/play/labs/neat-pack/vendor/three.module.min.js');
    const { width,height } = document.querySelector('#board').getBoundingClientRect();
    const [w,d,h] = size;
    const aspect = width/height;
    const half = Math.max((w+d)*.43/aspect,(w+d)*.34+.36*h);
    const camera = new THREE.OrthographicCamera(-half*aspect,half*aspect,half,-half,.1,90);
    const target = new THREE.Vector3(w/2,(h-1)*.20+.16,d/2);
    camera.position.copy(target).add(new THREE.Vector3(5.4,11.2,5.9));
    camera.lookAt(target);
    camera.updateMatrixWorld();
    const cell = new THREE.Vector3(...position).project(camera);
    return { x:(cell.x+1)*width/2, y:(1-cell.y)*height/2 };
  },{ position,size });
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

  await page.reload();
  await page.waitForFunction(() => document.documentElement.dataset.ready === 'true');
  const activeBoard = await board.boundingBox();
  const boardPoint = async (position) => {
    const point = await project(position);
    return { x:activeBoard.x + point.x, y:activeBoard.y + point.y };
  };
  const footprint = () => page.locator('#piece-grid').evaluate((grid) => grid.style.gridTemplateColumns);
  const moves = () => page.evaluate(() => JSON.parse(localStorage.getItem('neatpack_save_v1')).boards['w1-01']);
  await page.locator('[data-item="0"]').tap();
  assert.match(await page.locator('#piece-pose').textContent(), /0°/);
  assert.equal(await footprint(),'repeat(2, 9px)');
  await page.locator('#turn').click();
  assert.match(await page.locator('#piece-pose').textContent(), /90°/);
  assert.equal(await footprint(),'repeat(1, 9px)');
  assert.deepEqual(await board.boundingBox(),activeBoard);
  for (let i = 0; i < 3; i++) await page.locator('#turn').click();
  const initialSpot = await boardPoint([.5,0,.5]);
  await touch('touchStart',[initialSpot]);
  await touch('touchEnd');
  assert.equal(await page.locator('#remaining').textContent(),'1 / 5 packed');
  const before = await moves();
  const piece = await boardPoint([.85,.43,.5]);
  const valid = await boardPoint([1.5,0,1.5]);
  const invalid = await boardPoint([2.5,0,2.5]);
  for (const [destination, end] of [[invalid,'touchEnd'],[valid,'touchCancel']]) {
    await touch('touchStart',[piece]);
    await touch('touchMove',[destination]);
    assert.deepEqual(await moves(),before);
    await touch(end);
    assert.deepEqual(await moves(),before);
  }
  await touch('touchStart',[piece]);
  await touch('touchMove',[valid]);
  await touch('touchEnd');
  assert.deepEqual(await moves(),[...before,['move',0,1,1,0,false]]);
  await page.reload();
  await page.waitForFunction(() => document.documentElement.dataset.ready === 'true');
  assert.equal(await page.locator('#remaining').textContent(),'1 / 5 packed');
  await page.locator('#undo').click();
  assert.deepEqual(await moves(),before);
  await touch('touchStart',[piece]);
  await touch('touchEnd');
  assert.equal(await page.locator('#remaining').textContent(),'0 / 5 packed');
  assert.match(await page.locator('#piece-name').textContent(),/sandwich/i);
  await page.locator('#restart').click();
  console.log('PASS · shape and turn preview, tap-to-place and lift, transactional board drag, cancel and Undo after reload');

  await page.locator('#hint').click();
  assert.match(await page.locator('#feedback').textContent(),/footprint/i);
  assert.equal(await page.locator('#tray [data-hint]').count(),0);
  await page.locator('#hint').click();
  await page.waitForFunction(() => /^Try .+ on the dotted cells/.test(document.querySelector('#feedback').textContent));
  assert.equal(await page.locator('#tray [data-hint]').count(),1);
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('#remaining').textContent(),'1 / 5 packed');
  await page.locator('#sound').click();
  await page.locator('.settings summary').click();
  await page.locator('[data-setting="leftHanded"]').check();
  await page.reload();
  await page.waitForFunction(() => document.documentElement.dataset.ready==='true');
  assert.equal(await page.locator('#remaining').textContent(),'1 / 5 packed');
  assert.equal(await page.locator('#sound').getAttribute('aria-pressed'),'true');
  assert.ok(await page.locator('body').evaluate((body) => body.classList.contains('left-handed')));
  await page.locator('#undo').click();
  assert.equal(await page.locator('#remaining').textContent(),'0 / 5 packed');
  await page.locator('#sound').click();

  async function place({ id,x,z,rotation }) {
    await page.locator(`[data-item="${id}"]`).press('Enter');
    for (let i=0; i<rotation; i++) await page.locator('#turn').click();
    await board.focus();
    await page.keyboard.press('ArrowLeft');
    for (let i=0; i<x; i++) await page.keyboard.press('ArrowRight');
    for (let i=0; i<z; i++) await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
  }

  await page.locator('#level').selectOption('1');
  await place({id:2,x:1,z:0,rotation:0});
  await page.locator('#hint').click();
  assert.match(await page.locator('#feedback').textContent(),/onigiri is taking up space/i);
  await page.locator('#hint').click();
  assert.match(await page.locator('#feedback').textContent(),/lifting the outlined onigiri/i);
  assert.equal(await page.locator('#remaining').textContent(),'1 / 3 packed');
  await page.locator('#undo').click();
  await page.locator('#hint').click();
  assert.equal(await page.locator('#hint').textContent(),'Show move');
  await page.locator('#hint').click();
  assert.match(await page.locator('#feedback').textContent(),/dotted cells/i);
  console.log('PASS · placement and obstruction hints, mid-box save, settings, and undo after reload');

  await page.locator('#level').selectOption('15');
  const layered = levels[15];
  const topIndex = layered.solution.findIndex(({y}) => y===1);
  for (const move of layered.solution.slice(0,topIndex)) await place(move);
  const upperMove = layered.solution[topIndex];
  const upperButton = page.locator(`[data-item="${upperMove.id}"]`);
  await upperButton.press('Enter');
  for (let i=0; i<upperMove.rotation; i++) await page.locator('#turn').click();
  const upperSource = await upperButton.boundingBox();
  const upperBoard = await board.boundingBox();
  const upperTarget = await project([upperMove.x+.5,1,upperMove.z+.5],layered.container.size);
  await touch('touchStart',[{x:upperSource.x+upperSource.width/2,y:upperSource.y+upperSource.height/2}]);
  await touch('touchMove',[{x:upperBoard.x+upperTarget.x,y:upperBoard.y+upperTarget.y}]);
  assert.equal(await page.locator('#feedback').textContent(),'Fits on layer 2');
  await touch('touchEnd');
  assert.equal(await page.locator('#remaining').textContent(),`${topIndex+1} / ${layered.items.length} packed`);
  console.log('PASS · touch targets the visible top surface when stacking');

  const peek = page.locator('#peek');
  await peek.tap();
  assert.equal(await peek.getAttribute('aria-pressed'),'true');
  await peek.tap();
  assert.equal(await peek.getAttribute('aria-pressed'),'false');
  const peekBounds = await peek.boundingBox();
  await page.mouse.move(peekBounds.x + peekBounds.width/2,peekBounds.y + peekBounds.height/2);
  await page.mouse.down();
  assert.equal(await peek.getAttribute('aria-pressed'),'true');
  await page.waitForTimeout(400);
  await page.mouse.up();
  assert.equal(await peek.getAttribute('aria-pressed'),'false');
  await peek.press('Space');
  assert.equal(await peek.getAttribute('aria-pressed'),'true');
  await page.locator('#level').selectOption('16');
  assert.equal(await peek.getAttribute('aria-pressed'),'false');
  console.log('PASS · Layer Peek toggles by touch and keyboard, holds momentarily, and resets on a new board');

  // Play every board through the shipped controls.
  for (const [index,level] of levels.entries()) {
    await page.locator('#level').selectOption(String(index));
    await page.locator('#restart').click();
    for (const [turn,move] of level.solution.entries()) {
      await place(move);
      assert.equal(await page.locator('#remaining').textContent(),
        `${turn+1} / ${level.items.length} packed`, `Level ${index+1}, item ${move.id}`);
    }
    await page.locator('#complete').waitFor({state:'visible'});
    assert.equal(await page.locator('#rating').getAttribute('aria-label'),'3 of 3 stars');
    if (index<levels.length-1) await page.locator('#undo').click();
  }
  await page.goto(url);
  await page.waitForFunction(() => document.documentElement.dataset.ready==='true');
  assert.equal(await page.locator('#level').inputValue(),'19');
  assert.equal(await page.locator('#rating').getAttribute('aria-label'),'3 of 3 stars');
  assert.match(await page.locator('#level option:checked').textContent(),/3★/);
  await page.locator('#continue').click();
  assert.equal(await page.locator('#level').inputValue(),'19');
  assert.ok(await page.locator('#complete').isHidden());
  await page.locator('#peek').press('Space');
  assert.equal(await page.locator('#peek').getAttribute('aria-pressed'),'true');
  await page.locator('#peek').press('Space');
  assert.equal(await page.locator('#peek').getAttribute('aria-pressed'),'false');
  assert.ok(await page.locator('#peek').isVisible());

  await page.setViewportSize({width:360,height:640});
  await page.locator('#level').selectOption('19');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth),360);
  const restart = await page.locator('#restart').boundingBox();
  assert.ok(restart && restart.y + restart.height <= 640);
  assert.ok((await board.boundingBox()).height >= 175,'Long titles and a full tray still leave at least 175 px for the board');
  if (process.env.NEAT_PACK_SCREENSHOT) {
    await page.locator('#tray [data-item]').first().press('Enter');
    await page.screenshot({ path:process.env.NEAT_PACK_SCREENSHOT });
  }
  await page.setViewportSize({width:412,height:915});
  await page.locator('#level').selectOption('0');
  await page.locator('#restart').click();
  await page.locator('#sound').click();
  const bounds = await board.boundingBox();
  const from = await page.locator('[data-item="0"]').boundingBox();
  const floorA = await project([.5,0,.5]);
  const floorB = await project([1.5,0,.5]);
  await touch('touchStart',[{x:from.x+from.width/2,y:from.y+from.height/2}]);
  await touch('touchMove',[{x:bounds.x+floorA.x,y:bounds.y+floorA.y}]);
  await touch('touchMove',[{x:bounds.x+floorB.x,y:bounds.y+floorB.y}]);
  const heard = (cue) => page.waitForFunction((name) =>
    window.playedCues.some((file) => file.startsWith(name)),cue);
  await heard('soft_pickup_');
  await heard('soft_slide_');
  await touch('touchEnd');
  await heard('soft_drop_');
  await page.locator('#restart').click();
  if (process.env.NEAT_PACK_ART_PROOF) {
    await place(levels[0].solution[0]);
    await page.locator('#hint').click();
    await page.locator('#hint').click();
    await page.screenshot({path:process.env.NEAT_PACK_ART_PROOF});
    await page.locator('#restart').click();
  }
  for (const move of levels[0].solution) await place(move);
  assert.ok(await page.locator('#complete').isHidden());
  assert.match(await page.locator('#feedback').textContent(),/closing the box/i);
  await heard('lid_close.');
  await page.locator('#complete').waitFor({state:'visible'});
  await heard('box_full.');
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.locator('#restart').click();
  for (const move of levels[0].solution) await place(move);
  assert.ok(await page.locator('#complete').isVisible());
  console.log('PASS · browser played pickup, slide, drop, lid and box-full cues');
  assert.deepEqual(errors,[]);
  console.log('PASS · 20 levels at three stars through the UI, saved results, replay, Peek, and 412 × 915 / 360 × 640 layouts');
} finally {
  await browser?.close();
  if (server.listening) server.close();
}
