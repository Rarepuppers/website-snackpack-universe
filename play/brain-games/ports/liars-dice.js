import {best,names,random,range,total,who} from './kit.js'
import {roll} from './scene.js'
import {dice} from './bunco.js'
export const theme='walnut'
const deal=cups=>cups.map(c=>roll(c.length).sort((a,b)=>a-b))
export function start(mode){
  const n=mode==='pair'?2:4
  return {mode,cups:range(n).map(()=>roll(5).sort((a,b)=>a-b)),turn:random(n),bid:null,by:null,phase:'bid',log:'Bid how many dice show one number.',result:''}
}
const wild=s=>s.mode!=='plain'
export const count=(cups,face,ones=true)=>total(cups.flat(),x=>x===face||ones&&x===1?1:0)
const all=s=>s.cups.flat().length
const higher=(a,b)=>!b||a[0]>b[0]||a[0]===b[0]&&a[1]>b[1]
export function legal(s){
  if(s.result)return []
  if(s.phase==='show')return ['next']
  const out=range(all(s),1).flatMap(n=>range(wild(s)?5:6,wild(s)?2:1).map(f=>[n,f])).filter(b=>higher(b,s.bid))
  return s.bid?[...out,'liar']:out
}
export const auto=s=>s.phase==='show'?false:s.turn>0
export const pace=()=>1200
/** Chance that hidden dice supply at least k matches. */
export function chance(n,k,p){
  let sum=0,c=1
  for(let i=0;i<=n;i++){if(i>=k)sum+=c*p**i*(1-p)**(n-i);c=c*(n-i)/(i+1)}
  return sum
}
export function choose(s){
  if(s.phase==='show')return 'next'
  const own=s.cups[s.turn],hidden=all(s)-own.length,p=wild(s)?1/3:1/6,odds=([n,f])=>chance(hidden,n-count([own],f,wild(s)),p)
  const list=legal(s).filter(m=>m!=='liar')
  if(s.bid&&(!list.length||odds(s.bid)<.24))return 'liar'
  // Prefer a believable bid just above the last one, with the odd bluff.
  const near=list.filter(b=>b[0]<=(s.bid?s.bid[0]+1:Math.max(1,Math.round(all(s)*p*.8))))
  const pick=best(near.length?near:list,b=>odds(b)-b[0]*.02+Math.random()*.12)
  return s.bid&&odds(pick)<.3&&odds(s.bid)<.6?'liar':pick
}
export function advance(s,m){
  if(!legal(s).some(x=>String(x)===String(m)))return s
  const n=structuredClone(s),p=s.turn,size=s.cups.length,after=q=>{for(let i=1;i<=size;i++)if(n.cups[(q+i)%size].length)return (q+i)%size}
  if(m==='next'){
    n.cups[s.loser].pop()
    const left=range(size).filter(q=>n.cups[q].length)
    if(!n.cups[0].length)n.result='You are out of dice.'
    else if(left.length===1)n.result='You win! Everyone else is out of dice.'
    if(n.result)return n
    n.cups=deal(n.cups)
    n.bid=null
    n.by=null
    n.phase='bid'
    n.turn=n.cups[s.loser].length?s.loser:after(s.loser)
    n.log=(n.turn?names[n.turn]+' starts':'You start')+' the next round.'
    return n
  }
  if(m==='liar'){
    const got=count(s.cups,s.bid[1],wild(s)),fair=got>=s.bid[0]
    n.loser=fair?p:s.by
    n.phase='show'
    n.found=got
    n.log=who(p,'call')+' liar! There '+(got===1?'is ':'are ')+got+'. '+(n.loser?names[n.loser]+' loses':'You lose')+' a die.'
    return n
  }
  n.bid=m
  n.by=p
  n.turn=after(p)
  n.log=who(p,'bid')+' '+m[0]+' × '+m[1]+'.'
  return n
}
export function draw(s,k){
  const size=s.cups.length
  for(const p of range(size-1,1))k.seat(p,names[p]+' · '+s.cups[p].length,{on:s.turn===p&&s.phase==='bid'&&!s.result,idle:!s.cups[p].length})
  k.stat('Dice · '+all(s))
  const mid=k.box('ld-bid')
  if(s.bid){k.text(mid,s.bid[0]+' ×');dice(k,[s.bid[1]],undefined,mid);k.text(mid,s.by?names[s.by]:'You','k-note')}else k.text(mid,'No bid yet','k-note')
  if(s.phase==='show')for(const p of range(size-1,1))if(s.cups[p].length){
    const row=k.box('ld-show')
    k.text(row,names[p])
    dice(k,s.cups[p],i=>({cls:s.cups[p][i]===s.bid[1]||wild(s)&&s.cups[p][i]===1?'kept':''}),row)
  }
  k.log(s.log)
  k.box('sc-info','Your dice')
  dice(k,s.cups[0],i=>({cls:s.phase==='show'&&(s.cups[0][i]===s.bid[1]||wild(s)&&s.cups[0][i]===1)?'kept':''}))
  if(s.result)return
  if(s.phase==='show'){k.say(s.log);k.act('Next round','next','next');return}
  if(s.turn)return
  const lowest=legal(s)[0],pick=k.picked.length?k.picked:lowest==='liar'?null:lowest
  k.say(pick?'Raise the bid'+(s.bid?' or call liar':'')+'.'+(wild(s)?' Ones count as any number.':''):'The bid cannot go higher.')
  if(pick){
    const row=k.box('ld-pad'),[n,f]=pick,set=(a,b)=>()=>k.pick([a,b])
    k.cell(row,'−',{button:true,id:'less',tap:n>1?set(n-1,f):undefined,label:'One fewer'})
    k.text(row,n,'ld-n')
    k.cell(row,'+',{button:true,id:'more',tap:n<all(s)?set(n+1,f):undefined,label:'One more'})
    dice(k,range(wild(s)?5:6,wild(s)?2:1),i=>{const v=i+(wild(s)?2:1);return {id:'face-'+v,tap:set(n,v),cls:v===f?'kept':'',on:v===f,label:'Bid on '+v+'s'}})
    k.act('Bid '+n+' × '+f,higher(pick,s.bid)?[n,f]:null,'bid')
  }
  if(s.bid)k.act('Liar!','liar','liar','')
}
export const clicks=(s,m)=>{
  const [n]=legal(s)[0],step=m[0]-n
  return [...Array(Math.abs(step)).fill(step>0?'more':'less'),'face-'+m[1],'bid']
}
