import {test, expect} from '@playwright/test';

const app = '/apps/snackpack-1-abcs-alphabet/';
const events = page => page.evaluate(() => window.SP_EVENTS_DEBUG.filter(s => s.includes('/pdf-')));
test.beforeEach(async ({page}) => {
  await page.addInitScript(() => { window.SP_EVENTS_DEBUG = []; });
});

test('PDF annotations and scans have separate fixed labels', async ({page}) => {
  for (const [url, label] of [
    ['/read/pat-it-pip/#pdf-link', '/library/pat-it-pip/pdf-link'],
    ['/characters/colouring/#pdf-qr', '/library/colouring/pdf-qr'],
    ['/guides/thirteen-tien-len-rules/#pdf-link', '/library/guide/pdf-link'],
    ['/read/tap-pip/#pdf-qr', '/library/tap-pip/pdf-qr']
  ]) {
    await page.goto(url);
    expect(await events(page)).toEqual([label]);
  }
  await page.locator('a[href="' + app + '"]').first().evaluate(a => {
    a.addEventListener('click', e => e.preventDefault());
    a.click();
  });
  expect(await events(page)).toContain('/library/tap-pip/pdf-qr-abcs');
});

test('PDF app visits and store taps are scoped to the landing page', async ({page}) => {
  await page.goto(app + '#pdf-app');
  await page.evaluate(() => {
    document.addEventListener('click', e => e.preventDefault());
    for (const platform of ['apple','play']) document.querySelector('.shop-offer a[data-platform="' + platform + '"]').click();
  });
  expect(await events(page)).toEqual(['/storefront/pdf-abcs/open','/storefront/pdf-abcs/apple-tap','/storefront/pdf-abcs/play-tap']);
  await page.reload();
  expect(await events(page)).toEqual([]);
  await page.goto('/read/tap-pip/#pdf-unknown');
  expect(await events(page)).toEqual([]);
  await page.evaluate(() => localStorage.setItem('sp.analytics.off','1'));
  for (const url of [app+'#pdf-app','/read/tap-pip/#pdf-qr']) {
    await page.goto(url);
    expect(await events(page)).toEqual([]);
  }
});
