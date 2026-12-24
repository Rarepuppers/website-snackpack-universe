import {rankLabel} from './classic.js'
const suits='CDSH'
export function create({el,card,action,stats,table,status,portrait,play,later,finish,draw:redraw},r){
  let picked=[],round=''
  const face=(row,c,tap)=>card(row,rankLabel(c.rank),suits.indexOf(c.suit),tap)
  function seats(s){
    for(let i=1;i<4;i++){
      const place=s.out.indexOf(i),passed=s.passed.includes(i)
      const seat=el(stats,'span','sv-seat'+(i===s.turn&&s.phase==='play'&&!s.result?' thinking':'')+(passed||place>=0?' pr-idle':''))
      portrait(seat,i)
      el(seat,'span','',r.names[i]+' · '+(place>=0?r.places[place]:passed?'passed':s.hands[i].length))
    }
  }
  function standings(s){
    const list=el(table,'ol','pr-standings')
    const order=s.rounds>1&&s.result?[0,1,2,3].sort((a,b)=>s.points[b]-s.points[a]):s.out
    for(const p of order){
      const row=el(list,'li',p?'':'pr-you')
      portrait(row,p)
      el(row,'b','',r.names[p])
      // A finished match is ranked by points, not by the last round.
      if(order===s.out)el(row,'span','',r.places[s.out.indexOf(p)])
      if(s.rounds>1)el(row,'span','pr-points',s.points[p]+' pts')
    }
  }
  function tap(s,i){
    const hand=s.hands[0],rank=hand[i].rank
    if(s.phase==='swap')picked=picked.includes(i)?picked.filter(x=>x!==i):[...picked,i].slice(-s.swap.k)
    else if(s.trick){
      // The size is fixed, so one tap picks the whole set.
      const same=hand.map((c,x)=>c.rank===rank?x:-1).filter(x=>x>=0&&x!==i)
      picked=picked.includes(i)?[]:[i,...same].slice(0,s.trick.cards.length)
    }else if(picked.includes(i))picked=picked.filter(x=>x!==i)
    else picked=[...picked.filter(x=>hand[x].rank===rank),i]
    redraw()
  }
  function draw(s){
    table.className='shed president'
    const stamp=s.round+':'+s.phase+':'+s.turn+':'+s.hands[0].length+':'+s.log
    if(stamp!==round){round=stamp;picked=[]}
    seats(s)
    if(s.rounds>1)el(stats,'span','','Round '+s.round+' of '+s.rounds)
    if(s.phase==='between'||s.result){
      el(table,'div','pr-title',s.result?(s.rounds>1?'Final standings':'Round over'):'Round '+s.round+' over')
      standings(s)
      if(s.result)return finish(s.result)
      status.textContent=s.log
      action('Next round',()=>play(r.nextRound(s))).id='next-round'
      return
    }
    const centre=el(table,'div','pr-trick')
    if(s.phase==='swap'){
      for(const c of s.swap.got)face(centre,c)
    }else if(s.trick){
      for(const c of s.trick.cards)face(centre,c)
      el(centre,'span','pr-by',r.names[s.trick.by])
    }else el(centre,'span','pr-empty',s.turn?r.names[s.turn]+' leads':'Your lead')
    if(s.flip)el(table,'div','pr-flip','Revolution · threes are high, twos are low')
    el(table,'div','sc-log',s.log)
    const human=s.turn===0&&s.phase==='play'
    const legal=human?r.legal(s):[]
    const ranks=new Set(legal.filter(m=>m!=='pass').map(m=>s.hands[0][m[0]].rank))
    const hand=el(table,'div','shed-hand')
    s.hands[0].forEach((c,i)=>{
      const valid=s.phase==='swap'||human&&ranks.has(c.rank)
      const b=face(hand,c,valid?()=>tap(s,i):null)
      b.id='hand-'+i
      if(valid){
        b.classList.add('playable')
        b.setAttribute('aria-pressed',picked.includes(i))
      }
      if(picked.includes(i))b.classList.add('chosen')
    })
    if(s.phase==='swap'){
      const b=action('Give '+s.swap.k+(s.swap.k>1?' cards':' card'),picked.length===s.swap.k?()=>play(r.swap(s,[...picked])):null)
      b.id='give'
      status.textContent='You were '+r.places[s.swap.k===2?0:1]+'. Choose '+(s.swap.k===2?'two cards':'one card')+' to give '+r.names[s.swap.to]+'.'
      return
    }
    if(!human){
      status.textContent=r.names[s.turn]+' is playing…'
      later(()=>play(r.advance(s,r.choose(s)),false),520)
      return
    }
    const need=s.trick?.cards.length
    action(picked.length?'Play '+r.label(picked.length):'Play',r.allowed(s,picked)?()=>play(r.advance(s,[...picked])):null).id='play'
    if(s.trick)action('Pass',()=>play(r.advance(s,'pass')),'').id='pass'
    status.textContent=!s.trick?'Lead one card or a set of the same rank.':
      ranks.size?'Beat the '+r.label(need)+' or pass.':'Nothing beats that. Pass this trick.'
  }
  return {start:r.start,draw}
}
