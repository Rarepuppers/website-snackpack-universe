const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict')
const site=path.resolve(__dirname,'../../../..')
const {chromium}=require((process.env.PLAYWRIGHT_HOME||site)+'/node_modules/playwright')

;(async()=>{
 const browser=await chromium.launch({args:['--use-angle=metal','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']})
 try{
  const p=await browser.newPage({viewport:{width:320,height:568,hasTouch:true}})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error'||m.text().includes('Lily Pond fallback'))errors.push(m.text().slice(0,250))})
  await p.route('**/*',r=>{
    const file=path.resolve(site,'.'+new URL(r.request().url()).pathname)
    if(file===path.join(site,'cloudflareinsights.js'))return r.fulfill({contentType:'text/javascript',body:''})
    if(!file.startsWith(site+'/')||!fs.existsSync(file))return r.abort()
    if(file.endsWith('/app.js'))return r.fulfill({contentType:'text/javascript',body:fs.readFileSync(file,'utf8')+
      '\nObject.assign(window.__bb,{showResults,prepareSchool,reload(){save=loadWebSave();openTank("bowl")}})'})
    return r.fulfill({path:file})
  })
  const snap=async name=>{
    if(process.env.SHOTS)await p.screenshot({path:path.join(process.env.SHOTS,name+'.png')})
  }
  p.setDefaultTimeout(15000)
  await p.goto('http://localhost/play/labs/lilyhook-bay/index.html?fresh&q=low')
  await p.waitForFunction(()=>window.__bb?.R)
  const click=sel=>p.locator(sel).first().click()
  const touch=await p.context().newCDPSession(p)
  async function swipe(dx,dy=0){
    const pos=await p.locator('#sheet').boundingBox()
    const send=(type,x,y)=>touch.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]})
    await send('touchStart',48,pos.y+13)
    for(let i=1;i<=4;i++)await send('touchMove',48+dx*i/4,pos.y+13+dy*i/4)
    await send('touchEnd')
    await p.waitForTimeout(360)
  }
  await click('#btn-settings')
  const checkWidth=async()=>assert(await p.locator('#sheet').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'sheet must not scroll sideways')
  await checkWidth()
  await click('[data-t=big]')
  await checkWidth()
  await click('#prefs')
  await checkWidth()
  await swipe(115)
  await click('[data-t=big]')
  await click('#set-store')
  await swipe(115)
  assert.equal(await p.innerText('#sheet h2'),'Full Game')
  await click('#sheet [data-close]')
  await click('#prefs')
  await swipe(44)
  assert.equal(await p.innerText('#sheet h2'),'Preferences')
  await swipe(115)
  await p.waitForSelector('#prefs')
  assert.equal(await p.evaluate(()=>document.activeElement.id),'prefs')
  await swipe(120)
  assert(await p.isHidden('#sheet'))
  await click('#btn-gear')
  await swipe(25,90)
  assert(await p.isVisible('#sheet'))
  await swipe(120)
  assert(await p.isHidden('#sheet'))
  await p.evaluate(()=>{
    const b=__bb
    b.debug.seed=12;b.save.settings.sound=false;b.cast(.4)
  })
  await p.waitForFunction(()=>__bb.mode==='fishing')
  await p.waitForFunction(()=>document.querySelector('#drag-hint').textContent.includes('catch more'))
  await snap('reel')
  await p.waitForSelector('#res-done')
  await swipe(130)
  assert.equal(await p.evaluate(()=>__bb.mode),'results')
  await click('#res-done')
  await p.evaluate(()=>{
    const b=__bb,s=b.save
    s.settings.tips=false;s.casts=8;s.journal.trips={wait:11}
    s.daily.last=LilyhookBay.dailySpot(new Date().toISOString().slice(0,10)).day
    b.cast(.8);b.g.phase="done";b.g.sighting=null;b.showResults();b.results()
  })
  await p.waitForSelector('#listen')
  await snap('guest')
  await click('#listen')
  await click('#accept-task')
  await click('#btn-orders')
  await snap('orders')
  assert.match(await p.innerText('#sheet'),/Two in tow/)
  await swipe(115)
  assert(await p.isHidden('#sheet'))
  await p.evaluate(()=>{
    const b=__bb,s=b.save
    s.up.line=1;b.cast(.8)
    if(!b.g.run?.chase)throw Error('missing chase')
    const pair=b.g.fish.filter(f=>f.runner)
    b.g.caught=pair; b.g.phase='done';b.showResults()
    for(const i of [0,1])document.querySelector('[data-c=keep][data-i="'+i+'"]').click()
    b.results()
    if(!s.journal.trips.cards.lily)throw Error('missing postcard')
    b.reload()
  })
  await p.waitForTimeout(1500)
  await snap('bass-room')
  await p.evaluate(()=>{__bb.toDock();__bb.openGuide("lily")})
  await click('[data-fish=bass]')
  await snap('bass-book')
  await swipe(115)
  await p.waitForSelector('[data-fish=bass]')
  assert.match(await p.innerText('#sheet'),/Lily Pond Guide/)
  await swipe(115)
  await click('#btn-orders')
  await click('.orderbox summary')
  assert.match(await p.innerText('#sheet'),/Maple saved/)
  await snap('postcard')
  await swipe(115)
  await p.evaluate(()=>{
    const b=__bb
    b.debug.seed=12;b.save.cleanup.wait=3;b.cast(.8)
    b.g.phase='reel';b.g.hook.d=16
    // Isolate this crossing for inspection. Normal hazard timing has a rules test.
    b.g.hazards.length=0
  })
  await p.waitForFunction(()=>__bb.g?.run?.started && __bb.g.t>.94)
  await snap('chase')
  await p.waitForSelector('#res-done')
  await click('#res-done')
  await p.evaluate(()=>{
    const b=__bb,B=LilyhookBay
    b.setFull(true);b.setWater('deep')
    for(let seed=1;seed<500;seed++){
      if(B.createCast({seed,water:'deep',casts:8,upgrades:b.save.up}).run?.kind==='eel'){
        b.debug.seed=seed;break
      }
    }
    b.cast(.8);b.g.phase='reel';b.g.hook.d=b.g.limit
  })
  await p.waitForFunction(()=>__bb.g?.run?.kind==='eel' && __bb.g.run.started && __bb.g.t-__bb.g.run.at>1)
  await snap('eel')
  await p.waitForSelector('#res-done')
  await click('#res-done')
  await p.evaluate(()=>{
    const b=__bb
    b.setWater('kelp')
    b.cast(.5)
    const z=b.g.hazards.find(h=>h.kind==='puffer')
    z.x=b.g.hook.x;z.d=b.g.hook.d;z.speed=0
  })
  await p.waitForFunction(()=>__bb.g?.events.some(e=>e.type==='puffer'))
  await snap('puff')
  await p.evaluate(()=>{
    const b=__bb
    const z=b.g.hazards.find(h=>h.kind==='puffer')
    z.x=b.g.hook.x+2.1
    b.g.fish.forEach(f=>f.ready=Infinity)
  })
  await p.waitForFunction(()=>__bb.g?.calmPass)
  await p.waitForSelector('#res-done')
  await click('#res-done')
  assert(await p.evaluate(()=>!!__bb.save.journal.trips.puffer))
  assert.deepEqual(errors,[])
  console.log("PASS compact touch, first reel, protected results, Maple invitation and postcard, kept bass, Book and tank")
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
