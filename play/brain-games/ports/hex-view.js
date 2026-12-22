export function create({table,stats,el,status,button,play,later,finish,portrait},rules){
  function draw(s){
    const n=s.size,won=s.path.length>0,cpu=s.mode!=='local'&&s.turn===2
    const names=['','Coral',s.mode==='local'?'Blue':'Blue · CPU']
    el(stats,'span','coral','● Coral ↕')
    el(stats,'span','',s.board.filter(Boolean).length+' / '+n*n)
    el(stats,'span','blue','◆ '+names[2]+' ↔')
    if(s.mode!=='local')portrait(stats,1)
    table.className='hex'
    const board=el(table,'div','h-board')
    board.style.setProperty('--n',n)
    for(let y=0;y<n;y++){
      const row=el(board,'div','h-row')
      row.style.paddingLeft=y*100/(3*n-1)+'%'
      for(let x=0;x<n;x++){
        const i=x+y*n,v=s.board[i]
        const cls='stone side'+v+(s.path.includes(i)?' chain':'')+(i===s.last?' latest':'')
        const b=button(row,['','●','◆'][v],v||cpu||won?null:()=>play(rules.place(s,i)),cls)
        b.id='hex-'+i
        b.setAttribute('aria-label',String.fromCharCode(65+x)+(y+1)+' '+(names[v]||'empty'))
      }
    }
    if(won)return finish(names[3-s.turn]+' connected both edges!')
    status.textContent=cpu?'Blue is thinking…':s.turn===1?'Coral · Connect top to bottom.':'Blue · Connect left to right.'
    if(cpu)later(()=>play(rules.place(s,rules.choose(s)),false),430)
  }
  return {start:rules.start,draw}
}
