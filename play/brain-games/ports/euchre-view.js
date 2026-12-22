export function create({el,card,table,stats,status,action,play,later,finish,portrait},E){
  const seat=E.SEAT_LABEL
  function auto(s,p){
    const hand=s.hands[p]
    if(s.phase==='bid1'){
      const bid=E.aiRound1Decision(hand,s.upcard.s,s.difficulty)
      return bid.call?E.orderUp(s,bid.alone):E.passBid1(s)
    }
    if(s.phase==='bid2'){
      const bid=E.aiRound2Decision(hand,s.turnedDownSuit,s.difficulty,!E.canPassBid2(s))
      return bid?E.callTrump(s,bid.suit,bid.alone):E.passBid2(s)
    }
    if(s.phase==='dealer-discard')return E.dealerDiscard(s,E.aiDiscard(hand,s.trumpSuit))
    return p===-1?E.resolveTrick(s):E.playCard(s,E.aiPlay(s))
  }
  function draw(s){
    const bidding=s.phase.startsWith('bid'),discard=s.phase==='dealer-discard'
    const p=bidding?s.bidTurn:discard?s.dealer:s.turn
    const ended=['handover','gameover'].includes(s.phase)
    const trump=s.trumpSuit
    el(stats,'span','','Us '+s.teamScores[0]+' · Them '+s.teamScores[1])
    el(stats,'span','',trump===null?'Dealer · '+seat[s.dealer]:E.SUIT_NAME[trump]+' · '+seat[s.maker]+(s.alone?' alone':''))
    const rivals=el(table,'div','rivals')
    for(const i of [1,2,3]){
      const node=el(rivals,'div',i===p?'turn':'')
      portrait(node,i-1)
      el(node,'span','',seat[i]+(s.sittingOut===i?' · out':' · '+s.tricksWon[i]))
    }
    const centre=el(table,'div','row trick')
    function show(row,c,fn,cls){
      const node=card(row,E.cardLabel(c).slice(0,-1),c.s,fn,cls)
      if(trump!==null&&E.isLeftBower(c,trump))el(node,'small','bower','Left')
      return node
    }
    if(s.phase==='bid1')show(centre,s.upcard)
    else if(s.phase==='bid2')el(centre,'strong','','Turned down · '+E.SUIT_NAME[s.turnedDownSuit])
    else if(!s.trick.length)el(centre,'strong','','Tricks · '+(s.tricksWon[0]+s.tricksWon[2])+' to '+(s.tricksWon[1]+s.tricksWon[3]))
    for(const t of s.trick){
      const spot=el(centre,'div','spot')
      show(spot,t.c)
      el(spot,'small','',seat[t.p])
    }
    const hand=el(table,'div','row hand')
    const legal=!p&&!ended&&(s.phase==='playing'||discard)?(discard?s.hands[0]:E.legalMoves(s,0)):[]
    for(const c of s.hands[0]){
      const can=legal.includes(c)
      show(hand,c,can?()=>play(discard?E.dealerDiscard(s,c):E.playCard(s,c)):null,legal.length&&!can?'muted':'')
    }
    if(s.phase==='gameover')return finish(s.winner===0?'You and North win!':'West and East win')
    if(ended){
      status.textContent=(s.euchred?'Euchre! ':'')+(s.lastHandDelta[0]?'Us +'+s.lastHandDelta[0]:'Them +'+s.lastHandDelta[1])
      return action('Next hand',()=>play(E.nextHand(s),false))
    }
    if(p!==0){
      status.textContent=p<0?seat[E.trickWinner(s.trick,trump)]+' takes the trick':seat[p]+(bidding?' is bidding…':discard?' is discarding…':' to play')
      return later(()=>play(auto(s,p),false),p<0?1050:560)
    }
    if(!bidding){
      status.textContent=discard?'Choose a card to discard':'Your turn · '+(s.trick.length?'Follow suit if you can':'Lead any card')
      return
    }
    const first=s.phase==='bid1'
    status.textContent=first?'Order up '+E.SUIT_NAME[s.upcard.s]+'?':'Choose trump'+(E.canPassBid2(s)?'':' · Dealer must call')
    const label=el(moves,'label','alone')
    const alone=el(label,'input')
    alone.type='checkbox'
    label.append('Go alone')
    if(first)action('Order up',()=>play(E.orderUp(s,alone.checked)))
    else E.SUIT_NAME.forEach((name,i)=>{
      if(i!==s.turnedDownSuit)action(E.SUIT_SYMBOL[i]+' '+name,()=>play(E.callTrump(s,i,alone.checked)))
    })
    if(first||E.canPassBid2(s))action('Pass',()=>play(first?E.passBid1(s):E.passBid2(s)),'')
  }
  return {start:level=>E.createGame(level,10,true),draw}
}
