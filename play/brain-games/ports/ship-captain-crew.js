import {best,names,range,total,who} from './kit.js'
import {roll} from './scene.js'
import {dice} from './bunco.js'
export const theme='ocean'
const crew=[6,5,4]
/** Pick out the ship, captain and crew in that order. */
export function sort(all){
  const kept=[],rest=[...all]
  for(const x of crew){const i=rest.indexOf(x);if(i<0)break;kept.push(...rest.splice(i,1))}
  return {kept,rest}
}
export const cargo=all=>{const {kept,rest}=sort(all);return kept.length===3?total(rest):0}
export const start=mode=>({mode,turn:0,round:1,all:[],rolls:0,scores:Array(4).fill(0),got:Array(4).fill(null),log:'Find a ship, a captain and a crew.',result:''})
const rounds=s=>s.mode==='quick'?1:5
export const legal=s=>s.result?[]:s.phase?['next']:[...(s.rolls<3?['roll']:[]),...(s.rolls?['stop']:[])]
export const pace=()=>850
export function choose(s){
  if(s.phase)return 'next'
  const c=cargo(s.all),beat=Math.max(0,...s.got.slice(0,s.turn).map(x=>x||0))
  return s.rolls===3||s.rolls&&c>7&&c>=beat?'stop':'roll'
}
export function advance(s,m){
  if(!legal(s).includes(m))return s
  const n=structuredClone(s),p=s.turn
  if(m==='next')return {...n,phase:'',round:s.round+1,got:Array(4).fill(null),turn:0,all:[],rolls:0,log:'Voyage '+(s.round+1)+'.'}
  if(m==='roll'){
    const {kept,rest}=sort(s.all)
    n.all=[...kept,...roll(s.rolls?rest.length:5)]
    n.rolls++
    const now=sort(n.all).kept.length
    n.log=now===3?who(p,'have').replace('haves','has')+' cargo worth '+cargo(n.all)+'.':who(p,'need')+' a '+['ship (6)','captain (5)','crew (4)'][now]+'.'
    return n
  }
  const c=cargo(s.all)
  n.got[p]=c
  n.scores[p]+=c
  n.log=c?who(p,'land')+' '+c+' points of cargo.':who(p,'score')+' nothing.'
  n.all=[]
  n.rolls=0
  n.turn=(p+1)%4
  if(p===3){
    n.turn=0
    if(s.round===rounds(s)){
      const top=Math.max(...n.scores),w=range(4).filter(i=>n.scores[i]===top)
      n.result=w.length>1?'A draw on '+top+'.':(w[0]?names[w[0]]+' wins with ':'You win with ')+top+(w[0]?'.':'!')
    }else n.phase='between'
  }
  return n
}
export function draw(s,k){
  for(const p of [1,2,3])k.seat(p,names[p]+' · '+s.scores[p],{on:s.turn===p&&!s.phase&&!s.result})
  k.stat('You · '+s.scores[0])
  if(rounds(s)>1)k.stat('Voyage '+s.round+'/5')
  if(s.phase||s.result)k.standings(s.result?'Final score':'Voyage over',range(4).map(p=>[p,names[p],s.got[p]?'Cargo '+s.got[p]:'No cargo',s.scores[p]+' pts']))
  else{
    const {kept,rest}=sort(s.all),need=k.box('sc-need')
    crew.forEach((x,i)=>k.text(need,['Ship','Captain','Crew'][i]+' '+x,kept[i]?'found':''))
    dice(k,s.all.length?[...kept,...rest]:[0,0,0,0,0],i=>({cls:i<kept.length?'kept':''}))
    k.box('sc-info',s.rolls?'Roll '+s.rolls+' of 3 · cargo '+(cargo(s.all)||'none yet'):'Three rolls to fill your ship')
  }
  k.log(s.log)
  if(s.result||s.turn&&!s.phase)return
  if(s.phase){k.say('Highest total after five voyages wins.');k.act('Next voyage','next','next');return}
  k.say(s.rolls===3?'No rolls left.':s.rolls?'Roll the loose dice again or keep this cargo.':'Roll five dice.')
  k.act('Roll',s.rolls<3?'roll':null,'roll')
  if(s.rolls)k.act(cargo(s.all)?'Keep '+cargo(s.all):'End turn','stop','stop',s.rolls===3?'primary':'')
}
