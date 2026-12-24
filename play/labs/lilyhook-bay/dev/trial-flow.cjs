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
  await p.addInitScript(()=>{
    window.LilyhookNative=true
    window.posts=[]
    window.ReactNativeWebView={postMessage:m=>posts.push(JSON.parse(m))}
  })
  const start=async(data,owned=false,confirmed=true)=>{
    await p.goto('http://localhost/play/labs/lilyhook-bay/index.html?q=low')
    await p.waitForFunction(()=>window.LilyhookHost)
    await p.evaluate(({data,owned,confirmed})=>{
      LilyhookHost.start(data,owned,'QA',false)
      LilyhookHost.promotion(confirmed)
      __bb.save.settings.sound=false
    },{data,owned,confirmed})
  }
  const save=()=>p.evaluate(()=>posts.filter(m=>m.type==='save').at(-1)?.data)
  const stores=()=>p.evaluate(()=>posts.filter(m=>m.type==='store').length)
  const map=async w=>{
    await p.click('#btn-spot')
    await p.click('[data-w='+w+']')
  }
  const pick=async key=>{
    const btn=p.locator('[data-trial='+key+']')
    await btn.scrollIntoViewIfNeeded()
    assert.equal(await p.evaluate(()=>{const s=document.querySelector("#sheet");return s.scrollWidth<=s.clientWidth+1}),true)
    if(key==='reef')await snap('trip-chart')
    await btn.click()
    if(key==='reef')await snap('trip-intro')
    await p.click('#begin-trip')
    assert.equal((await save()).trip,key)
  }
  const settle=async(keep=false)=>{
    await p.evaluate(keep=>{
      const b=__bb
      if(!b.cast())throw Error('cast failed')
      const g=b.g
      g.phase='done';g.caught=keep?[g.fish.find(f=>f.home!=null)||g.fish[0]]:[]
      b.showResults()
    },keep)
    if(keep)await p.click('[data-c=keep]')
    await p.evaluate(()=>{const done=document.querySelector('#res-done');done.click();done.click()})
    return save()
  }
  await start({v:3,casts:2})
  await map('kelp')
  assert.equal(await p.locator('[data-trial]').count(),0)
  await start({v:3,casts:3,settings:{big:true}})
  await map('kelp')
  await p.click('[data-trial=reef]')
  await p.click('#sheet [data-close]')
  assert.equal(await p.evaluate(()=>__bb.save.trip),null)
  await pick('reef')
  await p.evaluate(()=>{__bb.cast();LilyhookHost.lifecycle(false)})
  const unfinished=await save()
  assert.deepEqual(unfinished.tripUses,{})
  await start(unfinished)
  assert.match(await p.innerText('#daily'),/3 casts left/)
  let data=await settle(true)
  assert.equal(data.tripUses.reef,1)
  assert.equal(data.tanks.bowl.fish.length,1)
  assert.equal(data.up.line,0)
  await map('kelp')
  await p.click('#travel')
  assert.equal(await stores(),1)
  assert.equal((await save()).trip,'reef')
  await p.click('[data-w=lily]')
  await p.click('#travel')
  assert.equal((await save()).trip,null)
  await map('kelp')
  await pick('reef')
  assert.match(await p.innerText('#daily'),/2 casts left/)
  await settle()
  data=await settle()
  assert.equal(data.water,'lily')
  assert.equal(data.spot,null)
  assert.equal(data.tripUses.reef,3)
  assert.equal(data.casts,6)
  assert.equal(data.tanks.bowl.fish.length,1)
  await p.waitForSelector('#invitation')
  await snap('trip-invite')
  assert.equal(await stores(),1)
  await p.click('#explore')
  assert.equal(await stores(),2)
  await map('kelp')
  assert.equal(await p.locator('[data-trial=reef]').count(),0)
  for(const [key,w] of [['kelp','kelp'],['river','lily'],['lantern','lantern'],['deep','deep']]){
    await p.click('[data-w='+w+']')
    await pick(key)
    await settle();await settle();data=await settle()
    assert.equal(data.water,'lily')
    assert.equal(data.tripUses[key],3)
    assert.equal(data.trip,null)
    await p.waitForTimeout(150)
    assert.equal(await p.isVisible('#invitation'),false)
    await p.click('#btn-spot')
  }
  assert.equal(data.casts,18)
  assert.equal(await stores(),2)
  await start({...unfinished,tripUses:{reef:2}},false,false)
  await settle()
  await p.waitForTimeout(350)
  assert.equal(await p.isVisible('#invitation'),false)
  await start({...unfinished,tripUses:{reef:2}})
  await settle()
  await p.waitForSelector('#invitation')
  await p.click('#stay')
  assert.equal(await stores(),0)
  // Offline trips keep their counters and full bowls never silently replace residents.
  const bowl=Array.from({length:5},(_,i)=>({sp:'koi',uid:i+1,rare:false,size:1,pers:0,finish:0}))
  await start({...unfinished,tripUses:{reef:2},tanks:{bowl:{fish:bowl,deco:[]}}})
  await p.context().setOffline(true)
  await p.evaluate(()=>{
    const b=__bb
    b.cast()
    b.g.phase='done'
    b.g.caught=[b.g.fish.find(f=>f.home!=null)]
    b.showResults()
  })
  // A full bowl offers Make room. Backing out must change nothing.
  assert.match(await p.innerText('[data-c=keep]'),/make room/i)
  await p.click('[data-c=keep]')
  assert.equal(await p.locator('[data-space]').count(),0)
  assert.equal(await p.locator('[data-out]').count(),5)
  await p.click('#room-back')
  await p.click('[data-c=release]')
  await p.click('#res-done')
  data=await save()
  assert.equal(data.tripUses.reef,3)
  assert.deepEqual(data.tanks.bowl.fish,bowl)
  assert(data.pearls>unfinished.pearls && Object.keys(data.guide).length)
  await p.waitForTimeout(400)
  assert.equal(await p.isVisible('#invitation'),false)
  await p.context().setOffline(false)
  await start(unfinished)
  await p.evaluate(()=>LilyhookHost.access(true))
  data=await settle()
  assert.equal(data.spot,'reef')
  assert.equal(data.trip,null)
  assert.deepEqual(data.tripUses,{})
  await p.evaluate(()=>LilyhookHost.access(false))
  assert.match(await p.innerText('#water-name'),/lily pond/i)
  assert.deepEqual(errors,[])
  console.log('PASS 15 uses, interrupted cast, double finish, Keep, offline full bowl, resume, invitation, ownership, route isolation')
 }finally{await browser.close()}
})()
