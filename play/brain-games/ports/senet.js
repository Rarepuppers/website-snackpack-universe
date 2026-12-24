import {best,names,random,range,total,who} from './kit.js'
export const theme='walnut'
// Squares 0 to 29. A piece at 30 is off the board.
const path=i=>i<10?[i,0]:i<20?[19-i,1]:[i-20,2]
const wins={26:[5],27:[3],28:[2],29:[1,2,3,4,5]}
const throwSticks=()=>total(range(4),()=>random(2))||5
export function start(mode){return {mode,turn:0,men:[range(5).map(i=>i*2),range(5).map(i=>i*2+1)],roll:0,last:null,turns:0,log:'Throw the sticks.',result:''}}
const label=(s,p)=>s.mode==='local'?['Light','Dark'][p]:names[p]
export function options(s,p=s.turn){
  if(!s.roll)return []
  const own=s.men[p],foe=s.men[1-p],safe=i=>foe.includes(i)&&(foe.includes(i-1)||foe.includes(i+1)||i===14||i===25||i===27||i===28)
  return own.flatMap((from,i)=>{
    if(from>29)return []
    let to=from+s.roll
    if(from>25)to=from===29||wins[from]?.includes(s.roll)?30:-1
    // Every piece must stop on the House of Happiness first.
    else if(to>25&&from<25)return []
    if(to<0||to<30&&own.includes(to))return []
    if(to<30&&safe(to))return []
    // Three rivals in a row cannot be passed.
    for(let x=from+1;x<Math.min(to,28);x++)if([x,x+1,x+2].every(y=>foe.includes(y))&&x+2<to)return []
    return [[i,to]]
  })
}
export const legal=s=>s.result?[]:!s.roll?['throw']:options(s).length?options(s):['pass']
export const pace=s=>s.roll?900:650
export const auto=s=>s.mode!=='local'&&s.turn>0
export function advance(s,m){
  if(!legal(s).some(x=>String(x)===String(m)))return s
  const n=structuredClone(s),p=s.turn,name=label(s,p)
  const say=verb=>s.mode==='local'?name+' '+verb+'s':who(p,verb)
  if(m==='throw'){n.roll=throwSticks();n.log=say('throw')+' '+n.roll+'.';return n}
  const again=[1,4,5].includes(s.roll)
  if(m==='pass')n.log=name+(p||s.mode==='local'?' has':' have')+' no move.'
  else{
    const [i,to]=m,from=n.men[p][i]
    let land=to
    const hit=to<30?n.men[1-p].indexOf(to):-1
    n.log=say('move')+(to===30?' a piece off the board!':'.')
    if(hit>=0){n.men[1-p][hit]=from;n.log=say('swap')+' places with a rival.'}
    if(to===26){
      // The water sends a piece back to the House of Rebirth, or the nearest free square before it.
      land=14
      while(n.men.flat().includes(land))land--
      n.log=name+' fell in the water and '+(p||s.mode==='local'?'returns':'return')+' to square '+(land+1)+'.'
    }
    n.men[p][i]=land
    n.last=land
    if(n.men[p].every(x=>x===30)){n.result=s.mode==='local'?name+' wins!':p?'Panda wins.':'You win!';return n}
  }
  n.roll=0
  n.turns++
  if(!again)n.turn=1-p
  else n.log+=' '+say('throw')+' again.'
  if(n.turns>=900)n.result='Time to stop. A draw.'
  return n
}
export function choose(s){
  const o=legal(s),p=s.turn
  if(!Array.isArray(o[0]))return o[0]
  return best(o,([i,to])=>{
    const from=s.men[p][i],own=s.men[p].filter((_,j)=>j!==i)
    return (to===30?60:0)+(to===25?30:0)-(to===26?50:0)+(s.men[1-p].includes(to)?12+(to-from):0)+(own.includes(to-1)||own.includes(to+1)?6:0)-from*.15
  })
}
const marks={14:'☥',25:'☺',26:'≈',27:'3',28:'2',29:'☉'}
export function draw(s,k){
  for(const p of [0,1])k.seat(p,label(s,p)+' · '+s.men[p].filter(x=>x===30).length+'/5 home',{on:s.turn===p&&!s.result})
  const mine=!s.result&&(!s.turn||s.mode==='local'),o=mine&&s.roll?options(s):[],from=k.picked[0]
  const board=k.box('sn-board')
  for(const [y,x] of range(3).flatMap(y=>range(10).map(x=>[y,x]))){
    const i=range(30).find(j=>String(path(j))===x+','+y),p=s.men.findIndex(m=>m.includes(i)),at=p<0?-1:s.men[p].indexOf(i)
    const go=o.find(m=>m[0]===from&&m[1]===i),can=p===s.turn&&o.find(m=>m[0]===at)
    const node=k.cell(board,p<0?marks[i]||'':'',{button:true,id:'sq-'+i,move:go||undefined,tap:go?undefined:can?()=>k.pick(from===at?[]:[at]):undefined,
      cls:'sn-sq'+(go?' landing':'')+(can&&from===undefined?' ready':'')+(from===at&&p===s.turn&&can?' chosen':'')+(s.last===i?' latest':'')+(marks[i]?' house':''),label:'Square '+(i+1)+(p<0?'':', '+['light','dark'][p]+' piece')})
    if(p>=0)k.text(node,'','sn-man m'+p)
  }
  const sticks=k.box('sn-sticks')
  for(const i of range(4))k.text(sticks,'',i<(s.roll%5)?'flat':'')
  k.text(sticks,s.roll||'','sn-roll')
  k.log(s.log)
  if(!mine)return
  const off=o.find(m=>m[0]===from&&m[1]===30)
  if(!s.roll){k.say('Throw the four sticks.');k.act('Throw','throw','throw');return}
  if(!o.length){k.say('No piece can move '+s.roll+'.');k.act('Pass','pass','pass');return}
  k.say(from===undefined?'Move a glowing piece '+s.roll+'.':off?'This piece can leave the board.':'Tap the glowing square.')
  k.act('Move off',off||null,'off','')
}
export const clicks=(s,m)=>['sq-'+s.men[s.turn][m[0]],m[1]===30?'off':'sq-'+m[1]]
