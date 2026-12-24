import {best,names,range,who} from './kit.js'
import {roll} from './scene.js'
export const theme='felt'
export const start=mode=>({mode,turn:0,round:1,dice:[],now:Array(4).fill(0),wins:Array(4).fill(0),buncos:Array(4).fill(0),scores:Array(4).fill(0),run:0,log:'Round 1. Roll for ones.',result:''})
export const legal=s=>s.result?[]:[s.phase==='between'?'next':'roll']
export const choose=s=>legal(s)[0]
export const pace=()=>650
export const gain=(dice,n)=>{const hits=dice.filter(x=>x===n).length;return hits===3?21:hits?hits:dice.every(x=>x===dice[0])?5:0}
export function advance(s,m){
  if(!legal(s).includes(m))return s
  const n=structuredClone(s),p=s.turn
  if(m==='next')return {...n,phase:'',round:s.round+1,now:Array(4).fill(0),turn:0,dice:[],run:0,log:'Round '+(s.round+1)+'. Roll for '+['','ones','twos','threes','fours','fives','sixes'][s.round+1]+'.'}
  n.dice=roll(3)
  const x=gain(n.dice,s.round)
  n.now[p]+=x
  n.scores[p]+=x
  n.run=s.run+x
  if(x===21){n.buncos[p]++;n.log=who(p,'roll')+' a Bunco! 21 points.'}
  else n.log=x?who(p,'score')+' '+x+' and '+(p?'rolls':'roll')+' again.':who(p,'miss')+'. '+n.run+' this turn.'
  // The first player to reach 21 ends the round at once.
  if(n.now[p]>=21){
    n.wins[p]++
    n.log+=' '+(p?names[p]+' wins':'You win')+' the round.'
    if(s.round===(s.mode==='quick'?3:6)){
      const mark=i=>n.wins[i]*1e4+n.buncos[i]*1e3+n.scores[i],w=best(range(4),mark)
      n.result=(w?names[w]+' wins ':'You win ')+'with '+n.wins[w]+(n.wins[w]===1?' round':' rounds')+' and '+n.scores[w]+' points'+(w?'.':'!')
    }else n.phase='between'
    return n
  }
  if(!x){n.turn=(p+1)%4;n.run=0}
  return n
}
export function draw(s,k){
  for(const p of [1,2,3])k.seat(p,names[p]+' · '+s.now[p],{on:s.turn===p&&!s.phase&&!s.result})
  k.stat('Round '+s.round+'/'+(s.mode==='quick'?3:6))
  if(s.phase||s.result)k.standings(s.result?'Final score':'Round over',range(4).map(p=>[p,names[p],s.wins[p]+' won · '+s.buncos[p]+' Bunco',s.scores[p]+' pts']))
  else{
    k.box('dc-goal','Roll for '+s.round)
    dice(k,s.dice.length?s.dice:[0,0,0],i=>({cls:s.dice[i]===s.round?'kept':''}))
    k.box('sc-info','You · '+s.now[0]+' this round')
  }
  k.log(s.log)
  if(s.result||s.turn&&!s.phase)return
  k.say(s.phase?'Ready for the next round?':'Keep rolling while you score. First to 21 ends the round.')
  k.act(s.phase?'Next round':'Roll','roll'===legal(s)[0]?'roll':'next','roll')
}
export function dice(k,list,o=()=>({}),parent){
  const row=k.box('dc-row','',parent)
  list.forEach((v,i)=>{
    const x=o(i),node=k.cell(row,'',{...x,cls:'dc-die '+(x.cls||''),label:x.label||(v?'Die showing '+v:'Die')}),face=k.text(node,'','dots v'+v)
    for(const pos of ['','5','19','159','1379','13579','134679'][v])k.el(face,'i').style.gridArea=Math.ceil(pos/3)+' / '+((pos-1)%3+1)
  })
  return row
}
