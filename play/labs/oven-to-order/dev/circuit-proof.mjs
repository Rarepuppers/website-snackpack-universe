import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createRequire} from 'node:module';
import {stops} from '../circuit.js';
import {bakery} from '../data/shops.js';
import {createGame} from '../engine.js';
import {defaults,snapshot} from '../save.js';
const {chromium}=createRequire(resolve(process.env.PLAYWRIGHT_HOME ?? '../../..','package.json'))('playwright');
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_EXECUTABLE,args:['--use-gl=angle','--use-angle=metal']});
const [file,dir]=process.argv.slice(2);
const errors=[];
try{
  const p=await browser.newPage({viewport:{width:360,height:640},isMobile:true,hasTouch:true});
  p.on('pageerror',e=>{console.error(e.message);errors.push(e.message);});
  p.setDefaultTimeout(6500);
  const tap=name=>p.getByRole('button',{name,exact:true}).first().tap();
  const shot=name=>p.screenshot({path:resolve(dir,name+'.png')});
  async function launch(owned,slot,finalPad=false){
    const s=createGame();
    Object.assign(s,{paid:7,breadLesson:null,nextShopper:900,firstShift:'complete'});
    if(finalPad)Object.assign(s,{paid:bakery.pads.length-1,wallet:bakery.pads.at(-1).cost});
    await p.goto(pathToFileURL(resolve(file)).href);
    await p.evaluate(({save,owned,slot})=>{
      window.messages=[];
      window.ReactNativeWebView={postMessage:raw=>{
        const {type,data}=JSON.parse(raw);
        if(['buy','restore','promo','privacy'].includes(type))window.messages.push([type,data??null]);
      }};
      window.OVEN_SLOT=slot;
      window.ovenStart(owned,save,'QA');
    },{save:snapshot(s,defaults),owned,slot});
    await p.waitForSelector('#guide-mode:not(:empty)');
    if(finalPad)return;
    if(!await p.locator('#pause-sheet').isVisible())await p.locator('#map-open').tap();
  }
  const play=async()=>{for(let i=0;i<5;i++)await p.locator('.tour-grid button:not(.secondary)').tap();};
  const data=slot=>p.evaluate(s=>JSON.parse(localStorage.getItem('oventoorder_save_v1'+s)),slot);
  await launch(true,'');
  const expectMessage=async (button,type,data)=>{
    await button.tap();
    assert.deepEqual(await p.evaluate(()=>window.messages.splice(0)),[[type,data]]);
  };
  const named=name=>p.getByRole('button',{name,exact:true}).first();
  assert.equal(await p.getByText(/^View price/).count(),0);
  await shot('map');
  await tap('Visit Ridge Pizzeria');
  await shot('pizza');
  await tap('Bake');
  assert.match(await p.locator('#panel [role=status]').last().innerText(),/Stretch dough/);
  await play();
  assert.equal((await data('')).counters.pizza.sold,1);
  assert.equal((await data('')).counters.pizza.stamps,1);
  await tap('Back to map');
  await p.setViewportSize({width:320,height:568});
  for(const stop of stops){
    await tap('Visit '+stop.name);
    await p.locator('.tour-scene').evaluate(img=>img.decode());
    assert.ok(await p.locator('#pause-sheet').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    await shot(stop.id+'-small');
    await p.locator('.tour-grid button:not(.secondary)').tap();
    await p.evaluate(()=>window.dispatchEvent(new Event('oven-access')));
    assert.equal(await p.locator('.tour-grid button:disabled').count(),1);
    await tap('Back to map');
  }
  await p.setViewportSize({width:360,height:640});
  await tap('Visit Grand Hotel');await shot('hotel');
  await p.evaluate(()=>{window.OVEN_ACCESS=false;window.dispatchEvent(new Event('oven-access'));});
  await p.waitForSelector('#panel[data-page=map]');
  await launch(false,'_2');
  await shot('free-map');
  const prices=p.getByRole('button',{name:/^View price/});
  assert.equal(await prices.count(),7);
  for(const [i,place] of ['diner','depot',...Array(5).fill('tour')].entries()){
    await expectMessage(prices.nth(i),'buy',place);
  }
  const pins=p.getByRole('button',{name:/^Full Game ·/});
  assert.equal(await pins.count(),4);
  for(const pin of await pins.all())await expectMessage(pin,'buy','tour');
  await tap('Settings');
  await expectMessage(named('View Full Game price'),'buy','settings');
  await expectMessage(named('Restore Purchases'),'restore','settings');
  await expectMessage(p.getByText('Privacy',{exact:true}),'privacy',null);
  for(const id of ['Snack Haul','Snack Karts','Tabletop Hole']){
    await expectMessage(named(id),'promo',id.toLowerCase().replace(' ','-'));
  }
  await shot('settings');
  await launch(false,'_2');
  await p.evaluate(()=>{
    const schedule=window.setInterval;
    window.setInterval=(fn,ms,...args)=>{
      if(ms===100)window.testTick=fn;
      return schedule(fn,ms,...args);
    };
  });
  await tap('Try the Pizzeria · 5 min practice');
  await tap('Take over · Pause crew');
  await play();await play();
  await tap('Auto-serve · $45');
  assert.ok(await named('Volcano pizza · Full Game').isDisabled());
  await tap('Resume crew');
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
  await shot('practice-end');
  await expectMessage(named('View Full Game'),'buy','practice');
  await tap('End practice · Map');
  assert.equal((await data('_2')).counters,undefined);
  assert.equal((await data('')).counters.pizza.sold,1);
  await launch(true,'');
  await tap('Visit Ridge Pizzeria');
  assert.match(await p.locator('#panel').innerText(),/1 sale/);
  await launch(false,'_finish',true);
  await p.getByRole('button',{name:/^Mabel’s Bakery sign/i}).tap();
  await named('View Full Game price').waitFor({timeout:25000});
  await shot('complete');
  await expectMessage(named('View Full Game price'),'buy','complete');
  assert.deepEqual(errors,[]);
  console.log('Counter visits, sale, revocation, practice isolation and profile reload passed');
} finally {await browser.close();}
