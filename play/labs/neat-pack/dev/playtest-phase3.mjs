import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { createRequire } from 'node:module';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { contentLevels } from '../content-levels.js';
import { replayBoards, sharedSideTable } from '../replay.js';
import { dateKey, dailyLevel, secretLevel } from '../daily.js';
import { levels } from '../levels.js';
import { catalogue } from './solve.mjs';

const root = fileURLToPath(new URL('../../../../',import.meta.url));
const require = createRequire(join(process.env.PLAYWRIGHT_HOME ?? root,'package.json'));
const { chromium } = require('playwright');
const types = { '.html':'text/html','.mjs':'text/javascript','.js':'text/javascript',
  '.css':'text/css','.json':'application/json','.webp':'image/webp','.ogg':'audio/ogg',
  '.glb':'model/gltf-binary','.woff2':'font/woff2' };
const host = createServer(async (request,response) => {
  const local = resolve(root,'.'+new URL(request.url,'http://localhost').pathname);
  const p = local.endsWith(`${sep}neat-pack`) ? join(local,'index.html') : local;
  if (!p.startsWith(root)) { response.writeHead(404).end(); return; }
  try {
    const body = await readFile(p);
    response.writeHead(200,{ 'Content-Type':types[extname(p)] ?? 'application/octet-stream' }).end(body);
  } catch { response.writeHead(404).end(); }
});
const remote = process.env.NEAT_PACK_PLAYTEST_URL;
if (!remote) {
  host.listen(0,'127.0.0.1');
  await once(host,'listening');
}
let browser;
try {
  browser = await chromium.launch({ args:['--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport:{width:412,height:915},isMobile:true,hasTouch:true,
    reducedMotion:'reduce' });
  const issues = [];
  page.on('pageerror',(error) => issues.push(error.message));
  const url = remote ?? `http://127.0.0.1:${host.address().port}/play/labs/neat-pack/`;
  const response = await page.goto(url);
  assert.equal(response.status(),200);
  if (remote) assert.match(response.headers()['x-robots-tag'] ?? '',/noindex/);
  await page.waitForFunction(() => document.documentElement.dataset.ready);
  assert.equal(await page.locator('#level optgroup').filter({has:page.locator('option[value="0"],option[value="20"],option[value="40"]')}).locator('option').count(),60);

  // Select, rotate, tip, and place through the same browser event handlers
  // used by a player, without the overhead of CDP calls for each arrow key.
  async function pack(move, depot) {
    await page.evaluate(({move,depot}) => {
      const byId = (id) => document.getElementById(id);
      if (depot) {
        const incoming = byId('incoming');
        if (incoming.getAttribute('aria-pressed')==='false') incoming.click();
        const lift = document.querySelector(`[data-unpack="${move.id}"]`);
        if (!lift || lift.disabled) throw new Error(`Cannot lift cargo ${move.id}`);
        lift.click();
        incoming.click();
      }
      const button = document.querySelector(`[data-item="${move.id}"]`);
      if (!button) throw new Error(`Item ${move.id} not in the tray`);
      button.click();
      for(let i=0;i<move.rotation;i++) byId('turn').click();
      if (move.tipped) byId('tip-item').click();
      const press = (key) => byId('board').dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true,cancelable:true}));
      press('ArrowLeft');
      for (let i=0;i<move.x;i++) press('ArrowRight');
      for (let i=0;i<move.z;i++) press('ArrowDown');
      press('Enter');
    },{move,depot});
  }

  const selected = (world,n) => page.locator('#level').selectOption(String((world-1)*20+n-1));
  const threeStars = async () => {
    await page.locator('#complete').waitFor({state:'visible'});
    return page.locator('#rating').getAttribute('aria-label');
  };
  await selected(3,1);
  assert.equal(await page.locator('#incoming').getAttribute('aria-pressed'),'true');
  await page.locator('#hint').click();
  assert.match(await page.locator('#feedback').textContent(),/exposed cargo/i);
  await page.locator('#hint').click();
  assert.match(await page.locator('#feedback').textContent(),/onto the side table/i);
  await selected(2,1);
  assert.match(await page.locator('#host-portrait').getAttribute('src'),/farmer_dot/);
  await page.locator('#tray [data-item="0"]').click();
  assert.match(await page.locator('#piece-pose').textContent(),/0° · 1 high/);
  await page.locator('#tip-item').click();
  assert.match(await page.locator('#piece-pose').textContent(),/Tipped · 0° · 2 high/);
  await selected(3,16);
  assert.ok(await page.locator('#bays').isHidden());
  await page.locator('#incoming').click();
  const labels = page.locator('#bays li');
  assert.deepEqual(await labels.allTextContents(),['Dry','Cold','Fresh']);
  const dry = await labels.first().boundingBox();
  await page.locator('#swivel').click();
  assert.notDeepEqual(await labels.first().boundingBox(),dry);
  await page.locator('#peek').tap();
  assert.equal(await page.locator('#peek').getAttribute('aria-pressed'),'true');
  await page.locator('#incoming').click();
  assert.equal(await page.locator('#peek').getAttribute('aria-pressed'),'false');
  assert.ok(await page.locator('#bays').isHidden());

  for (let i=0;i<contentLevels.length;i++) {
    const level=contentLevels[i];
    await selected(level.world,level.n);
    for (const [j,move] of level.solution.entries()) {
      await pack(move,level.world===3);
      assert.equal(await page.locator('#remaining').textContent(),`${j+1} / ${level.items.length} packed`,level.id);
    }
    assert.equal(await threeStars(),'3 of 3 stars',level.id);
    await page.locator('#complete').waitFor({state:'visible'});
  }

  await page.locator('#hub').click();
  await page.locator('#shelf-view').waitFor({state:'visible'});
  assert.match(await page.locator('#shelf-progress').textContent(),/120 \/ 180 stars · 8 \/ 12 trophies/);
  assert.equal(await page.locator('#theme option[value="midnight_neon"]').isDisabled(),true);
  await page.locator('#theme').selectOption('sakura_picnic');
  assert.notEqual(await page.evaluate(() => document.documentElement.style.getPropertyValue('--np-paper')),'');
  await page.locator('#daily').click();
  const today = dailyLevel(dateKey(),catalogue);
  for (const move of today.solution) await pack(move,false);
  assert.equal(await threeStars(),'3 of 3 stars');
  await page.reload();
  await page.locator('#complete').waitFor({state:'visible'});
  assert.equal(new URL(page.url()).searchParams.get('daily'),today.date);
  assert.equal(await threeStars(),'3 of 3 stars');

  await page.locator('#hub').click();
  await page.getByText('Daily Puzzle archive',{exact:true}).click();
  const archive = page.locator('#daily-archive [data-daily-date]');
  assert.equal(await archive.count(),6);
  const yesterday = await archive.first().getAttribute('data-daily-date');
  await archive.first().click();
  const archivedBoard = dailyLevel(yesterday,catalogue);
  await pack(archivedBoard.solution[0],false);
  await page.reload();
  await page.waitForFunction(() => document.documentElement.dataset.ready==='true');
  assert.equal(new URL(page.url()).searchParams.get('daily'),yesterday);
  assert.match(await page.locator('#remaining').textContent(),/^1 \/ /);

  await selected(1,1);
  await page.locator('.settings summary').click();
  await page.locator('#help').click();
  assert.ok(await page.locator('#help-panel').isVisible());
  await page.locator('#help-panel button[aria-label=Close]').click();
  await page.locator('#tray [data-item="0"]').click();
  await page.locator('#cell-controls summary').click();
  await page.getByRole('button',{name:'Aim forward'}).click();
  await page.locator('#place').click();
  assert.match(await page.locator('#remaining').textContent(),/^1 \/ /);
  await page.locator('.settings summary').click();
  await page.locator('#defer').click();
  assert.equal(await page.locator('#title').textContent(),'Turn for the tray');
  await page.locator('#hub').click();
  await page.locator('#resume-deferred').click();
  assert.match(await page.locator('#remaining').textContent(),/^1 \/ /);

  for (const board of replayBoards) {
    await page.goto(`${url}?pack=${board.id}`);
    await page.waitForFunction(() => document.documentElement.dataset.ready==='true');
    for (const move of board.solution) await pack(move,false);
    assert.equal(await threeStars(),'3 of 3 stars',board.id);
  }
  await page.goto(`${url}?lab=1&pack=${sharedSideTable.id}`);
  await page.waitForFunction(() => document.documentElement.dataset.ready==='true');
  for (const move of sharedSideTable.solution) await pack(move,true);
  assert.equal(await threeStars(),'3 of 3 stars');
  await page.goto(`${url}?pack=free-w1-01`);
  await page.waitForFunction(() => document.documentElement.dataset.ready==='true');
  assert.ok(await page.locator('#hint').isHidden());
  await page.locator('#finish-free').click();
  assert.ok(await page.locator('#hub-panel').isVisible());
  await page.locator('#hub-play').click();
  await page.locator('#restart').click();
  assert.match(await page.locator('#remaining').textContent(),/^0 \/ /);

  for (const [world,n] of [[1,7],[2,9],[3,11]]) {
    await selected(world,n);
    await page.locator('#keepsake').click();
    assert.match(await page.locator('#feedback').textContent(),/found/i);
  }
  await page.locator('#hub').click();
  assert.match(await page.locator('#secret-progress').textContent(),/3 \/ 3/);
  const position = page.locator('#shelf-keepsakes [data-keepsake="secret_pick"]');
  await position.selectOption('2');
  await page.reload();
  await page.waitForFunction(() => document.documentElement.dataset.ready==='true');
  await page.locator('#hub').click();
  assert.equal(await position.inputValue(),'2');
  await page.locator('#bonus').click();
  for (const move of secretLevel.solution) await pack(move,false);
  assert.equal(await threeStars(),'3 of 3 stars');

  await page.setViewportSize({width:360,height:640});
  await selected(3,20);
  await page.locator('#restart').click();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth),360);
  const navigation = await page.locator('#restart').boundingBox();
  assert.ok(navigation.y+navigation.height<=640);
  if (process.env.NEAT_PACK_CONTENT_SHOT) {
    await page.locator('#incoming').click();
    await page.screenshot({path:process.env.NEAT_PACK_CONTENT_SHOT});
  }
  assert.deepEqual(issues,[]);
  console.log('PASS · 40 live-world routes at three stars, source lift and sorting, Daily, shelf, theme, keepsakes and bonus');
} finally {
  await browser?.close();
  if (host.listening) host.close();
}
