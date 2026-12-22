import {rankLabel} from './classic.js'
import {label} from './scopa.js'
export function create({el,card,stats,table,status,play,finish,portrait,later},r){
  function draw(s){
    const resolved=s.pair.length===2,done=s.tricks===20
    table.className='briscola'
    el(stats,'b','','You · '+s.scores[0])
    el(stats,'span','','Tricks · '+s.tricks+'/20')
    const rival=el(stats,'span','sv-seat')
    portrait(rival,1)
    el(rival,'b','','Panda · '+s.scores[1])
    const info=el(table,'div','du-info')
    el(info,'span','','Trump '+'♣♦♠♥'['CDSH'.indexOf(s.trump)])
    el(info,'span','','Stock · '+s.stock.length)
    el(info,'span','',s.stock.length?'Last · '+label(s.stock.at(-1)):'Last hands')
    function face(row,c,tap){
      const b=card(row,rankLabel(c.rank),'CDSH'.indexOf(c.suit),tap,c.suit===s.trump?'br-trump':'')
      el(b,'small','sc-value',r.points(c))
      b.setAttribute('aria-label',b.getAttribute('aria-label')+', '+r.points(c)+' points'+(c.suit===s.trump?', trump':''))
      return b
    }
    const row=el(table,'div','br-field')
    for(const p of [0,1]){
      const slot=el(row,'div','br-slot')
      const entry=s.pair.find(x=>x.player===p)
      if(entry)face(slot,entry.card)
      else el(slot,'span','br-ghost','')
      el(slot,'b','',p?'Panda':'You')
      if(resolved&&p===s.turn)slot.classList.add('br-win')
    }
    const msg=resolved?(s.turn?'Panda takes ':'You take ')+s.pair.reduce((v,x)=>v+r.points(x.card),0)+' points':'High   A  3  K  Q  J  7  6  5  4  2   Low'
    el(table,'div','sc-log',msg)
    if(done){
      const [a,b]=s.scores
      return finish((a===b?'Draw':a>b?'You win!':'Panda wins!')+' · '+a+' – '+b)
    }
    const hand=el(table,'div','sc-hand')
    s.hands[0].forEach((c,i)=>{
      face(hand,c,!resolved&&!s.turn?()=>play(r.advance(s,i)):null).id='br-'+i
    })
    status.textContent=resolved?'Trick won. Winner leads next.':s.turn?'Panda is choosing…':s.pair.length?'Play any card. You can trump or follow suit.':'Lead any card. Gold marks trump.'
    if(resolved||s.turn)later(()=>play(r.advance(s,r.choose(s)),false),resolved?1150:680)
  }
  return {start:r.start,draw}
}
