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
  for(const id of ['bakery','diner','depot']){
    const width=id==='bakery'?360:390;
    const p=await browser.newPage({viewport:{width,height:740},isMobile:true,hasTouch:true});
    p.setDefaultTimeout(7000);
    p.on('pageerror',e=>{errors.push(e.message); console.log(e.message.slice(0,150));});
    const s=createGame(11,false,id);
    s.nextShopper=500;
    if(id!=='bakery'){
      s.paid=2;s.firstShift='complete';
      s.player.item=id==='diner'?'popcorn':'box_bakery';s.player.count=4;
    }
    await p.goto(pathToFileURL(resolve(file)).href);
    await p.evaluate(save=>window.ovenStart(true,save,'QA'),snapshot(s,{...defaults,bigText:true,tapToMove:id!=='depot',handed:id==='diner'?'left':'right'}));
    const tap=selector=>p.locator(selector).tap();
    const title=()=>p.locator('#instruction').innerText();
    const shot=async label=>p.screenshot({path:resolve(dir,id+'-'+label+'.png')});
    await p.waitForSelector('#guide-mode:not(:empty)');
    if(await p.locator('#pause-sheet').isVisible())await tap('#sheet-close');
    const bounds=await p.locator('.masthead').boundingBox();
    assert.equal(bounds.y,4);
    assert.ok(bounds.height<155);
    await shot('tasks');
    await tap('h1');
    await p.waitForSelector('#panel[data-page=snapshot]');
    assert.ok((await p.locator('#panel').innerText()).includes('Cash'));
    await shot('stats');
    await p.getByRole('button',{name:'Back to shift'}).tap();
    await tap('#guide-toggle');
    assert.ok(await p.locator('#guide-action').isHidden());
    await tap('#guide-toggle');
    const original=await title();
    const swipe=async dx=>{
      const b=await p.locator('#guide-action').boundingBox();
      const x=b.x+b.width*.5,y=b.y+b.height*.5;
      await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+dx,y,{steps:6});await p.mouse.up();
    };
    await swipe(65);
    assert.equal(await title(),original);
    if(id!=='bakery'){
      await swipe(-65);
      await p.waitForFunction(()=>document.querySelector('#instruction').textContent==='Daily order');
      await swipe(65);
      await p.waitForFunction(t=>document.querySelector('#instruction').textContent===t,original);
    }
    await tap(id==='bakery'?'#owner':'#guide-action');
    if(id==='depot'){
      await p.waitForSelector('#station-pin:not([hidden])');
      assert.match(await p.locator('#stack').innerText(),/^4/);
    }else await p.waitForFunction(t=>document.querySelector('#instruction').textContent!==t,original);
    await shot('guided');
    console.log(id,original,'passed');
    await p.close();
  }
  for(const paid of [3,5]){
    const p=await browser.newPage({viewport:{width:360,height:740},isMobile:true,hasTouch:true});
    p.on('pageerror',e=>errors.push(e.message));
    const s=createGame(11,false,'diner');
    Object.assign(s,{paid,nextShopper:999,firstShift:'complete'});
    Object.assign(s.player,{item:'patty',count:2});
    await p.goto(pathToFileURL(resolve(file)).href);
    await p.evaluate(save=>window.ovenStart(true,save,'QA'),snapshot(s,defaults));
    const card=p.locator('#guide-action');
    const wait=part=>p.waitForFunction(q=>document.querySelector('#instruction').textContent.includes(q),part,{timeout:13000});
    await wait('burger assembly');
    await card.tap();
    await wait('Get buns');
    await p.locator('#world-labels .suggested:visible',{hasText:'Buns'}).first().waitFor({timeout:2000});
    assert.ok(await p.locator('#world-labels .suggested:visible').filter({hasText:/^➜ Buns/}).count());
    await p.screenshot({path:resolve(dir,'buns-'+paid+'.png')});
    await card.tap();
    await wait('Take buns');
    await card.tap();
    if(paid===3)await wait('build 5');
    else await wait('burger counter');
    console.log('Assembly',paid,'passed');
    await p.close();
  }
  {
    const p=await browser.newPage({viewport:{width:412,height:820},isMobile:true,hasTouch:true});
    p.setDefaultTimeout(6000);
    p.on('pageerror',e=>errors.push(e.message));
    const s=createGame();
    Object.assign(s,{firstShift:'complete',paid:5,nextShopper:500});
    Object.assign(s.player,{item:'bread',count:5,x:-.2,z:5.1});
    await p.goto(pathToFileURL(resolve(file)).href);
    await p.evaluate(save=>window.ovenStart(true,save,'QA'),snapshot(s,defaults));
    await p.waitForSelector('#guide-mode:not(:empty)');
    if(await p.locator('#pause-sheet').isVisible())await p.locator('#sheet-close').tap();
    await p.screenshot({path:resolve(dir,'pastry-load.png')});
    for(const name of ['Flour','Butter','Mixer','Pastry bench','Oven','Bread shelf'])
      await p.locator('#world-labels :visible',{hasText:name}).first().waitFor();
    await p.locator('#guide-action').tap();
    await p.waitForFunction(()=>document.querySelector('#stack').textContent.startsWith('0 /'));
    console.log('Pastry bench with five bread and movement passed');
    await p.close();
  }
  assert.deepEqual(errors,[]);
} finally {await browser.close();}
