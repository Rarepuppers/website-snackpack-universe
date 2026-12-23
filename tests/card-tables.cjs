// Pyramid, Thirteen, Big Two and Rummy 500 on the shared table: cards deal in
// and move without blocking play, nothing is lost or left behind, and the table
// fits the screen. Online Thirteen is drawn from messages like the server's.
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path')
const {chromium}=require('playwright')
const root=path.resolve(__dirname,'..'),types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml'}
const server=http.createServer((q,r)=>{let f=path.join(root,decodeURIComponent(q.url.split('?')[0]));if(f.endsWith('/'))f+='index.html'
  fs.readFile(f,(e,d)=>{r.writeHead(e?404:200,{'content-type':types[path.extname(f)]||'application/octet-stream'});r.end(d)})})
const MOVING='.big-table,.trick-lift,.py-lift'
const flying=p=>p.evaluate(s=>document.getAnimations().filter(a=>a.effect.target.closest?.(s)&&a.effect.getComputedTiming().endTime>1).length,MOVING) // reduced motion leaves instant transitions
const settled=p=>p.waitForFunction(s=>!document.getAnimations().some(a=>a.effect.target.closest?.(s))&&!document.querySelector('.card-cover,.trick-lift,.py-lift'),MOVING)
const shot=(p,name)=>process.env.SHOTS&&p.screenshot({path:`${process.env.SHOTS}/${name}.png`})
const ids=(p,sel,key='id')=>p.evaluate(([s,k])=>[...document.querySelectorAll(s)].map(e=>e.dataset[k]),[sel,key])
const button=(p,name)=>p.getByRole('button',{name,exact:true}).click()
const SPEED=()=>{const t=window.setTimeout;window.setTimeout=(f,d,...a)=>t(f,Math.min(d||0,20),...a)}
// Everything on the table is inside it, uncovered and on screen.
async function fits(p,height,what){
  const [bad,low,wide]=await p.evaluate(()=>{scrollTo({top:0,behavior:'instant'});const box=[...document.querySelectorAll('.big-table')].find(e=>e.offsetWidth),t=box.getBoundingClientRect(),out=[]
    for(const e of box.querySelectorAll('.tc-card,.py-card,.btn-game,.tc-name,.tc-sub,.tc-fan i,.rm-meld,.rm-pile,.py-pile,table')){if(getComputedStyle(e).visibility==='hidden')continue
      const r=e.getBoundingClientRect();if(r.left<t.left-1||r.right>t.right+1||r.bottom>t.bottom+1)out.push([e.className,e.textContent,Math.round(r.left),Math.round(r.right)])}
    for(const e of box.querySelectorAll('button:not(:disabled):not(.covered)')){const r=e.getBoundingClientRect(),hit=document.elementFromPoint(r.left+(e.closest('.tc-hand')?9:r.width/2),r.top+r.height/2)
      if(r.bottom<innerHeight&&hit&&!e.contains(hit)&&!e.closest('.py-pyramid'))out.push(['covered',e.textContent,hit.className])}
    const notes=[...box.querySelectorAll('.tc-sub')].map(e=>e.getBoundingClientRect());notes.forEach((r,i)=>{const n=notes[i+1];if(n&&Math.abs(n.top-r.top)<4&&r.right>n.left)out.push('seat notes touch')})
    if(document.documentElement.scrollWidth>innerWidth)out.push('sideways scroll '+[...document.body.querySelectorAll('*')].filter(e=>e.getBoundingClientRect().right>innerWidth+1&&!e.closest('.topbar')).slice(0,3).map(e=>e.className+':'+e.textContent.trim().slice(0,30)))
    return [out,t.bottom,innerWidth>760]})
  assert.deepEqual(bad,[],what);if(wide)assert(low<=height,`${what}: table ends at ${low} of ${height}`)
}
async function reopen(p){await p.evaluate(()=>dispatchEvent(new Event('pagehide')));await p.reload();await p.locator('[data-resume]').click();await settled(p)}
// Turning the screen swaps the faces and keeps the cards.
async function turn(p,width,height,held,was){await p.setViewportSize({width:390,height:844});await p.waitForFunction(()=>!document.querySelector('.card-rich'));await settled(p)
  assert.equal(await p.locator('.big-table .cf').count(),0);assert.deepEqual(await held(),was)
  await p.setViewportSize({width,height});await p.waitForFunction(()=>document.querySelector('.card-rich .cf'));assert.deepEqual(await held(),was)}

async function pyramid(p,base,moves,width,height){
  const board=()=>ids(p,'#py-pyramid .py-card','face'),waste=()=>ids(p,'#py-waste .py-card','face'),count=async()=>+await p.locator('#py-draw').textContent()
  await p.goto(base+'/play/pyramid/?daily=2026-12-24',{waitUntil:'domcontentloaded'});if(!moves)assert.equal(await flying(p),0)
  await settled(p);const start=await board();assert.equal(start.length,28);assert.equal(await count(),24)
  assert.equal(await p.locator('.card-rich').count(),width>760?1:0);await fits(p,height,'pyramid '+width);await shot(p,'pyramid-'+width)
  // Two quick draws both count, even mid-flight, and Undo takes both back.
  await p.locator('#py-draw').click();assert.equal(await flying(p)>0,moves);await p.locator('#py-draw').click();assert.equal(await count(),22);await settled(p)
  await p.locator('#py-undo').click();await p.locator('#py-undo').click();await settled(p);assert.equal(await count(),24);assert.deepEqual(await waste(),[])
  // Follow hints until a pair leaves the table, then bring it back.
  for(let i=0;;i++){assert(i<30);await p.locator('#py-hint').click();const n=await p.locator('.py-board .hinted').count()
    if(n<2){if(n)await p.locator('.py-board .hinted').click();else await p.locator('#py-draw').click();await settled(p);continue}
    const was=[await board(),await waste()],pair=await ids(p,'.py-board .hinted','face')
    for(const f of pair)await p.locator(`.py-board [data-face="${f}"]`).click()
    assert.equal(await p.locator('.py-lift .py-card').count(),moves?2:0)
    const left=(await board()).concat(await waste());assert(pair.every(f=>!left.includes(f)));await settled(p)
    await p.locator('#py-undo').click();await settled(p);assert.deepEqual([await board(),await waste()],was);break}
  // Going through the stock again, a saved game, then a fresh start.
  while(await p.locator('#py-draw.py-deck').count())await p.locator('#py-draw').click()
  await p.locator('#py-draw').click();assert.deepEqual(await waste(),[]);await settled(p)
  const was=await board();await reopen(p);assert.deepEqual(await board(),was);if(width===1280)await turn(p,width,height,board,was)
  await button(p,'Restart game');await p.locator('[data-restart]').click();await settled(p);assert.deepEqual(await board(),start);assert.equal(await count(),24)
}
// Play the first allowed single card, or pass. Returns the card played.
async function single(p){
  for(const end=Date.now()+30000;Date.now()<end;await p.waitForTimeout(50)){
    if(!/Your move/.test(await p.locator('#t-status').textContent()))continue
    await settled(p)
    for(const id of await ids(p,'#t-hand button')){const c=p.locator(`#t-hand [data-id="${id}"]`);await c.click();if(await p.locator('#t-play').isEnabled()){await p.locator('#t-play').click();return id}await c.click()}
    await p.locator('#t-pass').click()
  }
  assert.fail('no turn came')
}
async function climb(p,base,slug,moves,width,height){
  const hand=()=>ids(p,'#t-hand button'),name=`${slug}-${width}`
  await p.goto(`${base}/play/${slug}/?daily=2026-12-23`,{waitUntil:'domcontentloaded'});if(!moves)assert.equal(await flying(p),0)
  const dealt=await hand();assert.equal(dealt.length,13);await settled(p);await fits(p,height,name);await shot(p,name)
  assert.equal(await p.locator('.card-rich').count(),width>760?1:0)
  // Your card leaves the hand at once and arrives in the middle.
  const played=await single(p);if(moves)assert(await flying(p)>0,'the card flies');else assert.equal(await flying(p),0)
  assert(!(await hand()).includes(played));assert.deepEqual(await ids(p,'#t-tablecards .th-card'),[played]);await shot(p,name+'-play')
  await p.waitForFunction(id=>document.querySelector('#t-tablecards .th-card')?.dataset.id!==id,played,{timeout:15000});await settled(p);await fits(p,height,name+' reply')
  const was=await hand();await reopen(p);assert.deepEqual(await hand(),was);if(width===1280)await turn(p,width,height,hand,was)
  // Even after a reload, starting again returns to the first deal.
  await button(p,'Restart game');await p.locator('[data-restart]').click();assert.deepEqual(await hand(),dealt)
}
async function climbGames(p,base,slug,height){
  await p.addInitScript(SPEED);await p.goto(`${base}/play/${slug}/`)
  if(slug==='thirteen')await p.evaluate(()=>{const s=document.querySelector('#t-pace');s.value='fast';s.dispatchEvent(new Event('change'))})
  for(let game=0;game<2;game++){
    const end=Date.now()+40000
    for(;;){assert(Date.now()<end,'the deal finishes')
      const [text,all,hand,fans]=await p.evaluate(()=>{const q=s=>document.querySelector(s),all=[...document.querySelectorAll('#t-hand > .th-card,#t-tablecards > .th-card')].map(e=>e.dataset.id),text=q('#t-status').textContent
        if(/Your move/.test(text)){for(const c of document.querySelectorAll('#t-hand button')){c.click();if(!q('#t-play').disabled)break;c.click()}(q('#t-play').disabled?q('#t-pass'):q('#t-play')).click()}
        return [text,all,document.querySelectorAll('#t-hand > .th-card').length,document.querySelectorAll('.tc-fan i').length]})
      assert.equal(new Set(all).size,all.length,'no card twice');assert(hand<=13&&fans<=39);if(/win/.test(text))break;await p.waitForTimeout(8)}
    await settled(p);await p.keyboard.press('Escape');await fits(p,height,slug+' end');await p.evaluate(()=>document.querySelector('#t-new').click());assert.equal(await p.locator('#t-hand button').count(),13)
  }
}
const inHand=p=>ids(p,'#rm-hand .tc-card','face')
async function rummy(p,base,moves,width,height){
  const top=async()=>(await ids(p,'#rm-discard-card .tc-card','face')).at(-1),name='rummy-'+width
  await p.goto(base+'/play/rummy-500/?daily=2026-12-23',{waitUntil:'domcontentloaded'});if(!moves)assert.equal(await flying(p),0)
  await settled(p);const dealt=await inHand(p);assert.equal(dealt.length,13);await fits(p,height,name);await shot(p,name)
  assert.equal(await p.locator('.card-rich').count(),width>760?1:0)
  const pile=await top();await p.locator('#rm-discard').click();assert.equal(await flying(p)>0,moves);assert((await inHand(p)).includes(pile),'the discard joins the hand');await settled(p)
  const out=(await inHand(p)).find(f=>f!==pile);await p.locator(`#rm-hand [data-face="${out}"]`).click();await p.locator('#rm-discard-btn').click();assert.equal(await top(),out);assert.equal(await flying(p)>0,moves)
  await p.locator('#rm-stock:enabled').waitFor();await settled(p);await fits(p,height,name+' turn');await shot(p,name+'-turn')
  await p.locator('#rm-stock').click();const was=await inHand(p);assert.equal(was.length,14);await reopen(p);assert.deepEqual(await inHand(p),was);if(width===1280)await turn(p,width,height,()=>inHand(p),was)
  await p.locator('#rm-sort').focus();await p.keyboard.press('Enter');await p.locator('#rm-hand button').first().focus();await p.keyboard.press('Enter');assert.equal(await p.evaluate(()=>document.activeElement.getAttribute('aria-pressed')),'true','the keyboard keeps its place')
  await button(p,'Restart game');await p.locator('[data-restart]').click();await settled(p);assert.deepEqual((await inHand(p)).sort(),dealt.sort())
}
async function rummyRounds(p,base,width,height){
  await p.addInitScript(SPEED);await p.goto(base+'/play/rummy-500/');await p.evaluate(()=>document.querySelector('[data-players="4"]').click())
  for(let round=0;round<3;round++){
    const end=Date.now()+30000;let most=0
    for(;;){assert(Date.now()<end,'the round finishes')
      const s=await p.evaluate(()=>{const q=s=>document.querySelector(s),all=[...document.querySelectorAll('#rm-hand > .tc-card,.rm-meld .tc-card,#rm-discard-card > .tc-card')].map(e=>e.dataset.face)
        const done=!!q('#rm-next'),melds=document.querySelectorAll('.rm-meld').length
        if(!done){if(!q('#rm-stock').disabled)q('#rm-stock').click()
          else{const c=[...document.querySelectorAll('#rm-hand button:not(:disabled)')],pick=l=>l.forEach(x=>q(`#rm-hand [data-face="${x}"]`).click()),f=c.map(e=>e.dataset.face)
            if(f.length){let m=null;for(const x of f){const [s,r]=x.split('-').map(Number),same=f.filter(y=>+y.split('-')[1]===r),run=[0,1,2].map(d=>`${s}-${r+d}`);if(same.length>2)m=same.slice(0,3);else if(run.every(y=>f.includes(y)))m=run;if(m)break}
              if(m){pick(m);q('#rm-meld').click()}else{pick([f.at(-1)]);const to=q('button.rm-meld');if(to&&f.length>1)to.click();else q('#rm-discard-btn').click()}}}}
        return {all,done,melds}})
      assert.equal(new Set(s.all).size,s.all.length,'no card twice');if(s.melds>most){most=s.melds;if(most>3){await settled(p);await fits(p,9999,`rummy ${width} with ${most} melds`)}}
      if(s.done||!await p.locator('#rm-hand').count())break;await p.waitForTimeout(8)}
    await settled(p);await fits(p,9999,'rummy round '+width);await shot(p,`rummy-${width}-round${round}`);await p.locator('#rm-next').click();await settled(p);assert.equal(await p.locator('#rm-hand button').count(),7)
  }
}
// Online: what this browser is told is what it draws, seat by seat.
async function online(p,base,width,height){
  const card=id=>{const [value,suit]=id.split('-').map(Number);return {value,suit,id}},cards=l=>l.split(' ').map(card)
  await p.addInitScript(()=>{const stub={id:'t1',label:()=>'Friday',manage:async()=>{},list:async()=>{},connect(cb){window.serve=cb;return m=>(window.sent=window.sent||[]).push(m)}};Object.defineProperty(window,'PrivateTables',{get:()=>stub,set(){}})})
  await p.goto(base+'/play/thirteen/?table=t1');await p.waitForFunction(()=>window.serve)
  const who=['Ann','Bo','','Cy'].map((name,i)=>({name:name||'Computer',icon:name?'':'💻',badge:null,kind:name?'player':'computer'}))
  let view={seat:1,host:0,revision:1,roster:1,mode:'standard',seats:['here','here','cpu','here'],who,playing:true,winner:null,turn:1,firstTurn:false,passed:[],counts:[13,13,13,13],says:[],
    hand:cards('3-1 4-0 5-2 6-1 7-3 8-0 9-2 10-1 11-3 12-0 13-2 1-1 2-0'),table:{name:'Single',seat:0,cards:cards('3-0')}}
  const serve=v=>p.evaluate(v=>window.serve(v),view={...view,...v,revision:view.revision+1})
  await serve({});assert(await flying(p)>0);await settled(p);await fits(p,height,'online '+width);await shot(p,'online-'+width)
  assert.deepEqual(await p.locator('#r-opponents .tc-name').allTextContents(),['💻 CPU 3','Cy','Ann'])
  // Characters change the cards online, never the people.
  const friends=()=>p.evaluate(()=>document.querySelector('#tb-friends').click())
  await friends();await serve({});assert.deepEqual(await p.locator('#r-opponents .tc-name').allTextContents(),['💻 CPU 3','Cy','Ann']);assert.equal(await p.locator('#r-opponents [data-friend="1"]').count(),0);assert(await p.locator('html[data-friends]').count());await friends()
  await p.locator('#r-hand [data-id="4-0"]').click();await p.locator('#r-play').click()
  assert.deepEqual(await p.evaluate(()=>window.sent.at(-1).ids),['4-0'],'the play goes to the server')
  assert.equal(await p.locator('#r-hand button').count(),13,'and the hand waits for its answer')
  await serve({turn:2,hand:view.hand.filter(c=>c.id!=='4-0'),counts:[13,12,13,13],table:{name:'Single',seat:1,cards:cards('4-0')}})
  assert.deepEqual(await ids(p,'#r-tablecards .th-card'),['4-0']);assert(await flying(p)>0)
  await p.locator('#r-hand [data-id="9-2"]').click();await serve({turn:3,counts:[13,12,12,13],table:{name:'Single',seat:2,cards:cards('6-0')}})
  assert.equal(await p.locator('#r-opponents .tc-west .tc-fan i').count(),12);assert.equal(await p.locator('#r-hand .is-selected').getAttribute('data-id'),'9-2','a card picked early stays picked')
  await serve({turn:1,passed:[3,0]});await settled(p);assert.equal(await p.locator('.is-passed').count(),2);assert.match(await p.locator('#r-news').textContent(),/passed/);await fits(p,height,'online passed '+width)
  assert(!await p.getByRole('button',{name:'Restart game'}).isVisible(),'one player cannot restart a shared deal')
  await serve({turn:2,table:null,passed:[]});await settled(p);assert.equal(await p.locator('#r-tablecards .th-card').count(),0)
  // The last pass clears the table. Then a 2 nobody here can beat, and a chop.
  assert.equal(await p.locator('#r-news').textContent(),'You passed.')
  await serve({turn:1,table:{name:'Single',seat:0,cards:cards('2-3')}});assert.match(await p.locator('#r-status').textContent(),/nothing you have beats this/);assert.equal(await p.locator('#r-pass.is-best').count(),1);await fits(p,height,'online stuck '+width);await shot(p,'online-stuck-'+width)
  const shown=await p.locator('#r-hand .is-selected').count();if(shown)assert(await p.locator('#r-play').isDisabled(),'a losing card cannot be sent')
  await serve({turn:0,passed:[1],table:{name:'Bomb',seat:3,cards:cards('8-0 8-1 8-2 8-3')}});assert.equal(await p.locator('.climb-say--big').textContent(),'Chop!');assert.equal(await p.locator('#r-news').textContent(),'Cy chopped with four of a kind.');await settled(p);await shot(p,'online-chop-'+width)
}
// Settings that follow the player from game to game.
async function looks(p,base){
  const on=id=>p.locator('#tb-'+id).click(),colour=()=>p.locator('.tc-card:has(.card-suit-icon--diamond)').first().evaluate(e=>getComputedStyle(e).color)
  const longest=()=>p.evaluate(()=>{document.querySelector('#t-new').click();return Math.max(...document.getAnimations().filter(a=>a.effect.target.closest?.('#t-hand')).map(a=>a.effect.getComputedTiming().endTime))})
  await p.goto(base+'/play/big-two/');await settled(p);const red=await colour();await longest();const slow=await longest()
  await button(p,'Table settings');for(const id of ['fast','suits','numbers'])await on(id);await p.keyboard.press('Escape')
  await p.waitForFunction(()=>!document.querySelector('.card-rich'));assert.notEqual(await colour(),red);assert(Math.abs(await longest()/slow-.5)<.05,'half the time')
  await p.goto(base+'/play/rummy-500/');await settled(p);assert.equal(await p.locator('.big-table .cf').count(),0);assert.equal(await p.locator('#tb-suits').getAttribute('aria-checked'),'true')
  await button(p,'Table settings');for(const id of ['fast','suits','numbers'])await on(id);await p.waitForFunction(()=>document.querySelector('.card-rich .cf'))
}
const sizes=[[1280,800],[768,1024],[390,844],[320,700],[1280,720,true]]
async function check(browser,name,width,height,still,go){
  const context=await browser.newContext({viewport:{width,height},reducedMotion:still?'reduce':'no-preference',hasTouch:width<500}),p=await context.newPage(),errors=[]
  p.setDefaultTimeout(15000);p.on('pageerror',e=>errors.push(e.message))
  try{await go(p);assert.deepEqual(errors,[]);console.log('Card tables passed',name,width,still?'still':'')}
  catch(e){console.error('FAILED',name,width,still?'still':'',e.stack.slice(0,900),errors);process.exitCode=1}
  await context.close()
}
server.listen(0,'127.0.0.1',async()=>{const base='http://127.0.0.1:'+server.address().port,browser=await chromium.launch(),jobs=[]
  for(const [w,h,still] of sizes){
    jobs.push(['pyramid',w,h,still,p=>pyramid(p,base,!still,w,h)],['rummy',w,h,still,p=>rummy(p,base,!still,w,h)])
    for(const slug of ['thirteen','big-two'])jobs.push([slug,w,h,still,p=>climb(p,base,slug,!still,w,h)])}
  for(const [w,h] of [[1280,800],[390,844],[320,700]])jobs.push(['online',w,h,false,p=>online(p,base,w,h)])
  for(const [w,h] of [[1280,800],[320,700]]){jobs.push(['rummy rounds',w,h,false,p=>rummyRounds(p,base,w,h)]);for(const slug of ['thirteen','big-two'])jobs.push([slug+' games',w,h,false,p=>climbGames(p,base,slug,h)])}
  jobs.push(['settings',1280,800,false,p=>looks(p,base)])
  const only=process.argv[2],queue=jobs.filter(j=>!only||j[0].startsWith(only))
  await Promise.all(Array.from({length:6},async()=>{for(let j;j=queue.shift();)await check(browser,...j)}))
  await browser.close();server.close()})
