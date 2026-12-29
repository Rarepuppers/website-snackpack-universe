'use strict'
const $ = id => document.getElementById(id)
const board = $('board'), actions = $('actions'), dialog = document.querySelector('dialog')
const titles = {gin:'Gin Rummy', mancala:'Mancala', boxes:'Dots & Boxes'}
const help = {
  gin:'Draw a card, then tap one to discard. Keep a card taken from the discard pile for this turn. Green marks sets of three or four and runs of three or more in a suit. Aces are low. Unmatched cards count as deadwood. Knock at 10 or less. The defender automatically lays off eligible cards before scoring the difference. Gin scores 25 extra and prevents layoffs. A defender who ties or beats a knock earns 25 extra.',
  mancala:'Play the bottom row toward the right store. The top row plays toward the left. Tap to preview, then confirm. Skip the other store. Finish in your store to go again. Finish in an empty pit on your side to capture it and the stones opposite if that pit contains stones. When one side empties, sweep remaining stones into their own store.',
  boxes:'Draw a line between two dots. Close the fourth side to claim a box and take another turn. Two boxes can share a final line. Near a junction, confirm the gold line or choose another. The thick line marks the last move. Most boxes wins.'
}
let kind, game, pending, timer
const instructions=document.querySelector('details')
function waitForCpu(fn,delay){
  if(instructions.open) $('status').textContent='Close the rules to resume.'
  const paused=()=>document.hidden || instructions.open || dialog.open
  if(!paused())timer=setTimeout(()=>{if(!paused())fn()},delay)
}
function resumeCpu(){
  if(game.turn===1&&!game.local&&!dialog.open&&!game.finished&&!['roundover','gameover'].includes(game.phase))render()
}
document.addEventListener('visibilitychange',resumeCpu)
instructions.addEventListener('toggle',resumeCpu)
const key = ()=>'sp.pilot.'+kind+'.v1'
function button(parent,text,fn,cls=''){
  const b=document.createElement('button')
  b.textContent=text
  b.className=cls
  b.disabled=!fn
  b.onclick=fn
  parent.append(b)
  return b
}
const action=(text,fn,style='primary')=>button(actions,text,fn,style)
function validSave(s){
  if(!s||![0,1].includes(s.turn)||!['casual','standard','sharp'].includes(s.difficulty))return false
  if(kind==='mancala')return ['playing','gameover'].includes(s.phase)&&typeof s.local==='boolean'&&
    Array.isArray(s.lastSown)&&Array.isArray(s.board)&&s.board.length===14&&s.board.every(i=>Number.isInteger(i)&&i>=0)&&
    s.board.reduce((a,b)=>a+b,0)===48&&(s.phase!=='playing'||Mancala.legalMoves(s.board,s.turn).length>0)
  if(s.phase==='roundover'||s.phase==='gameover'){
    const r=s.result
    if(!r||!['draw','knock','undercut','gin'].includes(r.kind)||!Number.isInteger(r.points)||
      (r.laidOff!=null&&!Array.isArray(r.laidOff)))return false
  }
  if(!['draw','discard','roundover','gameover'].includes(s.phase)||![50,100,250].includes(s.target)||
    !Array.isArray(s.hands)||s.hands.length!==2||!s.hands.every((h,i)=>Array.isArray(h)&&h.length===(s.phase==='discard'&&s.turn===i?11:10))||
    !Array.isArray(s.scores)||s.scores.length!==2||!s.scores.every(Number.isInteger)||!Number.isInteger(s.round)||
    !Array.isArray(s.stock)||!Array.isArray(s.discard)||s.stock.length<2)return false
  const cards=[...s.hands.flat(),...s.stock,...s.discard]
  return cards.length===52&&cards.every(c=>Number.isInteger(c.r)&&c.r>=2&&c.r<=14&&[0,1,2,3].includes(c.s))&&
    new Set(cards.map(Gin.cardId)).size===52
}
function start(){
  const level=$('level').value
  if(kind==='gin')return commit(Gin.createGame(level,+$('target').value))
  if(kind==='mancala')return commit(Mancala.createGame(level==='local'?'standard':level,level==='local'))
  commit(Boxes.create(+$('n').value,level==='local'))
}
function openGame(){
  instructions.open=false
  const chosen=document.documentElement.dataset.only||location.hash.slice(1)
  kind=Object.hasOwn(titles,chosen)?chosen:'gin'
  document.body.className=kind
  document.querySelector('h1').textContent=titles[kind]
  document.querySelectorAll('nav a').forEach(a=>a.toggleAttribute('aria-current',a.hash==='#'+kind))
  $('help').textContent=help[kind]
  $('length').hidden=kind!=='gin'
  $('size').hidden=kind!=='boxes'
  for(const o of $('level').options){
    o.hidden=o.value==='local'?kind==='gin':kind==='boxes'&&o.value!=='standard'
  }
  $('level').value='standard'
  try{
    const raw=localStorage.getItem(key())
    const s=kind==='boxes'?Boxes.restore(raw):JSON.parse(raw)
    if(s&&(kind==='boxes'||validSave(s)))return commit(s,true)
  }catch{}
  start()
}
function settings(){
  $('level').value=game.local?'local':game.difficulty||'standard'
  $('target').value=game.target||50
  $('n').value=game.n||3
}
$('new').onclick=()=>{settings();clearTimeout(timer);dialog.returnValue='';dialog.showModal()}
dialog.onclose=()=>dialog.returnValue==='start'?start():render()
function humanMove(next){
  window.brainPlay?.({gin:'gin-rummy',mancala:'mancala',boxes:'dots-and-boxes'}[kind],'start')
  commit(next)
}
function commit(next,restoring=false){
  if(!restoring && (next.phase==='gameover' || next.finished))
  {
    const who=kind==='boxes'?Math.sign(next.score[1]-next.score[0]):next.winner===0?-1:next.winner===1?1:0
    window.brainPlay?.({gin:'gin-rummy',mancala:'mancala',boxes:'dots-and-boxes'}[kind],'complete',
      next.local?false:who===0?{draws:1}:who<0?{wins:1}:{losses:1})
  }
  pending=null
  const old=game
  game=next
  try{
    localStorage.setItem(key(),JSON.stringify(game))
    $('save').textContent='Saved in this browser · Private preview'
  }catch{$('save').textContent='Storage unavailable. Keep this tab open.'}
  render()
  if(kind==='gin')TableArt.pop(board.querySelector('.pile:not(.stock)'))
  if(kind==='mancala'&&old?.board&&game.lastSown.length&&window.tabletop){
    const path=game.lastSown, beat=Math.min(86,420/path.length)
    const destination=i=>i===6||i===13?board.querySelector(i===6?'.store.you':'.store.cpu'):board.querySelector('[data-pit="'+i+'"]')
    // The first drop follows the emptied pit. The other player's store is skipped.
    const start=path[0]===0?12:path[0]===7?5:path[0]-1
    function toss(from,to,delay){
      const source=destination(from).getBoundingClientRect()
      const target=destination(to),r=target.getBoundingClientRect()
      const bead=add('i','gem flight','',target)
      const x=source.x+source.width/2-r.x-r.width/2,y=source.y+source.height/2-r.y-r.height/2
      const flight=window.tabletop.animate(bead,[
        {transform:'translate('+x+'px,'+y+'px)',opacity:1},
        {transform:'translate('+x/2+'px,'+(y/2-24)+'px)',opacity:1},
        {transform:'none',opacity:.9}],160,delay)
      if(flight)flight.onfinish=()=>bead.remove()
      else bead.remove()
    }
    path.forEach((i,j)=>{
      toss(start,i,j*beat)
      window.tabletop.animate(destination(i),[{filter:'brightness(1.55)'},{filter:'none'}],155,j*beat+115)
    })
    if(game.captured){
      const last=path.at(-1)
      for(let j=0;j<Math.min(game.captured,6);j++)toss(j?12-last:last,old.turn?13:6,(path.length-1)*beat+120+j*15)
    }
    if(game.captured||game.extraTurn)window.tabletop.animate(destination(old.turn?13:6),[{scale:'1'},{scale:'1.04',filter:'brightness(1.5)'},{scale:'1'}],200,path.length*beat)
  }
  if(kind==='boxes')TableArt.pop(board.querySelectorAll('.edge')[game.moves.at(-1)])
}
function render(){
  clearTimeout(timer)
  const focus=board.contains(document.activeElement)||actions.contains(document.activeElement)
  board.replaceChildren()
  actions.replaceChildren()
  if(kind==='gin')gin()
  else if(kind==='mancala')mancala()
  else boxes()
  if(focus)(actions.querySelector('button')||board.querySelector('button:enabled'))?.focus({preventScroll:true})
}
function score(scores,label){
  const names=game.local?['Player 1','Player 2']:['You','CPU']
  $('score').replaceChildren(...[0,1].map(i=>Object.assign(document.createElement('b'),{textContent:names[i]+' · '+scores[i]})))
  $('score').firstChild.after(document.createTextNode(label))
  TableArt.players({gin:'gin-rummy',boxes:'dots-and-boxes',mancala:'mancala'}[kind],Array.from($('score').children),game.finished||game.phase==='gameover'?-1:game.turn)
}
function result(message){
  $('status').textContent=message
  action('Play again',()=>{settings();start()})
}
function add(tag,cls='',text='',parent=board){
  const node=document.createElement(tag)
  node.className=cls
  node.textContent=text
  parent.append(node)
  return node
}
function gin(){
  const g=game, me=g.hands[0], cpu=g.turn===1, draw=g.phase==='draw'
  const over=g.phase.endsWith('over')
  score(g.scores,'Round '+g.round+' · To '+g.target)
  const top=Gin.topDiscard(g)
  const row=add('div','center')
  const stock=button(row,g.stock.length,draw&&!cpu?()=>humanMove(Gin.drawFromStock(g)):null,'pile stock')
  stock.setAttribute('aria-label','Draw from stock, '+g.stock.length+' left')
  const discard=button(row,top?Gin.cardLabel(top):'–',draw&&!cpu&&top?()=>humanMove(Gin.drawFromDiscard(g)):null,'pile'+(top&&Gin.isRed(top)?' red':''))
  discard.setAttribute('aria-label',top?'Take '+Gin.cardLabel(top):'Empty discard')
  if(top)TableArt.face(discard,Gin.cardLabel(top))
  add('small','','Stock  ·  Discard')
  const analysis=Gin.analyze(me), melds=new Set(analysis.melds.flat().map(Gin.cardId))
  const hand=add('div','hand')
  for(const card of me){
    const allowed=!cpu&&Gin.canDiscard(g,card)
    const label=Gin.cardLabel(card)
    const b=button(hand,label.slice(0,-1),allowed?()=>humanMove(Gin.discardCard(g,card)):null,'card')
    TableArt.face(b,label)
    b.classList.toggle('red',Gin.isRed(card))
    b.classList.toggle('meld',melds.has(Gin.cardId(card)))
    b.classList.toggle('kept',!cpu&&!over&&!draw&&!allowed)
    b.setAttribute('aria-label',(allowed?'Discard ':'')+label)
  }
  add('strong','','Deadwood '+analysis.deadwoodValue)
  if(over){
    const text=Gin.explainRound(g.result)
    if(g.phase==='gameover')return result((g.winner?'CPU wins':'You win!')+'\n'+text)
    $('status').textContent=text
    action('Next round',()=>commit(Gin.nextRound(g)))
  }else if(cpu){
    $('status').textContent='CPU thinking…'
    waitForCpu(()=>commit(draw?Gin.aiDraw(g):Gin.aiDiscardOrKnock(g)),450)
  }else if(draw)$('status').textContent='Draw from the stock or take the discard.'
  else{
    const kept=Gin.discardRestriction(g)
    const plan=Gin.bestKnockDiscard(me,kept)
    const label=Gin.cardLabel(plan.card)
    $('status').textContent=(kept?'Keep '+Gin.cardLabel(kept)+' this turn. ':'')+'Tap a card to discard.\nDiscard '+label+' for '+plan.deadwood+' deadwood.'
    if(plan.deadwood<=10)action((plan.deadwood?'Knock':'Go Gin')+' · Discard '+label,()=>humanMove(Gin.knock(g,plan.card)))
  }
}
function mancala(){
  const g=game, cpu=!g.local&&g.turn===1, over=g.phase==='gameover'
  const preview=pending===null?null:Mancala.sow(g,pending)
  const path=(preview||g).lastSown
  score([g.board[6],g.board[13]],'48 stones')
  add('strong','store cpu', '← '+(g.local?'Player 2':'CPU')+' · '+g.board[13])
  for(const pits of [[12,11,10,9,8,7],Mancala.YOUR_PITS]){
    const row=add('div','pits')
    for(const i of pits){
      const legal=!over&&!cpu&&Mancala.legalMoves(g.board,g.turn).includes(i)
      const b=button(row,g.board[i],legal?()=>{
        if(pending===i)return humanMove(preview)
        pending=i
        render()
      }:null,'pit')
      b.dataset.pit=i
      if(document.documentElement.dataset.only==='mancala'){
        const count=Math.min(12,g.board[i])
        b.replaceChildren()
        for(let j=0;j<count;j++){
          const gem=add('i','gem','',b),angle=Math.PI*2*j/count+.45
          gem.style.left=50+30*Math.cos(angle)+'%'
          gem.style.top=50+30*Math.sin(angle)+'%'
          gem.style.width=Math.min(29,165/count)+'%'
        }
        add('span','amount',g.board[i],b)
      }
      if(g.board[i])b.classList.add(i<6?"stone-blue":"stone-red")
      b.setAttribute('aria-label',(i<6?'Bottom pit '+(i+1):'Top pit '+(13-i))+', '+g.board[i]+' stones')
      b.classList.toggle('path',path.includes(i))
      b.classList.toggle('last',path.at(-1)===i)
      b.classList.toggle('chosen',pending===i)
    }
  }
  add('strong','store you',(g.local?'Player 1':'You')+' · '+g.board[6]+' →')
  const names=g.local?['Player 1','Player 2']:['You','CPU']
  if(over)return result((g.winner<0?'Tie game':names[g.winner]+' '+(g.winner===0&&!g.local?'win!':'wins'))+' · Final sweep '+g.swept)
  if(preview){
    $('status').textContent=Mancala.sowCue(preview)
    action('Sow '+g.board[pending]+' stones',()=>humanMove(preview))
    action('Cancel',()=>{pending=null;render()},'')
  }else{
    const cue=g.extraTurn?'Extra turn. ':g.captured?'Captured '+g.captured+'. ':''
    $('status').textContent=cue+(cpu?'CPU thinking…':(g.local?names[g.turn]+' · ':'')+'Tap a pit to preview.')
    if(cpu)waitForCpu(()=>commit(Mancala.sow(g,Mancala.aiChoosePit(g))),600)
  }
}
function boxes(){
  const b=game, n=b.n, cpu=!b.local&&b.turn===1
  score(b.score,n+' × '+n)
  const grid=add('div','grid')
  const colors=['#076b61','#a23c22']
  function position(node,x,y,w,h){
    node.style.left=x*100/n+'%'
    node.style.top=y*100/n+'%'
    if(w)node.style.width=w*100/n+'%'
    if(h)node.style.height=h*100/n+'%'
  }
  b.boxes.forEach((owner,i)=>{
    if(owner===-1)return
    const box=add('div','box',owner+1,grid)
    box.style.color=colors[owner]
    box.style.background=colors[owner]+'22'
    position(box,i%n+0.5,Math.floor(i/n)+0.5,.92,.92)
  })
  b.edges.forEach((owner,id)=>{
    const {x,y,vertical:v,label}=Boxes.edge(n,id)
    const line=button(grid,'',owner<0&&!cpu?()=>humanMove(Boxes.play(b,id)):null,'edge'+(v?' v':''))
    line.setAttribute('aria-label',label+(owner<0?'':' · player '+(owner+1)))
    line.classList.toggle('preview',pending===id)
    position(line,x+(v?0:.5),y+(v?.5:0),v?.46:1,v?1:.46)
    if(owner>=0){
      line.style.setProperty('--bar',b.moves.at(-1)===id?'9px':'5px')
      line.style.setProperty('--line',colors[owner])
      line.style.pointerEvents='none'
    }
  })
  for(let y=0;y<=n;y++)for(let x=0;x<=n;x++)position(add('span','dot','',grid),x,y)
  if(b.finished)return result(Boxes.message(b))
  $('status').textContent=Boxes.message(b)
  if(cpu){
    waitForCpu(()=>commit(Boxes.play(b,Boxes.cpu(b))),480)
    return
  }
  grid.addEventListener('click',e=>{
    if(!e.detail)return // Keyboard clicks target an exact edge.
    e.stopPropagation()
    const r=grid.getBoundingClientRect()
    const hit=Boxes.snap(b,(e.clientX-r.left)*n/r.width,(e.clientY-r.top)*n/r.height)
    if(!hit)return
    if(hit.ambiguous&&pending!==hit.id){pending=hit.id;render()}
    else humanMove(Boxes.play(b,hit.id))
  },true)
  if(pending!==null){
    $('status').textContent='Confirm the gold line or tap another edge.'
    action('Draw line',()=>humanMove(Boxes.play(b,pending)))
    action('Cancel',()=>{pending=null;render()},'')
  }
}
window.addEventListener('hashchange',openGame)
openGame()
