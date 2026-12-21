const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const url=require('node:url').pathToFileURL(__dirname+'/index.html').href
async function check(browser,width){
  const page=await browser.newPage({viewport:{width,height:760},hasTouch:true})
  const errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  page.setDefaultTimeout(3000)
  await page.addInitScript(()=>{
    let seed=57
    Math.random=()=> (seed=Math.imul(1664525,seed)+1013904223>>>0)/2**32
    const original=window.setTimeout.bind(window)
    window.setTimeout=(fn,delay,...args)=>original(fn,delay===520?35:delay,...args)
  })
  const tap=s=>page.locator(s).first().tap()
  const action=name=>page.getByRole('button',{name,exact:true}).tap()
  async function shot(name){
    assert(await page.evaluate(()=>document.body.scrollWidth<=innerWidth))
    if(width===320)await page.screenshot({path:'/tmp/web-'+name+'.png',fullPage:true})
  }
  await page.goto(url)
  await shot('eights')
  await tap('.hand button:enabled')
  assert.equal(await page.locator('.hand [aria-pressed="true"]').count(),1)
  assert.match(await page.innerText('#status'),/Choose the next suit for 8/)
  await action('Cancel')
  await tap('.hand button:enabled')
  await action('♣ Clubs')
  await tap('#new')
  await page.selectOption('select',{index:2})
  await action('Start')
  await page.waitForSelector('#score b:nth-child(4)')
  const hand=await page.innerText('.hand')
  await page.reload()
  assert.equal(await page.innerText('.hand'),hand)
  if(width===320){
    for(let i=0;i<300;i++){
      if(await page.getByText('Play again').count())break
      const move=page.locator('.hand :enabled,#actions button').first()
      if(await move.count())await move.tap()
      else await page.waitForTimeout(40)
    }
    await action('Play again')
  }
  await tap('[href="#five"]')
  const move=async sq=>{
    await tap('[aria-label="'+sq+', Empty"]')
    await action('Place at '+sq)
  }
  await move('H8')
  await page.waitForSelector('.light')
  await action('Undo')
  assert.equal(await page.locator('.dark,.light').count(),0)
  await tap('#new')
  await page.selectOption('select',{index:1})
  await action('Start')
  for(const sq of ['A1','A2','B1','B2','C1','C2','D1','D2','E1'])await move(sq)
  await shot('five')
  assert.equal(await page.locator('.win').count(),5)
  await action('Play again')
  await tap('[href="#bridges"]')
  await tap('.grid button')
  await tap('.near')
  await shot('bridges')
  await action('Undo')
  assert.equal(await page.locator('.track').count(),0)
  for(let i=0;i<20&&await page.getByText('Apply hint').count();i++)await action('Apply hint')
  await action('Next puzzle')
  await page.reload()
  assert.match(await page.innerText('#score'),/Puzzle 2 /)
  await page.evaluate(()=>localStorage.setItem('snackpack.private.v1.bridges','{"index":77}'))
  await page.reload()
  assert.match(await page.innerText('#score'),/Puzzle 1 /)
  assert.deepEqual(errors,[])
  await page.close()
  console.log(width,'passed')
}
;(async()=>{
  const browser=await chromium.launch()
  try{await Promise.all([320,390,1200].map(w=>check(browser,w)))}
  finally{await browser.close()}
})()
