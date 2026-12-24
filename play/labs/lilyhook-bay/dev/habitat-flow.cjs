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
  await p.evaluate(()=>__bb.openSpot('lily'))
  assert.equal(await p.locator('[data-trip=inlet]').count(),0)
  for(const [w,k] of [['lily','river'],['kelp','reef']]){
    await p.click('[data-w='+w+']')
    const button=p.locator('[data-trip='+k+']')
    assert.match(await button.innerText(),/Full Game/i)
    await button.click()
    assert.match(await p.innerText('#sheet h2'),/Full Game/i)
    await p.click('#sheet [data-close]')
    await button.waitFor()
    assert.equal(await p.evaluate(()=>__bb.save.spot),null)
  }
  await p.evaluate(()=>{
    const b=__bb
    b.closeSheet();b.save.casts=20
    for(const id of LilyhookBay.WATER_BY_ID.lily.species.slice(0,5))b.save.guide[id]={n:1,best:0}
    b.openSpot('lily')
  })
  await p.locator('[data-trip=inlet]').scrollIntoViewIfNeeded()
  await snap('inlet')
  await p.click('[data-trip=inlet]')
  await p.waitForTimeout(750)
  assert.match(await p.innerText('#water-name'),/reed inlet/i)
  await p.evaluate(()=>{
    const b=__bb
    b.save.settings.sound=false;b.cast(.6)
    const f=b.g.fish.find(f=>f.home!=null)
    if(!f)throw Error('inlet resident missing')
    b.g.caught=[f];b.g.phase='done';b.showResults()
    document.querySelector('[data-c=keep]').click()
    b.results();b.reload()
  })
  await p.waitForTimeout(1100)
  await snap('inlet-bowl')
  await p.evaluate(()=>{__bb.toDock();__bb.openGuide("lily")})
  await p.click('.bonus[data-fish]')
  await snap('inlet-book')
  await p.goto('http://localhost/play/labs/lilyhook-bay/index.html?fresh&full&q=low')
  await p.waitForFunction(()=>window.__bb?.R)
  for(const [key,place] of [['reef','kelp'],['river','lily']]){
    await p.evaluate(w=>__bb.openSpot(w),place)
    await p.click('[data-trip='+key+']')
    assert.equal(await p.evaluate(()=>__bb.save.spot),key)
    if(process.env.SHOTS){
      await p.waitForTimeout(900)
      await snap(key+"-dock")
      if(key==="reef"){
        await p.evaluate(()=>{
          const b=__bb,B=LilyhookBay,g=b.benchmark("kelp",8,"newt")
          for(let seed=1;seed<=500;seed++){
            const test=B.createCast({seed,water:"kelp",spot:"reef",casts:20,upgrades:{line:1,hook:0,lantern:0}})
            if(test.tactic?.kind!=="cave")continue
            for(let i=0;i<600&&test.phase==="drop"&&!(test.tactic.mask>=.99);i++)B.step(test,{x:0})
            if(test.tactic.mask>=.99){
              Object.assign(g,test,{sighting:null})
              b.panBenchmark(test.hook.d);b.R.setCast(g);return
            }
          }
          throw Error("No cave")
        })
        await p.waitForTimeout(500)
        await snap("cave")
      }
      for(const depth of [7,25,50]){
        await p.evaluate(({place,depth})=>{
          const b=__bb,g=b.benchmark(place,depth,"newt")
          g.sighting=null
          if(place==="lily" && depth===25){
            g.hazards=[0,1,2,3].map((profile,i)=>({kind:"log",profile,x:(i%2?1:-1)*1.7,d:depth-5+i*3,w:2+i*.54,h:.5}))
            b.R.setCast(g)
          }
        },{place,depth})
        await p.waitForTimeout(480)
        await snap(key+"-"+depth)
        await p.evaluate(()=>__bb.toDock())
      }
    }
    assert.equal(await p.evaluate(()=>{__bb.cast();return __bb.g.bank.id}),await p.evaluate(()=>__bb.g.fish.find(f=>f.home!=null).sp))
    await p.waitForFunction(()=>__bb.mode==='fishing')
    await p.waitForTimeout(250)
    await snap(key)
    await p.evaluate(()=>__bb.toDock())
  }
  await p.waitForFunction(()=>!document.querySelector('#toast').classList.contains('show'))
  for(const kind of ['hammerhead','pup']){
    await p.evaluate(k=>{__bb.setWater('kelp');__bb.benchmark('kelp',14,k).t=2.8},kind)
    await p.waitForTimeout(650)
    await snap(kind)
    await p.evaluate(()=>__bb.toDock())
  }
  for(const kind of ['grass','sand']){
    await p.evaluate(k=>{
      const b=__bb
      b.setWater("lily")
      const g=b.benchmark('lily',14,'newt')
      g.sighting=null
      const f=g.fish.find(x=>x.sp===(k==='grass'?'perch':'loach'))
      if(!f)throw Error('missing example')
      f.x=2.7;f.d=14;f.dir=-1;f.len=1.12
      g.tactic={id:f.id,kind:k,x:f.x,d:f.d,side:1,mask:1,len:f.len}
      b.panBenchmark(16)
    },kind)
    await p.waitForTimeout(650)
    await snap(kind)
    await p.evaluate(()=>__bb.toDock())
  }
  await p.setViewportSize({width:948,height:950})
  const totals=await p.evaluate(async()=>{
    const b=__bb,B=LilyhookBay
    const images=new Set()
    const grid=document.createElement('div')
    grid.style='position:fixed;inset:0;z-index:100000;background:#fff5df;color:#154e54;display:grid;grid-template-columns:174px repeat(6,1fr);align-items:center;padding:16px;font-weight:800;font-size:15px;text-align:center'
    for(const title of ['Lilyhook Bay',...B.FINISHES]){
      const label=document.createElement('strong');label.textContent=title;grid.append(label)
    }
    for(const spot of Object.values(B.SPOTS))for(const id of spot.fish){
      const label=document.createElement('div');label.textContent=B.BY_ID[id].name;grid.append(label)
      for(let i=0;i<6;i++){
        const img=new Image();img.width=120;img.src=b.R.thumb(id,i)
        images.add(img.src);grid.append(img);await img.decode()
      }
    }
    document.body.append(grid);return images.size
  })
  assert.equal(totals,72)
  await snap('species')
  assert.deepEqual(errors,[])
  console.log('PASS inlet unlock, kept bonus, Book, aquarium, reef, river, sharks and 72 distinct portraits')
 }finally{await browser.close()}
})()
