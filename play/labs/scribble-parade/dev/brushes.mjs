import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
const {chromium}=createRequire(path.resolve(process.env.PLAYWRIGHT_HOME,'x.js'))('playwright');
const [out,site]=process.argv.slice(2);
fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({args:['--use-angle=metal','--enable-gpu']});
try {
  const p=await browser.newPage({viewport:{width:360,height:640},timezoneId:'Australia/Sydney'});
  const errors=[];
  p.on('pageerror',e=>{errors.push(e.message);console.error(e)});
  p.setDefaultTimeout(12000);
  if(!site) await p.route('http://localhost/**',r=>r.fulfill({path:path.resolve(new URL(r.request().url()).pathname.slice(1)||'index.html')}));
  const click=id=>p.locator('#'+id).click();
  const snap=async name=>{await p.waitForTimeout(400);await p.screenshot({path:path.join(out,name+'.png')})};
  const flat=async()=>{await click('book');await p.locator('[data-section=flat]').click()};
  const pixels=()=>p.evaluate(()=>game.page.paint.toDataURL());
  const drag=async(x,y,X,Y)=>{
    const r=await p.locator('#page').boundingBox();
    await p.mouse.move(r.x+x*r.width,r.y+y*r.height);
    await p.mouse.down();await p.mouse.move(r.x+X*r.width,r.y+Y*r.height,{steps:23});await p.mouse.up();
  };
  await p.clock.setFixedTime(new Date('2026-12-31T23:58:00+11:00'));
  await p.goto((site||'http://localhost/')+'?dev');await p.waitForFunction('window.game');
  await flat();
  const today=()=>p.getAttribute('#today','data-id');
  const first=await today();
  assert(await p.evaluate(id=>game.list.drawings.some(d=>d.id===id&&!d.free),first));
  assert.equal(await p.locator('#drawings button').count(),10);
  await click('today');await p.waitForSelector('#shelf',{state:'hidden'});
  await click('brushBox');await click('mirror');await snap('picker');
  await p.locator('[data-tool=soft]').click();
  const before=await pixels();
  await drag(.36,.48,.45,.54);
  const changed=await pixels();
  assert(changed!==before);
  await click('undo');assert(await pixels()===before);
  await drag(.36,.48,.45,.54);
  await p.evaluate(()=>game.settle());
  await flat();
  await p.clock.setFixedTime(new Date('2027-01-01T00:01:00+11:00'));
  await p.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
  assert.notEqual(await today(),first);
  await p.reload();await p.waitForFunction('window.game');
  assert.equal(await p.evaluate(()=>game.page.kit.id),first);
  assert(await pixels()===changed);
  await flat();await snap('daily');
  await p.locator('#drawings button').first().click();
  await p.waitForSelector('#shelf',{state:'hidden'});
  await click('brushBox');await click('mirror');await p.locator('[data-tool=rainbow]').click();
  await drag(.22,.14,.31,.31);
  await drag(.35,.34,.46,.38);
  const colours=await p.evaluate(()=>{
    const {data}=game.page.p.getImageData(0,0,1024,1024);
    const counts=[0,0], hues=new Set();
    for(let i=0;i<data.length;i+=4)if(data[i+3]>100){
      counts[(i%4096)>=2048?1:0]++;
      hues.add(data.slice(i,i+3).join(','));
    }
    return [...counts,hues.size];
  });
  assert(colours.every(n=>n>50),JSON.stringify(colours));
  await click('brushBox');await p.locator('[data-tool=soft]').click();
  await p.locator('#colours button').nth(3).click();
  await drag(.27,.52,.33,.53);await snap('mirror');
  for(const [width,height] of [[320,568],[568,320],[844,390]]){
    await p.setViewportSize({width,height});await snap('screen'+width);
    for(const r of await p.locator('.tools button').evaluateAll(bs=>bs.map(b=>b.getBoundingClientRect().toJSON())))
      assert(r.x>=0 && r.y>=0 && r.right<=width+1 && r.bottom<=height+1,JSON.stringify(r));
  }
  assert.deepEqual(errors,[]);console.log('Passed rollover, saved drawing, undo, mirrored rainbow and compact layouts.');
} finally {await browser.close()}
