import { test, expect } from '@playwright/test';
import { openOptions } from './helpers/options.mjs';

for (const failure of ['suits', 'snacks', 'all']) {
  test(`Mahjong retains native families when ${failure} artwork fails`, { tag: "@game-mahjong" }, async ({ page }) => {
    await page.route(/sprites\/(mahjong-suits|snack-symbols)\.(png|webp)/, route => {
      const url = route.request().url();
      if (failure === 'all' || url.includes(failure === 'suits' ? 'mahjong-suits' : 'snack-symbols'))
        return route.fulfill({ status: 503, body: 'Artwork unavailable' });
      return route.continue();
    });
    await page.goto('/play/mahjong/');
    const glyph = page.locator('.mj-tile[data-suit="dots"] .mj-glyph').first();
    await expect(glyph).toBeVisible();
    expect(await glyph.evaluate(el => getComputedStyle(el, '::before').content)).toBe('"○"');
    expect(await page.locator('.mj-tile[data-suit="bamboo"] .mj-glyph').first().evaluate(el => getComputedStyle(el, '::before').content)).toBe('"║"');
    expect(await page.evaluate(() => localStorage.getItem('sp_mahjong_clear_faces'))).toBeNull();
    await page.getByRole('button', { name: 'Hint', exact: true }).click();
    const hinted = page.locator('.mj-tile.is-hint');
    await expect(hinted).toHaveCount(2);
    const ids = await hinted.evaluateAll(tiles => tiles.map(tile => tile.dataset.id));
    await page.locator(`[data-id="${ids[0]}"]`).click();
    await page.locator(`[data-id="${ids[1]}"]`).click();
    await expect(page.locator('#mj-left')).toHaveText('34');
  });
}

test('Mahjong decoded art and the saved Clear faces choice have separate ownership', { tag: "@game-mahjong" }, async ({ page }) => {
  await page.goto('/play/mahjong/');
  await expect(page.locator('html')).toHaveClass(/sp-mj-art-ready/);
  const glyph = page.locator('.mj-glyph').first();
  expect(await glyph.evaluate(el => getComputedStyle(el, '::before').display)).toBe('none');
  await page.getByRole('button', { name: 'Game settings' }).click();
  await page.getByRole('switch', { name: /Clear faces/ }).click();
  await page.keyboard.press('Escape');
  expect(await glyph.evaluate(el => getComputedStyle(el, '::before').display)).not.toBe('none');
  await page.reload();
  await expect(page.locator('.game-stage')).toHaveClass(/sp-clear-faces/);
});

for (const slug of ['cascade', 'asteroid-destroyer', 'table-tennis']) {
  test(`${slug}: phone playfield and essential controls fit, with a landscape focus exit`, { tag: "@game-" + slug }, async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(`/play/${slug}/`);
    const field = page.locator('.cs-well, #as-canvas, #tt-canvas');
    await expect(page.getByRole('button', { name: 'Focus play', exact: true })).toBeVisible();
    const contained = async () => page.evaluate(() => {
      const elements = [...document.querySelectorAll('.cs-well, #as-canvas, #tt-canvas, .cs-pad button, .as-controls button')].filter(el => el.getBoundingClientRect().height > 0);
      return elements.flatMap(el => { const r = el.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth ? [] : [{ label: el.getAttribute('aria-label') || el.className, top: r.top, bottom: r.bottom, left: r.left, right: r.right }]; });
    });
    await expect.poll(contained).toEqual([]);
    await expect(field).toBeVisible();
    await page.setViewportSize({ width: 812, height: 375 });
    const focusButton = page.getByRole('button', { name: 'Focus play', exact: true });
    await focusButton.focus();
    await focusButton.press('Space');
    await expect.poll(contained).toEqual([]);
    await expect(page.getByRole('dialog')).toHaveAttribute('aria-modal', 'true');
    expect(await page.locator('.topbar').evaluate(el => el.inert)).toBe(true);
    await page.setViewportSize({ width: 667, height: 320 });
    await expect.poll(contained).toEqual([]);
    if (slug === 'cascade') {
      const side = await page.locator('.cs-side').boundingBox();
      expect(side.y + side.height).toBeLessThanOrEqual((await page.locator('.cs-pad').boundingBox()).y);
      await page.locator('#cs-hold').click();
      await expect(page.locator('#cs-hold')).toBeDisabled();
      await page.locator('.sp-focus-toggle').focus();
    } else {
      await expect.poll(async () => {
        const box = await field.boundingBox();
        return Math.abs(box.width * 680 / 390 - box.height);
      }).toBeLessThan(1);
    }
    for (let i = 0; i < 15; i++) {
      await page.keyboard.press('Tab');
      expect(await page.evaluate(() => document.querySelector('.sp-focus-play').contains(document.activeElement))).toBe(true);
    }
    await page.keyboard.press('Escape');
    await expect(page.getByRole('button', { name: 'Focus play', exact: true })).toBeFocused();
    await expect(page.locator('.game-stage')).not.toHaveClass(/sp-focus-play/);
    expect(await page.locator('.topbar').evaluate(el => el.inert)).toBe(false);
  });
}

test('Crossword enlargement keeps 40px cells in a local scroller and retains the active answer', { tag: "@game-crossword" }, async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/play/crossword/');
  await page.getByRole('button', { name: 'Enlarge grid', exact: true }).click();
  const selected = page.locator('.cw-cell.is-selected');
  expect((await selected.boundingBox()).width).toBeGreaterThanOrEqual(40);
  const before = await selected.getAttribute('data-r') + ',' + await selected.getAttribute('data-c');
  await page.getByRole('button', { name: 'Show whole grid', exact: true }).click();
  expect(await selected.getAttribute('data-r') + ',' + await selected.getAttribute('data-c')).toBe(before);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

for (const slug of ['', 'crossword/']) {
  test(`Play ${slug || 'hub'} reflows with enlarged text`, { tag: slug ? "@game-crossword" : "@hub" }, async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(`/play/${slug}`);
    await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
    if (slug) {
      const key = page.locator('.cw-key', { hasText: /^J$/ });
      await key.click();
      await expect(page.locator('.cw-clet', { hasText: 'J' }).first()).toBeVisible();
    } else {
      const picks = page.locator('.daily-challenge-card');
      await expect(picks.first()).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      expect(await picks.evaluateAll(cards => cards.every(card =>
        card.scrollWidth <= card.clientWidth + 1
      ))).toBe(true);
      const title = page.getByRole('heading', { name: 'Minesweeper', exact: true });
      await title.scrollIntoViewIfNeeded();
      const fit = await title.evaluate(el => el.scrollWidth <= el.clientWidth + 1);
      expect(fit).toBe(true);
    }
  });
}

test('featured links fit on phones without a separate quick play strip', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/play/');
  const quick = page.locator('.hero-preview');
  await expect(quick.getByRole('link', { name: '2048', exact: true })).toHaveAttribute('href', './2048/');
  const box = await quick.boundingBox();
  expect(box.y + box.height).toBeLessThan(812);
});

test('Backgammon enlarged points stay inside a local scroller and remain playable', { tag: "@game-backgammon" }, async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/play/backgammon/');
  await page.getByRole('button', { name: 'Enlarge board', exact: true }).click();
  const point = page.locator('.bg-pt').first();
  expect((await point.boundingBox()).width).toBeGreaterThanOrEqual(32);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  await page.locator('#bg-roll').click();
  await expect(page.locator('.bg-pt.is-source, .bg-bar.is-source').first()).toBeVisible();
  const beforePips = Number(await page.locator('#bg-pw').textContent());
  await page.locator('.bg-pt.is-source, .bg-bar.is-source').first().click();
  const destination = page.locator('.bg-pt.is-dest, .bg-off.is-dest').first();
  // The actual controller immediately applies a source with only one legal
  // destination. Multiple-destination sources require the second click.
  if (await destination.count()) await destination.click();
  await expect.poll(async () => Number(await page.locator('#bg-pw').textContent())).toBeLessThan(beforePips);
  await page.getByRole('button', { name: 'Show whole board', exact: true }).click();
  await expect(page.locator('.sp-backgammon-viewport')).not.toHaveClass(/sp-backgammon-zoom/);
});

test('Focus play preserves an existing pause and Escape resumes before exiting', { tag: "@game-asteroid-destroyer" }, async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/play/asteroid-destroyer/');
  await page.locator('#as-start').click();
  await page.locator('#sp-pause').click();
  await expect(page.locator('.sp-pause-overlay')).toHaveClass(/is-open/);
  await page.getByRole('button', { name: 'Focus play', exact: true }).click();
  await expect(page.locator('.sp-pause-overlay')).toHaveClass(/is-open/);
  await expect(page.locator('#sp-pause')).toHaveText('Resume');
  await page.keyboard.press('Escape');
  await expect(page.locator('.sp-pause-overlay')).not.toHaveClass(/is-open/);
  await expect(page.locator('.game-stage')).toHaveClass(/sp-focus-play/);
  await page.keyboard.press('Escape');
  await expect(page.locator('.game-stage')).not.toHaveClass(/sp-focus-play/);
});

for (const width of [320, 390]) {
  test(`compact Cascade and Asteroid controls fit at ${width}px`, { tag: ["@game-cascade", "@game-asteroid-destroyer"] }, async ({ page }) => {
    await page.setViewportSize({ width, height: 812 });
    for (const slug of ['cascade', 'asteroid-destroyer']) {
      await page.goto(`/play/${slug}/`);
      await expect(page.getByRole('button', { name: 'Focus play', exact: true })).toBeVisible();
      await expect.poll(() => page.evaluate(() => [...document.querySelectorAll('.cs-well, #as-canvas, .cs-pad button, .as-controls button')].filter(el => el.getBoundingClientRect().height > 0).every(el => {
        const r = el.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight;
      }))).toBe(true);
    }
  });
}
