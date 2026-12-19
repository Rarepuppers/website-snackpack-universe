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
  const page=await browser.newPage({viewport:{width,height},hasTouch:true});
  const snap=name=>page.screenshot({path:path.join(out,width+'-'+name+'.png')});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route=>{
   const url=new URL(route.request().url()),root=path.resolve('../../..'),file=path.resolve(root,'.'+url.pathname);
   if(url.hostname!=='test.invalid'||!file.startsWith(root+'/')||!fs.existsSync(file))return route.abort();
   return route.fulfill({path:file});
  });
  await page.goto('https://test.invalid/play/labs/peg-pop-pinball/index.html?all');
  await page.waitForFunction(()=>window.__pp?.S.world);
  await page.click('#learn-home');
  await snap('guide');
  assert(await page.evaluate(()=>document.querySelector('dialog').scrollWidth<=document.querySelector('dialog').clientWidth));
  await page.click('#guide-practice');
  await page.waitForFunction(()=>__pp.S.mode==='practice');
  await page.waitForTimeout(500);
  await page.touchscreen.tap(width*.48,height*.6);
  await page.waitForSelector('#touch-hint',{timeout:3000});
  const cdp=await page.context().newCDPSession(page);
  const point=x=>({x:x*width,y:height*.72,id:Math.round(x*10)});
  const touch=(type,xs)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:xs.map(point)});
  await touch('touchStart',[.2,.8]);
  await page.waitForFunction(()=>document.querySelectorAll('.pad.pressed').length===2,null,{timeout:2000});
  await snap('pressed');
  await touch('touchEnd',[]);
  await page.waitForFunction(()=>!document.querySelector('.pad.pressed'));
  await snap('rest');
  await page.click('#pause');
  await page.click('#learn-pause');
  assert(!(await page.isVisible('#guide-practice')));
  await page.keyboard.press('Escape');
  await page.waitForFunction(()=>!document.querySelector('dialog').open);
  assert.equal(await page.evaluate(()=>__pp.S.screen),'paused');
  await page.click('#resume');
  assert.equal(await page.evaluate(()=>__pp.S.screen),'play');
  assert.deepEqual(errors,[]);
  console.log(width,'guide, Practice, two pointers and pause return passed');
  await page.close();
 }
}finally{await browser.close()}
