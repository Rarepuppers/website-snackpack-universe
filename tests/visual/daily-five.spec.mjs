import {test,expect} from '@playwright/test'

const games=['train-tracks','domino-pairs','word-squares','honeycomb','word-groups']
for(const id of games)test(id+' daily play, save and share',{tag:'@game-'+id},async({page})=>{
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.setViewportSize({width:360,height:800})
  await page.goto('/play/'+id+'/')
  await expect(page.locator('#score')).not.toBeEmpty()
  const key='sp.puzzle.v1.'+id+'.daily'
  const saved=()=>page.evaluate(k=>JSON.parse(localStorage[k]),key)
  const recorded=()=>page.evaluate(id=>JSON.parse(localStorage.sp_daily_done||'{}').games?.[id],id)
  const {number}=await saved()
  const puzzle=await page.evaluate(async({number,id})=>{
    const {edition}=await import('/play/puzzle-kit/engine.js')
    return edition(id,(await import('/play/puzzle-kit/'+id+'.js')).default,number)
  },{number,id})
  await page.click('#hint')
  const progress=await saved()
  expect(progress.hints).toBe(1)
  await page.reload()
  await expect(page.locator('#score')).not.toBeEmpty()
  expect((await saved()).elapsed).toBeGreaterThanOrEqual(progress.elapsed)
  expect(await saved()).toEqual({...progress,elapsed:expect.any(Number)})
  await page.click('#practice')
  await page.click('#hint')
  await page.click('#undo')
  expect(await recorded()).toBeFalsy()
  await page.click('#daily')
  expect((await saved()).elapsed).toBeGreaterThanOrEqual(progress.elapsed)
  expect(await saved()).toEqual({...progress,elapsed:expect.any(Number)})
  await page.click('#reset')
  const tile=i=>page.locator('#board button').nth(i)
  if(id==='train-tracks'){
    const centers=await page.locator('.track').evaluateAll(nodes=>nodes.map(n=>{
      const r=n.getBoundingClientRect()
      return [r.x+r.width/2,r.y+r.height/2]
    }))
    await page.mouse.move(...centers[puzzle.path[0]])
    await page.mouse.down()
    for(const i of puzzle.path.slice(1,4))await page.mouse.move(...centers[i],{steps:4})
    await page.mouse.up()
    expect((await saved()).state.route).toEqual(puzzle.path.slice(0,4))
    for(const i of puzzle.path.slice(4))await tile(i).click()
  }else if(id==='domino-pairs'){
    for(const [a,b] of puzzle.solution){
      await tile(a).click()
      await tile(b).click()
    }
  }else if(id==='word-squares'){
    for(let i=0;i<16;i++){
      const cells=(await saved()).state.cells
      if(cells[i]===puzzle.answer[i])continue
      await tile(i).click()
      await tile(cells.indexOf(puzzle.answer[i],i+1)).click()
    }
  }else if(id==='word-groups'){
    await page.getByText('Shuffle',{exact:true}).click()
    for(const group of puzzle.groups){
      for(const word of group.set)await page.locator('.rack').getByText(word,{exact:true}).click()
      await page.getByText('Check group',{exact:true}).click()
    }
  }else{
    await page.locator('#message').click()
    for(const word of [puzzle.root,...puzzle.hints.slice(0,5)]){
      await page.keyboard.type(word)
      await page.keyboard.press('Enter')
    }
    await expect(page.locator('.basket')).toContainText('🐝')
  }
  await expect(page.locator('.sp-share-btn')).toBeVisible()
  expect(await recorded()).toBeTruthy()
  await page.reload()
  await expect(page.locator('#result')).toBeVisible()
  for(const width of [320,390,820,1280]){
    await page.setViewportSize({width,height:860})
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  }
  await page.goto('/play/daily/')
  await expect(page.locator('[data-game="'+id+'"] .dl-tick')).toBeVisible()
  expect(errors).toEqual([])
})

test('archived and practice squares leave the current daily intact',{tag:'@game-word-squares'},async({page})=>{
  await page.goto('/play/word-squares/')
  await page.click('#hint')
  const today=()=>page.evaluate(()=>localStorage['sp.puzzle.v1.word-squares.daily'])
  const before=JSON.parse(await today())
  await page.goto('/play/word-squares/?daily=2020-06-01')
  const snapshot=await today()
  expect(JSON.parse(snapshot)).toEqual({...before,elapsed:expect.any(Number)})
  for(const mode of ['daily','practice']){
    if(mode==='practice')await page.click('#practice')
    for(let i=0;i<12 && await page.isHidden('#result');i++)await page.click('#hint')
    await expect(page.locator('#result')).toBeVisible()
    expect(await today()).toEqual(snapshot)
    expect(await page.evaluate(()=>localStorage.getItem('sp_daily_done'))).toBeNull()
  }
})
