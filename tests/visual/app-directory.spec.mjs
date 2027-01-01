import { test, expect } from '@playwright/test';

test('homepage and directory share each weekly feature and trailer', async ({page}) => {
  await page.route('https://www.youtube-nocookie.com/**', route => route.fulfill({body:''}));
  const seen = new Set();
  let weeks = 1;
  for (let week = 0; week <= weeks; week++) {
    await page.clock.setFixedTime(new Date(Date.UTC(2027,0,1 + 7 * week)));
    await page.setViewportSize({width: week % 2 ? 320 : 1280, height:900});
    await page.goto('/apps/');
    const feature = page.locator('.weekly');
    if (week === 0) {
      weeks = 1 + await page.locator('.weekly-option').count();
      expect(weeks).toBeGreaterThanOrEqual(27);
    }
    const title = await feature.locator('h2').innerText();
    if (week === weeks) {
      expect(title).toBe('Teeter Racers');
      break;
    }
    if (week === 3) await expect(feature.locator('h2 a')).toHaveAttribute('href', '/apps/lilyhook-bay/');
    expect(seen.has(title)).toBe(false);
    seen.add(title);
    const trailer = await feature.locator('.weekly-video').getAttribute('href');
    const play = await feature.locator('[data-platform=play]').getAttribute('href');
    await page.goto('/');
    await expect(feature.locator('h2')).toHaveText(title);
    await expect(feature.locator('[data-platform=play]')).toHaveAttribute('href', play.replace('/app-index/apps-index/', '/home/home/'));
    await expect(feature.locator('[data-platform=apple]')).toHaveAttribute('href', /ct=web-home-/);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize().width);
    expect(await feature.locator('.weekly-video img').evaluate(img=>img.naturalWidth)).toBeGreaterThan(0);
    if ([3, 6, 7, 8, 26].includes(week)) await feature.screenshot({path:test.info().outputPath('home-'+week+'.png')});
    await feature.locator('.weekly-video').click();
    await expect(page.locator('dialog iframe')).toHaveAttribute('src', new RegExp('/embed/'+new URL(trailer).searchParams.get('v')+'[?]'));
  }
});

test('weekly trailer, rotation and both-store discovery', async ({ page }) => {
  await page.route('https://www.youtube-nocookie.com/**', route => route.fulfill({body: ''}));
  await page.clock.setFixedTime(new Date('2027-01-07T23:59:59Z'));
  await page.goto('/apps/');
  const feature = page.locator('.weekly');
  await expect(feature.locator('h2')).toHaveText('Teeter Racers');
  for (const width of [1280, 375, 320]) {
    await page.setViewportSize({width, height: 900});
    expect(await feature.locator('.weekly-video img').evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.screenshot({path:test.info().outputPath('directory-'+width+'.png')});
  }
  await feature.locator('.weekly-video').click();
  await expect(page.locator('dialog iframe')).toHaveAttribute('src', /embed\/8HYueNST4Jo\?/);
  await page.keyboard.press('Escape');
  await expect(page.locator('dialog')).toHaveCount(0);
  await page.selectOption('[name=platform]', 'both');
  const cards = page.locator('.shop-card:visible');
  await expect(cards).toHaveCount(await page.locator('.shop-card:has([data-platform=apple]):has([data-platform=play])').count());
  await expect(cards.locator('[data-platform]:visible')).toHaveCount(2 * await cards.count());
  await page.fill('[name=q]', 'Teeter');
  await expect(feature).toBeHidden();
  await expect(cards).toHaveCount(1);
  await page.clock.setFixedTime(new Date('2027-01-08T00:00:00Z'));
  await page.goto('/apps/?platform=apple');
  await expect(feature.locator('h2')).toHaveText('Little Jar Worlds');
  await expect(feature.locator('[data-platform=play]')).toBeHidden();
  await feature.locator('.weekly-video').click();
  await expect(page.locator('dialog iframe')).toHaveAttribute('src', /embed\/EMCyesCxiLA\?/);
});
