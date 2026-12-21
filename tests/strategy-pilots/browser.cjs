const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const url=require('node:url').pathToFileURL(__dirname+'/index.html').href
async function check(browser,width){
  const page=await browser.newPage({viewport:{width,height:780},hasTouch:true})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('requestfailed',r=>errors.push(r.url()))
  page.setDefaultTimeout(4000)
  await page.goto(url)
  const tap=i=>page.locator('[data-point="'+i+'"]').tap()
  const action=name=>page.getByRole('button',{name,exact:true}).tap()
  await tap(0)
  await page.locator('#mill .black').waitFor()
  await action('Undo')
  assert.equal(await page.locator('.open').count(),24)
  await action('New')
  await page.selectOption('select','local')
  await action('Start')
  for(const i of [0,8,1,9,2])await tap(i)
  await page.reload()
  assert.equal(await page.locator('.capture').count(),2)
  await page.screenshot({path:'/tmp/morris-'+width+'.png',fullPage:true})
  assert(await page.evaluate(()=>document.body.scrollWidth<=innerWidth))
  await tap(8)
  await action('Undo')
  assert.equal(await page.locator('.open').count(),20)
  // Dispatch legal moves through the UI until a win or a threefold repetition.
  await page.evaluate(()=>{
    for(let i=0;i<600&&document.querySelector('#again').hidden;i++){
      const pick=document.querySelector('.open:enabled,.capture')||document.querySelector('.move')
      if(!pick)throw Error('No legal action')
      pick.click()
    }
  })
  await action('Play again')
  assert.equal(await page.locator('.open').count(),24)
  await page.evaluate(()=>localStorage.setItem('snackpack.morris.v1',JSON.stringify({mode:'local',log:[{to:3},{to:3}]})))
  await page.reload()
  assert.equal(await page.locator('.open').count(),24)
  assert.deepEqual(errors,[])
  console.log(width,'Morris passed')
  await page.close()
}
;(async()=>{
  const browser=await chromium.launch()
  try{await Promise.all([320,390,1200].map(w=>check(browser,w)))}
  finally{await browser.close()}
})()
