import {best,glyph,names,pack,plural,random,range,total,who} from './kit.js'
export const theme='felt'
export const points=cards=>total(cards,c=>c.rank===11||c.rank===1?1:c.rank===10&&c.suit==='D'?3:c.rank===2&&c.suit==='C'?2:0)
export function start(mode,old){
  const c=pack()
  // The open card must not be a jack.
  while(c.at(-1).rank===11)c.unshift(c.pop())
  const pile=[c.pop(),c.pop(),c.pop(),c.pop()].reverse()
  if(pile.at(-1).rank===11)return start(mode,old)
  const lead=old?1-old.lead:random(2)
  return {mode,hands:[c.splice(0,4),c.splice(0,4)],pile,stock:c,won:[[],[]],bonus:[0,0],last:null,lead,turn:lead,phase:'play',scores:old?.scores||[0,0],log:(lead?names[1]+' starts.':'You start.'),result:''}
}
export const legal=s=>s.result?[]:s.phase==='between'?['next']:s.hands[s.turn].map((_,i)=>i)
export const pace=()=>950
export function advance(s,m){
  if(!legal(s).includes(m))return s
  if(m==='next')return start(s.mode,s)
  const n=structuredClone(s),p=s.turn,[c]=n.hands[p].splice(m,1),top=n.pile.at(-1)
  n.pile.push(c)
  n.log=who(p,'play')+' '+glyph(c)+'.'
  if(top&&(c.rank===top.rank||c.rank===11)){
    const pisti=n.pile.length===2&&c.rank===top.rank,add=pisti?c.rank===11?20:10:0
    n.bonus[p]+=add
    n.won[p].push(...n.pile)
    n.log=who(p,'take')+' '+plural(n.pile.length,'card')+(pisti?'. Pişti! '+add+' points.':' with '+glyph(c)+'.')
    n.pile=[]
    n.last=p
  }
  n.turn=1-p
  if(!n.hands[0].length&&!n.hands[1].length){
    if(n.stock.length)n.hands=[n.stock.splice(0,4),n.stock.splice(0,4)]
    else{
      if(n.last!==null)n.won[n.last].push(...n.pile)
      n.pile=[]
      const [a,b]=n.won.map(x=>x.length)
      n.got=n.won.map((w,i)=>points(w)+n.bonus[i]+((i?b>a:a>b)?3:0))
      n.scores=n.scores.map((v,i)=>v+n.got[i])
      const [x,y]=n.scores
      n.log='You scored '+n.got[0]+' and Panda scored '+n.got[1]+'.'
      if(s.mode==='quick'||Math.max(x,y)>=101&&x!==y)n.result=x===y?'A draw at '+x+'.':(x>y?'You win! ':'Panda wins. ')+x+' – '+y+'.'
      else n.phase='between'
    }
  }
  return n
}
export function choose(s){
  if(s.phase==='between')return 'next'
  const h=s.hands[s.turn],top=s.pile.at(-1),seen=[...s.won.flat(),...s.pile.slice(-1),...h]
  return best(range(h.length),i=>{
    const c=h[i]
    if(top&&c.rank===top.rank)return 100+(s.pile.length===1?50:0)
    if(c.rank===11)return top?points(s.pile)*8+s.pile.length*3-14:-60
    return seen.filter(x=>x.rank===c.rank).length*5-points([c])*6-(s.pile.length?0:4)
  })
}
export function draw(s,k){
  k.seat(1,'Panda · '+s.scores[1],{on:s.turn===1&&s.phase==='play'&&!s.result})
  k.stat('You · '+s.scores[0])
  k.stat('Stock · '+s.stock.length)
  if(s.phase==='between'||s.result){
    k.standings(s.result?'Final score':'Deal over',[0,1].map(i=>[i,names[i],plural(s.won[i].length,'card')+(s.bonus[i]?' · Pişti '+s.bonus[i]:''),s.scores[i]+' pts']))
    k.log(s.log)
    if(!s.result){k.say('First to 101 wins.');k.act('Next deal','next','next')}
    return
  }
  const mid=k.box('k-centre')
  if(s.pile.length){k.face(mid,s.pile.at(-1));k.text(mid,plural(s.pile.length,'card')+' in the pile','k-note')}else k.text(mid,'Empty pile','k-note')
  k.box('sc-info','Won · You '+s.won[0].length+' · Panda '+s.won[1].length)
  k.log(s.log)
  const row=k.box('shed-hand'),top=s.pile.at(-1)
  s.hands[0].forEach((c,i)=>k.face(row,c,{id:'hand-'+i,move:s.turn?undefined:i,cls:!s.turn&&top&&(c.rank===top.rank||c.rank===11)?'chosen':''}))
  if(!s.turn)k.say(top?'Match the top card to take the pile. A jack takes anything.':'The pile is empty. Play any card.')
}
