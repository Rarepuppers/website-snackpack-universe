import {test,expect} from '@playwright/test'
const games='word-grid math-cages target-numbers memory-lights dice-lanes tile-rummy word-tiles walls carrom fives-and-threes'.split(' ')
for(const id of games)test('club daily controls '+id,{tag:'@game-'+id},async({page})=>{
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.setViewportSize({width:375,height:812})
 await page.goto('/play/'+id+'/')
 await expect(page.locator('#score')).not.toBeEmpty()
 const key='sp.puzzle.v1.'+id+'.daily'
 const saved=()=>page.evaluate(k=>JSON.parse(localStorage[k]),key)
 const {number}=await saved()
 const tile=i=>page.locator('#board .tiles button').nth(i)
 const hint=()=>page.locator('#hint').click()
 const tool=name=>page.locator('#tools').getByText(name,{exact:true}).click()
 if(id==='word-grid'){
  for(let i=0;i<8;i++){await hint();await tool('Submit')}
 }else if(id==='math-cages'){
  for(let i=0;i<16&&await page.locator('#result').isHidden();i++)await hint()
 }else if(id==='target-numbers'){
  for(let n=0;n<15&&await page.locator('#result').isHidden();n++){
   await hint()
   const [a,op,b]=(await page.locator('#message').innerText()).split(' ').slice(1,4)
   const pick=v=>page.locator('.hand').getByRole('button',{name:v,exact:true,pressed:false}).first().click()
   await pick(a);await pick(op);await pick(b)
  }
 }else if(id==='memory-lights'){
  const seq=await page.evaluate(async n=>(await import('/play/puzzle-kit/memory-lights.js')).default(n,1).sequence,number)
  await page.clock.install()
  for(let length=2;length<=seq.length;length++){
   await tool('Watch')
   await page.clock.fastForward(7000)
   for(const i of seq.slice(0,length))await page.keyboard.press(String(i+1))
  }
 }else if(id==='dice-lanes'){
  for(let turn=0;turn<12&&await page.locator('#result').isHidden();turn++){
   await hint()
   if(await page.locator('.suggest').count())await page.click('.suggest')
   else await tool('Skip roll')
  }
 }else if(id==='tile-rummy'){
  await hint();await tool('Play meld')
  await expect(page.locator('.meld').first()).toBeVisible()
 }else if(id==='word-tiles'){
  await hint();await tool('Play')
  expect((await saved()).state.turn).toBe(1)
  expect((await saved()).state.score).toBeGreaterThan(0)
 }else if(id==='walls'){
  await tool('Fence ━');await tile(0).click()
  expect((await saved()).state.blue).toBe(5)
  await hint();await page.click('.suggest')
  expect((await saved()).state.turn).toBe(2)
 }else if(id==='carrom'){
  await tool('Shoot')
  await expect.poll(async()=>(await saved()).state.turn,{timeout:8000}).toBeGreaterThan(0)
 }else{
  await hint()
  await page.locator('#tools button:enabled').first().click()
  expect((await saved()).state.line.length).toBeGreaterThanOrEqual(1)
 }
 const record=await saved()
 if(games.indexOf(id)<5){
  await expect(page.locator('#result')).toBeVisible()
  expect(await page.evaluate(id=>JSON.parse(localStorage.sp_daily_done).games[id],id)).toBeTruthy()
 }
 await page.reload()
 await expect(page.locator('#score')).not.toBeEmpty()
 if(id!=='carrom')expect((await saved()).state).toEqual(record.state)
 await page.click('#options')
 await page.locator('#samples button').first().click()
 await page.click('#focus')
 await expect(page.locator('body')).toHaveClass(/focused/)
 expect(errors).toEqual([])
})
for(const id of ['word-squares','domino-pairs'])test('alternate board '+id,{tag:'@game-'+id},async({page})=>{
 await page.goto('/play/'+id+'/?variant=1')
 for(let i=0;i<10&&await page.locator('#result').isHidden();i++){
  await page.click('#hint')
  if(id==='word-squares')await page.click('#tools button')
 }
 await expect(page.locator('#result')).toBeVisible()
})
test('calendar, weekly progress, resume and replay',async({page})=>{
 await page.goto('/play/math-cages/')
 await page.click('#hint')
 await page.goto('/play/daily/')
 await expect(page.locator('#journal a[href*="math-cages"]').first()).toBeVisible()
 await expect(page.locator('.quest progress')).toBeVisible()
 await page.getByLabel('Previous month').click()
 await page.locator('.dates button').first().click()
 const date=await page.locator('.archive h2').innerText()
 const expected=await page.locator('.dl-card[data-replayable]').evaluateAll((cards,date)=>cards.map(card=>{
  const url=new URL(card.href)
  url.searchParams.set('daily',date)
  return url.href
 }),date)
 const picks=page.locator('.archive .pick')
 expect(await picks.evaluateAll(links=>links.map(link=>link.href))).toEqual(expected)
 await page.locator('.archive .pick[href*="/math-cages/"]').click()
 await expect(page.locator('#score')).not.toBeEmpty()
})

test('shared expert board and alternate train sizes',{tag:['@game-word-grid','@game-train-tracks']},async({page,context})=>{
 await context.grantPermissions(['clipboard-read','clipboard-write'])
 await page.goto('/play/word-grid/')
 await page.click('#options')
 await page.selectOption('#level','2')
 await expect(page.locator('.letters button')).toHaveCount(25)
 await page.click('#practice')
 const letters=await page.locator('.letters').textContent()
 await page.click('#invite')
 await expect(page.locator('#message')).toContainText('Link copied')
 const link=await page.evaluate(()=>navigator.clipboard.readText())
 expect(link).toContain('challenge=')
 const other=await context.newPage()
 await other.goto(link)
 await expect(other.locator('.letters')).toHaveText(letters)
 for(const [index,n] of [[1,5],[2,7],[3,8]]){
  await page.goto('/play/train-tracks/?variant='+index)
  await expect(page.locator('.track')).toHaveCount(n*n)
  await page.evaluate(()=>{
   for(let i=0;i<40&&document.querySelector('#result').hidden;i++)document.querySelector('#hint').click()
  })
  await expect(page.locator('#result')).toBeVisible()
 }
})
test('a strict Word Groups round can be restarted',{tag:'@game-word-groups'},async({page})=>{
 await page.goto('/play/word-groups/?variant=1')
 const words=await page.evaluate(async()=>{
  const {edition}=await import('/play/puzzle-kit/engine.js')
  const data=(await import('/play/puzzle-kit/word-groups.js')).default
  return edition('word-groups',data,Math.floor(Date.now()/86400000)).groups.map(g=>g.set[0])
 })
 for(let i=0;i<4;i++){
  for(const word of words)await page.locator('.rack').getByText(word,{exact:true}).click()
  await page.getByText('Check group',{exact:true}).click()
 }
 await page.getByText('Try again',{exact:true}).click()
 await expect(page.locator('#score')).toContainText('4 lives')
})
