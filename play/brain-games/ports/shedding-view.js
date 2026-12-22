import {rankLabel} from './classic.js'
const suits='CDSH'
const glyph='♣♦♠♥'
export function create({el,card,action,stats,table,status,portrait,play,later,finish},r){
  function face(row,c,tap){
    return card(row,rankLabel(c.rank),suits.indexOf(c.suit),tap)
  }
  function sevens(s){
    for(const suit of 'DSHC'){
      const lane=el(table,'div','sv-lane')
      const bounds=s.rows[suit]
      const symbol=glyph[suits.indexOf(suit)]
      el(lane,'b','sv-suit'+('DH'.includes(suit)?' warm':''),symbol)
      for(let rank=1;rank<=13;rank++){
        const played=bounds&&rank>=bounds[0]&&rank<=bounds[1]
        const recent=s.last?.suit===suit&&s.last.rank===rank
        const spot=el(lane,'span','sv-rank'+(played?' laid':'')+(recent?' latest':'')+(rank===7?' pivot':''),rankLabel(rank))
        spot.setAttribute('aria-label',rankLabel(rank)+symbol+(played?' played':' open'))
      }
    }
  }
  function durak(s){
    const info=el(table,'div','du-info')
    el(info,'span','','Trump '+glyph[suits.indexOf(s.trump)])
    el(info,'span','','Stock · '+s.stock.length)
    el(info,'span','','Out · '+s.discard)
    const pairs=el(table,'div','du-pairs')
    if(!s.pairs.length){
      if(s.stock.length){
        face(pairs,s.stock.at(-1))
        el(pairs,'span','','Last card in stock')
      }else el(pairs,'span','','Stock empty · finish your hand')
    }
    for(const pair of s.pairs){
      const slot=el(pairs,'div','du-pair')
      pair.forEach(c=>face(slot,c))
    }
  }
  function draw(s){
    const seven=!!s.rows,legal=r.legal(s)
    const human=s.turn===0&&!s.result
    table.className='shed '+(seven?'sevens':'durak')
    for(let i=1;i<s.hands.length;i++){
      const seat=el(stats,'span','sv-seat'+(i===s.turn&&!s.result?' thinking':''))
      portrait(seat,i)
      el(seat,'span','',r.names[i]+' · '+s.hands[i].length)
    }
    if(!seven)el(stats,'span','',s.lead?'Panda attacks':'You attack')
    if(seven)sevens(s)
    else durak(s)
    el(table,'div','sc-log',s.log)
    const hand=el(table,'div','shed-hand')
    s.hands[0].forEach((c,i)=>{
      const valid=human&&legal.includes(i)
      const b=face(hand,c,valid?()=>play(r.advance(s,i)):null)
      b.id='hand-'+i
      if(valid)b.classList.add('playable')
      if(!seven&&c.suit===s.trump)b.classList.add('trump')
    })
    if(s.result)return finish(s.result)
    if(!human){
      status.textContent=r.names[s.turn]+' is playing…'
      later(()=>play(r.advance(s,r.choose(s)),false),520)
      return
    }
    const labels={take:'Pick up',end:s.taking?'Finish pickup':'End attack',pass:'Pass'}
    for(const move of legal.filter(m=>typeof m==='string')){
      action(labels[move],()=>play(r.advance(s,move))).id=move
    }
    status.textContent=seven?(legal.includes('pass')?'No legal card. Pass this turn.':'Play a glowing card to start or extend a row.'):
      s.lead?(legal.length===1?'No defence. Pick up the cards.':'Beat the attack or pick up.'):
      s.taking?'Add matching ranks or finish the pickup.':s.pairs.length?'Add a matching rank or end the attack.':'Choose a card to attack.'
  }
  return {start:r.start,draw}
}
