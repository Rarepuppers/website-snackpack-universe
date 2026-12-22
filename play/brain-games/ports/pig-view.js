export function create({el,action,stats,table,status,play,later,finish,portrait},r){
  function draw(s){
    table.className='pig'
    const names=s.mode==='local'?['Player 1','Player 2']:['You','Panda']
    const winner=s.scores.findIndex(v=>v>=100)
    const cpu=s.mode==='cpu'&&s.turn===1
    el(stats,'span','','Race to 100')
    el(stats,'span','',winner===-1?names[s.turn]+' · rolling':'Final scores')
    const scores=el(table,'div','pig-scores')
    s.scores.forEach((v,i)=>{
      const seat=el(scores,'div','pig-seat'+(i===(winner<0?s.turn:winner)?' lit':''))
      portrait(seat,i)
      el(seat,'b','',names[i])
      el(seat,'strong','',v)
      const bar=el(seat,'div','pig-track')
      el(bar,'div').style.width=Math.min(100,v)+'%'
    })
    const die=el(table,'div','pig-die')
    die.setAttribute('role','img')
    die.setAttribute('aria-label',s.face?'Rolled '+s.face:'Ready to roll')
    if(!s.face)el(die,'span','','?')
    else for(const i of ['','5','19','159','1379','13579','134679'][s.face]){
      el(die,'i').style.gridArea=Math.ceil(i/3)+' / '+((i-1)%3+1)
    }
    el(table,'div','pig-pot','Turn · '+s.bank)
    el(table,'div','pig-log',s.log)
    if(winner!==-1)return finish(names[winner]+(names[winner]==='You'?' win!':' wins!'))
    if(cpu){
      status.textContent='Panda is deciding…'
      later(()=>play(r.advance(s,r.choose(s)),false),650)
    }else{
      status.textContent=names[s.turn]+' · '+(s.bank+s.scores[s.turn]>=100?'Bank now to win!':s.bank?'Bank your points or risk another roll.':'Roll to build your turn score.')
      action('Roll',()=>play(r.advance(s,'roll'))).id='roll'
      action('Bank '+s.bank,s.bank?()=>play(r.advance(s,'hold')):null,'').id='hold'
    }
  }
  return {start:r.start,draw}
}
