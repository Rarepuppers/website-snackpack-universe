import { test, expect } from '@playwright/test';

const root = '/play/labs/whos-hiding/';
// Use the same journeys for an explicit production smoke test after deployment.
const live = process.env.WH_LIVE === '1';
const origin = 'https://www.snackpackuniverse.com';
if (live) test.use({ baseURL: origin });
test.use({ viewport: { width: 568, height: 320 }, hasTouch: true, isMobile: true });

test('Storybook offers two complete pictures and keeps the preview limit offline', async ({ page, context }) => {
  // Seed an obsolete cache in this isolated context before worker installation.
  await page.goto(root + 'storybook/targets.js');
  await page.evaluate(() => caches.open('whoshiding-storybook-places-v13').then(cache =>
    cache.put('./honey-harbour.html', new Response('old preview'))));
  await page.goto(root + 'storybook/honey-harbour.html');
  await expect(page.locator('#count')).toHaveText('0 / 3 free');
  const labels = page.locator('#chapter-list a small');
  await expect(labels).toHaveText(['10 finds', ...Array(5).fill('3 free finds'), '20 finds']);
  await page.waitForFunction(() => document.querySelector('#art').naturalWidth);
  const out = page.locator('#zoom-out');
  while (await out.isEnabled()) await out.click();
  // Tap Captain Comb, Corgi and Honey-Beats in the full Lighthouse illustration.
  const world = await page.locator('#world').boundingBox();
  for (const [x, y] of [[701, 355], [675, 535], [950, 455]]) {
    await page.touchscreen.tap(world.x + x * world.width / 1672, world.y + y * world.height / 941);
  }
  await expect(page.locator('#preview')).toBeVisible();
  await page.waitForFunction(() => navigator.serviceWorker.controller?.scriptURL.includes('/storybook/offline.js'));
  expect(await page.evaluate(() => caches.has('whoshiding-storybook-places-v13'))).toBe(false);
  await context.setOffline(true);
  try {
    await page.reload();
    await expect(page.locator('#preview')).toBeVisible();
    await expect(page.locator('#count')).toHaveText('3 / 3 free');
  } finally {
    await context.setOffline(false);
  }
  const app = origin + '/apps/whos-hiding/';
  if (!live) await page.route(app, route => route.fulfill({ body: 'App listing' }));
  await page.getByRole('button', { name: 'Get the app' }).tap();
  await expect(page).toHaveURL(app);
  if (live) await expect(page.locator('body')).toContainText('two Storybook hunts');
});

test('Tour and Shuffle stay locked while Daily is playable', async ({ page }) => {
  for (const mode of ['tour', 'shuffle']) {
    await page.goto(root + '?hunt=' + mode);
    await expect(page.locator('#sheet')).toContainText('part of Full Game');
    await expect(page.locator('#menu')).toBeHidden();
  }
  await page.goto(root);
  await page.locator('[data-a="daily"]').click();
  await page.locator('[data-a="start-daily"]').click();
  await expect(page.locator('#hud')).toBeVisible();
});
