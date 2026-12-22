import {roll,sum} from './scene.js'

export const rosettes=[4,8,14]
export function start(mode){
  return {mode,turn:0,tracks:[Array(7).fill(0),Array(7).fill(0)],dice:null,log:'Seven pieces each · race to the exit'}
}
export function legal(s){
  if(s.result)return []
  if(!s.dice)return ['roll']
  const own=s.tracks[s.turn],other=s.tracks[1-s.turn],steps=sum(s.dice)
  const targets=new Set()
  for(const from of own){
    const to=from+steps
    if(!steps||to>15||to<15&&own.includes(to)||to===8&&other.includes(8))continue
    targets.add(to)
  }
  return targets.size?[...targets]:['pass']
}
export function capture(to){return to>=5&&to<=12&&to!==8}
export function advance(s,move){
  if(!legal(s).includes(move))return s
  const n=structuredClone(s)
  if(move==='roll'){
    n.dice=roll(4).map(v=>v%2)
    n.log='Rolled '+sum(n.dice)
    return n
  }
  const p=s.turn,own=n.tracks[p],other=n.tracks[1-p]
  n.dice=null
  if(move==='pass'){
    n.log='No move · turn passed'
    n.turn=1-p
    return n
  }
  own[own.indexOf(move-sum(s.dice))]=move
  const hit=capture(move)&&other.includes(move)
  if(hit)other[other.indexOf(move)]=0
  const bonus=rosettes.includes(move)
  n.log=bonus?'Rosette · roll again':hit?'Capture · back to start':move===15?'Piece home!':'Moved to '+move
  if(own.every(v=>v===15))n.result=p?'Blue wins!':'Gold wins!'
  else if(!bonus)n.turn=1-p
  return n
}
export function choose(s){
  const score=to=>rosettes.includes(to)?50:to===15?40:capture(to)&&s.tracks[1-s.turn].includes(to)?30:to
  return legal(s).sort((a,b)=>score(b)-score(a))[0]
}
