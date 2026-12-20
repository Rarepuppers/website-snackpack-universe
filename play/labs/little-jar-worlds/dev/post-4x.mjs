// Test-only virtual time on the offline native bundle. Leave the game's frame caps intact.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {pathToFileURL} from 'node:url';
import {routes} from '../seed-post.js';
import {accelerate} from './accelerate.mjs';

function bridge(){
  window.ReactNativeWebView={postMessage(message){
    const m=JSON.parse(message);
    if(m.type==='save')window.latest=m.data;
    if(m.type==='store')window.storeOpened=true;
  }};
}
const browser=await chromium.launch({args:['--use-angle=metal','--enable-gpu']});
try{
  const small=process.argv[3]==='320';
  const width=small?320:390;
  const page=await browser.newPage({viewport:{width,height:small?568:844},isMobile:true,hasTouch:true,offline:true});
  const errors=[];
  page.on('pageerror',e=>{console.error(e.message.slice(0,160));errors.push(e.message)});
  page.setDefaultTimeout(10000);
  await page.addInitScript(accelerate);
  await page.addInitScript(bridge);
  await page.goto(pathToFileURL(process.argv[2]).href+'?q='+(small?'low':'high'));
  const boot=async(data,paid)=>{
    await page.waitForFunction(()=>window.JarHost);
    await page.evaluate(([s,full])=>JarHost.start(JSON.stringify(s),full,'1.1.0'),[data,paid]);
  };
  const tap=async(...ids)=>{
    for(const id of ids){
      await page.locator('#'+id).tap();
      assert(await page.evaluate(()=>document.querySelector('#sheet').scrollWidth<=document.querySelector('#sheet').clientWidth+1),id+' overflow');
    }
  };
  const shot=async name=>{
    if(process.env.LJW_SHOTS)await page.screenshot({path:process.env.LJW_SHOTS+'/'+name+width+'.png'});
  };
  const state=()=>page.evaluate(()=>latest);
  const jars=['woodland','build','nook','bakery','hollow','stillwater','sunstone','cloud'].map(worldId=>({worldId,stamps:['first'],log:[]}));
  await boot({v:3,slot:0,jars,savedAt:91,reduced:false,stamps:['welcome','crossing','sun','picnic','pond','evening']},false);
  await tap('journal','journal-post','mail-ferry');
  assert(await page.evaluate(()=>window.storeOpened));
  const baseline=(await state()).jars.map(j=>j.log);
  const incomplete=[];
  for(const r of routes){
    if(r.id==='ferry'){
      await page.evaluate(()=>JarHost.access(true));
      await tap('journal','journal-post');
    }
    await tap('mail-'+r.id);
    for(const i of [0,1]){
      await tap('form-'+i,'post-sample');
      if(!i&&!r.to){
        await tap('post-grow');
        await page.evaluate(()=>JarHost.back());
        assert.equal((await state()).post.rain.bits,0);
        await tap('post-sample');
      }
      const start=performance.now();
      await tap('post-grow');
      if(i===1&&!r.to){
        await page.evaluate(()=>JarHost.lifecycle(false));
        await page.waitForTimeout(1600);
        assert.equal(await page.textContent('#post-keep'),'See what happened');
        await page.evaluate(()=>JarHost.lifecycle(true));
      }
      await page.waitForFunction(()=>document.getElementById('post-keep')?.textContent==='Keep this stamp');
      console.log(r.id,i,Math.round(performance.now()-start),'ms wall including tap and any pause');
      await shot(r.id+i);
      await tap('post-keep');
      assert.equal((await state()).post[r.id].bits,i?3:1);
      if(!i&&r.to){
        await tap('post-back');
        assert.match(await page.innerText('#mail-'+r.id),/1 of 2 stamps · Send a copy/);
        await tap('mail-'+r.id);
      }
    }
    await tap('post-back');
    const status=await page.innerText('#mail-'+r.id);
    console.log(status.replaceAll('\n',' '));
    if(r.to&&!/send/i.test(status))incomplete.push(r.id);
    await shot('inbox-'+r.id);
    await tap('mail-'+r.id);
    if(r.to)await tap('send-copy');
    await tap('post-reply');
    if(r.to){
      await tap('post-visit');
      const visit=await state();
      assert.equal(visit.jars[visit.slot].worldId,r.to);
      await page.evaluate(()=>JarHost.back());
      assert.equal((await state()).slot,0);
    }
    await tap('post-back','post-back');
    assert.match(await page.innerText('#mail-'+r.id),/Both stamps/);
  }
  await tap('post-print');
  await shot('print');
  const saved=await state();
  assert.deepEqual(saved.jars.map(j=>j.log),baseline);
  for(const r of routes)assert.deepEqual([saved.post[r.id].bits,saved.post[r.id].read,saved.post[r.id].sent],[3,true,true]);
  await page.reload();
  await boot(saved,true);
  await tap('journal','journal-post','post-print');
  assert.equal(await page.locator('#post-printout').count(),1);
  assert.deepEqual(errors,[]);
  console.log('Eight encounters, print, unchanged jar logs and reload passed');
  assert.deepEqual(incomplete,[],'Inbox should identify unsent copies');
}finally{await browser.close()}
