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
  // Exercise the packaged entry point on a clean install and two save returns.
  let saved=null;
  for(let n=0;n<3;n++){
    const p=await browser.newPage({viewport:{width:360,height:740},hasTouch:true,isMobile:true});
    p.on('pageerror',e=>errors.push(e.message.slice(0,120)));
    await p.addInitScript(()=>{
      window.ReactNativeWebView={postMessage:raw=>{
        const m=JSON.parse(raw);
        if(m.type==='save')window.saved=m.data;
        if(m.type==='ready')window.rendered=m.detail;
      }};
    });
    await p.goto(pathToFileURL(resolve(file)).href);
    await p.evaluate(snapshot=>window.ovenStart(false,snapshot,'Test'),saved);
    await p.waitForFunction(()=>window.rendered==='webgl',null,{timeout:10000});
    if(await p.locator('#pause-sheet').isVisible())await p.locator('#sheet-close').tap();
    await p.getByRole('button',{name:'Pause'}).tap();
    await p.getByRole('button',{name:'Resume shift'}).tap();
    await p.evaluate(()=>window.dispatchEvent(new Event('oven-save')));
    await p.waitForFunction(()=>window.saved?.game?.shopId==='bakery',null,{timeout:3000});
    const next=await p.evaluate(()=>window.saved);
    assert.ok(next.revision>(saved?.revision??0));
    saved=next;
    await p.close();
    console.log('WebGL launch',n+1,'passed');
  }
  for(const [id,width,style,cost] of [['bakery',360,'Basil planter',35],['diner',390,'Checkerboard booth',65],['depot',768,'Planter barriers',75]]) {
    const p=await browser.newPage({viewport:{width,height:width===768?1024:740},isMobile:true,hasTouch:true});
    p.setDefaultTimeout(6000);
    p.on('pageerror',e=>{errors.push(e.message.slice(0,100));console.error(errors.at(-1));});
    const s=createGame(12,false,id);
    Object.assign(s,{firstShift:'complete',paid:id==='bakery'?19:24,wallet:180000,stars:3,nextShopper:500});
    Object.assign(s.club,{delivery:1,stage:2,card:{delivery:true,text:'A free delivery is here. Pick ingredients or ready stock.',end:500}});
    if(s.toaster) {
      s.stations.oven.level=2;s.stations.oven2.level=1;
      s.stations.shelf.level=2;s.stations.shelf.stock=17;
    }
    const tap=name=>p.getByRole('button',{name,exact:typeof name==='string'}).tap();
    const shot=async name=>{
      await p.screenshot({path:resolve(dir,id+'-'+name+'.png')});
      assert.ok(await p.locator('#panel').evaluate(n=>n.scrollWidth<=n.clientWidth));
    };
    await p.goto(pathToFileURL(resolve(file)).href);
    await p.evaluate(save=>window.ovenStart(true,save,'Test'),snapshot(s,{...defaults,handed:width===360?'left':'right',bigText:width===360,reduced:true}));
    await p.locator('#crew-card').waitFor();
    await shot('card');
    await tap('View crates');
    await shot('supply');
    await p.getByRole('button',{name:/^Deliver 6 /}).first().tap();
    await p.getByText(/Last drop/).waitFor();
    await tap('Back to pause');await tap('Decorate');
    await shot('catalog');
    await p.locator('.panel-row').filter({hasText:style}).getByRole('button',{name:'View'}).tap();
    await shot('preview');
    await tap('Before / after');await tap('Before / after');
    await tap('Buy and equip · $'+cost);
    await p.getByText('On display').waitFor();
    await tap('Back to pause');await tap('Shift report');
    await shot('report');
    await tap('Check stock');await tap('Blocked');await tap('Empty');
    await tap(/^✓ Empty/);await tap('All');
    await p.getByRole('button',{name:/Show me/}).first().tap();
    await p.locator('#station-pin').waitFor();
    await p.close();
    console.log(id,'passed');
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close();}
