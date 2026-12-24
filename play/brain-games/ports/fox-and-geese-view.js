export function create({el,button,portrait,table,stats,status,finish,play,draw,later},r){
  let selected=null
  function render(s){
    const cpu=s.mode!=='local'&&s.turn===(s.mode==='fox'?0:1)
    const legal=r.legal(s)
    const from=s.turn?s.fox:selected
    table.className='flock'
    const team=el(stats,'span','sv-seat')
    if(s.mode==='fox'||s.mode==='local'&&s.turn)portrait(team,0)
    else el(team,'i','fg-goose')
    el(team,'strong','',s.mode==='local'?r.names[s.turn]+' to move':s.mode==='fox'?'You · Fox':'You · Geese')
    el(stats,'span','','Geese · '+s.flock.length)
    el(stats,'span','','Moves · '+s.moves)
    const board=el(table,'div','fg-board')
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
    svg.setAttribute('viewBox','0 0 7 7')
    svg.setAttribute('aria-hidden','true')
    for(const [i,j] of r.lines){
      const line=document.createElementNS(svg.namespaceURI,'line')
      for(const [name,v] of Object.entries({x1:i%7,y1:Math.floor(i/7),x2:j%7,y2:Math.floor(j/7)}))line.setAttribute(name,v+.5)
      svg.append(line)
    }
    board.append(svg)
    for(const i of r.cells){
      const fox=i===s.fox,goose=s.flock.includes(i)
      const dest=!cpu&&legal.find(m=>m.from===from&&m.to===i)
      const select=!cpu&&!s.turn&&legal.some(m=>m.from===i)
      const tap=dest?()=>{selected=null;play(r.move(s,from,i))}:select?()=>{selected=selected===i?null:i;draw()}:null
      const b=button(board,'',tap,'fg-point'+(dest?' goal':'')+(from===i&&!cpu?' chosen':''))
      b.style.gridArea=(Math.floor(i/7)+1)+' / '+(i%7+1)
      b.id='point-'+i
      b.setAttribute('aria-label',String.fromCharCode(65+i%7)+(Math.floor(i/7)+1)+' '+(fox?'fox':goose?'goose':dest?.over!=null?'capture':dest?'move here':'empty'))
      if(fox)portrait(b,0)
      else if(goose)el(b,'i','fg-goose')
    }
    el(table,'div','fg-log',s.log)
    if(s.result)return finish(s.result)
    if(cpu){
      status.textContent='Computer · '+r.names[s.turn]+' thinking…'
      later(()=>{const m=r.choose(s);play(r.move(s,m.from,m.to),false)},620)
    }else status.textContent=s.turn?'Fox · Choose a lit space to step or jump.':from===null?'Geese · Choose a goose to move down or sideways.':'Geese · Choose a lit destination.'
  }
  return {start(mode){selected=null;return r.start(mode)},draw:render}
}
