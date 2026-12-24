import {rankLabel} from './classic.js'
// Scopa and Escoba share this table. Escoba brings its own words.
export function create({table,stats,status,play,el,button,card,draw,action,later,portrait,finish},r){
  let selected=null
  function render(s){
    table.className='scopa'
    el(stats,'span','','You · '+s.totals[0])
    el(stats,'span','','Deck · '+s.stock.length)
    el(stats,'span','','Panda · '+s.totals[1])
    portrait(stats,1)
    if(s.result){
      for(const row of [['Deal','You','Panda'],...s.result.rows,['Points',...s.result.points]]){
        const line=el(table,'div','sc-score')
        row.forEach(v=>el(line,'span','',v))
      }
      const [a,b]=s.totals
      if(s.done)return finish((a===b?'Draw':a>b?'You win!':'Panda wins!')+' · '+a+' – '+b)
      status.textContent=r.help?.next||'First to 11 wins. Break a tie with another deal.'
      action('Next deal',()=>play(r.start(s.mode,s)))
      return
    }
    function piece(row,c,tap,cls=''){
      const b=card(row,rankLabel(c.rank),'CDSH'.indexOf(c.suit),tap,cls)
      if(c.rank>10)el(b,'small','sc-value',r.value(c))
      if(r.label(c)==='7♦')b.classList.add('seven')
      return b
    }
    el(table,'div','sc-info','Panda · '+s.hands[1].length+' in hand · '+s.taken[1].length+' taken · '+(r.sweep||'sweeps')+' '+s.sweeps[1])
    const field=el(table,'div','sc-field')
    const picks=selected===null?[]:r.options(s,selected)
    s.table.forEach((c,i)=>piece(field,c,null,picks.some(o=>o.includes(i))?'target':''))
    if(!s.table.length)el(field,'span','','Clear table')
    el(table,'div','sc-log',s.log)
    const hand=el(table,'div','sc-hand')
    s.hands[0].forEach((c,i)=>{
      const b=piece(hand,c,s.turn?null:()=>{selected=selected===i?null:i;draw()},selected===i?'picked':'')
      b.id='hand-'+i
    })
    el(table,'div','sc-info','You · '+s.taken[0].length+' taken · '+(r.sweep||'sweeps')+' '+s.sweeps[0])
    if(s.turn){
      status.textContent='Panda is choosing…'
      later(()=>play(r.advance(s,...r.choose(s)),false),750)
    }else if(selected===null)status.textContent=r.help?.pick||'Choose a card. A single match takes priority.'
    else{
      status.textContent=picks[0].length?'Choose what to take.':r.help?.none||'No capture. Leave this card on the table.'
      picks.forEach((pick,j)=>{
        const text=pick.length?'Take '+pick.map(i=>r.label(s.table[i])).join(' + '):'Play '+r.label(s.hands[0][selected])
        action(text,()=>{
          const next=r.advance(s,selected,pick)
          selected=null
          play(next)
        }).id='capture-'+j
      })
    }
  }
  return {start(mode){selected=null;return r.start(mode)},draw:render}
}
