// Turn over cards, then race to slap the pile. Rivals slap after a short, human delay.
import {best,glyph,names,pack,plural,random,range,who} from './kit.js'
export function make(g){
  const count=s=>s.hands.length
  const live=s=>range(count(s)).filter(p=>s.hands[p].length)
  const hot=s=>!!g.slap?.(s.pile)
  function start(mode){
    const n=g.players?.(mode)||2,cards=pack()
    return {mode,hands:range(n).map(p=>cards.filter((_,i)=>i%n===p)),pile:[],turn:0,owed:0,by:null,flips:0,log:'Turn over your top card.',result:''}
  }
  const legal=s=>s.result?[]:[...(s.phase==='take'?['take']:s.hands[s.turn].length?['flip']:[]),...(g.slap?range(count(s)).map(p=>'slap-'+p):[])]
  function next(s,p){
    for(let i=1;i<=count(s);i++)if(s.hands[(p+i)%count(s)].length)return (p+i)%count(s)
    return p
  }
  function finish(n){
    const left=live(n)
    if(left.length>1&&n.flips<(g.limit||700))return n
    const p=best(range(count(n)),q=>n.hands[q].length),size=n.hands[p].length
    n.result=n.hands.filter(h=>h.length===size).length>1?'A draw at '+size+' cards each.':(p?names[p]+' wins':'You win')+(left.length>1?' with '+size+' cards':' every card')+(p?'.':'!')
    return n
  }
  function take(n,p,text){
    n.hands[p]=[...n.pile,...n.hands[p]]
    n.pile=[]
    n.owed=0
    n.by=null
    n.phase=''
    n.turn=p
    n.log=text
    return finish(n)
  }
  function advance(s,m){
    if(!legal(s).includes(m))return s
    const n=structuredClone(s),p=s.turn
    if(m.startsWith('slap')){
      const q=+m.slice(5)
      if(hot(s))return take(n,q,(q?names[q]+' slaps':'You slap')+' first and '+(q?'takes ':'take ')+plural(s.pile.length,'card')+'.')
      if(!s.pile.length||!n.hands[q].length)return s
      n.pile.unshift(n.hands[q].pop())
      n.log=(q?names[q]+' slaps':'You slap')+' too soon and '+(q?'gives':'give')+' up a card.'
      if(!n.hands[n.turn].length)n.turn=next(n,n.turn)
      return finish(n)
    }
    if(m==='take')return take(n,n.by,who(n.by,'take')+' '+plural(s.pile.length,'card')+'.')
    const c=n.hands[p].pop(),debt=g.debt?({1:4,13:3,12:2,11:1})[c.rank]||0:0
    n.pile.push(c)
    n.flips++
    n.log=who(p,'play')+' '+glyph(c)+'.'
    if(debt){n.owed=debt;n.by=p;n.turn=next(n,p);n.log+=' '+(n.turn?names[n.turn]+' owes ':'You owe ')+plural(debt,'card')+'.'}
    else if(n.owed){
      n.owed--
      if(!n.owed)n.phase='take'
      else if(!n.hands[p].length)n.turn=next(n,p)
    }else n.turn=next(n,p)
    // Only one player still holds cards, and nobody can slap back in.
    if(n.by===n.turn&&n.owed&&live(n).length===1)n.phase='take'
    return live(n).length<2&&!hot(n)&&n.phase!=='take'?finish(n):n
  }
  const auto=s=>hot(s)||s.phase==='take'||s.turn>0
  const speed={easy:1700,normal:1050,fast:680}
  const pace=s=>hot(s)?(speed[s.mode]||1100)+random(450):s.phase==='take'?1100:g.slap?900:650
  function choose(s){
    if(hot(s))return 'slap-'+(1+random(count(s)-1))
    return s.phase==='take'?'take':'flip'
  }
  function draw(s,k){
    for(let p=1;p<count(s);p++)k.seat(p,names[p]+' · '+s.hands[p].length,{on:s.turn===p&&!s.result,idle:!s.hands[p].length})
    k.stat('You · '+s.hands[0].length)
    const area=k.box('sl-pile'),show=s.pile.slice(-3)
    if(!show.length)k.text(area,'Empty pile','pt-slot')
    show.forEach((c,i)=>k.face(area,c,{cls:'sl'+(3-show.length+i)}))
    k.box('sc-info',plural(s.pile.length,'card')+' in the pile'+(s.owed&&s.phase!=='take'?' · '+s.owed+' owed':''))
    k.log(s.log)
    if(s.result)return
    k.say(s.phase==='take'?s.log:s.turn?names[s.turn]+' is turning a card.':'Your turn. Turn over a card.')
    k.act('Turn card',!s.turn&&s.phase!=='take'&&s.hands[0].length?'flip':null,'flip',g.slap?'':'primary')
    if(g.slap)k.act(g.word||'Slap!','slap-0','slap','primary sl-hit')
  }
  return {start,legal,advance,choose,draw,auto,pace}
}
