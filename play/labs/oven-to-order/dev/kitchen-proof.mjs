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
  for(const [id,width,product] of [['bakery',360,'House latte'],['diner',390,'Cinnamon popcorn'],['depot',768,'Market delivery']]){
    const s=createGame(11,false,id);
    Object.assign(s,{paid:id==='bakery'?19:24,wallet:40000,stars:3,nextShopper:800,firstShift:'complete'});
    if(s.toaster){s.menuSold=['croissant'];s.stations.pastryShelf && (s.stations.pastryShelf.stock=5);}
    if(id==='diner')s.stations.popcornShelf.stock=7;
    if(id==='depot'){s.stations.dock.stock=3;s.stations.dock.cycleAt=500;}
    const p=await browser.newPage({viewport:{width,height:width===768?1024:740},isMobile:true,hasTouch:true});
    p.setDefaultTimeout(7000);
    p.on('pageerror',e=>{errors.push(e.message.slice(0,120));console.log(errors.at(-1));});
    await p.addInitScript(()=>{window.ReactNativeWebView={postMessage:raw=>{
      const m=JSON.parse(raw);
      if(m.type==='save')window.saved=m.data;
    }};});
    const tap=name=>p.getByRole('button',{name,exact:typeof name==='string'}).tap();
    const shot=async label=>{
      await p.screenshot({path:resolve(dir,id+'-'+label+'.png')});
      assert.ok(await p.locator('#panel').evaluate(n=>n.scrollWidth<=n.clientWidth));
    };
    await p.goto(pathToFileURL(resolve(file)).href);
    await p.evaluate(save=>window.ovenStart(true,save,'Test'),snapshot(s,{...defaults,bigText:width===360}));
    await tap('Desk');
    await shot('desk');
    for(const [name,slug] of [['Commissions & badges','challenge'],['Roster & training','crew'],['Floor check','flow']]){
      await tap(name);await shot(slug);await tap('Back to desk');
    }
    await tap('Projects & journal');await tap(/^Preview /);await shot('area');await tap('Back to projects');
    await tap(/^Open .*left/);await tap('Desk');await tap('Menu & signature orders');await shot('menu');
    await tap('Prepare '+product);
    await tap('Serve');
    await shot('handoff');
    await tap(id==='depot'?/^Dispatch ·/:/^Serve ·/);
    await p.waitForFunction(()=>Object.keys(window.saved?.game?.kitchen?.book??{}).length===1);
    assert.ok(await p.evaluate(()=>window.saved.game.kitchen.expanded));
    await shot('floor');await p.close();console.log(id,'passed');
  }
  assert.deepEqual(errors,[]);
} finally {await browser.close();}
