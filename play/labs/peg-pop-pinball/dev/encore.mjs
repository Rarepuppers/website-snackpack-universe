// Run from the lab. All game resources come from this checkout.
import {createRequire} from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const {chromium}=createRequire(path.resolve(process.env.PLAYWRIGHT_HOME || '../../..','package.json'))('playwright');
const browser=await chromium.launch({args:['--use-angle=metal','--ignore-gpu-blocklist']});
const out=process.argv[2];
fs.mkdirSync(out,{recursive:true});
try {
 for (const [width,height] of [[320,568],[390,844]]) {
  const page=await browser.newPage({viewport:{width,height},hasTouch:true,reducedMotion:width===320?"reduce":"no-preference"});
  const snap=name=>page.screenshot({path:path.join(out,width+'-'+name+'.png')});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route=>{
   const url=new URL(route.request().url()),root=path.resolve('../../..'),file=path.resolve(root,'.'+url.pathname);
   if(url.hostname!=='test.invalid'||!file.startsWith(root+'/')||!fs.existsSync(file))return route.abort();
   return route.fulfill({path:file});
  });
  page.setDefaultTimeout(10000);
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  const url='https://test.invalid/play/labs/peg-pop-pinball/';
  await page.goto(url+'index.html'+(width===320?'?q=low':''));
  await page.waitForSelector('.w-bakery');
  await page.evaluate(async()=>{
    const {cards}=await import('./cards.js');
    const stages=Object.fromEntries(__pp.STAGES.map(s=>[s.id,{stars:1,best:1000}]));
    const stamps=Object.fromEntries(cards.map(c=>[c.id,true]));
    delete stamps['cc-06'];
    localStorage.setItem('pp_save_v1',JSON.stringify({v:1,stages,stamps,kit:{finish:'missing'}}));
  });
  await page.reload();
  await page.click('#go-cards');
  await page.click('#prizes [data-finish=bakery]');
  await snap('case');
  await page.click('#cards-back');
  assert.equal(await page.getAttribute('.home-card','data-finish'),'bakery');
  await page.waitForTimeout(200);
  await page.reload();
  await page.waitForSelector('.w-bakery');
  assert.equal(await page.getAttribute('.home-card','data-finish'),'bakery');
  await page.click('#go-cards');
  await page.click('#prizes [data-finish=grand]');
  assert.equal(await page.evaluate(()=>document.activeElement.dataset.place),'cc-06');
  await page.click('#cards-back');
  await page.evaluate(()=>{
    const {S,save}=__pp;
    delete save.stages['cc-06'];
    __pp.startStage(__pp.STAGES.find(s=>s.id==='cc-06'),'campaign');
    S.run.score=15000;
    S.world.events.push({type:'basket',value:5,x:250},{type:'rush-end'});
  });
  await page.waitForSelector('#rosette');
  assert.match(await page.innerText('#rosette'),/First boss/);
  if(width===320) assert.equal(await page.locator('#rosette .seal').evaluate(el=>getComputedStyle(el).animationName),'none');
  await snap('boss');
  assert.doesNotMatch(await page.innerText('#star-rules'),/No stamp|Stamp earned/);
  await page.click('#retry');
  await page.evaluate(()=>{
    const {S}=__pp;
    S.run.score=15000;
    S.world.events.push({type:'basket',value:5,x:250},{type:'rush-end'});
  });
  await page.waitForSelector('#rosette');
  assert.match(await page.innerText('#rosette'),/Perfect basket/);
  assert.match(await page.innerText('#star-rules'),/Four-world marquee/);
  await page.click('#result-cards');
  await page.click('#prizes [data-finish=grand]');
  await page.click('#cards-back');
  await page.click('#to-menu');
  await page.click('#world-back');
  await snap('marquee');
  assert.equal(await page.getAttribute('.home-card','data-finish'),'grand');
  await page.click('#go-cards');
  await page.click('#prizes [data-finish=grand]');
  await page.click('#cards-back');
  assert.equal(await page.getAttribute('.home-card','data-finish'),'');
  for(const id of ['hh-06','hh-07','bh-08','cr-09','cc-04','hh-12','hh-06']){
    await page.evaluate(id=>__pp.startStage(__pp.STAGES.find(s=>s.id===id),'campaign'),id);
    await page.evaluate(()=>__pp.R.render(__pp.S.world,1.2,{aim:0,guide:__pp.S.guide}));
    await page.waitForTimeout(250);
    assert.equal(await page.evaluate(()=>!!__pp.R.scene.getObjectByName('Scenic insert')),id!=='hh-06');
    await snap(id);
  }
  await page.evaluate(()=>{
    const {S}=__pp;
    __pp.shoot();
    S.world.events.push({type:'flip',ballId:0,descending:true,id:'left'},
      {type:'peg',kind:'gold',ballId:0,id:1,x:240,y:100},{type:'shot-end'});
  });
  await page.waitForSelector('#trick');
  assert.match(await page.innerText('#trick'),/Whisk rescue/);
  await snap('rescue');
  if(width===390) {
    const sounds=await page.evaluate(async()=>{
      const {createAudio}=await import('./audio.js');
      const real=window.AudioContext;
      const result={};
      try {
        for(const cue of ['pickup','rescue','bakery','harbour','ridge','cellar','muted','retry']){
          const ctx=new OfflineAudioContext(1,62400,48000);
          window.AudioContext=function(){return ctx};
          const audio=createAudio({music:false,muted:cue==='muted'});
          if(cue==='pickup'||cue==='rescue')audio[cue]();
          else audio.finale(cue,true);
          if(cue==='retry')audio.playMusic('menu');
          const data=(await ctx.startRendering()).getChannelData(0);
          const peak=samples=>samples.reduce((m,x)=>Math.max(m,Math.abs(x)),0);
          result[cue]=[peak(data),peak(data.subarray(57600))];
        }
      }finally{window.AudioContext=real}
      return result;
    });
    for(const [cue,[peak,tail]] of Object.entries(sounds)){
      assert.equal(tail,0,cue);
      if(['muted','retry'].includes(cue)) assert.equal(peak,0,cue);
      else assert.ok(peak>0.01&&peak<1,cue);
    }
    console.log('Offline audio peaks and tails',sounds);
  }
  assert.deepEqual(errors,[]);
  await page.close();
  console.log(width,'cabinet finishes, finale priority, murals and skill HUD passed');
 }
}finally{await browser.close()}
