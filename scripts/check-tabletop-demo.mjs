import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import fs from 'node:fs'
import path from 'node:path'
const browser=await chromium.launch({args:process.platform==='darwin' ? ['--enable-gpu','--use-gl=angle','--use-angle=metal'] : ['--enable-unsafe-swiftshader']})
try {
  const page=await browser.newPage({viewport:{width:800,height:400}})
  page.setDefaultTimeout(30000)
  page.on('pageerror',error=>{console.error(error.message);process.exitCode=1})
  await page.route('**/*',route=>{
    const url=new URL(route.request().url())
    if(url.pathname==='/apps/tabletop-hole/')return route.fulfill({body:'Store page',contentType:'text/html'})
    const file=path.resolve('.'+url.pathname+(url.pathname.endsWith('/')?'index.html':''))
    if(!file.startsWith(process.cwd()+'/')||!fs.existsSync(file))return route.abort()
    return route.fulfill({path:file})
  })
  const game='https://demo.test/play/labs/tabletop-hole/'
  const tap=selector=>page.locator(selector).evaluate(b=>b.click())
  const home=()=>page.waitForSelector('#blitz')
  const options=['campaign=1','world=ridge','worlds=1','all=1','playtest=1','tune=1','daily=1','level=11']
  for(const query of [...options,options.join('&')]){
    await page.goto(game+'?'+query)
    await home()
    assert.equal(await page.locator('[data-world],#daily').count(),0)
    assert.equal(await page.locator('[data-level]:enabled').count(),1)
  }
  await tap('#blitz');await tap('#go')
  await page.evaluate(()=>{__th.game.time=1000})
  await page.waitForSelector('#again')
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.th_proto_v1).blitzTried),true)
  await tap('#again');await page.waitForURL('**/apps/tabletop-hole/')
  await page.goBack();await home()
  await page.evaluate(()=>{
    const records=Object.fromEntries(__th.TH.LEVELS.map(l=>[l.id,1]))
    localStorage.th_proto_v1=JSON.stringify({v:1,stars:records,zen:Object.fromEntries(Object.keys(records).map(id=>[id,true])),blitzBest:2345,christmas:{cleared:true}})
  })
  await page.reload();await home()
  for(const selector of ['#blitz','[data-zen="1"]','#christmas-zen','[data-route="cake-cart-v1"]','#eat-it-all']){
    await tap(selector)
    await page.waitForURL('**/apps/tabletop-hole/')
    await page.goBack();await home()
  }
  assert.equal(await page.locator('[data-zen]').filter({hasText:'Cleared'}).count(),12)
  assert.match(await page.innerText('#blitz'),/2345/)
  await tap('#skins')
  await tap('[data-skin="golden"]')
  await page.waitForURL('**/apps/tabletop-hole/')
  await page.goBack();await home()
  await tap('[data-zen="0"]')
  await page.waitForSelector('#go')
  await tap('#back')
  await tap('#tray');await page.waitForSelector('#go')
  await page.goto(game.replace('demo.test','localhost')+'?campaign=1&world=ridge&all=1')
  await home()
  assert.equal(await page.locator('[data-level]:enabled').count(),12)
  assert.equal(await page.locator('[data-world=ridge][aria-pressed=true]').count(),1)
  console.log('Demo query limits, trial, old records, store links, Back and local preview passed')
} finally {await browser.close()}
