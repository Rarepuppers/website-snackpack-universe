import { test, expect } from '@playwright/test';

test('homepage and directory share each weekly feature and trailer', async ({page}) => {
  await page.route('https://www.youtube-nocookie.com/**', route => route.fulfill({body:''}));
  // Week zero exposes the first feature and every remaining option in order.
  const schedule = () => page.evaluate(() => [
    document.querySelector('.weekly'),
    ...Array.from(document.querySelectorAll('.weekly-option'), option => option.content)
  ].map(root => ({
    title: root.querySelector('h2').textContent.trim(),
    app: root.querySelector('h2 a').getAttribute('href'),
    trailer: root.querySelector('.weekly-video').href,
    poster: root.querySelector('.weekly-video img').src,
    play: root.querySelector('[data-platform=play]').getAttribute('href'),
    slug: root.querySelector('[data-platform=apple]').dataset.app,
    apple: root.querySelector('[data-platform=apple]').href
  })));
  const weekStart = week => new Date(Date.UTC(2027, 0, 1 + 7 * week));
  await page.clock.setFixedTime(weekStart(0));
  await page.goto('/apps/');
  const directory = await schedule();
  expect(directory.length).toBeGreaterThanOrEqual(27);
  expect(new Set(directory.map(entry => entry.title)).size).toBe(directory.length);
  expect(directory[3].app).toBe('/apps/lilyhook-bay/');
  await page.goto('/');
  const home = await schedule();
  expect(home).toEqual(directory.map(entry => ({
    ...entry,
    play: entry.play.replace('/app-index/apps-index/', '/home/home/'),
    apple: entry.apple.replace(/ct=[^&]+/, 'ct=' + ('web-home-' + entry.slug).slice(0, 40))
  })));
  for (const entry of directory) {
    expect(new URL(entry.apple).searchParams.get('ct')).toBe(('web-directory-' + entry.slug).slice(0, 40));
    expect(new URL(entry.trailer).searchParams.get('v')).toMatch(/^[\w-]{11}$/);
  }
  // Decode every poster, then exercise the interactive player at both widths.
  await page.evaluate(urls => Promise.all(urls.map(src => {
    const image = new Image();
    image.src = src;
    return image.decode();
  })), home.map(entry => entry.poster));
  const feature = page.locator('.weekly');
  for (const week of [3, 6, 7, 8, 26, home.length]) {
    await page.clock.setFixedTime(weekStart(week));
    await page.setViewportSize({width: week % 2 ? 320 : 1280, height: 900});
    await page.goto('/');
    const entry = home[week % home.length];
    await expect(feature.locator('h2')).toHaveText(entry.title);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize().width);
    if (week === home.length) break;
    await feature.screenshot({path: test.info().outputPath('home-'+week+'.png')});
    await feature.locator('.weekly-video').click();
    await expect(page.locator('dialog iframe')).toHaveAttribute('src', new RegExp('/embed/'+new URL(entry.trailer).searchParams.get('v')+'[?]'));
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
