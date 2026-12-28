import {edition,range,near,pair,allowedTrack,swap,mix} from './engine.js'
const id=document.body.dataset.puzzle
const $=s=>document.querySelector(s)
const board=$('#board'),tools=$('#tools'),result=$('#result'),name=$('h1').textContent
const data=(await import('./'+id+'.js')).default
const date=()=>new Date().toISOString().slice(0,10)
const params=new URLSearchParams(location.search)
const wanted=params.get('daily')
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
  n.onclick=()=>{if(!done)act()}
  n.disabled=done
  return n
}
function say(text){$('#message').textContent=text}
function score(n,total,what){
  $('#score').textContent=n+' / '+total+' '+what
  $('#bar').style.width=(n*100/total)+'%'
  return n===total
}
function save(){
  try{localStorage.setItem(key,JSON.stringify({day,number,state,hints,done}))}
  catch{$('#save').textContent='Local storage is unavailable. Keep this tab open to continue.'}
}
function start(daily,fresh=false){
  day=daily||null
  key='sp.puzzle.v1.'+id+(day?(day===date()?'.daily':'.archive'):'.practice')
  let old
  try{old=JSON.parse(localStorage.getItem(key))}catch{}
  if(fresh||old?.day!==day)old=null
  number=day?Date.parse(day)/86400000:old?.number??rand(10000000)
  puzzle=edition(id,data,number)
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
  save()
}
function change(fn,feedback='',remember=true){
  if(done)return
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
  const focus=document.activeElement
  const which=board.contains(focus)?board:tools.contains(focus)?tools:null
  const index=which?[...which.querySelectorAll('button')].indexOf(focus):-1
  board.replaceChildren()
  tools.replaceChildren()
  tap=null
  const won=renderers[id]()
  if(won){
    done=true
    board.querySelectorAll('button').forEach(b=>b.disabled=true)
    tools.replaceChildren()
    say('Solved! '+(hints?hints+' hint'+(hints===1?'':'s')+' used.':'No hints needed.'))
    result.hidden=false
    if(day===date()){
      const store=window.SnackPackStore
      const best=Math.min(hints,Number(store.get(id,'best')??hints))
      store.set(id,'best',best)
      node(result,'strong','best','Daily best · '+best+' hint'+(best===1?'':'s'))
    }
    const again=node(result,'button','primary','New practice puzzle')
    again.onclick=()=>start(null,true)
    const link=node(result,'a','','More daily puzzles →')
    link.href='../daily/'
    if(!restoring){
      window.SnackPack?.celebrate?.()
      window.SnackPackAudio?.play('win')
      board.classList.remove('win')
      void board.offsetWidth
      board.classList.add('win')
    }
    window.SnackPackShare.result({mount:result,game:name,headline:'Solved · '+hints+' hint'+(hints===1?'':'s'),puzzle:day,dailyDate:restoring?null:day})
  }else{
    board.classList.remove('win')
    say(feedback||defaultMessage)
    if(index>=0)which.querySelectorAll('button')[index]?.focus({preventScroll:true})
  }
  $('#undo').disabled=!history.length||done
  $('.actions').hidden=done
}
$('#daily').onclick=()=>{if(day!==date())start(date())}
$('#practice').onclick=()=>{if(day)start(null)}
$('#undo').onclick=()=>{if(history.length&&!done){state=history.pop();draw();save()}}
$('#hint').onclick=()=>{if(!done){hints++;hintAction();save()}}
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
  const edge=j=>({1:[100,50],'-1':[0,50],6:[50,100],'-6':[50,0]})[j-cell]
  const a=edge(links[0]),b=links.length>1?edge(links[1]):[50,50]
  const d='M'+a+' Q50 50 '+b
  n.innerHTML='<svg viewBox="0 0 100 100" aria-hidden="true"><path d="'+d+'" stroke="#995027" stroke-width="48" stroke-dasharray="9 10"/><path d="'+d+'" stroke="#253748" stroke-width="31"/><path d="'+d+'" stroke="#fff2cc" stroke-width="19"/></svg>'
}
function train(){
  const {path,fixed,rows,cols}=puzzle,{route,marks}=state
  const end=path.at(-1),last=route.at(-1)
  const grid=node(board,'div','tracks')
  node(grid,'span','')
  function total(goal,fn){
    const count=route.filter(fn).length
    const tag=node(grid,'span','total '+(count===goal?'met':count>goal?'over':''),goal)
    tag.title=count+' of '+goal
    tag.setAttribute('aria-label',tag.title)
  }
  cols.forEach((v,x)=>total(v,i=>i%6===x))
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
    const exceeds=route.filter(v=>v%6===i%6).length>=cols[i%6]||
      route.filter(v=>Math.floor(v/6)===Math.floor(i/6)).length>=rows[Math.floor(i/6)]
    if(exceeds)return say('That line is full. Try another direction or rewind.')
    if(i===end&&(route.length!==path.length-1||[...fixed.keys()].some(v=>!route.includes(v))))return say('Too early for B. Meet all the totals first.')
    change(()=>{route.push(i);state.marks=marks.filter(v=>v!==i)})
  }
  for(const i of range(36)){
    const y=Math.floor(i/6),x=i%6
    if(!x)total(rows[y],v=>Math.floor(v/6)===y)
    const j=route.indexOf(i),station=i===path[0]?'A':i===end?'B':''
    const links=fixed.get(i)||(j>=0?[route[j-1],route[j+1]].filter(v=>v!=null):[])
    const n=button(grid,'',()=>tap(i),'track'+(fixed.has(i)?' fixed':'')+(j>=0?' laid':'')+(i===last?' engine':''),
      'Row '+(y+1)+', column '+(x+1)+' '+(station||'')+(i===last?' train':'')+(j>=0?' on route':'')+(fixed.has(i)?' fixed '+links.map(v=>({1:'right','-1':'left',6:'down','-6':'up'})[v-i]).join(' and '):'')+(marks.includes(i)?' excluded':''))
    n.dataset.cell=i
    if(links.length)railArt(n,i,links)
    if(station)node(n,'b','station',station)
    else if(i===last){
      const engine=node(n,'span','locomotive')
      engine.innerHTML='<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M6 8h19v26H6zM24 19h17v15H24z" fill="#cd4023" stroke="#612917" stroke-width="2"/><path d="M9 12h11v10H9z" fill="#ffec9c"/><path d="M3 6h24m5 5h10m-5 0v8M4 34h40" stroke="#25364a" stroke-width="5" stroke-linecap="round"/><g fill="#ffdb70" stroke="#25364a" stroke-width="4"><circle cx="14" cy="37" r="6"/><circle cx="34" cy="37" r="5"/></g></svg>'
      const step=i-route[j-1]
      engine.style.setProperty('--from-x',(-step%6*115)+'%')
      engine.style.setProperty('--from-y',(-Math.trunc(step/6)*115)+'%')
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
  if(!target||done||markMode)return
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
  const {found,picked,order}=state
  const remaining=puzzle.groups.filter(g=>!found.includes(g.title))
  for(const title of found){
    const band=node(board,'div','band')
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
  return score(found.length,4,'groups')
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
    const next=puzzle.hints.find(w=>!found.includes(w))
    change(()=>state.entry=next,'Try this word. Press Enter to collect it.')
    tools.lastElementChild.focus({preventScroll:true})
  }
  defaultMessage='Include '+puzzle.centre+' in every word. Letters can repeat.'
  if(found.length===6)line.textContent=found.some(w=>new Set(w).size===7)?'Golden bee!':'Hive complete!'
  return score(found.length,6,'words')
}
document.addEventListener('keydown',e=>{
  if(done||e.altKey||e.ctrlKey||e.metaKey)return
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
  const width=id==='train-tracks'?6:id==='domino-pairs'?5:4
  const dir={ArrowLeft:-1,ArrowRight:1,ArrowUp:-width,ArrowDown:width}[e.key]
  if(!dir||!board.contains(e.target))return
  const buttons=[...board.querySelectorAll('button')]
  e.preventDefault()
  buttons[buttons.indexOf(e.target)+dir]?.focus()
})
const renderers={'train-tracks':train,'word-groups':groups,'domino-pairs':domino,'word-squares':squares,honeycomb:honey}
start(validDay?wanted:date())
