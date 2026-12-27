// Run against the actual offline HTML. No network or live store transactions.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {pathToFileURL} from 'node:url';
import {natureLevel} from '../audio.js';
import {accessFor} from '../access.js';

assert.equal(natureLevel({noAmbience:true}),'Off');
assert.equal(natureLevel({}),'Normal');
assert.equal(accessFor({home:'woodland',goal:'Letter 1'}).kind,'earn');
assert.equal(accessFor({home:'cloud',goal:'Letter 1'}).kind,'paid');
assert.equal(accessFor({full:true,home:'cloud',goal:'Letter 1'}).kind,'earn');
assert.equal(accessFor({full:true,tray:true}).kind,'tray');
assert.equal(accessFor({visitor:'snail',condition:'Rain'}).kind,'habitat');
const browser=await chromium.launch({args:process.env.LJW_METAL?["--use-angle=metal","--enable-gpu"]:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
try {
  const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const errors=[];
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  await p.addInitScript(()=>{
    window.messages=[];
    window.ReactNativeWebView={postMessage:value=>messages.push(JSON.parse(value))};
  });
  await p.goto(pathToFileURL(process.argv[2]).href);
  const start=()=>p.evaluate(()=>window.JarHost.start(null,false,'1.0.0'));
  const click=selector=>p.locator(selector).click({timeout:15000});
  async function shot(name){
    assert.equal(await p.locator('#sheet').evaluate(el=>el.scrollWidth<=el.clientWidth+1),true,name);
    if(process.argv[3])await p.screenshot({path:process.argv[3]+'/'+name+'.png'});
  }
  await start();
  await click('#menu');
  await p.waitForFunction(()=>document.querySelector('.fern-banner').naturalWidth>0);
  await shot('menu');
  for(const [width,height] of [[320,568],[844,390],[768,1024],[390,844]]){
    await p.setViewportSize({width,height});
    await shot('menu-'+width);
    await click('#preferences summary');
    await shot('settings-'+width);
    for(const id of ['motion','haptics']){
      const target=p.locator('#'+id);
      const before=await target.getAttribute('aria-pressed');
      await click('#'+id);
      assert.notEqual(await target.getAttribute('aria-pressed'),before);
      await click('#'+id);
      assert.equal(await target.getAttribute('aria-pressed'),before);
    }
    await click('#preferences summary');
    await p.locator('#sheet').evaluate(el=>el.scrollTop=0);
  }
  await click('#m-mix');
  const level=()=>p.locator('[data-nature][aria-pressed=true]').innerText();
  assert.equal(await level(),'Soft');
  await shot('sound');
  await click('[data-nature=Off]');
  await click('#back-menu');await click('#relax');
  assert.equal(await level(),'Off');
  await click('[data-nature=Normal]');
  await p.reload();await start();await click('#menu');await click('#m-mix');
  assert.equal(await level(),'Normal');
  await click('#back-menu');await click('#manage');await click('#m-new');await click('#keep-jar');
  await click('#back-menu');await click('#shelf');await shot('shelf');
  assert.match(await p.locator('[data-slot="2"]').innerText(),/🔒 Full Game/);
  await click('[data-slot="2"]');
  assert.deepEqual(await p.evaluate(()=>messages.at(-1)),{type:'store',data:'nook'});
  await p.evaluate(()=>JarHost.visit('nook'));
  assert.equal(await p.evaluate(()=>messages.findLast(m=>m.type==='save').data.slot),0);
  await p.evaluate(()=>JarHost.access(true));
  assert.doesNotMatch(await p.locator('[data-slot="2"]').innerText(),/Full Game/);
  await p.evaluate(()=>JarHost.visit('nook'));
  assert.equal(await p.evaluate(()=>messages.findLast(m=>m.type==='save').data.slot),2);
  await p.evaluate(()=>JarHost.access(false));
  assert.equal(await p.evaluate(()=>messages.findLast(m=>m.type==='save').data.slot),0);
  assert.deepEqual(errors,[]);
  console.log('Menu, narrow and landscape layout, sound, safe cancel, unlock and relock passed');
} finally {await browser.close()}
