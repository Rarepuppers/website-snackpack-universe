import {best,plural,range,shuffle,total} from './kit.js'
export const theme='walnut'
const depth={standard:5,casual:2,sharp:8}
export const start=mode=>({mode,turn:0,pits:Array(12).fill(4),scores:[0,0],quiet:0,last:null,path:[],log:'Choose one of your six pits.',result:''})
const side=(pits,p)=>pits.slice(p*6,p*6+6)
export function sow(pits,from){
  const next=[...pits],path=[]
  let at=from
  next[from]=0
  for(let n=pits[from];n;){
    at=(at+1)%12
    // A long sowing skips the pit it started from.
    if(at===from)continue
    next[at]++
    path.push(at)
    n--
  }
  const taken=[],foe=from<6?1:0
  for(let x=at;Math.floor(x/6)===foe&&(next[x]===2||next[x]===3);x--)taken.push(x)
  const won=total(taken,x=>next[x])
  // Taking every rival seed is not allowed, so such a move captures nothing.
  if(won&&won<total(side(next,foe))){
    for(const x of taken)next[x]=0
    return {pits:next,won,path,taken}
  }
  return {pits:next,won:0,path,taken:[]}
}
export function moves(pits,p){
  const own=range(6,p*6).filter(i=>pits[i])
  if(total(side(pits,1-p)))return own
  return own.filter(i=>total(side(sow(pits,i).pits,1-p)))
}
export const legal=s=>s.result?[]:moves(s.pits,s.turn)
function finish(n){
  // Seeds left on the board go to the side they sit on.
  n.scores=n.scores.map((v,p)=>v+total(side(n.pits,p)))
  n.pits=Array(12).fill(0)
  return settle(n)
}
function settle(n){
  const [a,b]=n.scores,foe=n.mode==='local'?'Player 2':'Panda',me=n.mode==='local'?'Player 1 wins':'You win'
  n.result=(a===b?'A draw':a>b?me:foe+' wins')+(a>b?'! ':'. ')+a+' – '+b+'.'
  return n
}
export function advance(s,m){
  if(!legal(s).includes(m))return s
  const p=s.turn,{pits,won,path,taken}=sow(s.pits,m)
  const n={...s,pits,turn:1-p,scores:s.scores.with(p,s.scores[p]+won),quiet:won?0:s.quiet+1,last:m,path:[...new Set(path)],taken}
  const name=s.mode==='local'?'Player '+(p+1):p?'Panda':'You'
  n.log=name+(won?' captured '+plural(won,'seed')+'.':' sowed '+plural(s.pits[m],'seed')+'.')
  if(n.scores[p]>=25)return settle(n)
  if(!moves(n.pits,n.turn).length||n.quiet>=60)return finish(n)
  return n
}
function search(pits,p,diff,d,alpha,beta){
  const list=d?moves(pits,p):[]
  if(!d||!list.length)return diff*10+(d?(total(side(pits,p))-total(side(pits,1-p)))*10:range(6,(1-p)*6).filter(i=>pits[i]===1||pits[i]===2).length-range(6,p*6).filter(i=>pits[i]===1||pits[i]===2).length)
  for(const m of list){
    const x=sow(pits,m)
    const v=-search(x.pits,1-p,-(diff+x.won),d-1,-beta,-alpha)
    if(v>alpha)alpha=v
    if(alpha>=beta)break
  }
  return alpha
}
export function choose(s){
  const list=shuffle(legal(s)),d=depth[s.mode]||5
  if(s.mode==='casual'&&Math.random()<.2)return list[0]
  return best(list,m=>{
    const x=sow(s.pits,m)
    return -search(x.pits,1-s.turn,-(s.scores[s.turn]-s.scores[1-s.turn]+x.won),d-1,-1e4,1e4)
  })
}
export function draw(s,k){
  const local=s.mode==='local',labels=local?['Player 1','Player 2']:['You','Panda']
  for(const p of [0,1])k.seat(p,labels[p]+' · '+s.scores[p],{on:s.turn===p&&!s.result})
  const options=!s.turn||local?legal(s):[]
  const board=k.box('ow-board')
  for(const i of [...range(6,6).reverse(),...range(6)]){
    const b=k.cell(board,'',{button:true,id:'pit-'+i,move:options.includes(i)?i:undefined,
      cls:'ow-pit'+(s.last===i?' from':'')+(s.path.includes(i)?' sown':'')+(s.taken?.includes(i)?' taken':'')+(options.includes(i)?' playable':''),
      label:(i<6?labels[0]:labels[1])+' pit '+(i%6+1)+', '+plural(s.pits[i],'seed')})
    const seeds=k.text(b,'','ow-seeds')
    for(let x=0;x<Math.min(12,s.pits[i]);x++)k.text(seeds,'','ow-seed')
    k.text(b,s.pits[i],'ow-count')
  }
  k.log(s.log)
  if(options.length)k.say((local?labels[s.turn]+': c':'C')+'hoose a pit. Seeds run anticlockwise.')
}
