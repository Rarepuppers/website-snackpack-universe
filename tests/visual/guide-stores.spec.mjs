import {test, expect} from '@playwright/test';

for (const [device, platform] of [['Android','play'],['iPhone','apple']]) {
  test(device+' guides offer the right store, keep lessons free and count only known labels',async({browser})=>{
    const page=await browser.newPage({userAgent:device,viewport:{width:360,height:800}});
    await page.addInitScript(()=>{
      window.SP_EVENTS_DEBUG=[];
      document.addEventListener('click',e=>e.preventDefault(),true);
    });
    await page.goto('/guides/phonics-sound-order-satpin/?q=private');
    const link=page.locator('.guide-options a:visible');
    await expect(link).toHaveAttribute('data-platform',platform);
    await expect(link).toHaveAttribute('href',platform==='apple'?/id6839158143.*ct=guide-satpin&/:/^\/go\/guide\/phonics-sound-order-satpin\/abcalphabet\/$/);
    await expect(page.locator('.guide-options img:visible')).toHaveCount(0);
    await link.click();
    expect(await page.evaluate(()=>window.SP_EVENTS_DEBUG)).toEqual(['/storefront/guide/satpin/snackpack-1-abcs-alphabet/'+platform]);
    await page.goto('/guides/hidden-object-games-without-ads/');
    await expect(link).toHaveAttribute('data-app','whos-hiding');
    await expect(link).toHaveAttribute('data-platform',platform);
    await page.goto('/guides/play-thirteen-with-friends/?classroom=1');
    await expect(page.locator('.guide-choice')).toBeHidden();
    await expect(page.getByRole('link',{name:'Open the online table menu'})).toBeVisible();
    await page.close();
  });
}

test('guide links and QR codes remain on desktop without JS',async({browser})=>{
  const page=await browser.newPage({javaScriptEnabled:false});
  await page.goto('/guides/tower-defense-without-subscriptions/');
  await expect(page.locator('.guide-options img:visible')).toHaveCount(2);
  await page.goto('/guides/plan-a-terrarium-game/');
  await expect(page.locator('.guide-options')).toHaveCount(0);
  await expect(page.locator('main').getByRole('link',{name:/Little Jar Worlds/})).toHaveAttribute('href','/apps/little-jar-worlds/');
  await page.close();
});

for(const [slug,device] of [['table-tennis','Android'],['connect-4','iPhone']]) {
  test(slug+' keeps replay first, limits store suggestions and honours hide', { tag: "@game-" + slug }, async({browser})=>{
    const page=await browser.newPage({userAgent:device,viewport:{width:375,height:812}});
    await page.clock.setFixedTime(new Date('2026-12-13T12:00:00'));
    await page.addInitScript(()=>{window.SP_EVENTS_DEBUG=[];});
    await page.goto('/play/'+slug+'/');
    await page.evaluate(() => localStorage.setItem('sp_arcade_visit','{"back":true}'));
    await page.waitForFunction(()=>window.SnackPack?.roundComplete);
    const finish=()=>page.evaluate(async()=>{
      document.getElementById('after-game').hidden=false;
      await window.SnackPack.roundComplete();
    });
    const suggestion=page.locator('.sp-suggestion');
    await finish();
    await expect(suggestion).toBeHidden();
    await page.evaluate(()=>window.SnackPack.resetOffer());
    await finish();
    await expect(suggestion).toBeVisible();
    await expect(page.locator('#after-game button').first()).toHaveText('Play again');
    const url=new URL(await suggestion.locator('a').getAttribute('href'));
    if(device==='Android') expect(new URLSearchParams(url.searchParams.get('referrer')).get('utm_campaign')).toBe('table-tennis-result');
    else expect(url.searchParams.get('ct')).toBe('arcade-connect-4-result');
    await page.getByRole('button',{name:'Hide suggestions'}).click();
    await expect(suggestion).toBeHidden();
    await expect(page.locator('[data-replay]')).toBeFocused();
    await page.reload();
    await finish();
    await expect(suggestion).toBeHidden();
    await page.close();
  });
}

test('the Thirteen guide opens the multiplayer chooser without joining a table', { tag: "@game-thirteen" }, async ({page}) => {
  await page.goto('/guides/thirteen-tien-len-rules/');
  await page.getByRole('link', {name: 'Play with friends', exact: true}).click();
  await expect(page).toHaveURL(/\/play\/thirteen\/#online$/);
  const menu = page.getByRole('dialog', {name: 'Play online'});
  await expect(menu.getByRole('button', {name: 'Start a friend table'})).toBeVisible();
  await menu.getByRole('button', {name: 'Close'}).click();
  await expect(menu).toBeHidden();
});
