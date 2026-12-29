// Each edition has its own save. Website-only tables and generated app ports share these controls.
const id=document.body.dataset.game
const $=selector=>document.querySelector(selector)
const table=$('#table'), moves=$('#moves'), stats=$('#stats'), status=$('#status')
const modal=$('dialog'), mode=$('#mode'), key='sp.port.'+id+'.v1'+(window.BoardDay?.suffix(id)||'')
const expansion=window.arcadeGames.find(g=>g.id===id)?.expansion
const versus={cpu:'Play computer',local:'Two on one device'}
const variants={
  president:{quick:'One round',match:'Five rounds · swap cards',daifugo:'Daifugo · eights and revolution'},
  briscola:{cpu:'Panda · 20 tricks'},
  'fifteen-puzzle':{classic:'Classic',easy:'Easy',hard:'Hard'},
  'fox-and-geese':{geese:'You play the geese',fox:'You play the fox',local:'Two on one device'},
  'word-ladder':{practice:'Practice',daily:'Daily ladder'},
  'aces-up':{classic:'Classic · four columns'},
  pig:versus,
  sevens:{cpu:'Four players · three rivals'},
  durak:{cpu:'Two players · Panda'},
  'royal-game-of-ur':versus,
  'forty-thieves':{classic:'Classic · single pass'},
  scopa:{quick:'One deal',match:'First to 11'},
  'bulls-and-cows':{classic:'Four digits',short:'Three digits'},
  canfield:{one:'Draw one',three:'Draw three'},
  hex:{cpu:'Computer · 7 × 7',local:'Two players · 7 × 7',large:'Computer · 9 × 9'},
  'mexican-train':{six:'Double six',nine:'Double nine'},
  'shut-the-box':{solo:'Solo'},'yukon-solitaire':{solo:'Classic deal'},
  farkle:versus,cribbage:{cpu:'Play computer'},'ultimate-tic-tac-toe':versus,'chinese-checkers':versus,
  ludo:{classic:'You vs computer','2p':'Two players · pass and play',challenge:'Sharp rival','4p':'Three computer rivals','4p-local':'Four players · pass and play',teams:'Teams'},
  speed:{relaxed:'Relaxed',practice:'Practice',standard:'Standard','time-attack':'60 seconds'},
  euchre:{standard:'Standard',casual:'Casual',sharp:'Sharp'},
  battleships:{easy:'Harbor Patrol · 6 × 6',hard:'Open Sea · 8 × 8'},
  'bubble-shooter':{classic:'Classic',zen:'Zen',expert:'Expert',survival:'Survival'}
}[id]||window.arcadeGames.find(g=>g.id===id).modes
for(const [value,title] of Object.entries(variants))mode.add(new Option(title,value))
function el(parent,tag,cls='',label=''){
  const node=document.createElement(tag)
  node.className=cls
  node.textContent=label
  parent.append(node)
  return node
}
function button(parent,label,act,cls=''){
  const b=el(parent,'button',cls,label)
  b.disabled=!act
  b.onclick=act
  return b
}
const action=(label,act,cls='primary')=>button(moves,label,act,cls)
let timer,epoch=0,game,state,finished=false,paused=false
function later(fn,ms){
  clearTimeout(timer)
  const ticket=epoch
  timer=setTimeout(()=>{if(ticket===epoch&&!paused&&!finished)fn()},ms)
}
function save(){
  try{localStorage.setItem(key,JSON.stringify({mode:mode.value,state,finished}))}
  catch{$('#notice').textContent='Storage unavailable. Keep this tab open.'}
}
function play(next,human=true){
  if(paused||finished)return
  if(human&&mode.value===(id==='fifteen-puzzle'?'classic':'daily'))window.BoardDay?.mark(id,0,1,false)
  if(human)window.brainPlay?.(id,'start')
  state=next
  draw()
  save()
}
function finish(message){
  if(!finished&&mode.value===(id==='fifteen-puzzle'?'classic':'daily'))window.BoardDay?.mark(id,0,1,true)
  if(!finished){
    // Only explicit terminal messages from the engine carry a verdict. No guesses from the score.
    const shared=mode.value.includes('local') || mode.value==='2p'
    const result=/^(?:You (?:and (?:North|Beakon|Honey|Panda) )?(?:win\b|won|solved|cleared|did it!|found it!|sank the fleet|are safe!)|Bingo! You win|Cracked in|Solved\b|Fleet found|All (?:four suits|eight foundations) complete)/i.test(message)?{wins:1}
      :/^(?:(?:Panda|Beakon|Honey)(?: and (?:Panda|Beakon|Honey))* (?:wins?\b|finish(?:es)? first|share first|cracked your code first)|Panda sank your fleet|CPU wins|Computer wins|Rival wins|The word was|You (?:lose|lost|are out of lives|are left with the Old Maid)|West and East win)/i.test(message)?{losses:1}
      :/^(?:(?:A )?Draw|Tie game|You and (?:Beakon|Honey|Panda) share)\b/i.test(message)?{draws:1}:{}
    if (id==='hex') Object.assign(result,state.turn===2?{wins:1}:{losses:1})
    if (id==='fifteen-puzzle'||id==='forty-thieves') result.moves=state.history.length
    if (id==='canfield') result.moves=state.moves
    if (id==='count-the-hand') Object.assign(result,{correct:state.right,questions:state.round+1,perfect:+(state.right===state.round+1)})
    if (id==='speed') result.score=state.plays
    if (id==='hangman' && result.wins) result.moves=state.used.length
    if (Number.isInteger(state.moves) && result.wins) result.moves=state.moves
    if (!result.wins && /Try another deal/.test(message)) result.losses=1
    if (Number.isInteger(state.score)) result.score=state.score
    result.difficulty=({easy:1,standard:2,hard:3,expert:4})[mode.value]
    window.brainPlay?.(id,'complete',shared?false:result)
  }
  finished=true
  status.textContent=message
  moves.replaceChildren()
  action('Play again',()=>start(mode.value))
  if(game.next)action('Next puzzle',()=>start(mode.value,game.next(state)), '')
}
function draw(){
  const focus=document.activeElement
  const restore=moves.contains(focus)||table.contains(focus)
  ++epoch
  clearTimeout(timer)
  table.replaceChildren()
  moves.replaceChildren()
  stats.replaceChildren()
  status.textContent=''
  if(paused){
    el(table,'div','rest',finished?'Result saved':'Game paused')
    action('Resume',resume)
  }else game.draw(state)
  status.dataset.mode=paused||finished?'':variants[mode.value]
  if(restore) (document.getElementById(focus.id)||moves.querySelector('button:enabled')||table.querySelector('button:enabled'))?.focus({preventScroll:true})
}
function start(value,index=0){
  paused=finished=false
  mode.value=value
  state=game.start(value,index)
  draw()
  save()
}
function pause(){
  if(paused||finished||!game)return
  game.pause?.(state)
  paused=true
  draw()
  if(game.pause)save()
}
function resume(){
  if(!paused||modal.open)return
  paused=false
  game.resume?.(state)
  draw()
}
const portraits=['foxy-lox','panda-cake-panda','captain-beakon','honey-beats-bear']
function portrait(node,i){
  const img=el(node,'img','avatar')
  img.alt=''
  img.src='../table-art/'+portraits[i]+'.png'
}
const faceKey='snackpack.table.courtFaces.v1'
let characters=false
try{characters=localStorage.getItem(faceKey)==='characters'}catch{}
function card(row,rank,suit,act,extra=''){
  const c=act?button(row,'',act,'card '+extra):el(row,'span','card '+extra)
  c.setAttribute('aria-label',rank+' of '+['clubs','diamonds','spades','hearts'][suit])
  if(suit%2)c.classList.add('red')
  el(c,'b','',rank+'♣♦♠♥'[suit])
  if(characters && 'JQK'.includes(rank))portrait(c,'JQK'.indexOf(rank))
  else{
    const pip=el(c,'img','pip')
    pip.alt=''
    pip.src='../../shared-assets/game-ui/card-decks/suits/'+['club','diamond','spade','heart'][suit]+'.webp'
  }
  return c
}
const ui={table,stats,moves,status,play,later,finish,draw,pause,el,button,action,card,portrait,save}
async function init(){
  const layout=window.arcadeGames.find(g=>g.id===id)?.layout||(expansion?'expansion':['sevens','durak'].includes(id)?'shedding':id)
  const [rules,view]=await Promise.all([import('./'+id+'.js'),import('./'+layout+'-view.js')])
  game=view.create(ui,rules)
  if(window.arcadeGames.find(g=>g.id===id)?.cards||['briscola','aces-up','president','sevens','durak','forty-thieves','scopa','canfield','speed','euchre','yukon-solitaire','cribbage'].includes(id)){
    const faces=button($('details'),'Card faces · '+(characters?'SnackPack':'Classic'),()=>{
      characters=!characters
      try{localStorage.setItem(faceKey,characters?'characters':'classic')}catch{}
      faces.textContent='Card faces · '+(characters?'SnackPack':'Classic')
      draw()
    })
  }
  if(window.BoardDay?.suffix(id))mode.value=id==='fifteen-puzzle'?'classic':'daily'
  let saved
  try{ saved=JSON.parse(localStorage.getItem(key)) }catch{}
  if(saved?.state && Object.hasOwn(variants,saved.mode)){
    try{
      state=saved.state
      mode.value=saved.mode
      finished=!!saved.finished
      paused=id==='speed'&&!finished
      draw()
    }catch{start(mode.options[0].value)}
  }else start(mode.value)
  let original,wasPaused
  $('#new').disabled=false
  $('#new').onclick=()=>{
    wasPaused=paused
    pause()
    original=mode.value
    modal.returnValue=''
    $('#notice').textContent='Starting replaces the current game on this device.'
    modal.showModal()
  }
  modal.onclose=()=>{
    if(modal.returnValue==='start')start(mode.value)
    else {mode.value=original;if(!wasPaused)resume()}
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
  window.addEventListener('pagehide',pause)
  $('details').ontoggle=()=>{if($('details').open&&id==='speed')pause()}
  if(document.hidden)pause()
}
init().catch(error=>{status.textContent='Could not load this game. Please refresh to try again.';throw error})
