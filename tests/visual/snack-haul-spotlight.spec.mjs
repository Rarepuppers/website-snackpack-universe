import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';

const catalog = JSON.parse(readFileSync(new URL('../../data/app-catalog.json', import.meta.url), 'utf8'));
const previews = catalog.filter(app => app.comingSoon);
const live = catalog.filter(app => !app.comingSoon);
const available = platform => live.filter(app => app[platform]).length;
const visibleCount = platform => available(platform) + previews.length;

// Snack Haul went live on Google Play on 2026-11-26 (a96d1293) and on the App Store
// by 2026-11-30: the spotlight carries both store badges plus "See the game".
test('home spotlight sits below the holiday feature and leads to both stores and the game page', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.clock.setFixedTime(new Date('2026-11-23T12:00:00Z'));
  await page.goto('/');
  const holiday = page.locator('[data-home-feature="thanksgiving"]');
  await expect(holiday).toBeVisible();
  const spotlight = page.getByRole('region', { name: 'Snack Haul' });
  await expect(spotlight.getByRole('link', { name: 'Get Snack Haul on Google Play' })).toHaveAttribute('href', '/go/home/home/snackhaul/');
  await expect(spotlight.getByRole('link', { name: 'Download Snack Haul on the App Store' })).toHaveAttribute('href', 'https://apps.apple.com/us/app/snack-haul-truck-driving-game/id6839986643?pt=129847440&ct=web-home-snack-haul&mt=8');
  await expect(spotlight.locator('img[src*=qr-code-snack-haul-ios]')).toBeHidden();
  await expect(spotlight.locator('img[src*=qr-code-snack-haul]')).toHaveCount(2);
  const [holidayBox, spotlightBox] = await Promise.all([holiday.boundingBox(), spotlight.boundingBox()]);
  expect(spotlightBox.y).toBeGreaterThan(holidayBox.y + holidayBox.height);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await spotlight.getByRole('link', { name: 'See the game' }).click();
  await expect(page).toHaveURL(/\/apps\/snack-haul\/$/);
  await expect(page.locator('#trailers').getByRole('button', { name: /Play the Snack Haul/ })).toHaveCount(2);
});

test('the compact directory filters by device, keeps the chosen app on Back and counts only fixed labels', async ({page}) => {
  await page.setViewportSize({width:390,height:844});
  await page.addInitScript(()=>{ window.SP_EVENTS_DEBUG=[]; });
  await page.goto('/apps/');
  const cards=page.locator('.shop-card:visible');
  await expect(cards).toHaveCount(catalog.length);
  await expect(page.locator('.weekly .shop-button').first()).toBeInViewport();
  const device=page.locator('[name=platform]');
  await device.selectOption('apple');
  await expect(cards).toHaveCount(visibleCount('apple'));
  await device.selectOption('play');
  await expect(cards).toHaveCount(visibleCount('play'));
  await page.getByRole('searchbox').fill('snack haul');
  await expect(cards).toHaveCount(1);
  const button=cards.locator('.shop-button:visible');
  await expect(button).toHaveAttribute('href','/go/app-index/apps-index/snackhaul/');
  await button.evaluate(link=>link.addEventListener('click',e=>e.preventDefault(),{once:true}));
  await button.click();
  expect(await page.evaluate(()=>window.SP_EVENTS_DEBUG)).toEqual(['/storefront/view/directory','/storefront/directory/snack-haul/play']);
  await cards.locator('.shop-detail').click();
  await expect(page.locator('#trailers')).toHaveCount(1);
  await page.goBack();
  await expect(cards).toHaveCount(1);
  await page.getByRole('button',{name:'Show all'}).click();
  await expect(cards).toHaveCount(catalog.length);
  await page.locator('[name=category]').selectOption('Brain Games');
  await expect(cards).toHaveCount(3);
});

test('all app cards and direct downloads work without scripts', async ({browser})=>{
  const page=await browser.newPage({javaScriptEnabled:false,viewport:{width:320,height:800}});
  await page.goto('/apps/');
  await expect(page.locator('.shop-card')).toHaveCount(catalog.length);
  await expect(page.locator('.shop-card:not([data-upcoming])')).toHaveCount(live.length);
  await expect(page.locator('.shop-card[data-upcoming]')).toHaveCount(previews.length);
  await expect(page.locator('.shop-card[data-upcoming] .shop-button')).toHaveCount(0);
  for (const platform of ['apple', 'play']) {
    await expect(page.locator(`.shop-card .shop-button[data-platform="${platform}"]`)).toHaveCount(available(platform));
    await expect(page.locator(`.weekly .shop-button[data-platform="${platform}"]`)).toBeVisible();
  }
  await expect(page.locator('.shop-filters')).toBeHidden();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.close();
});

test('storefront respects opt-out and enlarged text', async ({page})=>{
  await page.setViewportSize({width:320,height:810});
  await page.addInitScript(()=>{
    window.SP_EVENTS_DEBUG=[];
    localStorage.setItem('sp.analytics.off','1');
  });
  await page.goto('/apps/');
  await page.evaluate(()=>{document.documentElement.style.fontSize='200%'});
  await page.evaluate(()=>document.fonts.ready);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(320);
  await page.locator('.shop-button').first().evaluate(a=>{
    a.addEventListener('click',e=>e.preventDefault(),{once:true});
    a.click();
  });
  expect(await page.evaluate(()=>window.SP_EVENTS_DEBUG)).toEqual([]);
});

test('iPhone shows supported apps first and can switch to Android',async ({browser})=>{
  const page=await browser.newPage({userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)'});
  await page.goto('/apps/');
  await expect(page.locator('.shop-card:visible')).toHaveCount(visibleCount('apple'));
  await expect(page.locator('.shop-card [data-platform=play]:visible')).toHaveCount(0);
  await page.locator('[name=platform]').selectOption('play');
  await expect(page.locator('.shop-card:visible')).toHaveCount(visibleCount('play'));
  await page.close();
});
