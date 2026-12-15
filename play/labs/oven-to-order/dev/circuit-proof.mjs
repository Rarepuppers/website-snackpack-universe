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
try{
  const p=await browser.newPage({viewport:{width:360,height:640},isMobile:true,hasTouch:true});
  p.on('pageerror',e=>{console.error(e.message);errors.push(e.message);});
  p.setDefaultTimeout(6500);
  const tap=name=>p.getByRole('button',{name,exact:true}).first().tap();
  const shot=name=>p.screenshot({path:resolve(dir,name+'.png')});
  async function launch(owned,slot){
    const s=createGame();
    Object.assign(s,{paid:7,breadLesson:null,nextShopper:900,firstShift:'complete'});
    await p.goto(pathToFileURL(resolve(file)).href);
    await p.evaluate(({save,owned,slot})=>{
      window.OVEN_SLOT=slot;
      window.ovenStart(owned,save,'QA');
    },{save:snapshot(s,defaults),owned,slot});
    await p.waitForSelector('#guide-mode:not(:empty)');
    if(!await p.locator('#pause-sheet').isVisible())await p.locator('#map-open').tap();
  }
  const play=async()=>{for(let i=0;i<5;i++)await p.locator('.tour-grid button:not(.secondary)').tap();};
  const data=slot=>p.evaluate(s=>JSON.parse(localStorage.getItem('oventoorder_save_v1'+s)),slot);
  await launch(true,'');
  await shot('map');
  await tap('Visit Ridge Pizzeria');
  await shot('pizza');
  await play();
  assert.equal((await data('')).counters.pizza.sold,1);
  await tap('Back to map');
  await tap('Visit Grand Hotel');await shot('hotel');
  await p.evaluate(()=>{window.OVEN_ACCESS=false;window.dispatchEvent(new Event('oven-access'));});
  await p.waitForSelector('#panel[data-page=map]');
  await launch(false,'_2');
  await p.evaluate(()=>{
    const schedule=window.setInterval;
    window.setInterval=(fn,ms,...args)=>{
      if(ms===100)window.testTick=fn;
      return schedule(fn,ms,...args);
    };
  });
  await tap('Try the Pizzeria · 5 min practice');await play();
  await tap('Pause shift');
  await p.evaluate(()=>{
    let time=performance.now();
    performance.now=()=>time;
    window.skip=()=>{for(let i=0;i<1201;i++){time+=250;window.testTick();}};
    window.skip();
  });
  await tap('Resume shift');
  await p.evaluate(()=>window.skip());
  assert.equal(await p.locator('#sheet-title').textContent(),'Practice complete');
  await tap('End practice · Map');
  assert.equal((await data('_2')).counters,undefined);
  assert.equal((await data('')).counters.pizza.sold,1);
  await launch(true,'');
  await tap('Visit Ridge Pizzeria');
  assert.match(await p.locator('#panel').innerText(),/1 sale/);
  assert.deepEqual(errors,[]);
  console.log('Counter visits, sale, revocation, practice isolation and profile reload passed');
} finally {await browser.close();}
