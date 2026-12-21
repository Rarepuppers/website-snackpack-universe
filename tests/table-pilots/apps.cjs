// Run against two local Expo web exports. Block all non-local requests.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const [, ,vol1,vol3]=process.argv
if(!vol1||!vol3)throw Error('Supply the Vol 1 and pilot-enabled Vol 3 export directories')

async function verify(browser,slug){
  const root=path.resolve(slug==='dots-and-boxes'?vol3:vol1)
  const page=await browser.newPage({viewport:{width:375,height:740},hasTouch:true,isMobile:true,serviceWorkers:'block'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.setDefaultTimeout(5000)
  await page.route('**/*',route=>{
    const url=new URL(route.request().url())
    if(url.origin!=='http://localhost')return route.abort()
    const file=path.join(root,url.pathname)
    if(!file.startsWith(root+path.sep))return route.abort()
    return route.fulfill({path:fs.existsSync(file)&&fs.statSync(file).isFile()?file:path.join(root,'index.html')})
  })
  const text=t=>page.getByText(t,{exact:true}).first()
  const tap=async t=>{await text(t).tap();await page.waitForTimeout(220)}
  try{
    // Shorten Gin’s CPU thinking pauses only in the offline test page.
    if(slug==="gin-rummy")await page.addInitScript(()=>{
      const timer=window.setTimeout.bind(window)
      window.setTimeout=(fn,ms,...args)=>timer(fn,ms===750||ms===800?85:ms,...args)
    })
    await page.goto('http://localhost/game/'+slug)
    // Synthetic onboarding data in a fresh, offline browser context.
    await page.waitForTimeout(850); await tap('1990s')
    await tap('1995')
    for(const t of ['Continue','Confirm and continue'])if(await text(t).isVisible())await tap(t)
    await page.waitForTimeout(500)
    if(slug==='dots-and-boxes'){
      await page.screenshot({path:'/tmp/app-'+slug+'.png'})
      const opening=page.getByLabel(/^Horizontal line/).first()
      await opening.press('Enter')
      await text('Your turn').waitFor()
      assert.equal(await page.locator('[aria-label*=" line, row"]').count(),22)
      await page.reload()
      await text('Your turn').waitFor()
      assert.equal(await page.locator('[aria-label*=" line, row"]').count(),22)
      await tap('New game')
      await tap('4×4 · Two players')
      const edges=page.locator('[aria-label*=" line, row"]')
      const first=await edges.first().boundingBox()
      await page.touchscreen.tap(first.x-15,first.y+first.height/2)
      await tap('Draw line')
      for(let i=39;i>0;i--){
        assert.equal(await edges.count(),i)
        const r=await edges.first().boundingBox()
        await page.touchscreen.tap(r.x+r.width/2,r.y+r.height/2)
        await page.waitForTimeout(150)
      }
      await tap('Play again')
      assert.equal(await edges.count(),40)
    }else{
      if(slug==='gin-rummy'){
        await tap('50')
        await tap('Standard')
        await page.getByLabel(/^Take .* from discard/).first().tap()
        await page.getByLabel(/drawn from discard, keep this turn/).waitFor()
      }
      if(slug==='mancala'){
        await tap('Casual')
        const first=page.getByLabel(/^Pit 1 with 4 stones/).first()
        await first.tap()
        await tap('Sow pit 1')
        // Reload before the CPU's first timer fires.
        await page.reload()
        await page.getByLabel('Resume last Mancala game').tap()
        await page.getByLabel(/^Pit 1 with 0 stones/).waitFor()
        await page.getByLabel(/repeat to sow/).first().waitFor()
        await page.reload()
        await page.getByLabel('Resume last Mancala game').waitFor()
        // The browser normally dismisses confirmation dialogs automatically.
        // First keep this synthetic save, then explicitly replace it.
        for(const replace of [false,true]){
          const dialog=page.waitForEvent('dialog').then(async prompt=>{
            const expected=prompt.type()==='confirm'&&prompt.message().includes('replace your saved game')
            if(replace&&expected)await prompt.accept()
            else await prompt.dismiss()
            assert.ok(expected)
          })
          await Promise.all([dialog,tap('Two players')])
          if(!replace)await page.getByLabel('Resume last Mancala game').waitFor()
        }
      }
      if(slug==='dominoes'){await tap('One hand');await tap('Casual')}
      await page.screenshot({path:'/tmp/app-'+slug+'.png'})
      const deadline=Date.now()+360000
      const again=text('Play Again')
      while(!await again.isVisible()){
        if(Date.now()>deadline)throw Error(slug+' timed out')
        const screen=await page.locator('body').innerText()
        if(slug==='mancala'){
          await page.getByLabel(/repeat to sow/).first().tap()
          await page.getByText(/^Sow pit/).first().tap()
        }else if(slug==='dominoes'){
          const choice=page.locator('[aria-label^="Play on the "], [aria-label="Draw a tile"], [aria-label="Pass"], [aria-label^="Tile "]:not([aria-disabled="true"]):not([aria-label*="not playable"])').first()
          if(await choice.isVisible()&&await choice.isEnabled())await choice.tap()
        }else{
          const discard=screen.match(/Discard (\S+) for \d+ deadwood/)
          const end=page.getByLabel(/by discarding/).first()
          const draw=page.getByLabel(/^Draw from stock/).first()
          if(await text('Next Round').isVisible())await tap('Next Round')
          else if(await end.isVisible())await end.tap()
          else if(discard)await page.locator('[aria-label^="'+discard[1]+',"]').first().tap()
          else if(await draw.isVisible()&&await draw.isEnabled())await draw.tap()
        }
        await page.waitForTimeout(slug==="gin-rummy"?90:200)
      }
      await page.waitForTimeout(600)
      if(await text('Not now').isVisible())await tap('Not now')
      await again.tap()
      await page.getByLabel(slug==='gin-rummy'?/^Draw from stock/:slug==='dominoes'?/^Tile /:/repeat to sow/).first().waitFor()
    }
    assert.deepEqual(errors,[])
    console.log(slug,'completed and replayed')
  }catch(error){console.error(slug,await page.locator('body').innerText());throw error}finally{await page.close()}
}
;(async()=>{
  const browser=await chromium.launch()
  try{
    const results=await Promise.allSettled(['dominoes','mancala','dots-and-boxes','gin-rummy'].filter(s=>!process.env.GAME||s===process.env.GAME).map(s=>verify(browser,s)))
    for(const r of results)if(r.status==='rejected'){ console.error(r.reason); process.exitCode=1 }
  }finally{await browser.close()}
})()
