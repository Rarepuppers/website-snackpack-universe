import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createRequire} from 'node:module';
import {createGame} from '../engine.js';
import {daily,defaults,snapshot} from '../save.js';

const {chromium}=createRequire(resolve(process.env.PLAYWRIGHT_HOME ?? '../../..','package.json'))('playwright');
const browser=await chromium.launch({args:['--use-gl=angle','--use-angle=metal']});
const [file,dir]=process.argv.slice(2);
const errors=[];
try {
  for (const [id,paid,ingredient,finish,price] of [
    ['bakery',16,'batter','Bake and add berries',32],
    ['diner',18,'fries','Pump the cheese sauce',25],
    ['depot',24,'sorted_popcorn','Seal both lots and send',205],
  ]) {
    const state=createGame(12,false,id);
    state.paid=paid;
    if (id==='bakery') state.firstShift='complete';
    if (id==='depot') state.service.bins.shipment={sorted_bakery:3};
    Object.assign(state.player,{item:ingredient,count:id==='depot' ? 3 : 1,x:0,z:0});
    const p=await browser.newPage({viewport:{width:360,height:740},deviceScaleFactor:1,hasTouch:true,isMobile:true});
    p.setDefaultTimeout(12000);
    p.on('pageerror',error=>errors.push(error.message.slice(0,150)));
    const shot=name=>p.screenshot({path:resolve(dir,id+'-'+name+'.png')});
    const tap=name=>p.getByRole('button',{name,exact:typeof name==='string'}).tap();
    const check=async()=>{
      assert.ok(await p.locator('#panel').evaluate(n=>n.scrollWidth<=n.clientWidth && [...n.querySelectorAll('img')].every(i=>i.complete && i.naturalWidth)));
    };
    try {
      await p.goto(pathToFileURL(resolve(file)).href);
      await p.evaluate(s=>window.ovenStart(true,s,'Review'),snapshot(state,{...defaults,reduced:true,bigText:id!=='bakery'}));
      await p.locator('#pause').waitFor();
      await p.waitForFunction(()=>document.querySelector('#progress').value>0);
      await shot('floor');
      await tap('Pause');
      await p.locator('#panel').getByRole('button',{name:'Visitors',exact:true}).tap();
      await shot('visitors');
      await check();
      await p.getByRole('button',{name:/^Accept · /}).first().tap();
      await tap('Specials counter');
      await shot('specials');
      await check();
      await p.locator('#panel .panel-row button:enabled').tap();
      await tap(finish+' · +$'+price);
      await p.getByText('$'+price,{exact:true}).waitFor();
      await tap('Upgrades');
      await shot('upgrades');
      await check();
      await p.locator('.priorities button').first().tap();
      await p.getByText(/3 jobs left/).waitFor();
      await tap(/^Close/);
      await tap('Pause');
      await tap('Shift guide');
      await shot('guide');
      await check();
      await p.evaluate(()=>window.dispatchEvent(new Event('oven-back')));
      await p.getByRole('button',{name:/^Resume /}).last().tap();
      console.log(id,'passed');
    } catch(error) {await shot('failure');console.error(errors);throw error;}
    finally {await p.close();}
  }
  const page=await browser.newPage({viewport:{width:360,height:640},hasTouch:true,isMobile:true});
  page.on('pageerror',error=>errors.push(error.message.slice(0,150)));
  page.setDefaultTimeout(12000);
  const completed=id=>{
    const state=createGame(12,false,id);
    state.paid=id==='bakery' ? 19 : 24;
    state.stars=3;
    if (id==='bakery') state.firstShift='complete';
    return snapshot(state,defaults,null,Date.now()-65000);
  };
  const saved=completed('depot');
  saved.otherShops={bakery:completed('bakery').game,diner:completed('diner').game};
  saved.game.stations.dock.stock=2;
  await page.goto(pathToFileURL(resolve(file)).href);
  await page.evaluate(s=>window.ovenStart(true,s,'Review'),saved);
  await page.getByText(/pallets sent on/).waitFor();
  await page.screenshot({path:resolve(dir,'return.png')});
  await page.locator('#sheet-close').tap();
  await page.locator('#map-open').tap();
  await page.getByText('All-star crew').waitFor();
  await page.screenshot({path:resolve(dir,'all-star.png')});
  assert.ok(await page.locator('.crew-photo').evaluate(n=>n.querySelectorAll('img').length===3 &&
    [...n.querySelectorAll('img')].every(i=>i.naturalWidth>0)));
  console.log('Away receipt and nine-star crew photo passed');
  const access=owned=>page.evaluate(value=>{
    window.OVEN_ACCESS=value;
    window.dispatchEvent(new Event('oven-access'));
  },owned);
  await access(false);
  await page.getByRole('button',{name:/Preview Pete/}).tap();
  const price=page.getByText('See store price');
  await price.waitFor();
  await access(false);
  assert.ok(await price.isVisible());
  await access(true);
  await page.getByRole('button',{name:/Open Pete/}).waitFor();
  assert.equal(await price.count(),0);
  console.log('Revocation, unchanged access and restore from the purchase preview passed');
  await page.close();
  for (const width of [360,768]) {
    const p=await browser.newPage({viewport:{width,height:width===360 ? 740 : 1024},hasTouch:true,isMobile:true});
    p.on('pageerror',error=>errors.push(error.message.slice(0,150)));
    p.setDefaultTimeout(8000);
    const s=createGame();
    Object.assign(s,{wallet:200,paid:7,firstShift:'complete'});
    const order=daily(s,Date.now());
    order.progress=order.count;
    await p.goto(pathToFileURL(resolve(file)).href);
    await p.evaluate(save=>window.ovenStart(true,save,'QA'),snapshot(s,{...defaults,bigText:width===360,reduced:true}));
    const tap=name=>p.getByRole('button',{name,exact:true}).tap();
    await p.waitForFunction(()=>document.querySelector('#progress').value>0);
    await p.locator('#pause').tap();
    await tap('Shift guide');
    await tap('Equipment');
    await p.getByRole('button',{name:/Storage 12/}).first().tap();
    await p.getByRole('button',{name:/Storage 16/}).waitFor();
    await p.screenshot({path:resolve(dir,'equipment-'+width+'.png')});
    await p.locator('#sheet-close').tap();
    await p.locator('#daily-open').tap();
    await p.getByRole('button',{name:/Collect .*Crew snack/}).tap();
    const collected=p.getByRole('button',{name:'Reward collected'});
    assert.ok(await collected.isDisabled());
    assert.equal(await collected.evaluate(n=>getComputedStyle(n).borderStyle),'dashed');
    await p.screenshot({path:resolve(dir,'boost-'+width+'.png')});
    await tap('Use Crew snack');
    await p.locator('#daily-title').filter({hasText:'Crew snack'}).waitFor();
    await p.screenshot({path:resolve(dir,'floor-'+width+'.png')});
    await p.close();
  }
  console.log('Equipment and daily boost passed on phone and tablet');
  assert.deepEqual(errors,[]);
} finally {await browser.close();}
