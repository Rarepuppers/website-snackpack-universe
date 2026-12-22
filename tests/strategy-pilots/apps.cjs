// Run against three local Expo web exports. Block all non-local requests.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const [, ,vol1,vol2,vol3]=process.argv
if(!vol1||!vol2||!vol3)throw Error('Supply the Vol 1, Vol 2 and Vol 3 export directories')

async function verify(browser,slug){
  const root=path.resolve(slug==="morris"?vol1:slug==="binairo"?vol2:vol3)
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
    if(slug==="morris")await page.addInitScript(()=>{const timer=window.setTimeout.bind(window);window.setTimeout=(fn,ms,...args)=>timer(fn,ms===600?90:ms,...args)})
    await page.goto('http://localhost/game/'+slug)
    // Synthetic onboarding data in a fresh, offline browser context.
    await page.waitForTimeout(850); await tap('1990s')
    await tap('1995')
    for(const t of ['Continue','Confirm and continue'])if(await text(t).isVisible())await tap(t)
    await page.waitForTimeout(500)
    const shot=async()=>{await page.waitForTimeout(560);await page.screenshot({path:'/tmp/app-'+slug+'.png'})}
    if(slug==='morris'){
      await tap('Casual')
      const action=page.locator('[aria-label*="can remove"],[aria-label*="can place here"],[aria-label*="can slide here"],[aria-label*="can fly here"]')
      const movable=page.locator('[aria-label*="your piece, movable"]')
      for(let k=0;k<600&&!await text('Play Again').isVisible();k++){
        const targets=await action.count()?action:movable
        if(await targets.count())await targets.first().tap()
        else await page.waitForTimeout(55)
        if(k===14)await shot()
      }
      await page.waitForTimeout(900)
      if(await text('Not now').isVisible())await tap('Not now')
      await tap('Play Again')
      await action.first().waitFor()
    }else if(slug==='binairo'){
      await tap('Easy')
      for(let i=0;i<38&&!await text('Solved!').isVisible();i++){
        // Wait for the previous fill to render before sending another tap.
        const counter=page.getByText(/^\d+\/36 filled$/)
        const before=await counter.innerText()
        if(before==='36/36 filled')break
        await page.getByLabel('Use hint',{exact:true}).tap()
        await text(before).waitFor({state:'hidden'})
        if(i===5)await shot()
      }
      await text('Solved!').waitFor()
      await page.waitForTimeout(1300)
      if(await text('Keep playing').isVisible())await tap('Keep playing')
      await tap('New Puzzle')
      await page.getByLabel('Use hint',{exact:true}).waitFor()
    }else{
      require('../logic-pilots/rules.js')
      await tap('Lantern Alleys')
      const p=packs.akari[0]
      let n=0
      for(const i of akari.solveAkari(p)){
        await page.getByLabel(new RegExp('^Row '+(1+Math.floor(i/p.n))+', column '+(1+i%p.n)+':')).tap()
        if(++n===2)await shot()
      }
      await page.getByText(/^Solved ·/).waitFor()
      await page.waitForTimeout(900)
      if(await text('Keep playing').isVisible())await tap('Keep playing')
      await tap('Next puzzle')
      await page.getByText(/^Lit 0 /).waitFor()
    }
    assert.deepEqual(errors,[])
    console.log(slug,'completed and restarted or advanced')
  }catch(error){console.error(slug,await page.locator('body').innerText());throw error}finally{await page.close()}
}
;(async()=>{
  const browser=await chromium.launch()
  try{
    const results=await Promise.allSettled(['morris','binairo','akari'].filter(s=>!process.env.GAME||s===process.env.GAME).map(s=>verify(browser,s)))
    for(const r of results)if(r.status==='rejected'){ console.error(r.reason); process.exitCode=1 }
  }finally{await browser.close()}
})()
