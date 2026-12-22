export function create({table,stats,el,status,action,button,play,draw,later,finish,portrait},rules){
  let selected=null
  function domino(row,t,act,cls=''){
    const tile=act?button(row,'',act,'bone '+cls):el(row,'span','bone '+cls)
    tile.setAttribute('aria-label',t.a+' and '+t.b)
    for(const v of [t.a,t.b]){
      const half=el(tile,'span','dots v'+v)
      for(const pos of ['','5','19','159','1379','13579','134679','1345679','12346789','123456789'][v]){
        const dot=el(half,'i')
        dot.style.gridArea=Math.ceil(pos/3)+' / '+((pos-1)%3+1)
      }
    }
    return tile
  }
  function go(s,m,human=true){selected=null;play(rules.advance(s,m),human)}
  function render(s){
    const options=rules.legal(s),cpu=s.turn!==0,active=!cpu&&!s.result
    table.className='train'
    el(stats,'span','','Engine '+s.engine+'–'+s.engine)
    el(stats,'span','','Yard · '+s.yard.length)
    el(stats,'span','',rules.names[s.turn]+(s.turn?' to play':' · '+s.hands[0].length+' tiles'))
    s.lines.forEach((line,k)=>{
      const move=active&&options.find(m=>m.i===selected&&m.k===k)
      const row=button(table,'',move?()=>go(s,move):null,'track'+(move?' target':'')+(s.cover===k?' must':''))
      row.id='track-'+k
      if(k===1||k===2)portrait(row,k)
      const label=el(row,'span','train-label',rules.names[k]+(k<3?' · '+s.hands[k].length:''))
      el(label,'small','',s.cover===k?'Cover double':s.open[k]?'Open':k?'Private':'Your line')
      const carriages=el(row,'span','cars')
      if(line.length>2)el(carriages,'small','','+'+(line.length-2))
      for(const t of line.slice(-2))domino(carriages,t)
      el(row,'strong','end',rules.end(s,k))
      row.setAttribute('aria-label',rules.names[k]+' train ends in '+rules.end(s,k))
    })
    el(table,'div','log',s.last||'Match the engine to start a train')
    const rack=el(table,'div','rack')
    s.hands[0].forEach((t,i)=>{
      const possible=active&&options.some(m=>m.i===i)
      const b=domino(rack,t,possible?()=>{selected=i===selected?null:i;draw()}:null,
        selected===i?'picked':possible?'playable':'')
      b.id='tile-'+i
      if(possible)b.setAttribute('aria-pressed',String(selected===i))
    })
    if(s.result)return finish(s.result)
    const drawOne=!s.drawn&&s.yard.length
    status.textContent=cpu?rules.names[s.turn]+' is thinking…':selected!==null?'Choose a highlighted train.':
      options.length?s.cover!==null?'Cover the double on '+rules.names[s.cover]+'.':'Choose a glowing tile.':
      drawOne?'No match. Draw one tile.':'No match. Pass and open your train.'
    if(cpu)later(()=>go(s,rules.choose(s),false),540)
    else if(!options.length)action(drawOne?'Draw tile':'Pass',()=>go(s))
  }
  return {start(mode){selected=null;return rules.start(mode)},draw:render}
}
