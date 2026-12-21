'use strict'
const $=selector=>document.querySelector(selector)
const field=$('#field'), actions=$('#actions'), message=$('#status'), dialog=$('dialog')
const names={'star-battle':'Star Battle',tents:'Tents & Trees',shikaku:'Shikaku'}
const help={
  'star-battle':'Place one star in each row, column and outlined region. Stars cannot touch, even diagonally. Tap to cycle star, cross and blank.',
  tents:'Pair each tree with a separate tent directly above, below or beside it. Tents cannot touch, even diagonally. Match the row and column counts. Tap a tree to show open spots. Tap other squares to cycle tent, cross and blank.',
  shikaku:'Cover the grid with non-overlapping rectangles, each containing one number. The number gives the area. Select a number and tap its opposite corner. Hold to preview. Tap a 1 to fill it immediately.'
}
const colors=['#ffd7d4','#d7dafa','#cbefdd','#fff3b5','#e4d3f4','#ffdfb8','#c3e8f3','#f4d8ec']
let slug,index,p,board,historyStack,selected,solved,completed
const memory=new Map()
function read(key){
  if(memory.has(key))return memory.get(key)
  try{return JSON.parse(localStorage.getItem(key))}catch{return null}
}
function write(key,data){
  memory.set(key,data)
  try{localStorage.setItem(key,JSON.stringify(data))}
  catch{$('#save').textContent='Storage unavailable. Progress lasts until you close this page.'}
}
function key(){return 'snackpack.logic.v1.'+slug}
function empty(){return slug==='shikaku'?{}:Array(p.n*p.n).fill(0)}
function valid(value){
  const inside=i=>Number.isInteger(i)&&i>=0&&i<p.n*p.n
  if(slug!=='shikaku')return Array.isArray(value)&&value.length===p.n*p.n&&
    value.every((x,i)=>[0,1,2].includes(x)&&(!x||!p.trees?.includes(i)))
  // Store opposite corners only. Never accept arbitrary rectangle coordinates.
  return value&&typeof value==='object'&&!Array.isArray(value)&&Object.entries(value).every(([c,end])=>{
    const clue=p.clues.find(v=>String(v.cell)===c)
    return clue&&inside(end)&&(clue.area===1?end===clue.cell:!p.clues.some(v=>v.cell===end))
  })
}
function validSnapshot(s){
  if(!valid(s?.board))return false
  return s.selected===null||(slug==='shikaku'&&p.clues.some(c=>c.cell===s.selected))||
    (slug==='tents'&&p.trees.includes(s.selected))
}
function openPuzzle(i){
  if(dialog.open)dialog.close()
  index=i
  p=packs[slug][index]
  const data=read(key()+'.'+p.id)
  const ok=validSnapshot(data)
  board=ok?data.board:empty()
  selected=ok?data.selected:null
  historyStack=ok&&Array.isArray(data.history)&&data.history.length<=80&&data.history.every(validSnapshot)?data.history:[]
  write(key()+'.current',index)
  draw()
}
function load(){
  slug=Object.hasOwn(names,location.hash.slice(1))?location.hash.slice(1):'star-battle'
  for(const a of document.querySelectorAll('nav a')){
    if(a.hash==='#'+slug)a.setAttribute('aria-current','page')
    else a.removeAttribute('aria-current')
  }
  $('h1').textContent=names[slug]
  $('details p').textContent=help[slug]
  $('details').open=false
  const saved=read(key()+'.solved')
  completed=new Set(Array.isArray(saved)?saved.filter(id=>packs[slug].some(b=>b.id===id)):[])
  const i=read(key()+'.current')
  openPuzzle(Number.isInteger(i)&&packs[slug][i]?i:0)
}
function change(next,focus=null){
  historyStack=[...historyStack.slice(-79),{board,selected}]
  board=next
  selected=focus
  draw()
}
function button(parent,label,fn,cls=''){
  const b=document.createElement('button')
  b.type='button'
  b.textContent=label
  b.className=cls
  b.disabled=!fn
  b.onclick=fn
  parent.append(b)
  return b
}
function cell(i,glyph,label,click,cls=''){
  const b=button(field,glyph,solved?null:click,cls)
  b.dataset.cell=i
  b.setAttribute('aria-label','Row '+(Math.floor(i/p.n)+1)+', column '+(i%p.n+1)+', '+label)
  if(i===selected)b.classList.add('picked')
  return b
}
function cycle(i){
  const next=board.slice()
  next[i]=(next[i]+1)%3
  change(next)
}
function region(b,i,groups,color){
  const n=p.n, id=groups[i]
  b.style.setProperty('--fill',color)
  if(i%n&&id!==groups[i-1])b.style.borderLeft='2px solid #443653'
  if(i>=n&&id!==groups[i-n])b.style.borderTop='2px solid #443653'
}
function summary(progress,text){
  $('#score span').textContent=progress
  message.textContent=solved?'Solved! '+completed.size+' of '+packs[slug].length+' complete.':text
}
function drawStars(){
  const result=stars.validate(board,p.region,p.n,1)
  solved=result.solved
  board.forEach((v,i)=>{
    const bad=result.errors.has(i)
    const b=cell(i,['','★','×'][v],['blank','star','cross'][v]+(bad?', conflict':''),()=>cycle(i),bad?'bad':v===2?'mark':'')
    region(b,i,p.region,colors[p.region[i]])
  })
  return [board.filter(x=>x===1).length+' / '+p.n+' stars',result.conflict||'One star per row, column and region. No touching.']
}
function drawTents(){
  const positions=v=>new Set(board.flatMap((x,i)=>x===v?[i]:[]))
  const placed=positions(1), options=tents.treeOptions(p,selected,placed,positions(2))
  solved=tents.isTentSolved(p,placed)
  function count(target,actual){
    const el=document.createElement('span')
    el.className='count '+(target===actual?'ok':actual>target?'over':'')
    el.textContent=target
    field.append(el)
  }
  count('','')
  tents.colCounts(p).forEach((n,c)=>count(n,tents.colProgress(p,placed,c)))
  const rows=tents.rowCounts(p)
  board.forEach((v,i)=>{
    const r=Math.floor(i/p.n)
    if(i%p.n===0)count(rows[r],tents.rowProgress(p,placed,r))
    if(p.trees.includes(i)){
      cell(i,'🌲','tree',()=>{selected=selected===i?null:i;draw()},'tree')
    }else{
      const bad=v===1&&tents.touchesTent(placed,i,p.n)
      cell(i,['','⛺','×'][v],options.has(i)?'open spot':['blank','tent','cross'][v],()=>cycle(i),
        bad?'bad':options.has(i)?'option':v===2?'mark':'')
    }
  })
  const prompt=selected===null?'Tap a tree for options. Tap a square to pitch a tent.':
    (options.size===1?'1 open spot':options.size+' open spots')+' · Tap the tree to deselect'
  return [placed.size+' / '+p.tents.length+' tents',tents.tentConflict(p,placed)||prompt]
}
function drawRects(){
  const clues=shikaku.clueMap(p), rects={}, groups=Array(p.n*p.n).fill(-1)
  p.clues.forEach(({cell:i},j)=>{
    if(board[i]===undefined)return
    rects[i]=shikaku.makeRect(p,i,board[i])
    for(const k of shikaku.rectCells(rects[i],p.n))groups[k]=j
  })
  const result=shikaku.validateShikaku(p,rects)
  solved=result.solved
  const cue=shikaku.rectangleCue(p,rects,selected)
  function choose(i){
    if(clues.get(i)===1&&board[i]===undefined)return change({...board,[i]:i},i)
    if(clues.has(i)){selected=i;draw()}
    else if(selected!==null&&clues.get(selected)>1)change({...board,[selected]:i},selected)
  }
  groups.forEach((group,i)=>{
    const clue=clues.get(i), bad=result.overlapCells.has(i)||group>=0&&result.invalidClues.has(p.clues[group].cell)
    const b=cell(i,clue??'',clue?'area '+clue:'corner',()=>choose(i),bad?'bad':'')
    region(b,i,groups,group<0?'#fffdf6':colors[group%colors.length])
    if(!solved&&!clue&&selected!==null&&clues.get(selected)>1){
      b.onpointerdown=()=>{
        const rect=shikaku.makeRect(p,selected,i)
        for(const k of shikaku.rectCells(rect,p.n))field.children[k].classList.add('preview')
        message.textContent='Area '+shikaku.rectArea(rect)+' · Target '+clues.get(selected)
      }
      b.onpointerleave=b.onpointercancel=b.onpointerup=()=>{
        if(!b.isConnected||!field.querySelector('.preview'))return
        for(const item of field.querySelectorAll('.preview'))item.classList.remove('preview')
        message.textContent=cue
      }
    }
  })
  return [result.covered+' / '+result.total+' covered',cue]
}
function draw(){
  const focus=document.activeElement?.dataset.cell
  field.replaceChildren()
  actions.replaceChildren()
  field.style.setProperty('--cols',p.n+Number(slug==='tents'))
  field.setAttribute('aria-label',names[slug]+' puzzle '+(index+1))
  $('#score b').textContent='Puzzle '+(index+1)+' / '+packs[slug].length
  const info=slug==='tents'?drawTents():slug==='shikaku'?drawRects():drawStars()
  if(solved){
    completed.add(p.id)
    write(key()+'.solved',[...completed])
    const bank=packs[slug]
    let next=(index+1)%bank.length
    while(completed.size<bank.length&&completed.has(bank[next].id))next=(next+1)%bank.length
    if(completed.size<bank.length)button(actions,'Next puzzle',()=>openPuzzle(next),'primary')
    else button(actions,'All puzzles ✓',showPicker,'primary')
  }
  summary(...info)
  if(!solved){
    button(actions,'Undo',historyStack.length?()=>{({board,selected}=historyStack.pop());draw()}:null)
    if(slug==='shikaku'&&selected!==null&&board[selected]!==undefined){
      button(actions,'Clear',()=>{const copy={...board};delete copy[selected];change(copy,selected)})
    }
  }
  button(actions,solved?'Replay':'Reset',solved||historyStack.length?()=>change(empty()):null)
  write(key()+'.'+p.id,{board,selected,history:historyStack})
  if(focus!==undefined)field.querySelector('[data-cell="'+focus+'"]')?.focus({preventScroll:true})
}
function showPicker(){
  const picker=$('#picker')
  picker.replaceChildren()
  packs[slug].forEach((b,i)=>{
    const done=completed.has(b.id)
    button(picker,(i+1)+(done?' ✓':''),()=>openPuzzle(i),(done?'done ':'')+(i===index?'here':''))
  })
  dialog.showModal()
}
$('#choose').onclick=showPicker
window.onhashchange=load
load()
