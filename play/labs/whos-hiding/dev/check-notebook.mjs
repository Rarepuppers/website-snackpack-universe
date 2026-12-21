import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { pages,readBook,routeFor } from '../notebook.js';
import { requests } from '../picnic.js';
const all=pages.flatMap(p=>p.rows);
assert.equal(new Set(all.map(e=>e.key)).size,16);
const save={secrets:[],regions:{}};
for(const r of all){
  const town=r.place.free?save:(save.regions[r.place.id]??={secrets:[]});
  town.secrets.push(r.id,r.id);
  assert(routeFor(save,r).index===0);
}
assert.equal(readBook(save,p=>p.free).total,3);
assert.equal(readBook(save,()=>true).total,12);
assert.equal(readBook(save,p=>p.free).total,12);
const url=process.argv[2];
if(!url){console.log('Notebook inventory and save checks passed');process.exit(0);}
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
try{
const page=await browser.newPage({viewport:{width:844,height:390}});
page.setDefaultTimeout(15000);
const errors=[];
page.on('pageerror',e=>{console.error(e);errors.push(e.message)});
const click=s=>page.locator(s).first().click();
await page.goto(url+'?world');
await click('.wm-book');
await page.screenshot({path:'/tmp/wh12-book.png'});
await click('[data-page="honey-harbour"]');
assert.equal(await page.locator('dialog [data-act="visit"]').count(),0);
await click('[data-page="picnic"]');
await click('[data-row="bakery-hills/apples"]');
await click('[data-act=visit]');
await page.waitForFunction(()=>window.WhosHiding?.state().playing);
assert.equal(await page.evaluate(()=>WhosHiding.state().made.huntId),1);
await page.addInitScript(()=>{
  const s=JSON.parse(localStorage.whoshiding_save_v1);s.best[1]=3;
  localStorage.whoshiding_save_v1=JSON.stringify(s);
});
await page.goto(url+'?hunt=2');
await page.waitForFunction(()=>window.WhosHiding?.state().playing);
async function find(id,point){
  const xy=await page.evaluate(({id,point})=>{
    const {view}=WhosHiding;
    const {made}=WhosHiding.state();
    const f=point||made.figures.find(e=>e.look===id&&made.targets.includes(e.id));
    const key=point?'picnic:'+id:f.id;
    const {x,z}=f;
    Object.assign(view.view,{x,z,scale:83});view.clampView();
    const center=view.toScreen(x,f.y+(id==="bea"||id==="friend"?.73:.32),z);
    for(let d=0;d<=40;d+=6)for(let i=0;i<8;i++){
      const px=center.x+d*Math.cos(i*Math.PI/4),py=center.y+d*Math.sin(i*Math.PI/4);
      if(view.around(px,py,4).some(e=>e.hit&&e.key===key))return [px,py];
    }
  },{id,point});
  assert(xy,'Unreachable: '+id);
  await page.mouse.click(...xy);
}
await find('kitten');
await click('#menu');
await click('[data-a=notebook]');
await click('[data-row="bakery-hills/banner"]');
await click('[data-act=visit]');
await page.waitForFunction(()=>WhosHiding.state().made.huntId===1);
await click('#menu');
await click('[data-a=notebook]');
await click('[data-row="bakery-hills/apples"]');
await click('[data-act=visit]');
await page.waitForFunction(()=>WhosHiding.state().made.huntId===2);
assert.equal(await page.evaluate(()=>WhosHiding.state().hunt.found.length),1);
await click('.paw');
await click('[data-help]');
for(const r of requests){
  if(r.id==='camera'){await click('.paw');await click('[data-help]');}
  await find(r.id,r.id==='foxy'?null:r);
  console.log('Tapped',r.id);
  await page.waitForFunction(id=>JSON.parse(localStorage.whoshiding_save_v1).picnicV1.found.includes(id),r.id);
}
await click('.paw');
await page.screenshot({path:'/tmp/wh12-photo.png'});
await click('[data-replay]');
await click('.paw');
await click('[data-photo]');
assert.equal(await page.locator('.group-photo img').count(),4);
await click('[data-requests]');
assert.equal(await page.locator('[data-help]').count(),1);
assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.whoshiding_save_v1).picnicV1.found),[]);
assert.deepEqual(errors,[]);
}finally{await browser.close();}

// Simulate the native bridge without opening a store or changing real access.
const mobile=await chromium.launch({args:['--enable-unsafe-swiftshader']});
try{
  for(const kid of [false,true]){
    const page=await mobile.newPage({viewport:{width:568,height:320}});
    page.setDefaultTimeout(9000);
    await page.route('**/?world',async route=>{
      const response=await route.fetch();
      await route.fulfill({response,body:(await response.text()).replace('<body>','<body data-edition="native">')});
    });
    await page.addInitScript(({kid,save})=>{
      window.offers=[];
      window.ReactNativeWebView={postMessage(raw){
        const {type,data}=JSON.parse(raw);
        if(type==='hydrate')window.whosHidingInitialize({save:JSON.stringify({...save,rev:1,contentRev:3,settings:{kid}})});
        if(type==='billing')window.offers.push(data);
      }};
    },{kid,save:{secrets:save.secrets,regions:save.regions}});
    await page.goto(url+'?world');
    const click=s=>page.locator(s).first().click();
    await click('.wm-book');
    await click('[data-page="bakery-hills"]');
    assert.equal(await page.locator('button.entry:disabled').count(),3);
    assert.match(await page.locator('.journal header').textContent(),/3\/12/);
    await page.screenshot({path:'/tmp/wh12-free.png'});
    await click('[data-page="snackville"]');
    assert.equal(await page.evaluate(()=>offers.length),kid?0:1);
    if(!kid){
      assert.equal(await page.evaluate(()=>offers[0].place),'notebook');
      assert.equal(await page.evaluate(()=>offers[0].places.reduce((sum,x)=>sum+x.discoveries,0)),9);
    }else assert.equal(await page.locator('[data-act=shop]').count(),0);
    await page.evaluate(()=>window.whosHidingEntitlement(true));
    await click('[data-page="snackville"]');
    assert.match(await page.locator('.journal header').textContent(),/12\/12/);
    await click('[data-act=ending]');
    assert.equal(await page.locator('.panorama img').count(),4);
    await page.evaluate(()=>window.whosHidingEntitlement(false));
    assert.equal(await page.locator('.panorama').count(),0);
    assert.match(await page.locator('.journal header').textContent(),/12\/12/);
    await page.close();
  }
  console.log('PASS free, Kid Mode, direct price, simulated unlock and revocation');
}finally{await mobile.close();}
