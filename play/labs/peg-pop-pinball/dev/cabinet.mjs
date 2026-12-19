import {createRequire} from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const {chromium}=createRequire(path.resolve(process.env.PLAYWRIGHT_HOME,'package.json'))('playwright');
const browser=await chromium.launch({args:['--use-angle=metal','--ignore-gpu-blocklist']});
const out=process.argv[2];
fs.mkdirSync(out,{recursive:true});
try{
 for(const [width,height] of [[390,844],[320,568],[768,1024]]){
 const page=await browser.newPage({viewport:{width,height},hasTouch:true});
 page.setDefaultTimeout(9000);
 const errors=[]; page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',route=>{
  const url=new URL(route.request().url()),root=path.resolve('../../..'),file=path.resolve(root,'.'+url.pathname);
  if(url.hostname!=='test.invalid'||!file.startsWith(root+'/')||!fs.existsSync(file))return route.abort();
  return route.fulfill({path:file});
 });
 await page.addInitScript(()=>{window.PegPopHost={platform:'android',send(type,data){if(type==='save')sessionStorage.v=data;},save:sessionStorage.v};});
 await page.goto('https://test.invalid/play/labs/peg-pop-pinball/index.html');
 await page.waitForSelector('.w-bakery');
 const snap=async name=>{await page.waitForTimeout(180); await page.screenshot({path:path.join(out,width+'-'+name+'.png')})};
 const click=s=>page.click('#'+s);
 await snap('home');
 await page.click('.w-cellar'); await snap('locked');
 await click('locked-back');await click('go-settings');await snap('settings');await click('settings-back');
 await click('go-kit');await snap('kit');await click('kit-back');
 await page.evaluate(()=>PegPopHost.updateAccess(true));await snap('owner');
 await page.click('.w-cellar');assert(await page.isHidden('#locked-open'));await click('locked-play');
 assert.equal(await page.textContent('#world-title'),'Bakery Hills');
 await click('world-back');await page.click('.w-harbour');
 await page.evaluate(()=>PegPopHost.updateAccess(false));
 assert(await page.isVisible('#home'));
 await page.evaluate(()=>{
   sessionStorage.v=JSON.stringify({v:1,stages:{'bh-01':{stars:1,best:1100}},lastBoard:'bh-01'});
 });
 await page.reload();await page.waitForSelector('#go-cards');
 await page.evaluate(()=>PegPopHost.setPrice('US$3.99'));
 await snap('returning');
 await click('go-cards');await snap('cards');
 await page.click('#card-list button');
 await page.waitForFunction(()=>__pp.S.screen==='play');
 assert.match(await page.innerText('#stamp-live'),/No nudges/);
 await page.waitForTimeout(1150);await snap('live');
 await click('pause');
 assert.match(await page.innerText('#stamp-pause'),/without nudging/);
 await click('resume');
 await page.evaluate(()=>{__pp.shoot();__pp.nudge(0)});
 await page.waitForFunction(()=>document.querySelector('#stamp-live').textContent.includes('Nudged'));
 assert(await page.isHidden('#nudge-tip'));
 await page.evaluate(()=>__pp.S.world.events.push({type:'rush-end'}));
 await page.waitForSelector('#result:not([hidden])');
 assert.match(await page.innerText('#star-rules'),/No stamp/);
 assert(!await page.evaluate(()=>__pp.save.stamps?.['bh-01']));
 await click('retry');
 assert.match(await page.innerText('#stamp-live'),/No nudges/);
 await page.evaluate(()=>__pp.S.world.events.push({type:'rush-end'}));
 await page.waitForSelector('#result:not([hidden])');
 assert.match(await page.innerText('#star-rules'),/Stamp earned/);
 assert.doesNotMatch(await page.textContent('#star-rules'),/★ Stamp earned/);
 await snap('stamp');
 await click('result-cards');
 await page.evaluate(()=>PegPopHost.back());
 assert(await page.isVisible('#result'));
 await click('to-menu');await click('world-back');
 await click('learn-home');await snap('guide');
 await click('guide-practice');await click('pause');await click('mirror');
 assert(await page.evaluate(()=>__pp.S.stage.mirrored));
 await click('pause');await click('quit');
 await page.evaluate(()=>PegPopHost.updateAccess(true));
 await click('go-endless');await page.evaluate(()=>PegPopHost.updateAccess(false));
 assert(await page.isVisible('#home'));
 // Retained boss stars cannot replace current ownership on the results screen.
 for(const owned of [false,true]){
   await page.evaluate(owned=>{
     PegPopHost.updateAccess(owned);
     const {save,STAGES,startStage,S}=__pp;
     for(const id of ['bh-11','hh-12','cr-12'])save.stages[id]={stars:1,best:1};
     startStage(STAGES.find(st=>st.id==='bh-12'),'campaign');
     S.world.events.push({type:'rush-end'});
   },owned);
   await page.waitForSelector('#result:not([hidden])');
   assert.equal((await page.innerText('#star-rules')).includes('Cellar is open'),owned);
   assert.equal(await page.evaluate(()=>!!__pp.save.seen.cellar),owned);
   await click('to-menu');await click('world-back');
 }
 assert.deepEqual(errors,[]); await page.close();
 console.log(width, 'cabinet, mixed lock, revocation, challenge, stamp, Back, coach and mirror passed');
 }
}finally{await browser.close()}
