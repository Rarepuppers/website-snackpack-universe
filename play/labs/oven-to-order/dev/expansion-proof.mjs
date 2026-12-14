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
  for(const id of ['bakery','diner','depot']){
    const p=await browser.newPage({viewport:{width:360,height:640},isMobile:true,hasTouch:true});
    p.setDefaultTimeout(8000);
    p.on('pageerror',e=>errors.push(e.message));
    const s=createGame(8,false,id);
    Object.assign(s,{paid:16,breadLesson:null,nextShopper:900,wallet:30000,firstShift:'complete'});
    s.club.owned=['tileA','sceneB'];s.club.look={floor:'tileA',background:'sceneB'};
    if(id==='diner'){s.cards=['salt'];Object.assign(s.player,{item:'popcorn',count:1});}
    await p.goto(pathToFileURL(resolve(file)).href);
    await p.evaluate(save=>window.ovenStart(true,save,'QA'),snapshot(s,{...defaults,reduced:true}));
    await p.waitForSelector('#guide-mode:not(:empty)');
    const tap=name=>p.getByRole('button',{name,exact:true}).first().tap();
    const shot=label=>p.screenshot({path:resolve(dir,id+'-new-'+label+'.png')});
    const close=()=>p.locator('#sheet-close').tap();
    if(await p.locator('#pause-sheet').isVisible())await close();
    await shot('shop');
    await p.locator('#pause').tap();await tap('Recipe Book');
    await p.waitForSelector('#panel[data-page=book]');
    await shot('book');
    await tap('Missing one');await tap('Ready now');await tap('All');
    assert.ok(await p.locator('#panel').evaluate(n=>n.scrollWidth<=n.clientWidth+1));
    await tap('Back to pause');await tap('Decorate');await shot('decor');
    await p.getByRole('button',{name:/Print flyers/}).tap();
    await p.getByText(/Running ·/).waitFor();
    await close();
    if(id==='diner'){
      await p.locator('#pause').tap();await tap('Flavour bar');
      await tap('Invite VIP');await shot('vip');
      await tap('Add chocolate');await p.getByText('✓ Serve',{exact:true}).waitFor();
      await p.locator('#shift-ribbon').tap();
      await tap('Serve · +$18');await p.locator('#notice').filter({hasText:/VIP stamp/}).waitFor();
      await shot('served');
    }
    await p.close();console.log(id,'passed');
  }
  for(const mode of ['intro','quest']){
    const p=await browser.newPage({viewport:{width:360,height:640},isMobile:true,hasTouch:true});
    p.on('pageerror',e=>errors.push(e.message));
    p.setDefaultTimeout(8000);
    const s=createGame();
    Object.assign(s,{paid:7,sold:3,nextShopper:500,firstShift:'complete'});
    if(mode==='quest'){
      s.club.offer={id:'office',title:'Office order',item:'bread',count:3};
      s.club.card={id:'office',text:'Office order',end:450};
    }
    await p.goto(pathToFileURL(resolve(file)).href);
    await p.evaluate(save=>window.ovenStart(false,save,'QA'),snapshot(s,defaults));
    await p.locator('#card-yes').tap();
    if(mode==='intro'){
      await p.getByText('See store price',{exact:true}).waitFor();
      await p.locator('#sheet-close').tap();
      await p.locator('#map-open').tap();
      await p.getByText(/1 \/ 3 shops available/).waitFor();
      await p.getByRole('button',{name:/Preview Snack Haul/}).tap();
      await p.getByText('See store price',{exact:true}).waitFor();
    }else{
      await p.locator('#notice').filter({hasText:/Accepted/}).waitFor();
      await p.locator('#shift-ribbon').tap();
      await p.getByText(/Ordinary checkout/).waitFor();
    }
    await p.close();console.log(mode,'passed');
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close();}
