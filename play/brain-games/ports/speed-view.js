export function create({el,card,table,stats,status,action,play,later,finish,portrait,draw,pause},S){
  let selected=null,anchor=0
  function run(s){
    s.running=true
    anchor=performance.now()-s.elapsed
    draw()
  }
  function tick(s,move){
    const before=s.plays
    S.advance(s,performance.now()-anchor,move)
    if(move||!s.sides[0].hand.includes(selected)||!S.tops(s).some(t=>S.legal(selected??-1,t)))selected=null
    play(s,before!==s.plays)
  }
  function render(s){
    const practice=s.mode==='practice',timed=s.mode==='time-attack'
    if(!s.running)selected=null
    const show=(row,c,act,cls)=>card(row,S.rank(c),'CDSH'.indexOf(S.suit(c)),act,cls)
    el(stats,'span','','You · '+S.remaining(s.sides[0]))
    el(stats,'span','',practice?'Practice':'Rival · '+S.remaining(s.sides[1]))
    const clock=el(stats,'span','',timed?Math.ceil((60000-s.elapsed)/1000)+'s':'Streak · '+s.streak)
    const rival=el(table,'div','row rival')
    if(!practice){
      portrait(rival,0)
      for(const c of s.sides[1].hand)if(c>=0)el(rival,'span','back')
    }else el(rival,'strong','','Take your time')
    const piles=el(table,'div','row piles')
    const tops=S.tops(s)
    tops.forEach((top,pile)=>{
      const valid=selected!==null && S.legal(selected,top)
      const b=show(piles,top,valid?()=>tick(s,{card:selected,pile,top,deal:s.deal}):null,valid?'target':'')
      b.dataset.pile=pile
    })
    const hand=el(table,'div','row hand')
    for(const c of s.sides[0].hand){
      if(c<0){el(hand,'span','gap');continue}
      const legal=tops.some(t=>S.legal(c,t))
      const b=show(hand,c,s.running&&legal&&!s.result?()=>{
        selected=selected===c?null:c
        draw()
      }:null,selected===c?'chosen':legal?'':'muted')
      b.dataset.card=c
      b.id='hand-'+c
    }
    if(s.result)return finish(({win:'You win!',loss:'Rival wins',draw:'Draw',time:'Time up'})[s.result]+' · '+s.plays+' plays · Best streak '+s.best)
    if(!s.running){
      status.textContent='Play one rank above or below a centre card.'
      return action('Start race',()=>run(s))
    }
    status.textContent=selected!==null?'Choose a highlighted pile':S.firstMove(s,0)?'Choose a card · Ace connects king and two':'Waiting for the other player…'
    action('Pause',pause,'')
    if(!practice){
      function update(){
        const at=performance.now()-anchor
        if(at>=s.due||timed&&at>=60000)return tick(s)
        if(timed)clock.textContent=Math.ceil((60000-at)/1000)+'s'
        later(update,100)
      }
      later(update,80)
    }
  }
  return {
    draw:render,start(mode){selected=null;return S.start(mode)},
    pause(s){
      if(s.running){
        const now=performance.now()-anchor
        S.advance(s,Math.min(now,s.mode==='practice'?now:s.due-1,s.mode==='time-attack'?59999:now))
      }
    },
    resume(s){anchor=performance.now()-s.elapsed}
  }
}
