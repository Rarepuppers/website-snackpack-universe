import {plural,range,total} from './kit.js'
import {KOMI,area,group,ownership,play,search} from './go-board.js'
export const theme='walnut'
const plans={gentle:{n:9,tries:150},nine:{n:9,tries:30000},thirteen:{n:13,tries:30000},local:{n:9},local13:{n:13}}
export const local=s=>s.mode==='local'||s.mode==='local13'
export const start=mode=>{
  const {n}=plans[mode]
  return {mode,n,board:'0'.repeat(n*n),turn:0,taken:[0,0],past:[],last:null,passed:false,moves:0,phase:'play',dead:[],log:'Black plays first.',result:''}
}
export const auto=s=>s.turn>0&&!local(s)&&s.phase==='play'
const side=s=>s.turn+1
const player=(s,p)=>local(s)?p?'White':'Black':p?'Panda':'You'
/** The board after a stone, or null for an illegal move. No earlier board may repeat. */
export function put(s,i){
  const next=play(s.n,s.board,i,side(s))
  return next&&!s.past.includes(next.board)?next:null
}
/** Moves: a point, 'pass', and after two passes ['dead',point], 'count' or 'resume'. */
export function advance(s,m){
  if(s.result)return s
  if(s.phase==='mark'){
    if(m==='count')return count(s)
    if(m==='resume')return {...s,phase:'play',dead:[],passed:false,log:'Play on. '+player(s,s.turn)+' to move.'}
    if(m?.[0]!=='dead'||!(+s.board[m[1]]))return s
    const g=group(s.n,s.board,m[1]),was=s.dead.includes(m[1])
    return {...s,dead:was?s.dead.filter(i=>!g.includes(i)):[...s.dead,...g]}
  }
  if(m==='pass'){
    const n={...s,turn:1-s.turn,passed:true,last:null,moves:s.moves+1,log:player(s,s.turn)+(player(s,s.turn)==='You'?' pass.':' passes.')}
    return s.passed?marking(n):n
  }
  if(!Number.isInteger(m)||m<0||m>=s.n*s.n)return s
  const next=put(s,m)
  if(!next)return s
  const n={...s,board:next.board,past:[...s.past,s.board],turn:1-s.turn,taken:s.taken.with(s.turn,s.taken[s.turn]+next.taken),last:m,passed:false,moves:s.moves+1}
  const me=player(s,s.turn)
  n.log=me+(next.taken?(me==='You'?' capture ':' captures ')+plural(next.taken,'stone')+'.':(me==='You'?' play ':' plays ')+name(s.n,m)+'.')
  // A very long game goes straight to counting.
  return n.moves>=s.n*s.n*4?marking(n):n
}
export const name=(n,i)=>'ABCDEFGHJKLMN'[i%n]+(n-Math.floor(i/n))
function marking(s){
  // Stones that almost never survive to the end are marked dead to begin with.
  const own=ownership(s.n,s.board,side(s),300),dead=[],seen=new Set()
  for(const i of range(s.n*s.n))if(+s.board[i]&&!seen.has(i)){
    const g=group(s.n,s.board,i),sign=s.board[i]==='1'?1:-1
    g.forEach(x=>seen.add(x))
    if(total(g,x=>own[x])*sign/g.length<-.4)dead.push(...g)
  }
  return {...s,phase:'mark',dead,last:null,log:'Both players passed. Check the crossed-out stones.'}
}
function count(s){
  const {black,white,owner}=area(s.n,s.board,s.dead),won=black>white
  const winner=won?local(s)?'Black wins':'You win':local(s)?'White wins':'Panda wins'
  return {...s,owner,score:[black,white],result:winner+(won?'! ':'. ')+Math.max(black,white)+' – '+Math.min(black,white)+'.'}
}
/** Points the ko rule forbids right now. Only a single-stone capture can repeat a board. */
const banned=s=>range(s.n*s.n).filter(i=>s.board[i]==='0'&&play(s.n,s.board,i,side(s))&&!put(s,i))
/** Should the computer pass? Only when borders are closed and it gains nothing by playing. */
function early(s){
  if(s.moves<=s.n)return false
  const {black,white,owner}=area(s.n,s.board,marking(s).dead)
  if(owner.filter(x=>!x).length>3)return false
  if(s.passed&&(side(s)===1?black>white:white>black))return true
  return ownership(s.n,s.board,side(s),160).every((v,i)=>!owner[i]||v*(owner[i]===1?1:-1)>.5)
}
const task=(s,tries)=>({n:s.n,board:s.board,colour:side(s),banned:banned(s),tries})
const answer=(s,{move,win})=>move<0||!put(s,move)||win<.02&&s.passed?'pass':move
/** A quick move on this page. The tests use it for both sides. */
export function choose(s,tries=60){
  if(s.phase==='mark')return 'count'
  return early(s)?'pass':answer(s,search(task(s,tries)))
}
let worker,ticket=0
export function think(s){
  const tries=plans[s.mode].tries||500
  if(early(s))return Promise.resolve('pass')
  return new Promise(done=>{
    const local=()=>done(choose(s,Math.min(tries,400)))
    try{
      // A new request replaces one still running for an abandoned game.
      worker?.terminate()
      worker=new Worker(new URL('./go-worker.js',import.meta.url),{type:'module'})
      const id=++ticket
      worker.onmessage=e=>{if(e.data.id===id)done(answer(s,e.data))}
      worker.onerror=e=>{e.preventDefault?.();local()}
      worker.postMessage({id,...task(s,tries)})
    }catch{local()}
  })
}
const stars=n=>n===9?[20,24,40,56,60]:[42,45,48,81,84,87,120,123,126]
export const clicks=(s,m)=>s.phase==='play'&&s.n===13&&Number.isInteger(m)?['p-'+m,'place']:Number.isInteger(m)?['p-'+m]:[m]
export function draw(s,k){
  const two=local(s),mark=s.phase==='mark',mine=!s.result&&(two||!s.turn)&&!mark
  for(const p of [0,1])k.seat(p,(two?['Black','White'][p]:p?'Panda ○':'You ●')+(s.score?' · '+s.score[p]:' · '+s.taken[p]+' taken'),{on:s.turn===p&&!mark&&!s.result})
  const board=k.box('go-board go'+s.n)
  board.style.setProperty('--n',s.n)
  const pick=k.picked[0],spots=stars(s.n),gone=new Set(s.dead)
  for(const i of range(s.n*s.n)){
    const x=i%s.n,y=Math.floor(i/s.n),stone=+s.board[i],empty=!stone
    const o={button:true,id:'p-'+i,label:name(s.n,i)+', '+(stone?['black','white'][stone-1]+(gone.has(i)?', dead':''):'empty'),
      cls:'go-pt'+(x?'':' w')+(x===s.n-1?' e':'')+(y?'':' n')+(y===s.n-1?' s':'')+(spots.includes(i)?' star':'')}
    // Thirteen lines are close together, so a tap there aims first and a second one plays.
    if(mark&&stone)o.move=['dead',i]
    else if(mine&&empty){
      if(s.n===9)o.move=i
      else o.tap=()=>pick===i?k.go(i):k.pick([i])
    }
    const node=k.cell(board,'',o)
    if(stone)k.text(node,'','go-stone c'+stone+(s.last===i?' last':'')+(gone.has(i)?' dead':''))
    else if(pick===i)k.text(node,'','go-stone aim c'+side(s))
    if(s.owner?.[i]&&(empty||gone.has(i)))k.text(node,'','go-own c'+s.owner[i])
  }
  k.log(s.result?'Black '+s.score[0]+' · White '+(s.score[1]-KOMI)+' + '+KOMI:s.log)
  if(s.result)return
  if(mark){
    const now=area(s.n,s.board,s.dead)
    k.say('Black '+now.black+', White '+now.white+'. Tap a group to change whether it is captured.')
    k.act('Count score','count','count')
    return k.act('Play on','resume','resume','')
  }
  if(!mine)return
  const bad=pick!==undefined&&!put(s,pick)
  k.say(bad?'You cannot play there.':s.passed?'Pass too if the borders are finished.':two?player(s,s.turn)+' to play.':'Surround points and stones.')
  if(s.n===13)k.act('Place stone',pick!==undefined&&!bad?pick:null,'place')
  k.act('Pass','pass','pass','')
}
