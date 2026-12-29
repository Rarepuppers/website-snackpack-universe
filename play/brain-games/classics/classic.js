'use strict'
const $=s=>document.querySelector(s)
const board=$('#board'), actions=$('#actions'), statusText=$('#status'), dialog=$('dialog'), select=$('select')
const names={eights:'Crazy Eights',five:'Five in a Row',bridges:'Bridges'}
const rules={
  eights:'Empty your hand first. Match rank or suit. Play an eight to call a new suit. If stuck, draw once and play the card if possible. When the stock runs out and everyone passes, fewest cards wins.',
  five:'Black goes first. Tap an intersection, then confirm your move. Make five or more in a straight line across, down or diagonally. Undo takes you back to your previous turn.',
  bridges:'Connect all islands in one network. Each number is the required total of bridges. Tap an island, then a blue neighbor repeatedly to cycle one, two or zero bridges. No crossings. Hint applies one step and explains it.'
}
let game,state,selected,timer,note
function add(parent,tag,text,cls=''){
  const el=document.createElement(tag)
  el.textContent=text
  el.className=cls
  parent.append(el)
  return el
}
function button(parent,text,click,cls=''){
  const el=add(parent,'button',text,cls)
  el.disabled=!click
  el.onclick=click
  return el
}
function action(text,click){return button(actions,text,click,actions.children.length?'':'primary')}
function later(fn){
  if($('details').open)statusText.textContent+=' · Close the rules to resume.'
  else if(!document.hidden&&!dialog.open)timer=setTimeout(fn,520)
}
function fresh(option=0){
  if(game==='eights')return Eights.start(option+2)
  if(game==='five')return {local:option===1,moves:[]}
  return {index:option,counts:Bridges.candidateEdges(Islands[option]).map(()=>0),history:[]}
}
function position(moves){
  let p=Five.initialPosition()
  for(const sq of moves){
    const next=Five.place(p,sq)
    if(next===p)throw Error('Invalid move')
    p=next
  }
  return p
}
function restore(raw){
  if(game==='eights')return Eights.restore(raw)
  const s=JSON.parse(raw)
  if(!s)return null
  if(game==='five'){
    if(typeof s.local!=='boolean'||!Array.isArray(s.moves)||s.moves.length>Five.N)return null
    position(s.moves)
  }else{
    if(!Number.isInteger(s.index)||!Islands[s.index]||!Array.isArray(s.history)||s.history.length>100)return null
    const p=Islands[s.index], edges=Bridges.candidateEdges(p)
    if(![s.counts,...s.history].every(c=>Bridges.validHashiCounts(p,edges,c)))return null
  }
  return s
}
function key(){return 'snackpack.private.v1.'+game+(window.BoardDay?.suffix(game)||'')}
function playCard(next){
  window.brainPlay?.('crazy-eights','start')
  commit(next)
}
function commit(next,keep=null,explanation='',restoring=false){
  const prior=state
  state=next
  selected=keep
  note=explanation
  try{localStorage.setItem(key(),JSON.stringify(state))}
  catch{$('#save').textContent='Local save unavailable. Keep this page open.'}
  render()
  if(!restoring){
    if(game==='eights' && next.outcome!=='playing') {
      const sizes=next.hands.map(h=>h.length), least=Math.min(...sizes)
      window.brainPlay?.('crazy-eights','complete',sizes[0]>least?{losses:1}:sizes.filter(n=>n===least).length>1?{draws:1}:{wins:1})
    }
    if(game==='five' && next.moves.length>prior.moves.length){
      const last=position(next.moves)
      const end=Five.statusAfter(last.board,last.last)
      if(end!=='playing') window.brainPlay?.('gomoku','complete',next.local?false:end==='draw'?{draws:1}:end==='win-1'?{wins:1}:{losses:1})
    }
    if(game==='bridges' && next.history.length>prior.history.length){
      const puzzle=Islands[next.index]
      const won=Bridges.isWin(puzzle,Bridges.candidateEdges(puzzle),next.counts)
      window.BoardDay?.mark('bridges',next.index,Islands.length,won)
      if(won) window.brainPlay?.('hashi','complete',{wins:1})
    }
  }
  if(game==='five'&&next.moves.length>0&&next.moves.length>prior?.moves?.length)TableArt.pop(board.querySelector('.last'))
  if(game==='eights'&&next.pile.length!==prior?.pile?.length)TableArt.pop(board.querySelector('.pile:not(.stock)'))
  if(game==='bridges'&&next.index===prior?.index){
    const i=next.counts.findIndex((v,k)=>v!==prior.counts[k])
    if(i>=0){
      const edge=Bridges.candidateEdges(Islands[next.index])[i]
      const islands=board.querySelectorAll('button')
      TableArt.pop(islands[edge.a]);TableArt.pop(islands[edge.b])
    }
  }
}
function option(){
  if(game==='eights')return state.hands.length-2
  return game==='five'?Number(state.local):state.index
}
function loadGame(){
  if(dialog.open)dialog.close('cancel')
  $('details').open=false
  const chosen=document.documentElement.dataset.only||location.hash.slice(1)
  game=Object.hasOwn(names,chosen)?chosen:'eights'
  document.body.className=game
  for(const a of document.links)a.toggleAttribute('aria-current',a.hash==='#'+game)
  $('h1').textContent=names[game]
  $('details p').textContent=rules[game]
  $('#new').textContent=game==='bridges'?'Choose puzzle':'New game'
  let saved
  try{saved=restore(localStorage.getItem(key()))}catch{}
  const daily=game==='bridges'?window.BoardDay?.index(game,Islands.length):null
  commit(daily!=null&&saved?.index!==daily?fresh(daily):saved||fresh(),null,'',true)
}
$('#new').onclick=()=>{
  clearTimeout(timer)
  select.replaceChildren()
  const options=game==='eights'?['2 players','3 players','4 players']:game==='five'?['Casual CPU','Pass & Play']:Islands.map((_,i)=>'Puzzle '+(i+1))
  options.forEach(t=>add(select,'option',t))
  select.selectedIndex=option()
  dialog.returnValue='cancel'
  dialog.showModal()
}
dialog.onclose=()=>dialog.returnValue==='start'?commit(fresh(select.selectedIndex)):render()
function eights(){
  const g=state, hand=g.hands[0], top=g.pile.at(-1)
  const active=g.outcome==='playing', human=active&&!g.turn&&selected===null
  const draw=human&&!hand.some(c=>Eights.fits(g,c))?()=>playCard(Eights.draw(g)):null
  g.hands.forEach((h,i)=>add($('#score'),'b',Eights.seat(i)+' · '+h.length))
  TableArt.players('crazy-eights',Array.from($('#score').children),active?g.turn:-1)
  const center=add(board,'div','','center')
  button(center,'Stock '+g.stock.length,g.stock.length?draw:null,'pile stock')
  TableArt.face(add(center,'div',Eights.label(top),'pile '+(Deck.isRed(top)?'red':'')),Eights.label(top))
  add(center,'strong',selected===null?Eights.suits[g.suit]:'Wild '+Eights.label(hand[selected]))
  add(board,'small',g.last||'First to empty their hand wins.')
  const cards=add(board,'div','','hand')
  hand.forEach((c,i)=>{
    const tap=()=>{
      if(c.r!==8||hand.length===1)playCard(Eights.play(g,i))
      else {selected=i;render()}
    }
    const card=button(cards,Eights.label(c),human&&Eights.fits(g,c)?tap:null,'card '+(Deck.isRed(c)?'red':''))
    card.setAttribute('aria-pressed',String(selected===i))
    TableArt.face(card,Eights.label(c))
  })
  statusText.textContent=Eights.message(g)
  if(!active)action('Play again',()=>commit(fresh(option())))
  else if(g.turn)later(()=>commit(Eights.cpu(g)))
  else if(selected!==null){
    statusText.textContent='Choose the next suit for '+Eights.label(hand[selected])
    Eights.suits.forEach((name,i)=>action(Deck.SUIT_SYMBOL[i]+' '+name,()=>playCard(Eights.play(g,selected,i))))
    action('Cancel',()=>{selected=null;render()})
  }else if(draw)action(g.stock.length?'Draw one':'Pass',draw)
}
function five(){
  const {moves,local}=state, p=position(moves), result=Five.statusAfter(p.board,p.last)
  const line=Five.winningLine(p.board,p.last), cpu=!local&&p.turn===2, done=result!=='playing'
  const color=['Empty','Black','White']
  const coord=i=>String.fromCharCode(65+i%15)+(Math.floor(i/15)+1)
  const place=sq=>{
    if(!cpu)window.brainPlay?.('gomoku','start')
    commit({local,moves:[...moves,sq]})
  }
  add($('#score'),'b',local?'Black':'You · Black')
  add($('#score'),'span',moves.length?'Last move · '+coord(p.last):'15 × 15')
  add($('#score'),'b',local?'White':'CPU · White')
  TableArt.players('gomoku',Array.from(document.querySelectorAll('#score b')),done?-1:p.turn-1)
  const grid=add(board,'div','','lattice')
  p.board.forEach((v,i)=>{
    const pick=()=>{selected=i;render()}
    const cell=button(grid,'',!v&&!done&&!cpu?pick:null,['','dark','light'][v])
    cell.setAttribute('aria-label',coord(i)+', '+color[v])
    if(line.includes(i))cell.classList.add('win')
    else if(i===selected)cell.classList.add('aim')
    else if(i===p.last)cell.classList.add('last')
  })
  statusText.textContent=done?(result==='draw'?'Draw':color[p.board[p.last]]+' wins!'):cpu?'White is thinking…':color[p.turn]+' to move'
  if(done)action('Play again',()=>commit(fresh(option())))
  else if(cpu)later(()=>place(Opponent.chooseMove(p,'casual')))
  else if(selected!==null)action('Place at '+coord(selected),()=>place(selected))
  else statusText.textContent+=' · Select a point'
  if(moves.length)action('Undo',()=>commit({local,moves:moves.slice(0,!local&&!cpu?-2:-1)}))
}
function bridges(){
  const {index,counts,history}=state, p=Islands[index], edges=Bridges.candidateEdges(p)
  const cross=Bridges.crossMapOf(edges), deg=Bridges.degrees(p,edges,counts)
  const done=Bridges.isWin(p,edges,counts)
  const matched=p.islands.filter((v,i)=>v.n===deg[i]).length
  add($('#score'),'b','Puzzle '+(index+1)+' / '+Islands.length)
  add($('#score'),'span',matched+' of '+deg.length+' matched')
  TableArt.progress('hashi',matched,deg.length)
  const grid=add(board,'div','','grid')
  const pct=n=>100*n/7+'%'
  const center=(el,c,r)=>Object.assign(el.style,{left:pct(c+.5),top:pct(r+.5)})
  edges.forEach(({r,c,r2,c2,horiz},i)=>{
    if(!counts[i])return
    const bar=add(grid,'div','','track'+(horiz?'':' vertical')+(counts[i]===2?' double':''))
    center(bar,(c+c2)/2,(r+r2)/2)
    bar.style.width=pct(Math.abs(c-c2)+Math.abs(r-r2))
  })
  function change(i,n,keep=null,explanation=''){
    const next=counts.slice()
    if(!explanation && n!==counts[i])window.brainPlay?.('hashi','start')
    next[i]=n
    commit({index,counts:next,history:[...history.slice(-99),counts]},keep,explanation)
  }
  p.islands.forEach(({r,c,n},i)=>{
    const edge=edges.findIndex(({a,b})=>a===selected&&b===i||b===selected&&a===i)
    const legal=edge>=0&&Bridges.canSet(counts,cross,edge,1)
    function choose(){
      note=''
      if(legal)return change(edge,(counts[edge]+1)%3,selected)
      if(edge>=0)note='Bridges cannot cross. Remove the crossing first.'
      else selected=selected===i?null:i
      render()
    }
    const el=button(grid,n,done?null:choose,deg[i]===n?'full':deg[i]>n?'over':'')
    el.setAttribute('aria-label','Row '+(r+1)+', column '+(c+1)+', '+deg[i]+' of '+n)
    if(!done&&selected===i)el.classList.add('picked')
    if(!done&&legal)el.classList.add('near')
    center(el,c,r)
  })
  statusText.textContent=done?'All islands connected.':note||(matched===deg.length?'Join the islands into one network.':
    selected===null?'Tap an island to see its neighbors.':Bridges.islandCue(p.islands[selected].n,deg[selected])+' Tap blue for 1 → 2 → 0.')
  if(done)action(index+1===Islands.length?'Back to puzzle 1':'Next puzzle',()=>commit(fresh((index+1)%Islands.length)))
  else action('Apply hint',()=>{
    const h=Bridges.nextHashiHint(p,edges,counts)
    if(h)change(h.edge,h.count,null,h.explanation)
  })
  if(history.length)action('Undo',()=>commit({index,counts:history.at(-1),history:history.slice(0,-1)}))
}
function render(){
  clearTimeout(timer)
  for(const el of [board,actions,$('#score')])el.replaceChildren()
  const screens={five,bridges,eights}
  screens[game]()
}
window.onhashchange=loadGame
document.onvisibilitychange=render
$('details').ontoggle=render
loadGame()
