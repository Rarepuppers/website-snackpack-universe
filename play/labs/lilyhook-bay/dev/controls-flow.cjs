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
      '\nObject.assign(window.__bb,{showResults})'})
    return r.fulfill({path:file})
  })
  const snap=async name=>{
    if(process.env.SHOTS)await p.screenshot({path:path.join(process.env.SHOTS,name+'.png')})
  }
  p.setDefaultTimeout(15000)
  await p.goto('http://localhost/play/labs/lilyhook-bay/index.html?fresh&full&q=low')
  await p.waitForFunction(()=>window.__bb?.R)
  const issues=[]
  const check=async(name,shot=false)=>{
    await p.waitForTimeout(130)
    const problems=await p.evaluate(()=>{
      const s=document.querySelector('#sheet')
      const scope=document.querySelector('#veil').hidden?document:s
      const errors=[]
      if(scope===s && s.scrollWidth>s.clientWidth+1)errors.push('sheet scroll '+(s.scrollWidth-s.clientWidth),...[...s.querySelectorAll('*')].filter(x=>x.getBoundingClientRect().right>innerWidth+1).slice(0,5).map(x=>[x.className,x.tagName,x.innerText.slice(0,32)]))
      for(const el of scope.querySelectorAll('button')){
        const b=el.getBoundingClientRect()
        if(!b.width || el.closest('.shelf,.places-row'))continue
        const id=el.id||el.innerText.slice(0,18)
        if(el.id==='save-edit'&&b.bottom>innerHeight+1)errors.push('tray clipped')
        if((b.x< -1 || b.right>innerWidth+1)&&!document.body.classList.contains('turned'))errors.push('edge '+id)
        if(el.scrollWidth>el.clientWidth+2)errors.push('text '+id)
        if(!el.matches('.daily,.linkish,.specimen,#pearls:disabled')&&parseFloat(getComputedStyle(el).borderTopWidth)<1.5)errors.push('rim '+id)
      }
      const nav=document.querySelector('#tank-nav').getBoundingClientRect()
      const actions=document.querySelector('.tank-actions').getBoundingClientRect()
      if(scope===document&&nav.width&&actions.width&&nav.left<actions.right&&nav.right>actions.left&&nav.bottom>actions.top&&nav.top<actions.bottom)errors.push('tank controls overlap')
      return errors
    })
    if(problems.length)issues.push([name,problems])
    if(shot)await snap(name)
  }
  // Pressing should sink the face without moving the hit box.
  await p.emulateMedia({reducedMotion:'reduce'})
  const settings=p.locator('#btn-settings')
  const normal=await settings.boundingBox()
  const shadow=()=>settings.evaluate(el=>getComputedStyle(el).boxShadow)
  const raised=await shadow()
  await p.mouse.move(normal.x+10,normal.y+10)
  await p.mouse.down()
  assert.notEqual(await shadow(),raised)
  assert.deepEqual(await settings.boundingBox(),normal)
  await p.mouse.up()
  await p.keyboard.press('Tab')
  assert(await p.evaluate(()=>document.activeElement.matches('button:focus-visible')))
  await p.keyboard.press('Escape')
  assert.equal(await p.evaluate(()=>document.activeElement.id),'btn-settings')
  assert.equal(await settings.evaluate(el=>getComputedStyle(el).transitionDuration),'0s')
  await p.emulateMedia({reducedMotion:'no-preference'})
  for(const [width,height,big] of [[320,568,false],[320,568,true],[390,844,false],[768,1024,false],[568,320,false]]){
    const size=width+(big?'big':'')
    await p.setViewportSize({width,height})
    await p.evaluate(big=>{
      const b=__bb,s=b.save
      s.done.lily=true;s.day.gift=true;s.pearls=12345;s.casts=20;s.settings.sound=false;s.settings.big=big
      document.body.classList.toggle('big',big)
      for(const w of LilyhookBay.WATERS)for(const sp of w.species)s.guide[sp]={n:1,best:1}
      s.tanks.panorama.fish=[{uid:1,sp:'koi',finish:3,pers:0,size:1}]
      s.tank='bowl';b.toDock()
    },big)
    await check('dock'+size,true)
    for(const fn of ['openSettings','openSpot','openGear','openOrders','openGuide']){
      await p.evaluate(fn=>__bb[fn](),fn)
      await check(fn+size,width===390||width===320)
      if(fn==='openGear'){
        await p.click('[data-tab=bait]')
        await p.click('#scatter')
        await check('bait'+size,width===390)
      }
      await p.evaluate(()=>__bb.closeSheet())
    }
    await p.evaluate(()=>{
      const b=__bb;b.cast(.65);const g=b.g;g.phase='done';g.caught=[{...g.fish[0],sp:'koi'}];b.showResults()
    })
    await check('results'+size,true)
    await p.click('#res-done')
    await p.evaluate(()=>__bb.openTank('panorama'))
    await check('tank'+size,true)
    for(const fn of ['openTanks','openTankFish','openPhoto']){
      await p.evaluate(fn=>__bb[fn](),fn)
      await check(fn+size,width===320)
      await p.evaluate(()=>__bb.closeSheet())
    }
    await p.click('#tank-decorate')
    await check('decorate'+size,true)
    await p.click('[data-tab=room]')
    await check('shop'+size,width===390)
    await p.click('#cancel-edit')
    if(height>width){
      await p.click('#pan-turn')
      await check('turned'+size,width===320)
      await p.click('#pan-turn')
    }
    await p.click('#tank-back')
  }
  assert.deepEqual(errors,[])
  if(issues.length)throw Error(JSON.stringify(issues))
  console.log('PASS menus, results, tank, rotation and shop on phone, large text, landscape and tablet')
 }finally{await browser.close()}
})()
