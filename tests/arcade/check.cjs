const assert = require('node:assert/strict')
const fs=require('node:fs'), path=require('node:path')
const {chromium}=require('playwright')
require('./catalog.js')
const games=globalThis.arcadeGames
const roots=process.argv.slice(2)
assert.ok(!roots.length || roots.length===3)
assert.equal(new Set(games.map(g=>g.id)).size,58)
assert.equal(new Set(games.map(g=>g.url)).size,58)
for(const game of games) {
  for(const f of [game.image,game.expansion?'../play/brain-games/'+game.url+'index.html':game.url.split('#')[0]])assert.ok(fs.existsSync(path.resolve(__dirname,'..',f)), f)
}
async function check(browser,dir,index){
 const volume=index+1, app=!!dir, root=path.resolve(dir||path.join(__dirname,'../..'))
 const page=await browser.newPage({viewport:{width:375,height:812},hasTouch:true,isMobile:true,reducedMotion:'reduce'})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.setDefaultTimeout(7000)
 const shot=async name=>{if(process.env.SHOTS)await page.screenshot({path:path.join(process.env.SHOTS,(app?'vol'+volume:'web')+'-'+name+'.png')})}
 const tap=t=>page.getByText(t,{exact:true}).filter({visible:true}).first().tap()
 const search=page.getByLabel('Search games',{exact:true})

 try{
 await page.route('**/*',r=>{
   const url=new URL(r.request().url())
   if(url.origin!=='http://localhost')return r.abort()
   const file=path.join(root,decodeURIComponent(url.pathname))
   if(!file.startsWith(root+path.sep))return r.abort()
   if(!app && !fs.existsSync(file)){console.error('Missing request',url.pathname);return r.abort()}
   return r.fulfill({path:fs.existsSync(file)&&fs.statSync(file).isFile()?file:path.join(root,'index.html')})
 })
 const all=app?games.filter(g=>g.volume===volume):games
 const game=games.find(g=>g.id===['skyline','mirror-maze','rook-posts'][index])
 const card=g=>app?page.getByRole('button',{name:'Play '+g.name,exact:true}):page.getByRole('link').filter({hasText:g.name}).first()
 await page.goto('http://localhost/'+(app?'':'tests/arcade/index.html'))
 if(app){
   await page.waitForTimeout(850)
   for (const t of ['1990s','1995']){await tap(t);await page.waitForTimeout(250)}
   await tap(volume===2?'Confirm and continue':'Continue')
   const browse=page.getByText([/Skip.*show me everything/i,/^Show all .* games$/i,/^Browse all .* games/i][index]).filter({visible:true}).first()
   await browse.waitFor()
   await page.waitForTimeout(550)
   await browse.tap()
   await page.waitForTimeout(600)
   await page.getByRole('button',{name:'Browse Arcade',exact:true}).last().tap()
 }
 await search.waitFor()
 await page.waitForTimeout(400)
 await shot('library')
 if(app){
   for(const g of all.filter(g=>g.expansion)){
     await search.fill(g.name)
     await card(g).tap()
     await page.getByRole('button',{name:'New game',exact:true}).waitFor()
     await page.waitForTimeout(600)
     await shot(g.id)
     assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),g.id)
     await tap('Rules')
     await page.getByText(g.rules,{exact:true}).waitFor()
     await tap('Rules')
     const first=page.getByRole('button',{name:/^Roll (two|six) dice/}).first()
     if(g.id==='chinese-checkers')await page.getByRole('button',{name:/Blue$/}).first().tap()
     else if(g.category==='Cards')await page.getByRole('button',{name:/ of (clubs|spades|hearts|diamonds)$/}).first().tap()
     else if(g.id==='ultimate-tic-tac-toe')await page.getByRole('button',{name:/Board 1 square 1/}).first().tap()
     else await first.tap()
     await page.waitForTimeout(200)
     await shot(g.id+'-move')
     await tap('‹ Arcade')
     await search.waitFor()
     await search.fill('')
   }
 }
 const cards=app?page.getByRole('button',{name:/^Play /}):page.locator('li a')
 assert.equal(await cards.count(),all.length)
 for(const g of all) {
   const c=card(g)
   assert.ok(await c.count(),g.name)
   if(!app)assert.equal(new URL(await c.getAttribute('href')).pathname+new URL(await c.getAttribute('href')).hash,(g.expansion?'/play/brain-games/':'/tests/')+g.url)
 }
 if(!app){
  assert.equal(await page.locator('li img').evaluateAll(images=>images.filter(i=>!i.naturalWidth).length),0)
  await page.getByLabel('Brain Games volume').selectOption('3')
  assert.equal(await cards.count(),games.filter(g=>g.volume===3).length)
  await tap('Reset filters')
 }
 await search.fill(game.category+' '+game.name)
 await card(game).waitFor()
 assert.equal(await cards.count(),1)
 const alias=['kalah','takuzu','gomoku'][index]
 await search.fill(alias)
 await page.waitForTimeout(150)
 assert.equal(await cards.count(),1)
 if(app){
   const other=games.find(g=>g.volume!==volume)
   await search.fill(other.name)
   await page.getByText(other.name+' · Vol '+other.volume,{exact:true}).waitFor()
 }
 await search.fill('nomatch999')
 await page.getByText(/No match/).waitFor()
 await tap(app?'Reset':'Reset filters')
 await search.fill(game.name)
 await page.getByLabel('Star '+game.name,{exact:true}).tap()
 await tap('Starred')
 await tap(game.category)
 await shot('filtered')
 await card(game).tap()
 await page.getByText('Board 1 of 24',{exact:true}).waitFor()
 await shot('game')
 if(app)await tap('Back')
 else {
   const related=page.locator('nav:visible a:not([aria-current])').first()
   assert.ok(await related.evaluate(a=>a.getBoundingClientRect().top>=document.getElementById('actions').getBoundingClientRect().bottom))
   const target=await related.getAttribute('href')
   await related.tap()
   await page.waitForFunction(id=>document.body.dataset.game===id && scrollY===0,target.slice(1))
   await page.locator('.arcade-return').tap()
 }
 await search.waitFor()
 assert.equal(await search.inputValue(),game.name)
 await tap(app?'Reset':'Reset filters')
 await tap('Recent')
 await card(game).waitFor()
 await page.reload()
 await search.waitFor()
 await tap('Starred')
 await card(game).waitFor()
 await page.setViewportSize({width:320,height:640})
 await page.waitForTimeout(250)
 await shot('small')
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
 assert.deepEqual(errors,[])
 console.log(app?'vol '+volume:'web',all.length,'entries, search, return, recent and stars passed')
 }catch(e){await shot('error'); console.error(app?'vol '+volume:'web',e);process.exitCode=1}
 finally{await page.close()}
}
;(async()=>{const b=await chromium.launch()
 try{await Promise.all([check(b,null,0),...roots.map((d,i)=>check(b,d,i))])}finally{await b.close()}
})()
