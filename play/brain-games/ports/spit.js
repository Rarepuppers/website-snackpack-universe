// Real time, so a tick may move the rival. The view calls advance with the clock.
import {pack,shuffle,total} from './kit.js'
import {rankLabel} from './classic.js'
export {rankLabel}
const delay={relaxed:2600,quick:1500,match:2600}
export const legal=(a,b)=>!!a&&!!b&&[1,12].includes(Math.abs(a.rank-b.rank))
export const count=side=>total(side.piles,p=>p.length)
export const tops=s=>s.centre.map(p=>p.at(-1))
function layout(cards){
  const piles=[[],[],[],[],[]],stock=[...cards]
  for(let row=0;row<5;row++)for(let i=row;i<5;i++)if(stock.length)piles[i].push(stock.pop())
  const side={piles,spit:stock}
  fill(side)
  return side
}
/** Empty spaces take a card from the tallest pile. */
function fill(side){
  for(;;){
    const gap=side.piles.findIndex(p=>!p.length),tall=side.piles.reduce((a,p,i,all)=>p.length>all[a].length?i:a,0)
    if(gap<0||side.piles[tall].length<2)return
    side.piles[gap].push(side.piles[tall].pop())
  }
}
function round(s,packs){
  s.sides=packs.map(layout)
  s.centre=[[],[]]
  s.due=s.elapsed+delay[s.mode]
  settle(s)
  return s
}
export function start(mode){
  const cards=pack()
  return round({mode,elapsed:0,round:1,plays:0,note:'',result:null,phase:'play'},[cards.slice(0,26),cards.slice(26)])
}
export function options(s,seat){
  return s.sides[seat].piles.flatMap((p,from)=>s.centre.flatMap((c,to)=>legal(p.at(-1),c.at(-1))?[{from,to}]:[]))
}
function end(s,winner){
  const small=s.centre[0].length<=s.centre[1].length?0:1
  if(s.mode!=='match'){
    s.result=winner===0?'You cleared your cards first!':winner===1?'Panda cleared first.':'Nobody can move. A draw.'
    return
  }
  // The winner takes the smaller centre pile and the other player takes the rest.
  const take=winner===null?[0,1]:winner?[1-small,small]:[small,1-small]
  const packs=s.sides.map((side,i)=>[...side.piles.flat(),...side.spit,...s.centre[take[i]]])
  s.packs=packs
  const sizes=packs.map(p=>p.length)
  s.note=(winner===null?'Nobody could move.':winner?'Panda won the round.':'You won the round!')+' You hold '+sizes[0]+', Panda holds '+sizes[1]+'.'
  if(Math.min(...sizes)<=12||s.round>=12)s.result=sizes[0]<sizes[1]?'You win the match! '+sizes[0]+' cards left to '+sizes[1]+'.':sizes[0]>sizes[1]?'Panda wins the match. '+sizes[1]+' cards left to '+sizes[0]+'.':'The match is a draw.'
  else s.phase='between'
}
export function settle(s){
  while(!s.result&&s.phase==='play'){
    const clear=s.sides.findIndex(side=>!count(side))
    if(clear>=0)return end(s,clear)
    if(options(s,0).length||options(s,1).length)return
    if(!s.sides.some(side=>side.spit.length)){
      const [a,b]=s.sides.map(count)
      return end(s,a===b?null:a<b?0:1)
    }
    s.sides.forEach((side,i)=>{if(side.spit.length)s.centre[i].push(side.spit.pop())})
    s.turned=s.elapsed
  }
}
function place(s,seat,{from,to}){
  const side=s.sides[seat],c=side.piles[from]?.at(-1)
  if(!legal(c,s.centre[to]?.at(-1)))return false
  s.centre[to].push(side.piles[from].pop())
  fill(side)
  if(!seat)s.plays++
  settle(s)
  return true
}
export function advance(s,at,move){
  if(s.result||s.phase!=='play'||!(at>=s.elapsed))return
  while(s.due<=at&&!s.result&&s.phase==='play'){
    s.elapsed=s.due
    s.due+=delay[s.mode]
    const [m]=options(s,1)
    if(m)place(s,1,m)
  }
  if(s.result||s.phase!=='play')return
  s.elapsed=at
  // The rival looks again after a play that changed the centre.
  if(move&&place(s,0,move)&&!options(s,1).length)s.due=Math.max(s.due,at+delay[s.mode])
}
export function nextRound(s){
  if(s.phase!=='between')return s
  // Gather each hand and turn it over, as players do between rounds.
  const packs=s.packs
  return round({...s,round:s.round+1,phase:'play',packs:null,note:''},packs.map(shuffle))
}
