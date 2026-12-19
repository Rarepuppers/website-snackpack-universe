import assert from 'node:assert/strict';

// A new context keeps the test independent of lab progress and fault injection.
export async function checkUI(browser, url) {
  const p = await browser.newPage({viewport:{width:320,height:568}});
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.on('response', r => { if (!r.ok() && !r.url().endsWith('favicon.ico')) errors.push(r.url()); });
  try {
    await p.goto(url);
    await p.waitForFunction(() => window.TTDebug?.view.stock);
    const el = id => p.locator('#'+id);
    const click = id => el(id).click({timeout:60000});
    const fits = id => el(id).evaluate(node => {
      const r = node.getBoundingClientRect();
      return r.width > 0 && r.left >= 0 && r.right <= innerWidth && r.top >= 0 &&
        r.bottom <= innerHeight && node.scrollWidth <= node.clientWidth + 1;
    });
    assert.equal(await p.locator('.lvl:disabled').count(),11);
    assert(await fits('depart'));
    await el('depart').press('Enter');
    await el('order').evaluate(node => node.click());
    // A coalesced move, a second finger and Android cancellation must not
    // place a track at the preview cell. Keep geometry out of this input test.
    const drops = await p.evaluate(() => {
      const {view,state} = TTDebug;
      const pick = view.pickCell;
      const tray = document.querySelector('#tray .piece');
      const send = (type, x, pointerId=1) => tray.dispatchEvent(
        new PointerEvent(type,{bubbles:true, pointerId, clientX:x, clientY:100}));
      try {
        const cells = Object.keys(TT.solve(state.L).best);
        const [x,y] = cells[0].split(',').map(Number);
        view.pickCell = px => px === 100 ? {x,y} : {x,y:y+1};
        send('pointerdown',1); send('pointermove',100); send('pointercancel',100);
        const cancelled = Object.keys(state.layout).length;
        send('pointerdown',1); send('pointermove',60); send('pointerup',60,2);
        send('pointerup',100);
        return [cancelled, Object.keys(state.layout).join(), cells[0]];
      } finally { view.pickCell = pick; }
    });
    assert.equal(drops[0],0);
    assert.equal(drops[1],drops[2]);
    await click('clear');
    await click('details');
    assert(await el('order').isVisible());
    await click('options');
    await click('music');
    assert.equal(await el('music').getAttribute('aria-pressed'),'false');
    await click('sound');
    assert(await el('music').isDisabled());
    await click('sound');
    assert.equal(await el('music').getAttribute('aria-pressed'),'false');
    await click('music');
    await click('follow');
    assert.equal(await el('follow').getAttribute('aria-pressed'),'false');
    await click('done');
    await p.reload();
    await click('map-settings');
    assert.equal(await el('follow').getAttribute('aria-pressed'),'false');
    await click('follow');
    await click('done');
    await p.evaluate(() => {
      TTDebug.load(12);
      TTDebug.fill();
      document.getElementById('go').click();
      for (const id of ['speed','overview','options']) document.getElementById(id).click();
    });
    const paused = await p.evaluate(() => TTDebug.state.playT);
    await p.waitForTimeout(150);
    assert(await p.evaluate(t => TTDebug.state.playT === t && TTDebug.state.fast && !TTDebug.state.follow, paused));
    await p.evaluate(() => {document.getElementById('done').click(); TTDebug.stepTo(30);});
    await el('res-next').waitFor();
    assert.equal((await el('res-next').textContent()).trim(),'Map');
    assert(await fits('res-next') && await fits('res-retry'));
    await click('res-next');
    assert(await el('levels').isVisible());
    await p.emulateMedia({reducedMotion:'reduce'});
    await click('map-settings');
    assert(await el('follow').isDisabled());
    assert.deepEqual(errors,[]);
    console.log('320×568 map, order, follow, pause, 2×, overview, finale and reduced motion passed');
  } finally { await p.close(); }
}
