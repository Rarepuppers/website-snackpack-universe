const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const path = require('node:path'),
  fs = require('node:fs')
const { pathToFileURL } = require('node:url')
require('./rules.js')
const roots = process.argv.slice(2)
async function test(browser, key, width, root) {
  const p = await browser.newPage({
    viewport: { width, height: 800 },
    hasTouch: true,
    isMobile: width < 800,
    reducedMotion: 'reduce',
    serviceWorkers: 'block',
  })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.setDefaultTimeout(5000)
  const tap = (t) => p.getByText(t, { exact: true }).first().tap()
  const pack = boards[key]
  const shot = async (suffix) => {
    if (process.env.SHOTS)
      await p.screenshot({
        path: path.join(
          process.env.SHOTS,
          (root ? 'app' : 'web') + '-' + key + '-' + width + suffix + '.png',
        ),
        fullPage: true,
      })
  }
  const cell = (i) =>
    p.getByLabel(
      new RegExp('^Row ' + (1 + Math.floor(i / pack[0].n)) + ', column ' + ((i % pack[0].n) + 1) + ','),
    )
  try {
    if (root) {
      root = path.resolve(root)
      await p.route('**/*', (r) => {
        const u = new URL(r.request().url())
        if (u.origin !== 'http://localhost') return r.abort()
        const f = path.join(root, u.pathname)
        if (!f.startsWith(root + path.sep)) return r.abort()
        return r.fulfill({
          path: fs.existsSync(f) && fs.statSync(f).isFile() ? f : path.join(root, 'index.html'),
        })
      })
      await p.goto('http://localhost/game/' + key)
      await p.waitForTimeout(850)
      for (const t of ['1990s', '1995']) {
        await tap(t)
        await p.waitForTimeout(240)
      }
      await tap(path.resolve(roots[1]) === root ? 'Confirm and continue' : 'Continue')
    } else await p.goto(pathToFileURL(path.join(__dirname, 'index.html')).href + '#' + key)
    await p.getByText('Board 1 of 24', { exact: true }).waitFor()
    await p.waitForTimeout(350)
    await shot('')
    const hintY = () =>
      p
        .getByRole('button', { name: /^(Hint|Hide hint)$/ })
        .evaluate((el) => el.getBoundingClientRect().top + window.scrollY)
    const before = await hintY()
    await tap('Hint')
    await tap('Hide hint')
    await tap('Hint')
    const hintText = key === 'cross-sums' ? /^Set aside die at/ : key === 'mirror-maze' ? /^Turn mirror at/
      : key === 'last-bite' ? /^Bite at/
      : key === 'magic-square' ? /^Select number/ : key === 'domino-hunt' ? /^Choose die at/
      : key === 'lily-leap' ? /^Choose pawn at/
      : key === 'coin-lines' ? /^Place coin at row/ : key === 'paint-trail' ? /^Slide to row/
      : key === 'pawn-rescue' ? /^Select pawn at row/
      : key === 'gem-turn' ? /^Rotate from row/ : key === 'seven-drop' ? /^Pair [1-6] .+ in row/
      : key === 'crown-relay' ? /^Capture the pawn at row/
      : key === 'rook-posts' ? /^Place rook at row/ : key === 'sum-trail' ? /^Move (down|right) to add/
      : key === 'skyline' || key === 'dice-latin' ? /^Set row/ : key === 'crate-tilt' ? /^Tilt (up|down|left|right)\.$/
      : key === 'gem-shift' ? /^Shift gem (row|column)/
      : key === 'pipe-garden' ? /^Tap row .* (once|twice|three times)\.$/
      : key === 'treasure-map' ? /^Flag row/
      : key === 'river-run' ? /^Jump (up|down|left|right) to row/
      : key === 'knight-swap' ? /^Jump the (white|black) knight at row/
      : key === 'capture-chess' ? /^Select the .* at row/ : /^Try row/
    await p.getByText(hintText).waitFor()
    if (key === 'skyline' || key === 'coin-lines' || key === 'cross-sums')
      assert.equal(await p.getByLabel(/clue for hint/).count(), key === 'skyline' ? 4 : 2)
    if (key === 'rook-posts') assert.ok(await p.getByLabel(/will be guarded/).count())
    if (key === 'gem-turn') assert.equal(await p.getByLabel(/will rotate/).count(),4)
    if (key === 'seven-drop') assert.equal(await p.getByLabel(/will drop/).count(),2)
    if (key === 'gem-shift') assert.equal(await p.getByLabel(/will shift/).count(), pack[0].n - 1)
    if (['gem-shift','pipe-garden','capture-chess','crate-tilt','treasure-map','river-run','knight-swap'].includes(key)) await shot('-hint')
    assert.ok(Math.abs(before - (await hintY())) < 2, 'Hint must not move the controls')
    const seq = pack[0].moves
    if (key === 'crossout') assert.equal(await p.getByLabel(/will clear/).count(), Solo.crossGroup(pack[0].board, pack[0].n, seq[0]).length)
    if (key === 'disc-sweep') {
      const flipped = Solo.discFlips(pack[0].board, pack[0].n, seq[0])
      assert.equal(await p.getByLabel(/will flip/).count(), flipped.length)
      for (const i of flipped) assert.match(await cell(i).getAttribute('aria-label'), /will flip/)
      await shot('-preview')
    }
    if (!root && key === 'marble-sweep') {
      const expected = Solo.group(pack[0].board, pack[0].n, seq[0])
      assert.equal(await p.locator('.tile.hint').count(), expected.length)
      for (const i of expected) assert.ok(await cell(i).locator('.tile.hint').isVisible())
    }
    if (!root && key === 'pipe-garden') {
      for (const [i, mask] of pack[0].board.entries()) {
        assert.equal(await cell(i).locator('.pipe').count(), mask.toString(2).split('1').length-1)
      }
    }
    if (!root && key === 'gem-shift') assert.equal(await p.locator('.row-marker img').count(), pack[0].n-1)
    const paired = ['capture-chess','pawn-rescue','magic-square','domino-hunt','lily-leap'].includes(key)
    if (paired) {
      await cell(seq[0]).tap()
      await cell(seq[0]).tap()
      await p.getByText(Solo.position(key, pack[0], []).status, { exact: true }).waitFor()
    }
    const first = paired || key === 'peg-solitaire' || key === 'pearl-pairs' ? 2 : 1
    for (const i of seq.slice(0, first)) await cell(i).tap()
    await p.getByText('Moves · 1', { exact: true }).waitFor()
    if (key === 'disc-sweep') assert.equal(await p.getByLabel(/will flip/).count(), 0)
    if (key === 'dice-tens') {
      const value = pack[0].board[seq[0]]
      await p.getByText((10 - value) + ' more to reach 10.', { exact: true }).waitFor()
      const next = pack[0].board[seq[1]]
      if (value + next < 10) {
        await cell(seq[1]).tap()
        await p.getByText(value + ' + ' + next + ' = ' + (value + next), {exact:true}).waitFor()
        await tap('Undo')
      }
    }
    if (key === 'knight-watch') assert.ok(await p.getByLabel(/, guarded crown/).count())
    if (key === 'pearl-pairs') {
      await cell(seq[2]).tap()
      await cell(seq[2]).tap()
      await p.getByText('Choose a framed pearl.', {exact:true}).waitFor()
    }
    await p.waitForTimeout(180)
    await p.reload()
    await p.getByText('Moves · 1', { exact: true }).waitFor()
    if (!root) {
      assert.equal(await p.locator('.tile.hint').count(), 0)
      if (key === 'number-trail') {
        const pawn = cell(seq[0]).locator('.tile.active')
        assert.equal(await pawn.getAttribute('data-step'), '2')
        assert.equal(await pawn.evaluate((el) => getComputedStyle(el, '::after').content), '"2"')
      }
      if (key === 'queens-garden') assert.ok(await cell(seq[0]).locator('.tile.active').isVisible())
    }
    await tap('Restart')
    await p.getByText('Restart this board?', { exact: true }).waitFor()
    assert.ok(await cell(seq[0]).isDisabled(), 'Restart confirmation should block board input')
    await tap('Cancel')
    await p.getByText('Moves · 1', { exact: true }).waitFor()
    await tap('Undo')
    await p.getByText('Moves · 0', { exact: true }).waitFor()
    for (const i of seq) await cell(i).tap()
    await p.getByText('Board complete!', { exact: true }).waitFor()
    if (!root && key === 'marble-sweep') assert.equal(await p.locator('.cleared-tray img').count(), 3)
    if (key === 'dice-tens') {
      await p.getByText('Tray cleared!', {exact:true}).waitFor()
      if (!root) {
        const dice = await p.locator('.cleared-tray img').evaluateAll(imgs => imgs.map(i => i.getAttribute('src')))
        const values = dice.map(src => 1 + Number(src.match(/dice-tens-(\d+)/)?.[1] || 0))
        assert.deepEqual(values, seq.slice(-values.length).map(i => pack[0].board[i]))
        assert.equal(values.reduce((a,b) => a+b,0),10)
      }
      await shot('-complete')
    }
    if (key === 'ice-glide' || key === 'kings-escape') await p.getByText('Perfect route · ' + seq.length, {exact:true}).waitFor()
    if (key === 'pearl-pairs') {
      await p.getByText('All pairs matched!', {exact:true}).waitFor()
      if (!root) {
        const images = p.locator('.cleared-tray img')
        assert.equal(await images.count(), 2)
        assert.equal(await images.first().getAttribute('src'), await images.last().getAttribute('src'))
      }
      await shot('-complete')
    }
    await tap('Next puzzle')
    await p.getByText('Board 2 of 24', { exact: true }).waitFor()
    await p.getByLabel('Previous board').tap()
    await tap('Replay')
    await p.getByLabel('Previous board').tap()
    await p.getByText('Board 24 of 24', { exact: true }).waitFor()
    await shot('-last')
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
    if (width === 390) {
      // Drive the rendered controls with the same solutions as the native app packs.
      await p.getByLabel('Next board').tap()
      for (const [index, puzzle] of pack.entries()) {
        const { n, moves } = puzzle
        for (const i of moves) {
          const label = 'Row ' + (Math.floor(i / n) + 1) + ', column ' + ((i % n) + 1) + ','
          await p.locator('[aria-label^="' + label + '"]').evaluate((el) => el.click())
        }
        const message = index === 23 ? 'All boards complete!' : 'Board complete!'
        await p.getByText(message, { exact: true }).waitFor()
        await tap('Next puzzle')
      }
      await p.reload()
      await p.getByText('24 / 24 cleared', { exact: true }).waitFor()
      console.log(root ? 'app' : 'web', key, '24 boards complete and persisted')
    }
    assert.deepEqual(errors, [])
    console.log(root ? 'app' : 'web', key, width, 'passed')
  } catch (e) {
    await shot('-error')
    throw e
  } finally {
    await p.close()
  }
}
;(async () => {
  const b = await chromium.launch()
  try {
    const only = process.env.SOLO_GAMES?.split(',')
    if (only) for (const key of only) assert.ok(Object.hasOwn(boards,key), 'Unknown game ' + key)
    const tests = Object.keys(boards).map(async (k, i) => {
      if (only && !only.includes(k)) return
      if (roots.length) {
        assert.equal(roots.length, 3)
        for (const w of [390, 320]) await test(b, k, w, roots[i % 3])
      } else for (const w of [390, 320, 1200]) await test(b, k, w)
    })
    const results = await Promise.allSettled(tests)
    for (const r of results)
      if (r.status === 'rejected') {
        console.error(r.reason)
        process.exitCode = 1
      }
  } finally {
    await b.close()
  }
})()
