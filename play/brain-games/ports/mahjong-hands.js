// Mahjong hand maths. Tiles are numbers: 0-8 dots, 9-17 bamboo, 18-26 characters,
// 27-30 winds (east, south, west, north), 31-33 dragons (red, green, white).
import {range} from './kit.js'
export const suit=t=>t<27?Math.floor(t/9):3
export const edge=t=>t>26||t%9===0||t%9===8
export const tally=list=>{const c=Array(34).fill(0);for(const t of list)c[t]++;return c}
const orphans=[0,8,9,17,18,26,27,28,29,30,31,32,33]
const cache=new Map()
/** Best groupings of one suit: for with and without a pair, [sets, partial sets]. */
function groups(c,chain){
  const key=(chain?'s':'h')+c.join('')
  if(cache.has(key))return cache.get(key)
  const found=[new Set(),new Set()]
  const go=(i,sets,part,pair)=>{
    while(i<c.length&&!c[i])i++
    if(i===c.length){found[pair].add(sets*10+part);return}
    if(c[i]>2){c[i]-=3;go(i,sets+1,part,pair);c[i]+=3}
    if(chain&&c[i+1]&&c[i+2]){c[i]--;c[i+1]--;c[i+2]--;go(i,sets+1,part,pair);c[i]++;c[i+1]++;c[i+2]++}
    if(c[i]>1){
      c[i]-=2
      if(!pair)go(i,sets,part,1)
      go(i,sets,part+1,pair)
      c[i]+=2
    }
    if(chain)for(const d of [1,2])if(c[i+d]){c[i]--;c[i+d]--;go(i,sets,part+1,pair);c[i]++;c[i+d]++}
    c[i]--
    go(i,sets,part,pair)
    c[i]++
  }
  go(0,0,0,0)
  const keep=found.map(f=>{const all=[...f].map(v=>[Math.floor(v/10),v%10]);return all.filter(([a,b])=>!all.some(([x,y])=>(x>a&&y>=b)||(x>=a&&y>b)))})
  if(cache.size>60000)cache.clear()
  cache.set(key,keep)
  return keep
}
/** Tiles still needed before the hand is ready. 0 is ready and -1 is complete. */
export function shanten(c,melds,extra={}){
  let states=[[melds,0,0]]
  for(let s=0;s<4;s++){
    const [bare,paired]=groups(s<3?c.slice(s*9,s*9+9):c.slice(27),s<3),next=new Map()
    for(const [sets,part,pair] of states){
      for(const [a,b] of bare)next.set([sets+a,part+b,pair].join(),[sets+a,part+b,pair])
      if(!pair)for(const [a,b] of paired)next.set([sets+a,part+b,1].join(),[sets+a,part+b,1])
    }
    states=[...next.values()]
  }
  let low=Math.min(...states.map(([a,b,p])=>{const sets=Math.min(4,a);return 8-2*sets-Math.min(4-sets,b)-p}))
  if(!melds&&extra.pairs){const kinds=c.filter(Boolean).length,pairs=c.filter(x=>x>1).length;low=Math.min(low,6-pairs+Math.max(0,7-kinds))}
  if(!melds&&extra.orphans){const kinds=orphans.filter(t=>c[t]).length;low=Math.min(low,13-kinds-(orphans.some(t=>c[t]>1)?1:0))}
  return low
}
/** Every way to split a complete hand into a pair and sets. Each set is [first tile, isRun]. */
export function splits(c){
  const out=[]
  const go=(i,sets)=>{
    while(i<34&&!c[i])i++
    if(i===34)return [sets]
    const all=[]
    if(c[i]>2){c[i]-=3;all.push(...go(i,[...sets,[i,false]]));c[i]+=3}
    if(i<27&&i%9<7&&c[i+1]&&c[i+2]){c[i]--;c[i+1]--;c[i+2]--;all.push(...go(i,[...sets,[i,true]]));c[i]++;c[i+1]++;c[i+2]++}
    return all
  }
  for(let p=0;p<34;p++)if(c[p]>1){c[p]-=2;for(const sets of go(0,[]))out.push({pair:p,sets});c[p]+=2}
  return out
}
export const sevenPairs=c=>c.filter(x=>x===2).length===7
export const thirteen=c=>orphans.every(t=>c[t])&&orphans.reduce((a,t)=>a+c[t],0)===14
/** Tiles that complete a hand of 13, 10, 7, 4 or 1. */
export const waits=(c,melds,extra)=>shanten(c,melds,extra)>0?[]:range(34).filter(t=>{if(c[t]>3)return false;c[t]++;const ok=shanten(c,melds,extra)<0;c[t]--;return ok})
