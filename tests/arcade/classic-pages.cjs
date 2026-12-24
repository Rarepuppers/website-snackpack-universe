// Each classic with its own page: static details, old links, saves, layout and a first move.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
const {preview}=require('../freecell-touch.cjs')
const {pages}=require('../../scripts/classic-pages.cjs')
const root=path.resolve(__dirname,'../..')
async function check(browser,g){
  const {page:p,errors}=await preview(browser,root,'/play/',390)
  await p.addInitScript(()=>{window.SP_EVENTS_DEBUG=[]})
  const own='http://localhost/play/brain-games/'+g.slug+'/'
  // From the hub, and back to the same search.
  await p.fill('.arcade-search input',g.title.replace('’','').replace('&',' '))
  await p.click('.game-tile[data-slug="'+g.id+'"]')
  await p.waitForFunction(id=>document.body?.dataset.game===id,g.id)
  assert.equal(new URL(p.url()).pathname,new URL(own).pathname)
  assert.equal(await p.locator('link[rel=canonical]').getAttribute('href'),own.replace('http://localhost','https://www.snackpackuniverse.com'))
  assert.equal(await p.locator('meta[name=robots]').count(),0)
  assert.equal(await p.locator('head title').count(),1)
  assert.equal(await p.locator('h1').innerText(),g.title)
  assert.match(await p.title(),/^Play .* online for free \| SnackPack Arcade$/)
  for(const width of [1280,390,320]){
    await p.setViewportSize({width,height:844})
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),g.slug+' '+width)
    if(process.env.SHOTS)await p.screenshot({path:path.join(process.env.SHOTS,g.slug+'-'+width+'.png'),fullPage:width===390})
  }
  assert.equal(await p.locator('main img').evaluateAll(a=>a.filter(i=>i.complete&&!i.naturalWidth).length),0)
  const keys=await p.evaluate(()=>Object.keys(localStorage).sort())
  await p.click('.arcade-return')
  await p.waitForSelector('.arcade-search input')
  assert(await p.locator('.game-tile[data-slug="'+g.id+'"]').isVisible())
  // Links made before the move, with the return filters kept.
  if(g.slug!==g.folder){
    for(const hash of ['#'+g.key,g===pages.find(o=>o.folder===g.folder)?'':null]){
      if(hash===null)continue
      await p.goto('http://localhost/play/brain-games/'+g.folder+'/index.html?browse=hub%3D1'+hash)
      await p.waitForURL(own+'?browse=hub%3D1')
      await p.waitForFunction(id=>document.body?.dataset.game===id,g.id)
      assert.equal(await p.locator('.arcade-return').getAttribute('href'),'/play/?back=1#games')
    }
    assert.deepEqual(await p.evaluate(()=>Object.keys(localStorage).sort()),keys)
  }
  for(const href of await p.locator('.about-game a').evaluateAll(a=>a.map(x=>x.href)))
    assert(require('node:fs').existsSync(path.join(root,new URL(href).pathname,'index.html')),href)
  assert.deepEqual(errors,[],g.slug)
  await p.close()
}
async function others(browser){
  // Games still on a shared page keep working.
  const {page:p,errors}=await preview(browser,root,'/play/brain-games/classics/index.html#bridges',390)
  await p.waitForFunction(()=>document.body?.dataset.game==='hashi')
  await p.click('nav a[href="../crazy-eights/"]')
  await p.waitForFunction(()=>document.body?.dataset.game==='crazy-eights')
  await p.goto('http://localhost/play/brain-games/puzzles/index.html#lantern-flip')
  await p.waitForFunction(()=>document.body?.dataset.game==='lantern-flip')
  assert.deepEqual(errors,[])
  await p.close()
}
chromium.launch().then(async b=>{
  try{await Promise.all([...pages.map(g=>check(b,g)),others(b)]);console.log(pages.length+' classic pages passed')}finally{await b.close()}
})
