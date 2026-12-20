// Run from the lab. All game resources come from this checkout.
import {createRequire} from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const {chromium}=createRequire(path.resolve(process.env.PLAYWRIGHT_HOME || '../../..','package.json'))('playwright');
const browser=await chromium.launch({args:['--use-angle=metal','--ignore-gpu-blocklist']});
const out=process.argv[2];
fs.mkdirSync(out,{recursive:true});
try {
 for (const [width,height] of [[320,568],[390,844],[768,1024]]) {
  const page=await browser.newPage({viewport:{width,height},hasTouch:true,reducedMotion:width===320?"reduce":"no-preference"});
  const snap=name=>page.screenshot({path:path.join(out,width+'-'+name+'.png')});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route=>{
   const url=new URL(route.request().url()),root=path.resolve('../../..'),file=path.resolve(root,'.'+url.pathname);
   if(url.hostname!=='test.invalid'||!file.startsWith(root+'/')||!fs.existsSync(file))return route.abort();
   return route.fulfill({path:file});
  });
  page.setDefaultTimeout(10000);
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await page.addInitScript(()=>{
    window.PegPopHost={platform:'ios',save:sessionStorage.v,send(type,data){if(type==='save') sessionStorage.v=data}};
  });
  const click=id=>page.click('#'+id);
  const win=()=>page.evaluate(()=>{
    const {S}=__pp;
    S.run.goldDone=S.run.goldTotal;
    S.world.events.push({type:'basket',value:5,x:250},{type:'rush-end'});
  });
  await page.goto('https://test.invalid/play/labs/peg-pop-pinball/index.html');
  await page.click('.w-bakery');
  assert(await page.isHidden('#encore'));
  await page.evaluate(()=>{
    const stages=Object.fromEntries(__pp.STAGES.filter(s=>s.id!=='bh-12').map(s=>[s.id,{stars:1,best:100}]));
    sessionStorage.v=JSON.stringify({v:1,stages,stamps:{'bh-01':true}});
  });
  await page.reload();
  await page.click('.w-bakery');
  await page.click('[data-place=bh-12]');
  await win();
  await page.waitForSelector('#next');
  assert.equal(await page.innerText('#next'),'Play Encore');
  await snap('boss');
  await click('next');
  assert.equal(await page.evaluate(()=>__pp.S.mode),'encore');
  await click('pause'); await click('quit');
  const before=await page.evaluate(()=>JSON.stringify([__pp.save.stages,__pp.save.lastBoard,__pp.save.stamps]));
  for(const world of ['bakery','harbour','ridge','cellar']){
    if(world!=='bakery')await page.click('.w-'+world);
    await page.waitForSelector('#encore');
    assert(await page.locator('#encore').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
    await snap(world+'-ticket');
    await click('encore');
    assert.equal(await page.evaluate(()=>__pp.S.stage.id),world+'-encore');
    await page.evaluate(()=>__pp.R.render(__pp.S.world,1.2,{aim:0,guide:__pp.S.guide}));
    await page.waitForTimeout(250);
    await snap(world);
    await win();
    await page.waitForSelector('#result');
    assert.equal(await page.innerText('#result-title'),'First clear!');
    assert.equal(await page.innerText('#result-stars'),'');
    assert(await page.isHidden('#result-cards')&&await page.isHidden('#next'));
    await snap(world+'-result');
    await click('retry');
    assert.equal(await page.evaluate(()=>__pp.S.mode),'encore');
    await click('pause');await click('quit');
    assert.match(await page.innerText('#encore'),/Cleared/);
    await click('world-back');
    if(world==='bakery')await page.evaluate(()=>PegPopHost.updateAccess(true));
  }
  assert.equal(await page.evaluate(()=>JSON.stringify([__pp.save.stages,__pp.save.lastBoard,__pp.save.stamps])),before);
  await page.click('.w-harbour');await click('encore');
  await page.evaluate(()=>PegPopHost.updateAccess(false));
  await page.waitForSelector('#home');
  assert(await page.isVisible('.w-harbour.locked'));
  await click('go-settings');await click('set-tips');await click('settings-back');
  await page.waitForTimeout(250);
  await page.reload();await page.click('.w-bakery');
  assert.equal(await page.evaluate(()=>Object.keys(__pp.save.encores).length),4);
  assert.doesNotMatch(await page.innerText('#encore'),/Bix/);
  await click('encore');
  assert(await page.isHidden('#hint.show'));
  assert.deepEqual(errors,[]);
  console.log(width,'boss to Encore, four clears, retry, revocation, persistence and Tips off passed');
  await page.close();
 }
}finally{await browser.close()}
