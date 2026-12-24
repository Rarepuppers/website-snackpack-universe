import {best,bySuit,names,pack,plural,random,range,rankLabel,shuffle,total,who} from './kit.js'
export const theme='ocean'
const title=r=>({1:'aces',11:'jacks',12:'queens',13:'kings'})[r]||({6:'sixes'})[r]||r+'s'
export function start(mode){
  const n=mode==='pair'?2:4,c=pack(),s={mode,hands:range(n).map(()=>c.splice(0,n===2?7:5)),books:range(n).map(()=>[]),stock:c,turn:random(n),known:[],log:'Ask for a rank you hold.',result:''}
  for(const p of range(n))settle(s,p)
  return s
}
/** Lay down four of a kind and refill an empty hand. */
function settle(s,p){
  for(const [r,list] of Object.entries(Object.groupBy(s.hands[p],c=>c.rank)))if(list.length===4){
    s.books[p].push(+r)
    s.hands[p]=s.hands[p].filter(c=>c.rank!==+r)
    s.known=s.known.filter(k=>k[1]!==+r)
    s.log+=' '+(p?names[p]+' completes ':'You complete ')+title(+r)+'.'
  }
  if(!s.hands[p].length&&s.stock.length)s.hands[p].push(s.stock.pop())
  s.hands[p].sort((a,b)=>a.rank-b.rank||bySuit(a,b))
}
const over=s=>total(s.books,b=>b.length)===13
export const legal=s=>s.result?[]:!s.hands[s.turn].length?['skip']:range(s.hands.length).filter(p=>p!==s.turn&&s.hands[p].length).flatMap(p=>[...new Set(s.hands[s.turn].map(c=>c.rank))].map(r=>'ask-'+p+'-'+r)).concat(range(s.hands.length).some(p=>p!==s.turn&&s.hands[p].length)?[]:['skip'])
export const auto=s=>s.turn>0||!s.hands[0].length
export const pace=()=>1150
export function advance(s,m){
  if(!legal(s).includes(m))return s
  const n=structuredClone(s),p=s.turn,players=s.hands.length
  if(m==='skip'){
    // Nobody else has cards to ask for, so draw if possible.
    if(n.stock.length){n.hands[p].push(n.stock.pop());settle(n,p)}
    n.turn=(p+1)%players
  }else{
    const [,q,r]=m.split('-').map(Number),got=s.hands[q].filter(c=>c.rank===r)
    n.known=n.known.filter(k=>!(k[0]===q&&k[1]===r)&&!(k[0]===p&&k[1]===r)).concat([[p,r]]).slice(-6)
    n.log=who(p,'ask')+' '+(q?names[q]:'you')+' for '+title(r)+'. '
    if(got.length){
      n.hands[q]=n.hands[q].filter(c=>c.rank!==r)
      n.hands[p].push(...got)
      n.log+=(q?names[q]+' hands':'You hand')+' over '+got.length+'.'
      settle(n,q)
    }else{
      const c=n.stock.pop()
      n.log+='Go fish!'
      if(c){
        n.hands[p].push(c)
        if(c.rank===r)n.log+=' '+(p?names[p]+' draws':'You draw')+' one and '+(p?'goes':'go')+' again.'
        else n.turn=(p+1)%players
      }else n.turn=(p+1)%players
    }
    settle(n,p)
  }
  if(over(n)){
    const top=Math.max(...n.books.map(b=>b.length)),first=n.books.flatMap((b,i)=>b.length===top?[i]:[])
    n.result=first.length>1?'A draw with '+plural(top,'set')+' each.':(first[0]?names[first[0]]+' wins with ':'You win with ')+plural(top,'set')+(first[0]?'.':'!')
  }
  return n
}
export function choose(s){
  const o=shuffle(legal(s)),h=s.hands[s.turn]
  if(o[0]==='skip')return 'skip'
  return best(o,m=>{const [,q,r]=m.split('-').map(Number);return (s.known.some(k=>k[0]===q&&k[1]===r)?10:0)+h.filter(c=>c.rank===r).length+Math.random()*2})
}
export function draw(s,k){
  for(const p of range(s.hands.length-1,1))k.seat(p,names[p]+' · '+s.hands[p].length+' · '+plural(s.books[p].length,'set'),{on:s.turn===p&&!s.result})
  k.stat('Pond · '+s.stock.length)
  const pond=k.box('k-centre')
  if(s.stock.length)k.back(pond,s.stock.length)
  s.books[0].forEach(r=>k.text(pond,'4 × '+rankLabel(r),'cn-meld'))
  k.box('sc-info','You · '+plural(s.books[0].length,'set'))
  k.log(s.log)
  const row=k.box('shed-hand'+(s.hands[0].length>14?' tight':'')),mine=!s.turn&&!s.result,rank=k.picked[0]
  s.hands[0].forEach((c,i)=>k.face(row,c,{id:'hand-'+i,tap:mine?()=>k.pick([c.rank]):undefined,cls:mine&&rank===c.rank?'chosen':''}))
  if(!mine)return
  k.say(rank?'Who do you want to ask for '+title(rank)+'?':'Tap a card to choose what to ask for.')
  const o=legal(s)
  for(const p of range(s.hands.length-1,1))k.act('Ask '+names[p],rank&&o.includes('ask-'+p+'-'+rank)?'ask-'+p+'-'+rank:null,'ask-'+p)
}
export const clicks=(s,m)=>{const [,p,r]=m.split('-').map(Number);return ['hand-'+s.hands[0].findIndex(c=>c.rank===r),'ask-'+p]}
