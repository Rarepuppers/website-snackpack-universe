const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const {pathToFileURL}=require('node:url')
const {chromium}=require('playwright')
const output=process.argv[2]
const entries={
  'cross-sums':'solo-pilots#cross-sums','mirror-maze':'solo-pilots#mirror-maze','last-bite':'solo-pilots#last-bite',
  'magic-square':'solo-pilots#magic-square','domino-hunt':'solo-pilots#domino-hunt','lily-leap':'solo-pilots#lily-leap',
  'coin-lines':'solo-pilots#coin-lines','paint-trail':'solo-pilots#paint-trail','pawn-rescue':'solo-pilots#pawn-rescue',
  'gem-turn':'solo-pilots#gem-turn','seven-drop':'solo-pilots#seven-drop','crown-relay':'solo-pilots#crown-relay',
  'skyline':'solo-pilots#skyline','sum-trail':'solo-pilots#sum-trail','rook-posts':'solo-pilots#rook-posts',
  'treasure-map':'solo-pilots#treasure-map','river-run':'solo-pilots#river-run','knight-swap':'solo-pilots#knight-swap',
  'crossout':'solo-pilots#crossout','dice-latin':'solo-pilots#dice-latin','crate-tilt':'solo-pilots#crate-tilt',
  'gem-shift':'solo-pilots#gem-shift','pipe-garden':'solo-pilots#pipe-garden','capture-chess':'solo-pilots#capture-chess',
  'disc-sweep':'solo-pilots#disc-sweep','dice-tens':'solo-pilots#dice-tens','kings-escape':'solo-pilots#kings-escape',
  'ice-glide':'solo-pilots#ice-glide','pearl-pairs':'solo-pilots#pearl-pairs','knight-watch':'solo-pilots#knight-watch',
  'color-flood':'solo-pilots#color-flood','dice-jump':'solo-pilots#dice-jump','rook-sweep':'solo-pilots#rook-sweep',
  'marble-sweep':'solo-pilots#marble-sweep','number-trail':'solo-pilots#number-trail','queens-garden':'solo-pilots#queens-garden',
  'peg-solitaire':'solo-pilots#peg-solitaire','knights-tour':'solo-pilots#knights-tour','lantern-flip':'solo-pilots#lantern-flip',
  'gin-rummy':'table-pilots#gin','crazy-eights':'next-pilots#eights',dominoes:'dominoes-pilot',
  mancala:'table-pilots#mancala',morris:'strategy-pilots','dots-and-boxes':'table-pilots#boxes',
  gomoku:'next-pilots#five',hashi:'next-pilots#bridges',
  'star-battle':'logic-pilots#star-battle',binairo:'logic-pilots#binairo',akari:'logic-pilots#akari',
  tents:'logic-pilots#tents',shikaku:'logic-pilots#shikaku'
}
async function check(browser,game){
  const page=await browser.newPage({viewport:{width:375,height:740},hasTouch:true,reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('requestfailed',r=>errors.push(r.url()))
  await page.addInitScript(()=>{
    let seed=63
    Math.random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
    const animate=Element.prototype.animate
    window.calls=0
    Element.prototype.animate=function(...args){window.calls++;return animate.apply(this,args)}
  })
  const [dir,hash]=entries[game].split('#')
  await page.goto(pathToFileURL(path.resolve(__dirname,'..',dir,'index.html')).href+(hash?'#'+hash:''))
  assert.equal(await page.getAttribute('body','data-game'),game)
  assert.equal(await page.evaluate(()=>Object.keys(tableCatalog.games).length),52)
  if(dir==='solo-pilots'){
    assert.equal(await page.locator('nav [aria-current]').count(),1)
    await page.getByText('Hint',{exact:true}).tap()
    await page.locator('.tile.hint').first().tap()
  }
  if(game==='morris')await page.locator('[data-point="0"]').tap()
  if(game==='hashi')await page.getByText('Apply hint').tap()
  if(game==='gomoku'){
    await page.locator('[aria-label="H8, Empty"]').tap()
    await page.getByText('Place at H8').tap()
  }
  if(game==='akari'||game==='binairo')await page.locator('#actions button').first().tap()
  if(game==='star-battle'||game==='tents')await page.locator('[data-cell="0"]').tap()
  if(game==='shikaku')for(const i of [0,5,7,1])await page.locator('[data-cell="'+i+'"]').tap()
  if(game==='dots-and-boxes')await page.locator('.edge').first().press('Enter')
  if(game==='crazy-eights'){
    await page.locator('#new').tap()
    await page.selectOption('select',{index:2})
    await page.getByText('Start',{exact:true}).tap()
  }
  await page.waitForTimeout(['morris','gomoku','dots-and-boxes','dominoes'].includes(game)?950:80)
  assert.equal(await page.evaluate(()=>window.calls),0,game+' reduced motion')
  assert(await page.evaluate(()=>document.body.scrollWidth<=innerWidth))
  assert(await page.evaluate(()=>Array.from(document.images).every(i=>i.complete&&i.naturalWidth)))
  if(output)await page.screenshot({path:path.join(output,'web-'+game+'.png'),fullPage:true})
  if(game==='gin-rummy'||game==='crazy-eights'){
    const counts=await page.evaluate(async()=>{
      const hand=document.querySelector('.hand')
      hand.replaceChildren()
      for(const suit of ['♣','♦','♠','♥'])for(const rank of ['A','2','3','4','5','6','7','8','9','10','J','Q','K']){
        const card=document.createElement('button')
        card.className='card'+('♦♥'.includes(suit)?' red':'')
        hand.append(card)
        TableArt.face(card,rank+suit)
        if(card.querySelectorAll('.pip').length!==(rank==='A'?1:Number(rank)||0))throw Error('Pip count '+rank)
        if(card.getAttribute('aria-label')!==rank+suit)throw Error('Lost label')
      }
      await Promise.all(Array.from(document.images,i=>i.decode()))
      return [hand.children.length,hand.querySelectorAll('.portrait').length,Array.from(hand.children).every(c=>c.scrollWidth<=c.clientWidth+1&&c.scrollHeight<=c.clientHeight+1)]
    })
    assert.deepEqual(counts,[52,0,true])
    const labels=()=>page.locator('.hand .card').evaluateAll(cards=>cards.map(c=>c.getAttribute('aria-label')))
    const original=await labels()
    assert.equal(await page.locator('.hand .classic-rank').count(),12)
    if(output&&game==='gin-rummy')await page.locator('.hand').screenshot({path:path.join(output,'classic.png')})
    await page.locator('#face-choice button').last().tap()
    await page.evaluate(()=>Promise.all(Array.from(document.images,i=>i.decode())))
    assert.equal(await page.locator('.hand .portrait').count(),12)
    assert.deepEqual(await labels(),original)
    if(output&&game==='gin-rummy')await page.locator('.hand').screenshot({path:path.join(output,'deck.png')})
  }
  if(game==='gin-rummy'||game==='crazy-eights'){
    await page.reload()
    assert.equal(await page.locator('#face-choice [aria-pressed=true]').textContent(),'SnackPack')
    await page.locator('#face-choice button').first().tap()
    assert.equal(await page.locator('.hand .portrait').count(),0)
  }
  await page.emulateMedia({reducedMotion:'no-preference'})
  await page.evaluate(()=>TableArt.pop(document.querySelector('h1')))
  assert.equal(await page.evaluate(()=>window.calls),1)
  assert.deepEqual(errors,[])
  await page.close()
  console.log(game,'passed')
}
;(async()=>{
  if(output)fs.mkdirSync(output,{recursive:true})
  const browser=await chromium.launch()
  try{for(const game of Object.keys(entries))await check(browser,game)}
  finally{await browser.close()}
})()
