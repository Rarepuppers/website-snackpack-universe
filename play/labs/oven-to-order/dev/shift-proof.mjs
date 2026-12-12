import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createRequire} from 'node:module';
import {createGame} from '../engine.js';
import {defaults,snapshot} from '../save.js';
const {chromium}=createRequire(resolve(process.env.PLAYWRIGHT_HOME ?? '../../..','package.json'))('playwright');
const browser=await chromium.launch({args:['--use-gl=angle','--use-angle=metal']});
const [file,dir]=process.argv.slice(2);
const errors=[];
try {
  for(const width of [360,768]) {
    const page=await browser.newPage({viewport:{width,height:width===360 ? 740 : 1024},isMobile:true,hasTouch:true});
    page.setDefaultTimeout(12000);
    page.on('pageerror',e=>errors.push(e.message.slice(0,120)));
    const s=createGame();
    s.firstShift='complete';
    s.paid=12;
    s.wallet=60;
    Object.assign(s.player,{item:'bread',count:1,x:0,z:0});
    const tap=name=>page.getByRole('button',{name,exact:true}).tap();
    const shot=async name=>{
      await page.screenshot({path:resolve(dir,name+'-'+width+'.png')});
      assert.ok(await page.locator('#panel').evaluate(n=>n.scrollWidth<=n.clientWidth && [...n.querySelectorAll('img')].every(i=>i.complete && i.naturalWidth)));
    };
    await page.goto(pathToFileURL(resolve(file)).href);
    await page.evaluate(save=>window.ovenStart(true,save,'Test'),snapshot(s,{...defaults,reduced:true,bigText:width===360}));
    await page.waitForFunction(()=>document.querySelector('#progress').value===12);
    await tap('Pause');
    await tap('Find me');
    await page.locator('#player-tag').waitFor();
    await shot('ring');
    await tap('Pause');
    await tap('Flavour bar');
    await shot('flavour');
    await tap('Add vanilla');
    await page.getByRole('button',{name:'✓ Serve'}).waitFor();
    await tap('✓ Serve');
    await tap('Serve · +$8');
    await page.getByText('$68',{exact:true}).waitFor();
    await tap('Upgrades');
    await tap('Idle assistance · Off');
    await tap('Turn assistance on');
    await tap('Train · $60');
    await page.getByText('Level 1',{exact:true}).waitFor();
    await shot('assist');
    await tap('Close');
    await page.getByText('$8',{exact:true}).waitFor();
    await page.close();
    console.log(width,'passed');
  }
  assert.deepEqual(errors,[]);
} finally {await browser.close();}
