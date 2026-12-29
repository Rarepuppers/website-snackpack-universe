'use strict'
const $=selector=>document.querySelector(selector)
const field=$('#field'), actions=$('#actions'), message=$('#status'), dialog=$('dialog')
const names={akari:'Akari',binairo:'Binairo','star-battle':'Star Battle',tents:'Tents & Trees',shikaku:'Shikaku'}
const help={
  akari:'Tap a square to place or remove a bulb. Light every open square. Light travels in straight lines until a wall. Bulbs cannot face one another. Each number counts bulbs immediately beside that wall, above or below it.',
  binairo:'Fill each row and column with three circles and three diamonds. No three identical shapes in a row. Completed rows must differ from each other, as must columns. Gold corners mark fixed clues. Circle means 0 and diamond means 1.',
  'star-battle':'Place one star in each row, column and outlined region. Stars cannot touch, even diagonally. Tap to cycle star, cross and blank.',
  tents:'Pair each tree with a separate tent directly above, below or beside it. Tents cannot touch, even diagonally. Match the row and column counts. Tap a tree to show open spots. Tap other squares to cycle tent, cross and blank.',
  shikaku:'Cover the grid with non-overlapping rectangles, each containing one number. The number gives the area. Select a number and tap its opposite corner. Hold to preview. Tap a 1 to fill it immediately.'
}
const colors=['#ffd7d4','#d7dafa','#cbefdd','#fff3b5','#e4d3f4','#ffdfb8','#c3e8f3','#f4d8ec','#c8d2fc']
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
function key(){return 'snackpack.logic.v1.'+slug+(window.BoardDay?.suffix(slug)||'')}
function empty(){if(slug==='binairo')return p.puzzle.slice();return slug==='shikaku'?{}:Array(p.n*p.n).fill(0)}
function valid(value){
  const inside=i=>Number.isInteger(i)&&i>=0&&i<p.n*p.n
  if(slug==='binairo')return Array.isArray(value)&&value.length===p.puzzle.length&&
    value.every((x,i)=>[-1,0,1].includes(x)&&(p.puzzle[i]===-1||p.puzzle[i]===x))
  if(slug==='akari')return Array.isArray(value)&&value.length===p.n*p.n&&
    value.every((x,i)=>x===0||x===1&&!p.walls.some(w=>w.cell===i))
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
  const daily=window.BoardDay?.index(slug,packs[slug].length)
  openPuzzle(daily??(Number.isInteger(i)&&packs[slug][i]?i:0))
}
function change(next,focus=null,playing=true){
  if(playing)window.BoardDay?.mark(slug,index,packs[slug].length,false)
  if(playing && !solved && JSON.stringify(board)!==JSON.stringify(next)) window.brainPlay?.(slug,'start')
  historyStack=[...historyStack.slice(-79),{board,selected}]
  const wasSolved=solved
  const previous=board
  board=next
  selected=focus
  draw()
  if(!wasSolved && solved) window.brainPlay?.(slug,'complete',{wins:1})
  for(const i of new Set([...Object.keys(previous),...Object.keys(board)])){
    if(previous[i]!==board[i])TableArt.pop(field.querySelector('[data-cell="'+i+'"]'))
  }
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
  const art={'★':'star-marker','🌲':'tree','⛺':'tent'}[glyph]
  const b=button(field,art?'':glyph,solved?null:click,cls)
  if(art)b.classList.add('art-'+art)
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
function drawBinary(){
  const result=binairo.validate(board,p.n)
  solved=result.solved
  board.forEach((v,i)=>{
    const fixed=p.puzzle[i]!==-1
    const b=cell(i,'',(['circle','diamond'][v]||'blank')+(fixed?', given':''),
      fixed?null:()=>cycle(i),v===-1?'':v?'diamond':'circle')
    if(fixed)b.classList.add('fixed')
    if(result.errors.has(i))b.classList.add('wrong')
  })
  if(!solved)button(actions,'Hint',()=>{
    const hint=binairo.binairoHint(board,p)
    if(!hint)return
    const next=board.slice()
    next[hint.index]=hint.value
    change(next,null,false)
    if(!solved)message.textContent=hint.message.replace(' = 0.', ' = circle.').replace(' = 1.', ' = diamond.')
  })
  TableArt.progress(slug,board.filter(x=>x!==-1).length,board.length)
  return [board.filter(x=>x!==-1).length+' / '+board.length+' filled',result.conflict||'Tap to cycle circle, diamond and blank. Balance each line.']
}
function drawLights(){
  const walls=akari.wallMap(p), bulbs=new Set(board.flatMap((x,i)=>x?[i]:[]))
  const lit=akari.litCells(p,bulbs), conflicts=akari.conflictBulbs(p,bulbs)
  const states=akari.numberedWallStates(p,bulbs), total=akari.openCells(p).length
  solved=akari.isAkariSolved(p,bulbs)
  board.forEach((v,i)=>{
    if(walls.has(i)){
      const state=states.find(s=>s.cell===i)
      cell(i,walls.get(i)??'',state?'wall, '+state.bulbs+' of '+state.clue+' bulbs':'wall',null,
        'wall'+(state?.over?' over':state?.satisfied?' ok':''))
    }else{
      const b=cell(i,'',v?'bulb':lit.has(i)?'lit':'unlit',()=>{
        const next=board.slice()
        next[i]=1-v
        change(next)
      },lit.has(i)?'light':'')
      if(v)b.classList.add('bulb')
      if(conflicts.has(i))b.classList.add('bad','wrong')
    }
  })
  if(!solved)button(actions,'Reveal',()=>{
    const solution=akari.solveAkari(p)
    const i=Array.from(bulbs).find(k=>!solution.has(k))??Array.from(solution).find(k=>!bulbs.has(k))
    const next=board.slice()
    next[i]=1-next[i]
    change(next,null,false)
    if(!solved)message.textContent='Reveal · '+(next[i]?'Placed':'Removed')+' a bulb in row '+(1+Math.floor(i/p.n))+', column '+(1+i%p.n)+'.'
  })
  TableArt.progress(slug,lit.size,total)
  return [lit.size+' / '+total+' lit',akari.lightingCue(states,conflicts,total-lit.size)]
}
function drawStars(){
  const result=stars.validate(board,p.region,p.n,1)
  solved=result.solved
  board.forEach((v,i)=>{
    const bad=result.errors.has(i)
    const b=cell(i,['','★','×'][v],['blank','star','cross'][v]+(bad?', conflict':''),()=>cycle(i),bad?'bad':v===2?'mark':'')
    region(b,i,p.region,colors[p.region[i]])
  })
  TableArt.progress(slug,board.filter(x=>x===1).length,p.n)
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
  TableArt.progress(slug,placed.size,p.tents.length)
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
  TableArt.progress(slug,result.covered,result.total)
  return [result.covered+' / '+result.total+' covered',cue]
}
function draw(){
  const focus=document.activeElement?.dataset.cell
  field.replaceChildren()
  actions.replaceChildren()
  field.style.setProperty('--cols',p.n+Number(slug==='tents'))
  field.setAttribute('aria-label',names[slug]+' puzzle '+(index+1))
  $('#score b').textContent=(slug==='star-battle'?p.mode+' · ':'')+'Puzzle '+(index+1)+' / '+packs[slug].length
  const screens={'star-battle':drawStars,shikaku:drawRects,tents:drawTents,binairo:drawBinary,akari:drawLights}
  const info=screens[slug]()
  if(solved){
    window.BoardDay?.mark(slug,index,packs[slug].length,true)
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
  button(actions,solved?'Replay':'Reset',solved||historyStack.length?()=>change(empty(),null,false):null)
  write(key()+'.'+p.id,{board,selected,history:historyStack})
  if(focus!==undefined)field.querySelector('[data-cell="'+focus+'"]')?.focus({preventScroll:true})
}
function showPicker(){
  const picker=$('#picker')
  picker.replaceChildren()
  packs[slug].forEach((b,i)=>{
    if(slug==='star-battle'&&packs[slug][i-1]?.mode!==b.mode){
      const label=document.createElement('b')
      label.textContent=b.mode.toUpperCase()+' · '+b.n+'×'+b.n
      label.style.gridColumn='1 / -1'
      picker.append(label)
    }
    const done=completed.has(b.id)
    button(picker,(i+1)+(done?' ✓':''),()=>openPuzzle(i),(done?'done ':'')+(i===index?'here':''))
  })
  dialog.showModal()
}
$('#choose').onclick=showPicker
window.onhashchange=load
load()
