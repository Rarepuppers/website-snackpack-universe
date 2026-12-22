// Run against two local Expo web exports. Block all non-local requests.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const [, ,vol2,vol3]=process.argv
if(!vol2||!vol3)throw Error('Supply the pilot-enabled Vol 2 and Vol 3 export directories')

async function verify(browser,slug){
  const root=path.resolve(slug==="crazy-eights"?vol2:vol3)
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
    // Shorten Crazy Eights CPU thinking pauses only in the offline test page.
    if(slug==="crazy-eights")await page.addInitScript(()=>{
      const timer=window.setTimeout.bind(window)
      window.setTimeout=(fn,ms,...args)=>timer(fn,ms===650?85:ms,...args)
    })
    await page.goto('http://localhost/game/'+slug)
    // Synthetic onboarding data in a fresh, offline browser context.
    await page.waitForTimeout(850); await tap('1990s')
    await tap('1995')
    for(const t of ['Continue','Confirm and continue'])if(await text(t).isVisible())await tap(t)
    await page.waitForTimeout(500)
    if(slug==='gomoku'){
      await tap('Pass & Play')
      for(const sq of ['A1','A2','B1','B2','C1','C2','D1','D2','E1']){
        await page.getByLabel(sq+', empty',{exact:true}).tap()
      }
      await text('Black wins!').waitFor()
      assert.equal(await page.locator('[aria-label*="winning line"]').count(),5)
      await page.waitForTimeout(450)
      await page.screenshot({path:'/tmp/gomoku.png'})
      await tap('Play Again')
      await page.getByLabel('A1, empty',{exact:true}).waitFor()
    }else if(slug==='hashi'){
      await tap('Small Islands')
      const ctx={}
      require('node:vm').runInNewContext(fs.readFileSync(path.join(__dirname,'rules.js'),'utf8'),ctx)
      const p=ctx.Islands[0],edges=ctx.Bridges.candidateEdges(p)
      const island=i=>page.getByLabel('Island at row '+(p.islands[i].r+1)+', column '+(p.islands[i].c+1)+',')
      for(const [i,{a,b}] of edges.entries()){
        if(!p.solution[i])continue
        await island(a).tap()
        if(i===0){
          await page.getByText(/more needed/).waitFor()
          await page.screenshot({path:'/tmp/hashi.png'})
        }
        for(let n=0;n<p.solution[i];n++)await island(b).tap()
        if(!await text('All islands connected.').isVisible())await island(a).tap()
      }
      await text('All islands connected.').waitFor()
      await text('Tap an island to see its neighbors.').waitFor()
    }else{
      await tap('New game')
      await tap('4 players')
      await page.reload()
      for(let seat=1;seat<=3;seat++)await text('CPU '+seat+' · 5').waitFor()
      await page.screenshot({path:'/tmp/app-'+slug+'.png'})
      for(let n=0;n<500&&!await text('Play again').isVisible();n++){
        const action=page.getByRole('button',{name:/^([A2-9JQK]|10)[♣♥♠♦]$|^Draw one$|^Pass$|^♣ Clubs$/,disabled:false}).first()
        if(await action.isVisible())await action.tap()
        else await page.waitForTimeout(65)
      }
      await tap('Play again')
      await text('First to empty their hand wins.').waitFor()
    }
    assert.deepEqual(errors,[])
    console.log(slug,'completed and restarted or advanced')
  }catch(error){console.error(slug,await page.locator('body').innerText());throw error}finally{await page.close()}
}
;(async()=>{
  const browser=await chromium.launch()
  try{
    const results=await Promise.allSettled(['gomoku','hashi','crazy-eights'].filter(s=>!process.env.GAME||s===process.env.GAME).map(s=>verify(browser,s)))
    for(const r of results)if(r.status==='rejected'){ console.error(r.reason); process.exitCode=1 }
  }finally{await browser.close()}
})()
