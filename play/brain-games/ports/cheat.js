import {best,bySuit,names,pack,plural,random,range,rankLabel,shuffle,who} from './kit.js'
export const theme='felt'
const title=(r,n)=>plural(n,{1:'ace',11:'jack',12:'queen',13:'king',6:'six'}[r]||rankLabel(r)).replace('sixs','sixes')
const sort=h=>h.sort((a,b)=>a.rank-b.rank||bySuit(a,b))
export function start(mode){
  const c=pack()
  return {mode,hands:range(4).map(()=>sort(c.splice(0,13))),pile:[],turn:random(4),rank:1,phase:'play',claim:null,turns:0,log:'Aces first, then twos, threes and so on.',result:''}
}
export const auto=s=>s.phase==='call'?s.claim.p===0:s.turn>0
export const pace=s=>s.phase==='call'?1200:950
export function legal(s){
  if(s.result)return []
  if(s.phase==='call')return ['let',...range(3,1).map(i=>'call-'+(s.claim.p+i)%4)]
  const n=s.hands[s.turn].length,out=[]
  const grow=(list,from)=>{if(list.length)out.push(['play',...list]);if(list.length<4)for(let i=from;i<n;i++)grow([...list,i],i+1)}
  // Rivals only need a few choices. You may pick any one to four cards.
  if(s.turn)return [plan(s)]
  grow([],0)
  return out
}
function plan(s){
  const h=s.hands[s.turn],real=h.flatMap((c,i)=>c.rank===s.rank?[i]:[])
  if(real.length){
    // Sometimes slip an extra card in.
    const extra=h.findIndex(c=>c.rank!==s.rank)
    return ['play',...(real.length<3&&extra>=0&&s.pile.length<6&&(s.turns*7+s.turn)%5===0?[...real,extra].sort((a,b)=>a-b):real)]
  }
  // Bluff with the card that will take longest to become useful.
  const away=c=>(c.rank-s.rank+13)%13
  return ['play',h.indexOf(best(h,away))]
}
export function advance(s,m){
  const n=structuredClone(s),p=s.turn
  if(s.result)return s
  if(s.phase==='call'){
    if(!legal(s).includes(m))return s
    const {p:by,n:size,cards}=s.claim,q=m==='let'?null:+m.slice(5),lied=cards.some(c=>c.rank!==s.rank)
    if(q!==null){
      const loser=lied?by:q
      n.log=who(q,'call')+' cheat! '+(lied?(by?names[by]+' was':'You were')+' bluffing and '+(by?'takes':'take'):(by?names[by]+' was':'You were')+' honest, so '+(q?names[q]+' takes':'you take'))+' '+plural(s.pile.length,'card')+'.'
      n.hands[loser]=sort([...n.hands[loser],...n.pile])
      n.pile=[]
      n.shown=cards
    }else{n.log=(by?names[by]:'You')+(by?' gets':' get')+' away with '+title(s.rank,size).replace(/^1 /,'one ')+'.';n.shown=null}
    if(!n.hands[by].length){n.result=by?names[by]+' is out of cards and wins.':'You are out of cards. You win!';return n}
    n.phase='play'
    n.claim=null
    n.rank=s.rank%13+1
    n.turn=(by+1)%4
    n.turns++
    if(n.turns>=240){const w=best(range(4),x=>-n.hands[x].length);n.result='Time to stop. '+(w?names[w]+' has':'You have')+' the fewest cards.'}
    return n
  }
  if(m?.[0]!=='play'||m.length<2||m.length>5||new Set(m).size!==m.length||m.slice(1).some(i=>!s.hands[p][i]))return s
  const pick=m.slice(1),cards=pick.map(i=>s.hands[p][i])
  n.hands[p]=n.hands[p].filter((_,i)=>!pick.includes(i))
  n.pile.push(...cards)
  n.claim={p,n:cards.length,cards}
  n.shown=null
  n.phase='call'
  n.log=who(p,'say')+' “'+title(s.rank,cards.length)+'”.'
  return n
}
/** Would seat q call? It uses only its own hand and the size of the claim. */
export function doubts(s,q){
  const own=s.hands[q].filter(c=>c.rank===s.rank).length,{n,p}=s.claim
  if(own+n>4)return true
  const sharp=s.mode==='sharp'?1.4:1
  return Math.random()<sharp*(s.hands[p].length?[0,.05,.02,.07,.22][n]+own*.06:.55)
}
export function choose(s){
  if(s.phase==='call'){
    const callers=shuffle(range(3,1).map(i=>(s.claim.p+i)%4)).filter(q=>(q||s.hands[0].filter(c=>c.rank===s.rank).length+s.claim.n>4)&&doubts(s,q))
    return callers.length?'call-'+callers[0]:'let'
  }
  return plan(s)
}
export function draw(s,k){
  for(const p of [1,2,3])k.seat(p,names[p]+' · '+s.hands[p].length,{on:(s.phase==='play'?s.turn:s.claim.p)===p&&!s.result})
  k.stat('Pile · '+s.pile.length)
  const mid=k.box('k-centre')
  if(s.shown)for(const c of s.shown)k.face(mid,c)
  else if(s.pile.length)k.back(mid,s.pile.length)
  k.text(mid,s.phase==='call'?'“'+title(s.rank,s.claim.n)+'”':'Next: '+title(s.rank,2).slice(2),'k-note')
  k.log(s.log)
  const mine=!s.turn&&s.phase==='play'&&!s.result,row=k.box('shed-hand'+(s.hands[0].length>14?' tight':''))
  s.hands[0].forEach((c,i)=>k.face(row,c,{id:'hand-'+i,tap:mine?()=>k.toggle(i,4):undefined,on:mine?k.picked.includes(i):undefined,cls:mine&&k.picked.includes(i)?'chosen':''}))
  if(s.result)return
  if(mine){
    k.say('You must claim '+title(s.rank,2).slice(2)+'. Pick one to four cards, true or not.')
    k.act(k.picked.length?'Say “'+title(s.rank,k.picked.length)+'”':'Choose cards',k.picked.length?['play',...[...k.picked].sort((a,b)=>a-b)]:null,'put')
  }else if(s.phase==='call'&&s.claim.p){
    k.say(names[s.claim.p]+' says “'+title(s.rank,s.claim.n)+'”. Do you believe it?')
    k.act('Cheat!','call-0','cheat')
    k.act('Let it go',choose(s).replace('call-0','let'),'let','')
  }else k.say(s.log)
}
export const clicks=(s,m)=>m[0]==='play'?[...m.slice(1).map(i=>'hand-'+i),'put']:[m==='call-0'?'cheat':'let']
