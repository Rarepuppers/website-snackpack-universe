const suits='CDSH'
export function create({el,card,table,stats,status,action,play,later,finish,portrait,draw,pause},S){
  let selected=null,anchor=0,running=false
  const now=()=>performance.now()-anchor
  function run(s){running=true;anchor=performance.now()-s.elapsed;draw()}
  function tick(s,move){
    const before=s.plays
    S.advance(s,now(),move)
    if(move||!S.options(s,0).some(m=>m.from===selected))selected=null
    if(s.phase!=='play'||s.result)running=false
    play(s,before!==s.plays)
  }
  function render(s){
    if(!running)selected=null
    table.className='kit spit felt'
    const face=(row,c,act,cls)=>card(row,S.rankLabel(c.rank),suits.indexOf(c.suit),act,cls)
    for(const [i,name] of ['You','Panda'].entries()){
      const seat=el(stats,'span','sv-seat')
      portrait(seat,i)
      el(seat,'span','',name+' · '+(S.count(s.sides[i])+s.sides[i].spit.length))
    }
    if(s.mode==='match')el(stats,'span','','Round '+s.round)
    if(s.phase==='between'){
      el(table,'div','pr-title','Round '+s.round+' over')
      el(table,'div','sc-log',s.note)
      status.textContent='Get down to 12 cards to win the match.'
      action('Next round',()=>{play(S.nextRound(s),false)}).id='next'
      return
    }
    function piles(seat){
      const row=el(table,'div','sp-row'+(seat?' rival':''))
      const open=S.options(s,seat)
      s.sides[seat].piles.forEach((p,i)=>{
        const slot=el(row,'div','sp-slot')
        if(!p.length)return void el(slot,'span','sp-gap')
        const can=!seat&&running&&open.some(m=>m.from===i)
        const node=face(slot,p.at(-1),can?()=>{
          const ways=open.filter(m=>m.from===i)
          // One place to go needs one tap.
          if(ways.length===1)return tick(s,ways[0])
          selected=selected===i?null:i
          draw()
        }:null,selected===i?'chosen':can?'playable':'')
        if(!seat)node.id='pile-'+i
        el(slot,'small','',p.length)
      })
    }
    piles(1)
    const centre=el(table,'div','sp-centre')
    s.centre.forEach((p,to)=>{
      const top=p.at(-1)
      if(!top)return void el(centre,'span','sp-gap')
      const ok=selected!==null&&S.legal(s.sides[0].piles[selected].at(-1),top)
      face(centre,top,ok?()=>tick(s,{from:selected,to}):null,ok?'target':'').id='centre-'+to
    })
    piles(0)
    if(s.result)return finish(s.result)
    if(!running){
      status.textContent='Play one rank up or down on either centre pile.'
      return void (action('Start race',()=>run(s)).id='run')
    }
    status.textContent=selected!==null?'Both piles fit. Choose one.':S.options(s,0).length?'Tap a glowing card. Suits do not matter.':'No move yet. Watch Panda…'
    action('Pause',pause,'')
    const watch=()=>now()>=s.due?tick(s):later(watch,90)
    later(watch,80)
  }
  return {
    draw:render,
    start(mode){selected=null;running=false;return S.start(mode)},
    pause(s){if(running)S.advance(s,Math.min(now(),s.due-1));running=false},
    resume(s){if(s.phase==='play'&&!s.result){running=true;anchor=performance.now()-s.elapsed}}
  }
}
