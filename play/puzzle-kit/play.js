import {edition,range,near,pair,allowedTrack,swap,mix} from './engine.js?v=5'
import {setup,modes,celebrate} from './club.js'
const id=document.body.dataset.puzzle
const $=s=>document.querySelector(s)
const board=$('#board'),tools=$('#tools'),result=$('#result'),name=$('h1').textContent

const date=()=>new Date().toISOString().slice(0,10)
const params=new URLSearchParams(location.search)
const wanted=params.get('daily')
const variantIndex=Number(params.get('variant'))
const mode=modes[id]?.[variantIndex]?variantIndex:0
const level=['0','1','2'].includes(params.get('level'))?Number(params.get('level')):1
const size=[6,5,7,8][mode]
const variant=mode&&({'word-squares':'clues','domino-pairs':'patchwork','train-tracks':'rail-'+size})[id]
const data=(await import('./'+(variant||id)+'.js')).default
const challenge=/^\d{1,8}$/.test(params.get('challenge')||'')?Number(params.get('challenge')):null
let elapsed=0,active=false,stamp=Date.now(),lost=false,onkey,dispose,playingChallenge=false
function tick(){
  const now=Date.now()
  if(active&&!document.hidden&&!done&&!lost)elapsed+=Math.max(0,now-stamp)
  stamp=now
  $('#clock').textContent=Math.floor(elapsed/60000)+':'+String(Math.floor(elapsed/1000)%60).padStart(2,'0')
}
document.addEventListener('visibilitychange',()=>{tick();save()})
window.addEventListener('pagehide',()=>{tick();save()})
setInterval(tick,500)
function boardURL(v=mode,l=level){
  const url=new URL(location.pathname,location.origin)
  if(day)url.searchParams.set('daily',day)
  else url.searchParams.set('challenge',number)
  if(v)url.searchParams.set('variant',v)
  if(l!==1)url.searchParams.set('level',l)
  return url.href
}
function switchEdition(v,l){
  const url=new URL(boardURL(v,l))
  if(!day&&!playingChallenge)url.searchParams.set('practice','1')
  location.assign(url)
}
setup(id,mode,v=>switchEdition(v,level),()=>boardURL())
$('#level').parentElement.hidden=!['word-grid','math-cages','memory-lights','dice-lanes','walls','target-numbers','carrom','tile-rummy','word-tiles','fives-and-threes'].includes(id)
$('#level').value=level
$('#level').onchange=e=>switchEdition(mode,+e.target.value)
if(variant==='clues'||variant==='patchwork'){
  $('.cover img').src='../puzzle-kit/art/'+variant+'.webp'
  $('#goal').textContent=data.goal
  $('#rules p').textContent=data.rules
  $('#rules p:last-child').textContent=data.tip
}

const validDay=wanted&&/^\d{4}-\d{2}-\d{2}$/.test(wanted)&&Number.isFinite(Date.parse(wanted))&&
  new Date(wanted).toISOString().startsWith(wanted)&&wanted>='1970-01-01'
const rand=n=>Math.floor(Math.random()*n)
let puzzle,state,day,number,done,hints,history,key,hintAction,tap,defaultMessage,markMode=false
function node(parent,tag,cls,text=''){
  const n=document.createElement(tag)
  n.className=cls
  n.textContent=text
  parent.append(n)
  return n
}
function button(parent,text,act,cls='',label=''){
  const n=node(parent,'button',cls,text)
  n.type='button'
  if(label)n.setAttribute('aria-label',label)
  n.onclick=()=>{if(!done&&!lost)act()}
  n.disabled=done||lost
  return n
}
function say(text){$('#message').textContent=text}
function score(n,total,what){
  $('#score').textContent=n+' / '+total+' '+what
  $('#bar').style.width=(n*100/total)+'%'
  return n===total
}
function save(){
  if(!state)return
  try{
    localStorage.setItem(key,JSON.stringify({day,number,state,hints,done,elapsed,active,lost}))
    if(active&&day===date())window.SnackPackDaily?.progress?.(id,boardURL(),done||state.bonus,elapsed)
  }
  catch{$('#save').textContent='Local storage is unavailable. Keep this tab open to continue.'}
}
function start(daily,fresh=false){
  if(state){tick();save()}
  day=daily||null
  playingChallenge=!day&&!fresh&&challenge!==null&&!params.has('practice')
  lost=false
  key='sp.puzzle.v1.'+id+(day?(day===date()?'.daily':'.archive.'+day):playingChallenge?'.challenge.'+challenge:'.practice')+(mode?'.v'+mode:'')+(level!==1?'.l'+level:'')
  let old
  try{old=JSON.parse(localStorage.getItem(key))}catch{}
  if(fresh||old?.day!==day)old=null
  number=day?Date.parse(day)/86400000:playingChallenge?challenge:old?.number??rand(10000000)
  puzzle=typeof data==='function'?data(number,level,mode):edition(id,data,number,size)
  elapsed=old?.elapsed||0;active=old?.active||false;stamp=Date.now();lost=!!old?.lost
  tick()
  document.body.dataset.level=level
  history=[]
  hints=old?.hints||0
  done=!!old?.done
  markMode=false
  state=old?.state||structuredClone(puzzle.initial)
  $('#daily').setAttribute('aria-pressed',String(!!day))
  $('#practice').setAttribute('aria-pressed',String(!day))
  $('#date').textContent=day?'Daily · '+new Date(day).toLocaleDateString('en',{month:'short',day:'numeric',timeZone:'UTC'}):'Practice'
  result.replaceChildren()
  result.hidden=true
  try{draw(true)}catch(e){
    if(!old)throw e
    done=false;state=structuredClone(puzzle.initial);draw(true)
  }
  if(active&&!done&&!lost)say('Resumed your saved board. '+defaultMessage)
  save()
}
function change(fn,feedback='',remember=true){
  if(done||lost)return
  if(!active){active=true;stamp=Date.now()}
  if(remember){
    history.push(structuredClone(state))
    if(history.length>80)history.shift()
  }
  fn()
  window.SnackPackAudio?.play('place')
  draw(false,feedback)
  save()
}
function draw(restoring=false,feedback=''){
  dispose?.()
  dispose=onkey=null
  const focus=document.activeElement
  const which=board.contains(focus)?board:tools.contains(focus)?tools:null
  const index=which?[...which.querySelectorAll('button')].indexOf(focus):-1
  board.replaceChildren()
  tools.replaceChildren()
  tap=null
  defaultMessage=$('#goal').textContent
  hintAction=()=>say($('#rules p:last-child').textContent)
  const ctx={board,tools,node,button,change,score,say,pressed,animate,draw,save,state,puzzle,level,mode,day,number,restoring,
    begin(){if(!active){active=true;stamp=Date.now()}},
    hint(fn){hintAction=fn},message(text){defaultMessage=text},keys(fn){onkey=fn},cleanup(fn){dispose=fn},
    lose(msg){
      if(!lost&&!restoring)window.SPAccount?.finish?.({losses:1,hints})
      lost=true;state.defeat=msg
    },get finished(){return done||lost}}
  const won=puzzle.render?puzzle.render(ctx):renderers[id]()
  if(lost){
    dispose?.();dispose=null
    say(state.defeat||'Try again.')
    $('.actions').hidden=true
    tools.replaceChildren()
    const retry=node(tools,'button','primary','Try again')
    retry.onclick=()=>{lost=false;active=false;elapsed=0;history=[];state=structuredClone(puzzle.initial);draw();save()}
    return
  }
  if(won){
    dispose?.();dispose=null
    tick();done=true
    board.querySelectorAll('button').forEach(b=>b.disabled=true)
    tools.replaceChildren()
    const outcome=['walls','word-tiles','tile-rummy','carrom','fives-and-threes'].includes(id)?'You won':'Solved'
    say(outcome+'! '+(hints?hints+' hint'+(hints===1?'':'s')+' used.':'No hints needed.'))
    result.hidden=false
    if(day===date()){
      const store=window.SnackPackStore
      const scope=!mode&&level===1?id:id+'_'+mode+'_'+level
      const best=Math.min(hints,Number(store.get(scope,'best')??hints))
      const fastest=Math.min(elapsed,Number(store.get(scope,'time')??elapsed))
      store.set(scope,'time',fastest)
      store.set(scope,'best',best)
      node(result,'strong','best','Daily best · '+best+' hint'+(best===1?'':'s')+' · Fastest '+(fastest/1000).toFixed(1)+'s')
    }
    if(id==='honeycomb'&&state.found.length<puzzle.pool.length){
      const more=node(result,'button','primary','Keep collecting')
      more.onclick=()=>{state.bonus=true;done=false;result.replaceChildren();result.hidden=true;draw();save()}
    }
    const again=node(result,'button','primary','New practice puzzle')
    again.onclick=()=>start(null,true)
    const link=node(result,'a','','More daily puzzles →')
    link.href='../daily/'
    if(!restoring){
      window.SPAccount?.finish?.({wins:1,perfect:+!hints,hints,difficulty:level+1,solve:Math.ceil(elapsed/1000)})
      celebrate(board,id)
      window.SnackPack?.celebrate?.()
      window.SnackPackAudio?.play('win')
      board.classList.remove('win')
      void board.offsetWidth
      board.classList.add('win')
    }
    window.SnackPackShare.result({mount:result,game:name,headline:outcome+' · '+$('#clock').textContent+' · '+hints+' hint'+(hints===1?'':'s'),puzzle:day,dailyParams:{variant:mode,level},dailyDate:restoring?null:day})
  }else{
    board.classList.remove('win')
    say(feedback||defaultMessage)
    if(index>=0)which.querySelectorAll('button')[index]?.focus({preventScroll:true})
  }
  $('#undo').disabled=!history.length||done
  $('.actions').hidden=done
}
$('#daily').onclick=()=>{if(day!==date())start(date())}
$('#practice').onclick=()=>{if(day||playingChallenge)start(null)}
$('#undo').onclick=()=>{if(history.length&&!done){state=history.pop();draw();save()}}
$('#hint').onclick=()=>{if(!done&&!lost){hints++;hintAction();save()}}
$('#reset').onclick=()=>change(()=>{state=structuredClone(puzzle.initial);markMode=false},'Board reset. Undo restores your last position.')
function shuffle(key){
  const tiles=()=>[...board.querySelectorAll('.rack button,.hive button')]
  const before=new Map(tiles().map(n=>[n.textContent,n.getBoundingClientRect()]))
  change(()=>state[key]=mix(state[key],rand),'Shuffled.',false)
  for(const n of tiles()){
    const a=before.get(n.textContent),b=n.getBoundingClientRect()
    animate(n,[{translate:(a.x-b.x)+'px '+(a.y-b.y)+'px'},{translate:'0'}])
  }
}
function railArt(n,cell,links){
  const edge=j=>({1:[100,50],'-1':[0,50],[size]:[50,100],[-size]:[50,0]})[j-cell]
  const a=edge(links[0]),b=links.length>1?edge(links[1]):[50,50]
  const d='M'+a+' Q50 50 '+b
  n.innerHTML='<svg viewBox="0 0 100 100" aria-hidden="true"><path d="'+d+'" stroke="#995027" stroke-width="48" stroke-dasharray="9 10"/><path d="'+d+'" stroke="#253748" stroke-width="31"/><path d="'+d+'" stroke="#fff2cc" stroke-width="19"/></svg>'
}
function train(){
  const {path,fixed,rows,cols}=puzzle,{route,marks}=state
  const end=path.at(-1),last=route.at(-1)
  const grid=node(board,'div','tracks')
  grid.style.gridTemplateColumns='.6fr repeat('+size+',1fr)'
  board.dataset.route=JSON.stringify(route)
  node(grid,'span','')
  function total(goal,fn){
    const count=route.filter(fn).length
    const tag=node(grid,'span','total '+(count===goal?'met':count>goal?'over':''),goal)
    tag.title=count+' of '+goal
    tag.setAttribute('aria-label',tag.title)
  }
  cols.forEach((v,x)=>total(v,i=>i%size===x))
  tap=i=>{
    const at=route.indexOf(i)
    if(markMode){
      if(at>=0||fixed.has(i)||i===end)return say('That square needs track.')
      return change(()=>marks.includes(i)?marks.splice(marks.indexOf(i),1):marks.push(i))
    }
    if(at>=0){
      if(at!==route.length-1)change(()=>route.splice(at+1))
      return
    }
    if(!allowedTrack(puzzle,route,i))return say('Continue beside the engine and follow the fixed rails.')
    const exceeds=route.filter(v=>v%size===i%size).length>=cols[i%size]||
      route.filter(v=>Math.floor(v/size)===Math.floor(i/size)).length>=rows[Math.floor(i/size)]
    if(exceeds)return say('That line is full. Try another direction or rewind.')
    if(i===end&&(route.length!==path.length-1||[...fixed.keys()].some(v=>!route.includes(v))))return say('Too early for B. Meet all the totals first.')
    change(()=>{route.push(i);state.marks=marks.filter(v=>v!==i)})
  }
  for(const i of range(size*size)){
    const y=Math.floor(i/size),x=i%size
    if(!x)total(rows[y],v=>Math.floor(v/size)===y)
    const j=route.indexOf(i),station=i===path[0]?'A':i===end?'B':''
    const links=fixed.get(i)||(j>=0?[route[j-1],route[j+1]].filter(v=>v!=null):[])
    const n=button(grid,'',()=>tap(i),'track'+(fixed.has(i)?' fixed':'')+(j>=0?' laid':'')+(i===last?' engine':''),
      'Row '+(y+1)+', column '+(x+1)+' '+(station||'')+(i===last?' train':'')+(j>=0?' on route':'')+(fixed.has(i)?' fixed '+links.map(v=>({1:'right','-1':'left',[size]:'down',[-size]:'up'})[v-i]).join(' and '):'')+(marks.includes(i)?' excluded':''))
    n.dataset.cell=i
    if(links.length)railArt(n,i,links)
    if(station)node(n,'b','station',station)
    else if(i===last){
      const engine=node(n,'span','locomotive')
      engine.innerHTML='<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M6 8h19v26H6zM24 19h17v15H24z" fill="#cd4023" stroke="#612917" stroke-width="2"/><path d="M9 12h11v10H9z" fill="#ffec9c"/><path d="M3 6h24m5 5h10m-5 0v8M4 34h40" stroke="#25364a" stroke-width="5" stroke-linecap="round"/><g fill="#ffdb70" stroke="#25364a" stroke-width="4"><circle cx="14" cy="37" r="6"/><circle cx="34" cy="37" r="5"/></g></svg>'
      const step=i-route[j-1]
      engine.style.setProperty('--from-x',(-step%size*115)+'%')
      engine.style.setProperty('--from-y',(-Math.trunc(step/size)*115)+'%')
      if(step===-1)engine.style.transform='scaleX(-1)'
    }
    if(marks.includes(i))n.textContent='×'
  }
  button(tools,markMode?'Lay track':'Mark ×',()=>{markMode=!markMode;draw()}).setAttribute('aria-pressed',String(markMode))
  button(tools,'Rewind',()=>{if(route.length>1)change(()=>route.pop())}).disabled=route.length===1
  hintAction=()=>{
    const at=route.findIndex((v,i)=>v!==path[i])
    markMode=false
    if(at>=0)return change(()=>route.splice(at),'Rewound to the last correct square.')
    tap(path[route.length])
  }
  defaultMessage=markMode?'Mark squares you want to avoid.':'Extend the green route to B. Gold rails stay fixed.'
  return score(route.length,path.length,'track squares')&&last===end
}
let drag
board.addEventListener('pointerdown',e=>{
  const target=e.target.closest('.track')
  if(!target||done||lost||markMode)return
  drag={id:e.pointerId,cell:+target.dataset.cell,moved:false}
  board.setPointerCapture(e.pointerId)
})
board.addEventListener('pointermove',e=>{
  if(!drag||drag.id!==e.pointerId||done)return
  const n=document.elementFromPoint(e.clientX,e.clientY)?.closest('.track')
  if(!n||+n.dataset.cell===drag.cell)return
  if(!drag.moved&&drag.cell!==state.route.at(-1))tap(drag.cell)
  drag.moved=true
  drag.cell=+n.dataset.cell
  tap(drag.cell)
})
board.addEventListener('pointerup',e=>{
  if(drag?.id!==e.pointerId)return
  if(!drag.moved&&!done)tap(drag.cell)
  drag=null
})
board.addEventListener('pointercancel',()=>drag=null)
function pressed(btn,value){
  btn.setAttribute('aria-pressed',String(value))
}
function domino(){
  const {digits,solution}=puzzle,{pairs,picked}=state
  const grid=node(board,'div','dominoes')
  const used=pairs.map(([a,b])=>pair(digits,a,b))
  tap=i=>{
    const placed=pairs.find(p=>p.includes(i))
    if(placed)return change(()=>{state.pairs=pairs.filter(p=>p!==placed);state.picked=null})
    if(picked===null||!near(i,picked,5))return change(()=>state.picked=picked===i?null:i,'',false)
    if(used.includes(pair(digits,i,picked)))return say('That pair is already on the board.')
    change(()=>{pairs.push([i,picked]);state.picked=null})
    for(const j of [picked,i])animate(board.querySelectorAll('.pip')[j],[{scale:'.86'},{scale:'1.05'},{scale:'1'}])
  }
  const dots=[[5],[5],[1,9],[1,5,9],[1,3,7,9]]
  for(const i of range(30)){
    const other=pairs.find(p=>p.includes(i))?.find(j=>j!==i)
    const side=({1:'east','-1':'west',5:'south','-5':'north'})[other-i]
    const btn=button(grid,'',()=>tap(i),'pip '+(side?'joined '+side:''),
      'Row '+(1+Math.floor(i/5))+', column '+(i%5+1)+', '+digits[i]+(side?' joined '+side:''))
    pressed(btn,i===picked)
    for(const d of dots[digits[i]]){
      const dot=node(btn,'i',digits[i]==='0'?'ring':'')
      dot.style.gridArea=Math.ceil(d/3)+' / '+((d-1)%3+1)
    }
  }
  const list=node(board,'div','inventory')
  for(let a=0;a<=4;a++)for(let b=a;b<=4;b++){
    const taken=used.includes(''+a+b)
    node(list,'span',taken?'taken':'',a+'–'+b+(taken?' ✓':''))
  }
  defaultMessage='Join two neighbours. Tap a finished domino to lift it.'
  hintAction=()=>{
    const wrong=pairs.find(([a,b])=>!solution.some(p=>p.includes(a)&&p.includes(b)))
    if(wrong)return change(()=>{state.picked=null;pairs.splice(pairs.indexOf(wrong),1)},'Lifted a pair that would block the solution.')
    const next=solution.find(([a])=>!pairs.some(p=>p.includes(a)))
    change(()=>{state.picked=null;pairs.push(next)},'Placed '+pair(digits,...next).split('').join('–')+'.')
  }
  return score(pairs.length,15,'dominoes')
}
function groups(){
  if(mode&&state.errors>=4){lost=true;state.defeat='Four misses. Try this board again.'}
  const {found,picked,order}=state
  const difficulty=g=>/before|after|rhymes/i.test(g.title)?3:/things|can |with |keys|draw|shades/i.test(g.title)?2:/parts|on |in |an? /i.test(g.title)?1:0
  const remaining=puzzle.groups.filter(g=>!found.includes(g.title))
  for(const title of found){
    const band=node(board,'div','band')
    const rank=[...puzzle.groups].sort((a,b)=>difficulty(a)-difficulty(b)).findIndex(g=>g.title===title)
    band.dataset.rank=rank
    node(band,'b','',title)
    node(band,'span','',puzzle.groups.find(g=>g.title===title).set.join(' · '))
  }
  const rack=node(board,'div','rack')
  for(const word of order){
    if(!remaining.some(g=>g.set.includes(word)))continue
    const selected=picked.includes(word)
    const btn=button(rack,word,()=>{
      if(!selected&&picked.length===4)return say('Clear a word to choose another.')
      change(()=>selected?picked.splice(picked.indexOf(word),1):picked.push(word))
    },word.length>=8?'small':'')
    pressed(btn,selected)
  }
  const count=g=>g.set.filter(w=>picked.includes(w)).length
  button(tools,'Shuffle',()=>shuffle('order'))
  button(tools,'Clear',()=>change(()=>state.picked=[])).disabled=!picked.length
  button(tools,'Check group',()=>{
    const match=remaining.find(g=>count(g)===4)
    if(!match){
      if(mode){
        history=[]
        return change(()=>{state.errors=(state.errors||0)+1;state.picked=[]},'Miss · '+(3-(state.errors||0))+' tries left.',false)
      }
      animate(rack,[{translate:'-5px'},{translate:'5px'},{translate:'0'}])
      return say(remaining.some(g=>count(g)===3)?'One word away. Swap one and try again.':'Try a different combination.')
    }
    change(()=>{found.push(match.title);state.picked=[]},match.title+'!')
    animate(board.querySelectorAll('.band')[found.length-1],[{transform:'scale(.9)'},{transform:'scale(1)'}])
  },'primary').disabled=picked.length!==4
  hintAction=()=>{
    const group=remaining.sort((a,b)=>count(b)-count(a))[0]
    change(()=>state.picked=group.set.slice(0,Math.min(4,Math.max(2,count(group)+1))), 'Look for '+group.title.toLowerCase()+'.')
  }
  defaultMessage=picked.length?picked.length+' of 4 selected.':'Pick four related words, then check your group.'
  return score(found.length,4,'groups'+(mode?' · '+(4-(state.errors||0))+' lives':''))
}
function animate(el,frames){
  if(el&&!matchMedia('(prefers-reduced-motion: reduce)').matches)el.animate(frames,{duration:240,easing:'ease-out'})
}
function squares(){
  const {cells,picked}=state
  const grid=node(board,'div','square')
  let matched=0
  tap=i=>{
    if(picked===null||Math.floor(i/4)!==Math.floor(picked/4)||picked===i)
      return change(()=>state.picked=picked===i?null:i,'',false)
    change(()=>{state.cells=swap(cells,i,picked);state.picked=null})
    const buttons=board.querySelectorAll('button')
    for(const j of [i,picked])animate(buttons[j],[{translate:(buttons[i+picked-j].offsetLeft-buttons[j].offsetLeft)+'px'},{translate:'0'}])
  }
  for(const i of range(16)){
    const mirror=i%4*4+Math.floor(i/4)
    const match=mirror!==i&&cells[mirror]===cells[i]
    if(match&&i<mirror)matched++
    const btn=button(grid,cells[i],()=>tap(i),i===mirror?'diagonal':match?'match':'',
      'Row '+(1+Math.floor(i/4))+', column '+(1+i%4)+', '+cells[i]+(match?' matched':''))
    pressed(btn,picked===i)
  }
  hintAction=()=>{
    const i=[...cells].findIndex((v,j)=>v!==puzzle.answer[j])
    const j=cells.indexOf(puzzle.answer[i],i+1)
    change(()=>{state.cells=swap(cells,i,j);state.picked=null},'Swapped two letters in row '+(Math.floor(i/4)+1)+'.')
  }
  defaultMessage='Match the letters on opposite sides of the diagonal.'
  return score(matched,6,'mirror pairs')
}
function type(c){
  const {entry,found}=state
  if(c==='Enter'){
    if(entry.length<4)return say('Use at least four letters.')
    if(!entry.includes(puzzle.centre))return say('Include the centre letter '+puzzle.centre+'.')
    if(found.includes(entry))return say('Already found that word.')
    if(!puzzle.valid.has(entry))return say('That word isn’t in this puzzle’s dictionary.')
    change(()=>{found.push(entry);state.entry=''},new Set(entry).size===7?'Golden bee! You used every letter.':'Found '+entry+'!')
  }else if(c==='Backspace')change(()=>state.entry=entry.slice(0,-1),'',false)
  else if(!puzzle.root.includes(c))say('Use letters from the hive.')
  else if(entry.length<20)change(()=>state.entry+=c,'',false)
}
function honey(){
  const {letters,found,entry}=state
  puzzle.pool??=[...puzzle.valid].filter(w=>w.includes(puzzle.centre)&&[...w].every(c=>puzzle.root.includes(c)))
  const points=found.reduce((n,w)=>n+(w.length===4?1:w.length)+(new Set(w).size===7?7:0),0)
  const rank=['Scout','Gatherer','Forager','Keeper','Queen'][[2,5,10,20].filter(n=>found.length>=n).length]
  node(board,'div','badge',rank+' · '+points+' pts · '+Math.floor(found.length*100/puzzle.pool.length)+'% of '+puzzle.pool.length)

  const line=node(board,'div','entry',entry||'Your word')
  line.setAttribute('aria-live','polite')
  const hive=node(board,'div','hive')
  for(const c of [...letters.slice(0,3),puzzle.centre,...letters.slice(3)]){
    const centre=c===puzzle.centre
    button(hive,c,()=>type(c),centre?'centre':'',c+(centre?' centre letter':''))
  }
  const basket=node(board,'div','basket')
  for(const word of found)node(basket,'span','',word+(new Set(word).size===7?' 🐝':''))
  button(tools,'Delete',()=>type('Backspace')).disabled=!entry
  button(tools,'Shuffle',()=>shuffle('letters'))
  button(tools,'Enter',()=>type('Enter'),'primary').disabled=!entry
  hintAction=()=>{
    const next=[...puzzle.hints,puzzle.root].find(w=>!found.includes(w))
    if(!next)return say('Look for a new ending or double a letter.')
    change(()=>state.entry=next,'Try this word. Press Enter to collect it.')
    tools.lastElementChild.focus({preventScroll:true})
  }
  defaultMessage='Include '+puzzle.centre+' in every word. Letters can repeat.'
  if(found.length===6&&!state.bonus)line.textContent=found.some(w=>new Set(w).size===7)?'Golden bee!':'Hive complete!'
  if(state.bonus){
    button(tools,'Finish',()=>change(()=>state.bonus=false))
    if(found.length===puzzle.pool.length)state.bonus=false
  }
  score(found.length,state.bonus?puzzle.pool.length:Math.max(6,found.length),'words')
  return found.length>=6&&!state.bonus
}
document.addEventListener('keydown',e=>{
  if(done||lost||$('dialog[open]')||e.target.closest('select,input,textarea')||e.altKey||e.ctrlKey||e.metaKey)return
  if(e.target.closest('button')&&!board.contains(e.target)&&!tools.contains(e.target)&&e.key.startsWith('Arrow'))return
  if(onkey?.(e.key)){e.preventDefault();return}
  if(id==='honeycomb'){
    if(e.target.closest('input,textarea'))return
    if(e.key==='Enter'&&e.target.closest('button,a,summary')&&!e.target.closest('.hive'))return
    if(/^[a-z]$/i.test(e.key)||['Backspace','Enter'].includes(e.key)){
      if(e.key!=='Enter'&&e.target.closest('button'))e.target.blur()
      e.preventDefault()
      type(e.key.length===1?e.key.toUpperCase():e.key)
    }
    return
  }
  const width=puzzle.width||(id==='train-tracks'?size:id==='domino-pairs'?5:4)
  const dir={ArrowLeft:-1,ArrowRight:1,ArrowUp:-width,ArrowDown:width}[e.key]
  if(!dir||!board.contains(e.target))return
  const buttons=[...board.querySelectorAll('button')]
  e.preventDefault()
  buttons[buttons.indexOf(e.target)+dir]?.focus()
})
const renderers={'train-tracks':train,'word-groups':groups,'domino-pairs':domino,'word-squares':squares,honeycomb:honey}
start(validDay?wanted:challenge!==null||params.has('practice')?null:date())
