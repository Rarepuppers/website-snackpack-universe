import {names,plural,random,range,total} from './kit.js'
export const theme='night'
const setups={classic:[1,3,5,7],short:[3,4,5],local:[1,3,5,7],last:[1,3,5,7]}
let first=0
export const start=mode=>{first=1-first;return {mode,turn:mode==='local'?0:first^1,rows:[...setups[mode]],last:null,log:mode==='last'?'Whoever takes the last star wins.':'Do not take the last star.',result:''}}
export const legal=s=>s.result?[]:s.rows.flatMap((n,r)=>range(n,1).map(x=>[r,x]))
const who=(s,p)=>s.mode==='local'?'Player '+(p+1):names[p]
export function advance(s,m){
  if(!legal(s).some(x=>String(x)===String(m)))return s
  const [r,x]=m,p=s.turn,n={...s,rows:s.rows.with(r,s.rows[r]-x),turn:1-p,last:r,log:who(s,p)+' took '+plural(x,'star')+' from row '+(r+1)+'.'}
  if(!total(n.rows)){
    const w=s.mode==='last'?p:1-p
    n.result=s.mode==='local'?who(s,w)+' wins!':(w?'Panda wins. ':'You win! ')+(p?'Panda':'You')+' took the last star.'
  }
  return n
}
/** The winning reply leaves the rows balanced. In the usual game, leave an odd number of single stars. */
export function perfect(rows,normal){
  for(const [r,n] of rows.entries())for(let x=1;x<=n;x++){
    const next=rows.with(r,n-x),big=next.some(v=>v>1),sum=next.reduce((a,b)=>a^b,0)
    if(normal||big?!sum:total(next)%2===1)return [r,x]
  }
}
export function choose(s){
  const list=legal(s),good=perfect(s.rows,s.mode==='last')
  // Panda slips now and then early on, so a good player can win.
  return good&&(total(s.rows)<7||Math.random()<.6)?good:list[random(list.length)]
}
export function draw(s,k){
  for(const p of [0,1])k.seat(p,who(s,p),{on:s.turn===p&&!s.result})
  const mine=!s.result&&(!s.turn||s.mode==='local'),box=k.box('nm-rows')
  s.rows.forEach((n,r)=>{
    const row=k.box('nm-row'+(s.last===r?' latest':''),'',box)
    for(const i of range(setups[s.mode][r])){
      const x=n-i,on=x>0
      k.cell(row,on?'★':'',{button:mine&&on,id:on?'star-'+r+'-'+x:undefined,move:mine&&on?[r,x]:undefined,cls:'nm-star'+(on?'':' gone'),label:on?'Take '+plural(x,'star')+' from row '+(r+1):undefined})
    }
  })
  k.log(s.log)
  if(mine)k.say((s.mode==='local'?who(s,s.turn)+': t':'T')+'ap a star. It and every star to its right are taken.')
}
