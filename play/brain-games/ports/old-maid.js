import {glyph,names,pack,random,range,shuffle,who} from './kit.js'
export const theme='night'
const maid=c=>c.rank===12&&c.suit==='S'
function pair(hand){
  const out=[]
  for(const c of hand){
    const i=out.findIndex(x=>x.rank===c.rank&&!maid(x)&&!maid(c))
    if(i<0)out.push(c)
    else out.splice(i,1)
  }
  return out
}
export function start(mode){
  // One queen leaves the pack, so the queen of spades never has a partner.
  const cards=pack().filter(c=>c.id!=='C12.0'),n=mode==='pair'?2:4
  return {mode,hands:range(n).map(p=>shuffle(pair(cards.filter((_,i)=>i%n===p)))),turn:0,out:[],got:null,log:'All pairs are put aside.',result:''}
}
const next=(s,p)=>{
  for(let i=1;i<=s.hands.length;i++)if(s.hands[(p+i)%s.hands.length].length)return (p+i)%s.hands.length
}
export const from=s=>next(s,s.turn)
export const legal=s=>s.result?[]:s.hands[from(s)].map((_,i)=>i)
export const choose=s=>random(s.hands[from(s)].length)
export const pace=s=>s.hands[0].length?1000:250
export function advance(s,m){
  if(!legal(s).includes(m))return s
  const n=structuredClone(s),p=s.turn,q=from(s),[c]=n.hands[q].splice(m,1),match=!maid(c)&&n.hands[p].some(x=>x.rank===c.rank&&!maid(x))
  n.hands[p]=shuffle(pair([...n.hands[p],c]))
  n.got=p?null:c.id
  const secret=p&&q
  n.log=who(p,'take')+' '+(secret?'a card':glyph(c))+' from '+(q?names[q]:'you')+(match?' and '+(p?'makes':'make')+' a pair.':'.')
  for(const x of [q,p])if(!n.hands[x].length&&!n.out.includes(x)){n.out.push(x);n.log+=' '+(x?names[x]+' is':'You are')+' safe!'}
  const left=range(n.hands.length).filter(x=>n.hands[x].length)
  if(left.length===1)n.result=left[0]?names[left[0]]+' is left with the Old Maid. You are safe!':'You are left with the Old Maid.'
  else n.turn=next(n,p)
  return n
}
export function draw(s,k){
  const q=s.result?-1:from(s),mine=!s.turn&&!s.result
  for(const p of range(s.hands.length-1,1))k.seat(p,names[p]+' · '+(s.hands[p].length||'safe'),{on:s.turn===p&&!s.result,idle:!s.hands[p].length})
  if(q>0){
    k.box('sc-info',names[q]+'’s cards')
    const row=k.box('shed-hand om-row')
    s.hands[q].forEach((_,i)=>k.cell(row,'',{id:'take-'+i,button:mine,move:mine?i:undefined,cls:'k-back'+(mine?' playable':''),label:'Hidden card '+(i+1)}))
  }
  k.log(s.log)
  if(s.hands[0].length)k.box('sc-info','Your cards')
  const row=k.box('shed-hand')
  for(const c of s.hands[0])k.face(row,c,{cls:maid(c)?'warned':c.id===s.got?'fresh':''})
  if(mine)k.say('Take one of '+names[q]+'’s hidden cards.')
}
