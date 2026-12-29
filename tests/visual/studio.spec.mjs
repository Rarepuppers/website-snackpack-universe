import { test, expect } from '@playwright/test';
import fs from 'node:fs';

const apps = JSON.parse(fs.readFileSync('data/app-catalog.json','utf8')).filter(a=>!a.comingSoon);
test('studio catalogue, art views and contact notices', async ({page}) => {
  for (const path of ['/about/', '/games/3d/', '/making-of/']) {
    await page.goto(path);
    await expect(page.locator('nav[aria-label="Studio"] [aria-current]')).toHaveAttribute('href',path);
    await expect(page.locator('main h1')).toBeVisible();
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    if (path === '/about/') await expect(page.locator('.shelves')).toContainText(apps.length+' mobile titles');
    if (path === '/games/3d/') {
      const cards = page.locator('.cover');
      await expect(cards).toHaveCount(apps.filter(a=>a.art?.game3d).length);
      for (const app of apps.filter(a=>a.art?.game3d)) {
        await expect(page.locator('.cover[href="/apps/'+app.slug+'/"] strong')).toHaveText(
          [app.apple && 'iPhone & iPad',app.play && 'Android'].filter(Boolean).join(' · '));
      }
    }
    if (path === '/making-of/') {
      await expect(page.locator('.workshop li')).toHaveCount(apps.filter(a=>a.art?.blender).length);
      for (const name of ['mesh','clay','paint']) {
        await page.locator('label[for="'+name+'"]').click();
        await expect(page.locator('.stages img:visible')).toHaveAttribute('src','/making-of/'+name+'.webp');
      }
    }
    await page.locator('main img').evaluateAll(images=>Promise.all(images.map(i=>{i.loading='eager'; return i.decode()})));
  }
  await page.goto('/apps/');
  await page.locator('select[name="platform"]').selectOption('');
  await page.locator('input[name="q"]').fill('Blender');
  await expect(page.locator('.shop-card:visible')).toHaveCount(apps.filter(a=>a.art?.blender).length);
  await page.locator('select[name="platform"]').selectOption('apple');
  await expect(page.locator('.shop-card:visible')).toHaveCount(apps.filter(a=>a.art?.blender && a.apple).length);
  await page.locator('input[name="q"]').fill('3D');
  await expect(page.locator('.shop-card:visible')).toHaveCount(apps.filter(a=>a.art?.game3d && a.apple).length);
  for (const slug of ['tiptoe-topple','useful-rubble','yeti-set-snow']) {
    await page.goto('/privacy/'+slug+'/');
    await expect(page.locator('main [data-nosnippet]')).toBeVisible();
    await expect(page.locator('a[href="mailto:privacy@snackpackuniverse.com"]').first()).toBeVisible();
  }
});
