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
 let allowArt;
 const artGate=new Promise(resolve=>{allowArt=resolve});
 await page.route('**/*',async route=>{
  const url=new URL(route.request().url()),root=path.resolve('../../..'),file=path.resolve(root,'.'+url.pathname);
  if(url.hostname!=='test.invalid'||!file.startsWith(root+'/')||!fs.existsSync(file))return route.abort();
  if(file.endsWith('.glb'))await artGate;
  return route.fulfill({path:file});
 });
 await page.addInitScript(()=>{window.PegPopHost={platform:'android',send(type,data){if(type==='save')sessionStorage.v=data;},save:sessionStorage.v};});
 await page.goto('https://test.invalid/play/labs/peg-pop-pinball/index.html');
 await page.waitForSelector('.w-bakery',{state:'attached'});
 assert(await page.isVisible('#loading-table'));
 assert(await page.isHidden('#continue'));
 allowArt();
 await page.waitForSelector('.w-bakery');
 assert(await page.isHidden('#loading-table'));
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
 const worldPage=id=>page.click('#card-worlds [data-world="'+id+'"]');
 assert.equal(await page.locator('#card-worlds button').count(),4);
 assert.equal(await page.locator('#card-list button').count(),3);
 assert.equal(await page.textContent('#stamp-count'),'0/12 stamps');
 await worldPage('cellar');await snap('cellar');
 await page.click('#card-list button');assert.equal(await page.locator('#require-list li').count(),4);
 await page.evaluate(()=>PegPopHost.back());
 assert(await page.isVisible('#challenges'));
 await page.evaluate(()=>PegPopHost.updateAccess(true));
 await page.click('#card-list button');assert(await page.isHidden('#locked-open'));
 await click('locked-back');
 await worldPage('harbour');
 await page.click('#card-list button');
 assert.match(await page.innerText('#require-list'),/Jetty Planks/);
 await click('locked-play');
 assert.equal(await page.textContent('#world-title'),'Honey Harbour');
 await page.evaluate(()=>PegPopHost.back());
 assert(await page.isVisible('#challenges'));
 await page.evaluate(()=>PegPopHost.updateAccess(false));
 await worldPage('bakery');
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
 // Existing stamp keys and world pages survive access changes.
 await page.evaluate(()=>{
   const stages=Object.fromEntries(__pp.STAGES.map(s=>[s.id,{stars:1,best:1000}]));
   sessionStorage.v=JSON.stringify({v:1,stages,stamps:{'bh-01':true,'hh-02':true}});
 });
 await page.reload();await page.waitForSelector('#go-cards');
 assert.equal(await page.textContent('#stamp-count'),'2/12 stamps');
 await click('go-cards');await worldPage('harbour');
 assert.equal(await page.locator('#card-list .stamped.paid').count(),1);
 await page.click('#card-list button');assert(await page.isVisible('#locked'));
 await page.evaluate(()=>PegPopHost.updateAccess(true));
 assert(await page.isVisible('#challenges'));
 // Explicit replay of an earned stamp still shows the target. Simulate
 // the result boundary separately from the full engine replay audit.
 await page.click('#card-list button.stamped');
 assert.equal(await page.textContent('#stamp-live'),'Replay · Dips 0/5');
 await page.waitForTimeout(1300);await snap('earned-replay');
 await click('pause');
 assert.match(await page.innerText('#stamp-pause'),/Enter honey/);
 await click('resume');
 const finishDips=async dips=>{
   await page.evaluate(n=>{
     const {run,world}=__pp.S;
     run.goldDone=run.goldTotal;
     run.score=12000;
     run.contacts.honey=n;
     world.events.push({type:'rush-end'});
   },dips);
   await page.waitForSelector('#result:not([hidden])');
 };
 await finishDips(4);
 assert.match(await page.innerText('#star-rules'),/Stamp kept · Dips 4\/5/);
 assert(!await page.evaluate(()=>document.querySelector('#star-rules').innerText.includes('No stamp')));
 await click('retry');
 assert.equal(await page.textContent('#stamp-live'),'Replay · Dips 0/5');
 await finishDips(5);
 assert.match(await page.innerText('#star-rules'),/Challenge repeated · Honey dip/);
 assert.equal(await page.evaluate(()=>Object.keys(__pp.save.stamps).length),2);
 await click('to-menu');
 await page.locator('#stages button').nth(1).click();
 assert(await page.isHidden('#stamp-live'));
 await click('pause');await click('quit');await click('world-back');
 await page.reload();await page.waitForSelector('#go-cards');
 assert.equal(await page.textContent('#stamp-count'),'2/12 stamps');
 await page.evaluate(()=>PegPopHost.updateAccess(true));
 await click('go-cards');
 for(const id of ['harbour','ridge','cellar']){
   await worldPage(id);await snap(id+'-open');
   assert.equal(await page.locator('#card-list button.waiting').count(),0);
 }
 await page.click('#card-list button');
 assert.equal(await page.evaluate(()=>__pp.S.stage.id),'cc-01');
 await page.evaluate(()=>__pp.S.world.events.push({type:'rush-end'}));
 await page.waitForSelector('#result:not([hidden])');await click('result-cards');
 assert.equal(await page.getAttribute('#card-worlds [aria-pressed=true]','data-world'),'cellar');
 await page.evaluate(()=>PegPopHost.updateAccess(false));
 assert(await page.isVisible('#home'));
 assert.equal(await page.textContent('#stamp-count'),'2/12 stamps');
 assert.deepEqual(errors,[]); await page.close();
 console.log(width, 'cabinet, mixed lock, revocation, challenge, stamp, Back, coach and mirror passed');
 }
}finally{await browser.close()}
