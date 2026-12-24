// Play both paid side spots: goals, requests, the fish, their reward and a reload.
//   PLAYWRIGHT_HOME=<checkout with node_modules> [SHOTS=dir] node dev/spots-flow.cjs
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict')
const site=path.resolve(__dirname,'../../../..')
const {chromium}=require((process.env.PLAYWRIGHT_HOME||site)+'/node_modules/playwright')
;(async()=>{
 const browser=await chromium.launch({args:['--use-angle=metal','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']})
 try{
  const p=await browser.newPage({viewport:{width:320,height:568},hasTouch:true})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.route('**/*',r=>{
    const file=path.resolve(site,'.'+new URL(r.request().url()).pathname)
    if(!file.startsWith(site+'/')||!fs.existsSync(file))return r.abort()
    if(file.endsWith('/app.js'))return r.fulfill({contentType:'text/javascript',body:fs.readFileSync(file,'utf8')+
      '\nObject.assign(window.__bb,{showResults,offerNow(){guestWater=placeHere();showGuest()},reload(){save=loadWebSave();toDock()}})'})
    return r.fulfill({path:file})
  })
  const snap=async name=>{if(process.env.SHOTS)await p.screenshot({path:path.join(process.env.SHOTS,name+'.png')})}
  p.setDefaultTimeout(15000)
  await p.goto('http://localhost/play/labs/lilyhook-bay/index.html?fresh&full&q=low')
  await p.waitForFunction(()=>window.__bb?.R)
  await p.evaluate(()=>{const s=__bb.save;s.casts=20;s.settings.tips=false;s.settings.sound=false;s.up.line=3})
  for(const [water,spot,reward,label] of [['lily','river','riverboulder','River Bend'],['kelp','reef','coralarch','Coral Atoll']]){
    // A finished page points at the side spot, and its button goes there.
    await p.evaluate(water=>{
      const B=LilyhookBay,s=__bb.save
      for(const id of B.WATER_BY_ID[water].species)s.guide[id]={n:1,best:0}
      for(const id of B.SPOTS.inlet.fish)s.guide[id]={n:1,best:0}
      s.orders[water]=6;__bb.openGuide(water)
    },water)
    assert.match(await p.innerText('.goal'),new RegExp(label))
    await snap(spot+'-goal')
    await p.click('.goal')
    assert.match(await p.innerText('#travel'),new RegExp(label,'i'))
    await p.locator('#travel').scrollIntoViewIfNeeded()
    await snap(spot+'-map')
    await p.click('#travel')
    assert.equal(await p.evaluate(()=>__bb.save.spot),spot)
    // Take the local request, then finish it here.
    await p.evaluate(()=>__bb.offerNow())
    await p.click('#listen');await snap(spot+'-request');await p.click('#accept-task')
    assert.equal(await p.evaluate(()=>__bb.save.journal.trips.active),spot)
    const fish=await p.evaluate(s=>LilyhookBay.SPOTS[s].fish,spot)
    for(const [i,id] of fish.entries()){
      const result=await p.evaluate(async ([id,shot])=>{
        const b=__bb
        for(let seed=1;seed<4000;seed++){
          const g=LilyhookBay.createCast({seed,water:b.save.water,spot:b.save.spot,casts:20,upgrades:b.save.up,request:true})
          if(g.bank?.id===id){b.debug.seed=seed;break}
        }
        b.closeSheet();b.toDock();b.cast(.6)
        const f=b.g.fish.find(f=>f.sp===id)
        await new Promise(r=>setTimeout(r,900))
        b.g.hazards=[]
        if(shot && b.g.sighting)b.g.hook.d=Math.max(1,b.g.sighting.depth-.4)
        else b.g.hook.d=f.d-.5
        await new Promise(r=>setTimeout(r,shot?900:250))
        return {id:f.sp,seen:!!b.g.observed}
      },[id,spot==='reef' && !i])
      assert.equal(result.id,id)
      await snap(spot+'-'+id)
      if(spot==='reef' && !i)assert(result.seen,'cleaner shrimp not seen')
      await p.evaluate(id=>{
        const b=__bb,f=b.g.fish.find(f=>f.sp===id)
        b.g.caught=[f];b.g.phase='done';b.showResults()
        const keep=document.querySelector('[data-c=keep]');if(!/room/i.test(keep.textContent))keep.click();b.results()
      },id)
      const state=await p.evaluate(([reward,spot])=>[!!__bb.save.decos[reward],__bb.save.journal.trips.cards[spot]],[reward,spot])
      assert.equal(state[0],i===fish.length-1,'reward after '+id)
      if(!i)assert(state[1],'postcard for '+spot)
      if(i===fish.length-1){await p.waitForTimeout(500);await snap(spot+'-reward')}
    }
  }
  await p.evaluate(()=>{
    const s=__bb.save
    s.tanks.galleon.deco[1]='riverboulder';s.tanks.galleon.deco[3]='coralarch';s.tank='galleon'
    s.tanks.galleon.fish=['trout','grayling','sturgeon','hawkfish','parrotfish'].map((sp,i)=>({uid:900+i,sp,size:1,pers:0,finish:0,rare:false}))
    __bb.store();__bb.reload();__bb.openTank('galleon')
  })
  await p.waitForTimeout(1500);await snap('tank')
  assert.equal(await p.evaluate(()=>__bb.save.tanks.galleon.fish.length+(__bb.save.decos.coralarch||0)),6)
  await p.evaluate(()=>{__bb.toDock();__bb.openGuide('kelp')})
  await p.click('.logbook summary')
  const log=await p.innerText('.logbook')
  assert.match(log,/12\/13 bonus fish/);assert.match(log,/Cleaner shrimp/)
  await snap('log')
  const wide=await p.evaluate(()=>document.documentElement.scrollWidth)
  assert(wide<=320,'overflow '+wide)
  assert.deepEqual(errors,[])
  console.log('PASS both side spots: goal, map, request, ten landings, rewards, tank, log and reload')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)})
