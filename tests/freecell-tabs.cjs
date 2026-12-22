const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {preview}=require('./freecell-touch.cjs')
const root=require('node:path').resolve(__dirname,'..')

async function check(browser){
  const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,serviceWorkers:'block'})
  const open=async()=> (await preview(context,root,'/play/freecell/?daily=0',390)).page
  const older=await open()
  const newer=await open()
  const playAce=async page=>{
    await page.locator('#fc-cascades .fc-tableau').nth(1).locator('.fc-card').last().tap()
    assert.equal(await page.innerText('#fc-moves'),'1')
  }
  const flush=page=>page.evaluate(()=>window.dispatchEvent(new Event('pagehide')))
  const read=()=>newer.evaluate(()=>window.SnackPackResume.latest('freecell'))
  await playAce(newer)
  await flush(newer)
  const first=await read()
  assert.equal(first.payload.moves,1)
  await playAce(older)
  await flush(older)
  assert.deepEqual(await read(),first)
  const prompt=await open()
  await prompt.waitForSelector('[data-resume]')
  await newer.click('#fc-restart')
  await flush(older)
  assert.equal(await read(),null)
  await prompt.click('[data-resume]')
  assert.equal(await prompt.innerText('#fc-moves'),'0')
  await context.close()
  console.log('FreeCell stale saves, clears and resume prompts passed')
}
chromium.launch().then(async browser=>{try{await check(browser)}finally{await browser.close()}})
