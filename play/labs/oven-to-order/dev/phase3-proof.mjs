import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const playwright=createRequire(resolve(process.env.PLAYWRIGHT_HOME ?? '.', 'package.json'))('playwright');
const browser=await playwright.chromium.launch({args:['--use-gl=angle','--use-angle=metal']});
const context=await browser.newContext({viewport:{width:412,height:915},deviceScaleFactor:1,hasTouch:true,isMobile:true});
await context.route(/^https?:/,route=>route.abort());
const page=await context.newPage();
const errors=[];
page.on('pageerror',error=>errors.push(error.message));
page.on('console',message=>{if(message.type()==='error') errors.push(message.text());});
const tap=(name)=>page.getByRole('button',{name,exact:typeof name==='string'}).tap();
const shot=name=>page.screenshot({path:resolve(process.argv[3],name+'.png')});
const wait=text=>page.getByText(text,{exact:true}).waitFor({timeout:22000});

try {
  await page.goto(pathToFileURL(resolve(process.argv[2])).href);
  await page.getByRole('heading',{name:'Shop map',exact:true}).waitFor();
  await tap('Open Pete’s Popcorn Diner');
  await wait('Start with popcorn');
  await shot('diner-opening');
  await tap('Corn');
  await wait('Take corn to popper');
  await wait('6 / 6');
  await tap('Popper');
  await wait('Take popcorn to popcorn counter');
  await page.waitForFunction(()=>parseInt(document.querySelector('#stack').textContent)>=3);
  await tap(/^Popcorn counter/);
  await tap(/^Collect \$/);
  await wait('Build booth service');
  await tap(/^Booth service ·/);
  await wait('1 / 24 built');
  await tap('Map');
  await tap('Open Snack Haul Depot');
  await wait('Pick up freight');
  await shot('depot-opening');
  await tap('Bakery freight');
  await wait('Take Bakery boxes to sorting table');
  await wait('8 / 8');
  await tap('Sorting table');
  await wait('Take sorted Bakery boxes to pallet bay');
  await page.waitForFunction(()=>parseInt(document.querySelector('#stack').textContent)>=3);
  await tap('Pallet bay');
  await wait('Take loaded pallets to wrapper');
  await tap('Wrapper');
  await wait('Load the truck');
  await tap(/^Loading dock/);
  await wait('Truck loading');
  await tap(/^Collect \$/);
  await wait('Build inbound rollers');
  await tap(/^Inbound rollers ·/);
  await wait('1 / 24 built');
  await tap('Map');
  await tap('Open Mabel’s Bakery');
  await wait('0 / 19 built');
  await shot('bakery-opening');
  await tap('Map');
  await tap('Open Pete’s Popcorn Diner');
  await wait('1 / 24 built');
  await page.reload();
  await wait('1 / 24 built');
  assert.equal(await page.locator('h1').textContent(),'Pete’s Popcorn Diner');
  await tap('Map');
  await shot('shop-map');
  await tap('Open Snack Haul Depot');
  await wait('1 / 24 built');
  await tap('Map');
  await tap('Preview built Pete’s Popcorn Diner');
  await wait('24 / 24 built');
  await shot('diner-built');
  await tap('Map');
  await tap('Preview built Snack Haul Depot');
  await wait('24 / 24 built');
  await page.getByRole('button',{name:'More Games',exact:true}).tap();
  await page.getByRole('heading',{name:'More Games',exact:true}).waitFor();
  await tap('Close');
  await shot('depot-built');
  await tap('Map');
  await tap('Preview built Mabel’s Bakery');
  await wait('19 / 19 built');
  await shot('bakery-built');
  await tap('Map');
  await tap('Return to saved shift');
  await wait('1 / 24 built');
  assert.equal(await page.locator('h1').textContent(),'Snack Haul Depot');
  for (const [id,pad,title,next] of [
    ['bakery','Mabel’s Bakery sign','Mabel’s Bakery','Pete’s Popcorn Diner'],
    ['diner','Pete’s opening-night sign','Pete’s Popcorn Diner','Snack Haul Depot'],
  ]) {
    const url=pathToFileURL(resolve(process.argv[2]));
    url.search=new URLSearchParams({review:'last-pad',shop:id});
    await page.goto(url.href);
    await tap(new RegExp('^'+pad,'i'));
    await page.getByRole('heading',{name:title+' complete',exact:true}).waitFor();
    await tap('Next shop · '+next);
    await page.getByRole('heading',{name:next,exact:true}).waitFor();
  }
  await page.setViewportSize({width:360,height:640});
  await tap('Map');
  await tap('Preview built Pete’s Popcorn Diner');
  await wait('24 / 24 built');
  await tap('Pause');
  await tap('Settings');
  await tap('Large text off');
  await tap('Close');
  await shot('diner-compact-large-text');
  const layout=await page.evaluate(()=>{
    const header=document.querySelector('.masthead').getBoundingClientRect();
    const progress=document.querySelector('.progress-row').getBoundingClientRect();
    const controls=document.querySelector('.quick').getBoundingClientRect();
    return {gap:controls.top-progress.bottom,inside:controls.bottom<=header.bottom &&
      controls.left>=header.left && controls.right<=header.right};
  });
  assert.ok(layout.gap>=6,'Shop controls clear the progress row');
  assert.ok(layout.inside,'Shop controls stay inside the masthead');
  assert.deepEqual(errors,[]);
  console.log('Offline touch play: first sale and upgrade, truck load and dispatch, all map transitions and per-shop reload.');
 } catch(error) {
  await shot('failure');
  console.log('Current HUD:',await page.locator('#instruction').textContent(),await page.locator('#cash').textContent(),errors);
  throw error;
} finally { await browser.close(); }
