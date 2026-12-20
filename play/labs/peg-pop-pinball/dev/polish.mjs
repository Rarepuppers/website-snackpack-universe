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
 for (const [width,height] of [[320,568],[390,844]]) {
  const page=await browser.newPage({viewport:{width,height},hasTouch:true});
  const snap=name=>page.screenshot({path:path.join(out,width+'-'+name+'.png')});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route=>{
   const url=new URL(route.request().url()),root=path.resolve('../../..'),file=path.resolve(root,'.'+url.pathname);
   if(url.hostname!=='test.invalid'||!file.startsWith(root+'/')||!fs.existsSync(file))return route.abort();
   return route.fulfill({path:file});
  });
  await page.addInitScript(()=>{window.PegPopHost={platform:'ios',save:JSON.stringify({v:1,stages:{'bh-01':{stars:1,best:500}}}),send(){}}});
  await page.goto('https://test.invalid/play/labs/peg-pop-pinball/index.html');
  await page.waitForFunction(()=>window.__pp?.S.world);
  page.setDefaultTimeout(4000);
  const click=id=>page.click('#'+id);
  const bottom=selector=>page.locator(selector).evaluate(el=>el.scrollTop=el.scrollHeight);
  const visible=selector=>page.locator(selector).evaluate(el=>{
    const r=el.getBoundingClientRect();
    return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
  });
  await click('go-kit');await bottom('#kit .card');
  assert(await visible('#kit-back'));await snap('kit');
  const kitTop=await page.locator('#kit .card').evaluate(el=>el.scrollTop);
  assert(kitTop>0);
  await page.click('#ballpicks button:last-child');
  await click('locked-back');
  assert.equal(await page.locator('#kit .card').evaluate(el=>el.scrollTop),kitTop);
  assert(await page.locator('#ballpicks button:last-child').evaluate(b=>document.activeElement===b));
  await click('kit-back');await click('go-cards');
  await page.click('[data-world="cellar"]');
  const last='#card-list button:last-child';
  await bottom('#challenges .card');
  assert(await visible('#cards-back') && await visible(last));
  await snap('book');
  const top=()=>page.locator('#challenges .card').evaluate(el=>el.scrollTop);
  const offset=await top();
  const returned=async()=>{
    assert.equal(await top(),offset);
    assert.equal(await page.evaluate(()=>document.activeElement.dataset.place),'cc-06');
  };
  await page.click(last);await click('locked-back');await returned();
  await page.evaluate(()=>{
    for(const st of __pp.STAGES)__pp.save.stages[st.id]={stars:1,best:20000};
    PegPopHost.updateAccess(true);
  });
  await bottom('#challenges .card');
  await page.click(last);
  const finish=async tips=>{
    await page.evaluate(on=>{
      const {run,world}=__pp.S;
      __pp.save.settings.tips=on;
      run.goldDone=run.goldTotal;run.score=1990; // The ×1 finish and six spare balls add 8,000.
      world.events.push({type:'rush-end'});
    },tips);
    await page.waitForSelector('#result:not([hidden])');
  };
  await finish(true);await snap('retry');
  assert.match(await page.innerText('#result-host'),/1,010 more points/);
  assert(await visible('#retry') && await visible('#to-menu'));
  await click('result-cards');await returned();await click('cards-back');
  await click('retry');await finish(false);
  assert(await page.isHidden('#result-host'));
  assert.match(await page.innerText('#star-rules'),/No stamp/);
  assert.deepEqual(errors,[]);
  await page.close();console.log(width,'pinned Back, card return, score gap and Tips off passed');
 }
} finally {await browser.close()}
