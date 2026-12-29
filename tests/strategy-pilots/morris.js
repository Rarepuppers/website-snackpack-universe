'use strict'
const M=Morris, $=selector=>document.querySelector(selector), field=$('#mill')
const dialog=$('dialog'), key='snackpack.morris.v1'
const points=[]
for(const r of [42,28,14])for(const [x,y] of [[-1,-1],[0,-1],[1,-1],[1,0],[1,1],[0,1],[-1,1],[-1,0]])points.push([50+x*r,50+y*r])
const path=M.MILLS.map(([a,,b])=>'M'+points[a]+'L'+points[b]).join(' ')
const rails='<svg viewBox="0 0 100 100" aria-hidden="true"><path stroke="#673b21" fill="none" stroke-width=".72" d="'+path+'"/></svg>'
const positions=['top left','top','top right','right','bottom right','bottom','bottom left','left']
let mode,historyLog,game,selected,timer
function step(g,a){
  if(!Number.isInteger(a.to)||a.to<0||a.to>23||g.phase==='gameover')return g
  if(g.awaitingRemoval)return M.removePiece(g,a.to)
  if(g.phase==='placing')return M.place(g,a.to)
  return Number.isInteger(a.from)?M.move(g,a.from,a.to):g
}
// Rebuild from legal actions, including a pending capture. Never trust saved board cells.
function start(level,log=[]){
  if(!['casual','standard','local'].includes(level)||!Array.isArray(log)||log.length>2000)throw Error('Bad game')
  mode=level
  historyLog=[]
  game=M.createGame(mode==='local'?'casual':mode)
  for(const a of log)apply(a)
  selected=null
  render()
}
function apply(a){
  const next=step(game,a)
  if(next===game)throw Error('Invalid action')
  historyLog.push({from:a.from,to:a.to,turn:game.turn,removal:game.awaitingRemoval})
  game=next
}
function takeTurn(action){
  apply(action)
  if(action.remove!=null)apply({to:action.remove})
  if(game.phase==='gameover') window.brainPlay?.('morris','complete',mode==='local'?false:game.drawReason?{draws:1}:game.winner===0?{wins:1}:{losses:1})
  selected=null
  render()
  TableArt.pop(field.querySelector('[data-point="'+action.to+'"]'))
}
function undo(){
  if(!historyLog.length)return
  let k=historyLog.length-1
  while(k>0&&(historyLog[k].removal||mode!=='local'&&historyLog[k].turn===1))k--
  start(mode,historyLog.slice(0,k))
}
function render(){
  clearTimeout(timer)
  try{localStorage.setItem(key,JSON.stringify({mode,log:historyLog}))}
  catch{$('#save').textContent='Storage unavailable. Keep this page open.'}
  const g=game, done=g.phase==='gameover', cpu=!done&&mode!=='local'&&g.turn===1
  const names=mode==='local'?['Ivory','Black']:['You','CPU']
  const movable=M.movablePieces(g)
  const targets=g.awaitingRemoval?M.removableTargets(g):g.phase==='placing'?M.legalPlacements(g):selected===null?[]:M.destinationsFor(g,selected)
  const mill=g.awaitingRemoval?M.MILLS.filter(line=>line.includes(g.lastTo)&&line.every(i=>g.board[i]===g.turn)).flat():[]
  for(let i=0;i<2;i++){
    const count=M.pieceCount(g.board,i)
    $('#score').children[i].textContent=names[i]+' · '+count+' on'+(g.handCount[i]?' · '+g.handCount[i]+' left':'')
  }
  field.innerHTML=rails
  points.forEach(([x,y],i)=>{
    const b=document.createElement('button'), v=g.board[i], target=targets.includes(i)
    b.style.left=x+'%'
    b.style.top=y+'%'
    b.className=v===null?'open':v?'black':'ivory'
    b.disabled=done||cpu||(!target&&!movable.has(i))
    b.dataset.point=i
    b.setAttribute('aria-label',['Outer','Middle','Inner'][Math.floor(i/8)]+' '+positions[i%8]+', '+(v===null?'empty':names[v])+
      (target&&g.awaitingRemoval?', can remove':movable.has(i)?', movable':''))
    if(i===selected)b.classList.add('chosen')
    else if(mill.includes(i))b.classList.add('line')
    else if(!cpu&&movable.has(i)&&selected===null)b.classList.add('move')
    else if(target&&g.awaitingRemoval)b.classList.add('capture')
    if(i===g.lastTo)b.classList.add('last')
    b.onclick=()=>{
      if(target){
        window.brainPlay?.('morris','start')
        return takeTurn({from:selected,to:i})
      }
      selected=i===selected?null:i
      render()
    }
    field.append(b)
  })
  TableArt.players('morris',Array.from($('#score').children),done?-1:g.turn)
  const who=names[g.turn]
  const paused=$('details').open||dialog.open||document.hidden
  const prompt=g.awaitingRemoval?'Mill! Remove a red-ringed piece.':g.phase==='placing'?'Place a piece. Three in a line makes a mill.':
    selected===null?'Choose a green-ringed piece.':M.isFlying(g.board,g.turn)?'Fly to any open point.':'Slide to a highlighted point.'
  $('#status').textContent=done?(g.drawReason?(g.drawReason==='repetition'?'Draw · Position repeated':'Draw · 50 moves each without a capture'):
    names[g.winner]+(names[g.winner]==='You'?' win!':' wins!')):cpu?(paused?'Close the rules to resume.':'CPU is thinking…'):who+' · '+prompt
  $('#again').hidden=!done
  $('#undo').disabled=!historyLog.length
  if(cpu&&!paused)timer=setTimeout(()=>takeTurn(M.aiChooseAction(g)),480)
}
$('#undo').onclick=undo
$('#again').onclick=()=>start(mode)
$('#new').onclick=()=>{
  clearTimeout(timer)
  $('dialog select').value=mode
  dialog.returnValue='cancel'
  dialog.showModal()
}
dialog.onclose=()=>dialog.returnValue==='start'?start($('dialog select').value):render()
$('details').ontoggle=render
document.onvisibilitychange=render
try{
  const data=JSON.parse(localStorage.getItem(key))
  start(data.mode,data.log)
}catch{start('casual')}
