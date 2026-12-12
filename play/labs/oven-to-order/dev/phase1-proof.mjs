import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const playwright=createRequire(resolve(process.env.PLAYWRIGHT_HOME ?? '.', 'package.json'))('playwright');
const browser=await playwright.chromium.launch({args:['--use-gl=angle','--use-angle=metal']});
const input=pathToFileURL(resolve(process.argv[2]));
const output=resolve(process.argv[3]);
const errors=[];
const context=await browser.newContext({viewport:{width:412,height:915},deviceScaleFactor:1,hasTouch:true,isMobile:true});
await context.route(/^https?:/,route=>route.abort());
const page=await context.newPage();
page.on('pageerror',error=>errors.push(error.message));
page.on('console',message=>{if(message.type()==='error') errors.push(message.text());});

try {
  await page.goto(input.href);
  await page.getByRole('heading',{name:'Bakery Hills'}).waitFor();
  await page.getByRole('button',{name:'Open Mabel’s Bakery',exact:true}).tap();
  await page.getByText('Tap Flour',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Flour',exact:true}).tap();
  await page.getByText('✓ Done · Pick up flour',{exact:true}).waitFor();
  await page.getByText('Take flour to the mixer').waitFor();
  await page.getByRole('button',{name:'Mixer',exact:true}).tap();
  await page.getByText('Take dough to an oven').waitFor({timeout:12000});
  assert.equal(await page.locator('#detail').textContent(),'The oven bakes dough into bread.');
  await page.reload();
  await page.getByText('Take dough to an oven').waitFor();
  await page.getByRole('button',{name:'Pause',exact:true}).tap();
  await page.getByRole('button',{name:'Recipe Book',exact:true}).tap();
  await page.getByText('2 / 5 steps complete',{exact:true}).waitFor();
  await page.evaluate(()=>window.dispatchEvent(new Event('oven-back')));
  await page.getByRole('heading',{name:'Mabel’s Bakery paused'}).waitFor();
  await page.getByRole('button',{name:'Resume shift',exact:true}).tap();
  await page.getByRole('button',{name:'Oven',exact:true}).tap();
  await page.getByText('Stock a bread shelf').waitFor({timeout:12000});
  await page.getByRole('button',{name:/^Bread shelf ·/}).tap();
  const collect=page.getByRole('button',{name:/^Collect \$/});
  await collect.waitFor({timeout:24000});
  await collect.tap();
  await page.getByText('Build second bread shelf', {exact:true}).waitFor();
  await page.getByRole('button',{name:/Second bread shelf ·/}).tap();
  await page.getByText('1 / 19 built').waitFor();
  await page.getByRole('button',{name:'Pause',exact:true}).tap();
  await page.getByRole('button',{name:'Settings',exact:true}).tap();
  await page.getByRole('button',{name:'Large text off',exact:true}).tap();
  await page.reload();
  await page.getByText('1 / 19 built').waitFor();
  assert.doesNotMatch(await page.getByRole('button',{name:'Flour',exact:true}).getAttribute('class'),/\bsuggested\b/);
  await page.setViewportSize({width:360,height:640});
  await page.getByRole('button',{name:'Pause',exact:true}).tap();
  await page.getByRole('button',{name:'Recipe Book',exact:true}).tap();
  await page.getByText('5 / 5 steps complete',{exact:true}).waitFor();
  assert.equal(await page.locator('.recipe-steps li').count(),5);
  assert.equal(await page.locator('.first-shift-steps .recipe-status').filter({hasText:'✓ Done'}).count(),6);
  await page.screenshot({path:resolve(output,'bread-checklist-large-text.png')});
  await page.getByRole('button',{name:'Back to pause',exact:true}).tap();
  await page.getByRole('button',{name:'Resume shift',exact:true}).tap();
  await page.setViewportSize({width:412,height:915});
  await page.getByRole('button',{name:'Daily order',exact:true}).tap();
  await page.getByRole('heading',{name:'Daily order',exact:true}).waitFor();
  await page.getByRole('button',{name:'Close',exact:true}).tap();
  assert.equal(await page.locator('body').evaluate(body=>body.classList.contains('big-text')),true);
  await page.getByRole('button',{name:'Map',exact:true}).tap();
  await page.getByRole('button',{name:'Return to the Bakery',exact:true}).waitFor();
  console.log('Offline browser smoke passed: map, bread workflow, first pad, reload, Daily Order and saved text setting.');
  assert.deepEqual(errors,[]);

  const screens={
    map:'Bakery Hills',shop:'Mabel’s Bakery',upgrades:'Upgrade desk',offline:'While you were away',
    daily:'Daily order','daily-result':'Daily order',complete:'Mabel’s Bakery complete',
    wardrobe:'Wardrobe',settings:'Settings',unlock:'Full Game',parent:'A quick grown-up check',
  };
  for(const [screen,heading] of Object.entries(screens)) {
    input.searchParams.set('review',screen);
    await page.goto(input.href);
    await page.getByRole('heading',{name:heading,exact:true}).waitFor();
    await page.locator('canvas').waitFor();
    if (screen==='shop') await page.getByText('12 / 19 built').waitFor();
    await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
    await page.screenshot({path:resolve(output,screen+'.png')});
  }
  for(const [width,height] of [[360,640],[800,1280]]) {
    await page.setViewportSize({width,height});
    input.searchParams.set('review','shop');
    await page.goto(input.href);
    await page.getByText('12 / 19 built').waitFor();
    await page.screenshot({path:resolve(output,'shop-'+width+'x'+height+'.png')});
  }
  assert.deepEqual(errors,[]);
  console.log('Captured all 11 G2 screens plus compact phone and tablet shop views.');
} finally { await browser.close(); }
