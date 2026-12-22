const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const moves=require('./moves.cjs')
const url=require('node:url').pathToFileURL(__dirname+'/index.html').href
async function verify(browser,width){
  const page=await browser.newPage({viewport:{width,height:740},hasTouch:true})
  const errors=[]
  page.on('requestfailed',r=>errors.push(r.url()))
  page.on('pageerror',e=>errors.push(e.message))
  page.setDefaultTimeout(3500)
  const cell=i=>page.locator('[data-cell="'+i+'"]')
  const action=name=>page.getByRole('button',{name,exact:true}).tap()
  const status=()=>page.innerText('#status')
  for(const [slug,bank] of Object.entries(packs)){
    await page.goto(url+'#'+slug)
    await page.locator('nav [aria-current][href="#'+slug+'"]').waitFor()
    const plan=moves(slug,bank[0])
    await cell(plan[0]).tap()
    const first=await cell(plan[0]).getAttribute("aria-label")
    await action('Puzzles')
    await page.locator('#picker button').nth(1).tap()
    await action('Puzzles')
    await page.locator('#picker button').first().tap()
    await page.reload()
    assert.equal(await cell(plan[0]).getAttribute("aria-label"),first)
    await action('Undo')
    if(slug==='tents'){
      await cell(5).tap()
      assert(await page.locator('.option').count()>0)
    }
    if(slug==='shikaku'){
      await cell(7).tap()
      await cell(8).tap()
      assert.match(await status(),/Need 4/)
      await action('Clear')
    }
    for(const i of plan.slice(0,3))await cell(i).tap()
    if(slug==='akari'||slug==='binairo'){
      const before=await page.innerText('#score span')
      await action(slug==='binairo'?'Hint':'Reveal')
      await action('Undo')
      assert.equal(await page.innerText('#score span'),before)
    }
    if(width===320)await page.screenshot({path:'/tmp/logic-'+slug+'.png',fullPage:true})
    assert(await page.evaluate(()=>document.body.scrollWidth<=innerWidth))
    await action('Reset')
    await action('Undo')
    for(const i of plan.slice(3))await cell(i).tap()
    assert.match(await status(),/Solved!/)
    await action('Replay')
    for(const i of plan)await cell(i).tap()
    await action('Next puzzle')
    assert.match(await page.innerText('#score b'),/Puzzle 2 /)
    if(width===390){
      for(const p of bank.slice(1)){
        await page.evaluate(seq=>{
          for(const i of seq)document.querySelector('[data-cell="'+i+'"]').click()
        },moves(slug,p))
        assert.match(await status(),/Solved!/,p.id)
        if(p!==bank.at(-1))await page.getByText('Next puzzle').click()
      }
      await action('All puzzles ✓')
      assert.equal(await page.locator('#picker .done').count(),24)
      await action('Close')
    }
    await page.evaluate(({slug,id})=>localStorage.setItem('snackpack.logic.v1.'+slug+'.'+id,'{"board":[-1]}'),{slug,id:bank[width===390?23:1].id})
    await page.reload()
    if(!["binairo","akari"].includes(slug))assert.match(await page.innerText("#score span"),/^0 /)
    assert.equal(await page.locator("#field .bulb,#field .circle:not(.fixed),#field .diamond:not(.fixed)").count(),0)
    console.log(width,slug,'passed')
  }
  assert.deepEqual(errors,[])
  await page.close()
}
;(async()=>{
  const browser=await chromium.launch()
  try{await Promise.all([320,390,1200].map(w=>verify(browser,w)))}
  finally{await browser.close()}
})()
