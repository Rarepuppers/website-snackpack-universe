// The shared toolbar and table settings, checked in each card game that uses them.
// FreeCell's own switches are covered by freecell-touch.cjs.
const assert = require('node:assert/strict'), fs = require('node:fs'), http = require('node:http'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..'), shots = process.env.SHOTS;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => {
  let file = path.join(root, decodeURIComponent(req.url.split('?')[0]));
  if (file.endsWith('/')) file += 'index.html';
  fs.readFile(file, (err, data) => {
    res.writeHead(err ? 404 : 200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });
    res.end(err ? '' : data);
  });
});

// board: text that changes with every move. move: play one legal move.
const card = (list) => async (page) => { await page.locator(list).first().click(); };
// Wait for a turn, then play the first single card that is allowed.
async function climb(page) {
  for (const end = Date.now() + 40000; Date.now() < end; await page.waitForTimeout(80)) {
    if (!/Your move/.test(await page.locator('#t-status').innerText())) continue;
    for (const c of await page.locator('#t-hand button').all()) {
      await c.click();
      if (await page.locator('#t-play').isEnabled()) { await page.locator('#t-play').click(); return; }
      await c.click();
    }
    if (await page.locator('#t-pass').isEnabled()) await page.locator('#t-pass').click();
  }
  throw new Error('no turn came');
}
const GAMES = {
  'solitaire': { table: 'green', board: '#sol-table', move: card('#sol-stock [data-act="draw"]'), clock: '#sol-time', switches: ['sol-smart', 'sol-large'] },
  'spider-solitaire': { table: 'slate', board: '#spi-table', move: card('#spi-stock'), clock: '#spi-time', switches: ['spi-large'] },
  'tripeaks': { table: 'walnut', board: '.tp-board', move: card('#tp-draw') },
  'golf-solitaire': { table: 'green', board: '.gs-board', move: card('#gs-draw') },
  'hearts': { table: 'burgundy', board: '#hc-round', async move(page) {
    for (let i = 0; i < 3; i++) await page.locator('#hc-hand button:not([aria-pressed="true"])').nth(i).click();
    await page.locator('#hc-actions button').first().click();
  } },
  'spades': { table: 'navy', board: '#sp-round', async move(page) { await page.locator('#sp-actions button:not([disabled])').nth(3).click({ timeout: 15000 }); } },
  'pyramid': { table: 'slate', board: '.py-board', move: card('#py-draw') },
  'thirteen': { table: 'green', board: '#t-hand', move: climb, switches: ['t-contrast'] },
  'big-two': { table: 'green', board: '#t-hand', move: climb },
  'rummy-500': { table: 'burgundy', board: '#rm-hand', move: card('#rm-stock') }
};

const LATE = {
  'solitaire': ['10:23', '123'], 'spider-solitaire': ['28:45', '312', '7/8', '14:20'], 'tripeaks': ['186', '14', '27/28', '23', '304'],
  'golf-solitaire': ['34/35', '16', '51', '48'], 'hearts': ['12', '104', '12–25'], 'spades': ['−120', '486', '12', '12–25'],
  'pyramid': ['27/28', '112', '104'], 'thirteen': ['112–225', '312'], 'big-two': ['112–225', '312'], 'rummy-500': ['−120', '12', '12–25']
};

async function check(browser, base, slug, width) {
  const game = GAMES[slug], context = await browser.newContext({ viewport: { width, height: width < 500 ? 844 : 900 }, hasTouch: width < 500 });
  const page = await context.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('response', (r) => { if (r.status() === 404 && r.url().includes('/play/')) errors.push('404 ' + r.url()); });
  await page.goto(`${base}/play/${slug}/`);
  const shot = (name) => shots && page.screenshot({ path: `${shots}/${slug}-${width}-${name}.png` });
  const table = () => page.evaluate(() => document.documentElement.dataset.table);
  const art = () => page.locator('.lit-card-table').evaluate((e) => getComputedStyle(e).backgroundImage);
  const open = (name) => page.getByRole('button', { name, exact: true }).click();
  const board = () => page.locator(game.board).innerText();
  await page.waitForTimeout(500);

  assert.equal(await table(), game.table, 'own default table');
  assert.equal(await page.locator('.tb-icon').count(), 4);
  assert.equal(await page.locator('[data-sp-audio-toggle]').count(), 0, 'sound lives in settings only');
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scroll');
  await shot('table');

  // The mode button names the current choice, and one tap there changes it.
  assert.equal(await page.locator('.sp-options-toggle').count(), 0);
  // Leave room for the values a long game reaches.
  const values = page.locator('.tb-row .readout-chip b'), fresh = await values.allInnerTexts();
  await values.evaluateAll((list, late) => list.forEach((b, i) => { b.textContent = late[i]; }), LATE[slug]);
  const row = await page.locator('.tb-row').boundingBox();
  const oneRow = width > 500 || slug === 'solitaire';
  assert(row.height <= (oneRow ? 52 : 104), 'controls take ' + row.height + 'px');
  const stage = await page.locator('.game-stage').boundingBox();
  for (const b of await page.locator('.tb-row button:not([hidden])').all()) {
    const box = await b.boundingBox();
    assert(box.height >= 44 && box.width >= 44, 'comfortable tap target');
    assert(box.x + box.width <= stage.x + stage.width - 3 && await b.evaluate((e) => e.scrollWidth <= e.clientWidth), 'button fits');
  }
  await values.evaluateAll((list, old) => list.forEach((b, i) => { b.textContent = old[i]; }), fresh);
  const mode = page.locator('.tb-mode'), first = page.locator('.tb-game .seg').first();
  await mode.click();
  await shot('options');
  if (await first.count()) {
    const pick = first.locator('button[aria-pressed=false]').first(), name = await pick.innerText();
    await pick.click();
    assert((await mode.innerText()).includes(name), 'mode button follows the choice');
    if (await page.locator('.tb-game .seg').count() === 1) assert(!await page.locator('#tb-options').isVisible(), 'one choice closes the panel');
  } else {
    await page.locator('.tb-pick').first().click();
    assert.equal(await page.locator('.tb-pick').first().getAttribute('aria-pressed'), 'true');
  }
  await page.keyboard.press('Escape');

  await open('How to play');
  assert(await page.locator('#tb-help li').count() >= 4);
  assert(await page.locator('#tb-help .tb-link').getAttribute('href') === '#how-to-play');
  await page.keyboard.press('Escape');

  // The first move, then a restart back to the opening board.
  const opening = await board();
  await game.move(page);
  await page.waitForTimeout(400);
  if (!/round/.test(game.board)) assert.notEqual(await board(), opening, 'the move changed the board');
  if (game.clock) {
    await page.waitForTimeout(1100);
    await open('Table settings');
    const held = await page.locator(game.clock).innerText();
    await page.waitForTimeout(1300);
    assert.equal(await page.locator(game.clock).innerText(), held, 'clock holds behind a panel');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(1300);
    assert.notEqual(await page.locator(game.clock).innerText(), held, 'clock carries on');
  }
  await open('Restart game');
  await page.locator('[data-keep]').click();
  await open('Restart game');
  await page.locator('[data-restart]').click();
  await page.waitForTimeout(300);
  assert.equal(await board(), opening, 'restart returns to the opening board');
  if (game.clock) {
    await page.waitForTimeout(1200);
    assert.equal(await page.locator(game.clock).innerText(), '0:00', 'clock waits for the first move');
  }
  await open('Restart game');
  assert(!await page.locator('#tb-restart').evaluate((d) => d.open), 'nothing to confirm before a move');

  await open('Table settings');
  await shot('settings');
  for (const id of ['tb-fast', 'tb-suits', 'tb-numbers'].concat(game.switches || [])) {
    const item = page.locator('#' + id), was = await item.getAttribute('aria-checked');
    await item.click();
    assert.notEqual(await item.getAttribute('aria-checked'), was, id);
    await item.click();
  }
  if (await page.locator('.tb-backs').count()) {
    await page.locator('.tb-backs input[value=snackpack-gold]').check();
    assert.match(await page.evaluate(() => document.documentElement.style.getPropertyValue('--sp-card-back')), /snackpack-gold/);
  } else assert.fail('card backs offered');
  const sound = page.locator('#tb-sound'), heard = await sound.getAttribute('aria-checked');
  await sound.click();
  assert.notEqual(await sound.getAttribute('aria-checked'), heard, 'sound switch');
  // A table chosen here stays here, until it is shared with every card game.
  const pick = game.table === 'burgundy' ? 'green' : 'burgundy', file = pick === 'green' ? 'classic-felt' : 'burgundy-baize';
  await page.locator(`.tb-tables input[value=${pick}]`).check();
  assert.match(await art(), new RegExp(file + (width < 500 ? '-tall' : '-wide')));
  await page.keyboard.press('Escape');
  await page.reload();
  assert.equal(await table(), pick, 'table remembered');
  const other = slug === 'spades' ? 'hearts' : 'spades';
  await page.goto(`${base}/play/${other}/`);
  assert.equal(await table(), GAMES[other].table, 'other games keep their own');
  await page.goto(`${base}/play/${slug}/`);
  await open('Table settings');
  await page.locator('#tb-all').click();
  await page.goto(`${base}/play/${other}/`);
  assert.equal(await table(), pick, 'shared with every game');
  assert.deepEqual(errors, []);
  await context.close();
  console.log('Table settings passed', slug, width);
}

(async () => {
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  const base = `http://127.0.0.1:${server.address().port}`, browser = await chromium.launch();
  let failed = 0;
  const only = process.argv[2];
  for (const width of [390, 1280]) {
    await Promise.all(Object.keys(GAMES).filter((slug) => !only || slug === only).map((slug) => check(browser, base, slug, width).catch((e) => {
      failed++; console.error('FAILED', slug, width, e.message.slice(0, 600));
    })));
  }
  await browser.close(); server.close();
  process.exit(failed ? 1 : 0);
})();
