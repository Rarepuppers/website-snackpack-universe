// Run against two local Expo web exports. Block all non-local requests.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const [, ,vol2,vol3]=process.argv
if(!vol2||!vol3)throw Error('Supply the Vol 2 and Vol 3 export directories')

async function verify(browser,slug){
  const root=path.resolve(slug==="star-battle"?vol2:vol3)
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
    await page.goto('http://localhost/game/'+slug)
    // Synthetic onboarding data in a fresh, offline browser context.
    await page.waitForTimeout(850); await tap('1990s')
    await tap('1995')
    for(const t of ['Continue','Confirm and continue'])if(await text(t).isVisible())await tap(t)
    await page.waitForTimeout(500)
    const moves=require('./moves.cjs')
    const p=packs[slug][0],star=slug==='star-battle'
    await tap(star?'Easy':slug==='tents'?'Park Camp':'Rectangle Garden')
    const cell=i=>page.getByLabel(new RegExp('^Row '+(1+Math.floor(i/p.n))+(star?' column ':', column ')+(1+i%p.n)+(star?',':':')))
    const undo=()=>page.getByLabel(star?'Undo last move':'Undo',{exact:true}).tap()
    if(star){
      await cell(0).tap()
      await cell(7).tap()
      await page.getByText(/Stars must not touch/).waitFor()
    }else if(slug==='tents'){
      await cell(5).tap()
      await page.getByText(/open spot/).waitFor()
      await cell(0).tap()
      await cell(1).tap()
      await page.getByText(/Tents cannot touch/).waitFor()
    }else{
      await cell(7).tap()
      await cell(8).tap()
      await page.getByText(/Need 4/).waitFor()
    }
    await page.waitForTimeout(550)
    await page.screenshot({path:'/tmp/app-'+slug+'.png'})
    await undo()
    if(slug!=='shikaku')await undo()
    for(const i of moves(slug,p))await cell(i).tap()
    await text('Solved!').waitFor()
    if(star){
      await tap('Next Puzzle')
      await text('Easy 2').waitFor()
    }else await page.getByText(slug==='tents'?/^Tents 0 /:/^Covered 0 /).waitFor()
    assert.deepEqual(errors,[])
    console.log(slug,'completed and restarted or advanced')
  }catch(error){console.error(slug,await page.locator('body').innerText());throw error}finally{await page.close()}
}
;(async()=>{
  const browser=await chromium.launch()
  try{
    const results=await Promise.allSettled(['star-battle','tents','shikaku'].filter(s=>!process.env.GAME||s===process.env.GAME).map(s=>verify(browser,s)))
    for(const r of results)if(r.status==='rejected'){ console.error(r.reason); process.exitCode=1 }
  }finally{await browser.close()}
})()
