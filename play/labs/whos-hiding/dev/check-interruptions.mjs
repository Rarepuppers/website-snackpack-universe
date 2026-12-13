// Run against a local game URL with a clean profile, no live purchases.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';

const base=process.argv[2];
assert(base?.endsWith('/'),'Supply the local game URL ending in /');
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
try {
  for(const mode of ['daily','shuffle']){
    const page=await browser.newPage({viewport:{width:844,height:390}});
    page.setDefaultTimeout(25000);
    const errors=[];
    page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)});
    const click=s=>page.locator(s).first().click();
    await page.addInitScript(()=>{
      localStorage.whoshiding_save_v1??=JSON.stringify({rev:1,contentRev:3,best:{1:3,2:3,3:3,4:3}});
    });
    async function enter(){
      if(mode==='daily'){
        await page.goto(base);
        await click('[data-a=daily]');
        await click('[data-a=start-daily]');
      }else{
        await page.goto(base+'?world=bakery-hills');
        await click('[data-a=shuffle]');
      }
      await page.waitForFunction(m=>window.WhosHiding?.state().made?.huntId===m,mode);
    }
    await enter();
    await click('#compass');
    await click('#menu');
    const snapshot=()=>page.evaluate(()=>JSON.parse(localStorage.whoshiding_save_v1).now);
    const before=await snapshot();
    assert(before.hunt.hints>0);
    await click('[data-a=notebook]');
    await click('[data-page=picnic]');
    await click('[data-row="bakery-hills/banner"]');
    await click('[data-act=visit]');
    await page.waitForFunction(()=>WhosHiding.state().made.huntId===1);
    await enter();
    const after=await snapshot();
    assert.equal(after.seed,before.seed,mode+' lost its seed');
    assert.equal(after.hunt.hints,before.hunt.hints,mode+' lost its hints');
    assert.deepEqual(after.hunt.compassOn,before.hunt.compassOn);
    assert.equal(after.dailyDate,before.dailyDate);
    assert.deepEqual(errors,[]);
    console.log('PASS',mode,'through notebook travel and reload');
    await page.close();
  }
}finally{await browser.close();}
