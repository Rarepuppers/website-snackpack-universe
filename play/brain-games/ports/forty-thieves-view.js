import {rankLabel} from './classic.js'
export function create({el,button,action,card,stats,table,status,play,draw,finish},r){
  let source=null
  function commit(s){source=null;play(s)}
  function render(s){
    const {piles:p}=s
    const total=p.slice(10,18).flat().length
    const hint=r.hint(s)
    table.className='thieves'
    for(const t of ['Stock · '+p[19].length,total+' / 104',s.history.length+' moves'])el(stats,'span','',t)
    const head=el(table,'div','ft-head')
    const controls=el(head,'div','ft-controls')
    button(controls,'Draw\n'+p[19].length,p[19].length?()=>commit(r.move(s,19,18)):null,'stock').id='draw'
    const homes=el(head,'div','ft-homes')
    const grid=el(table,'div','ft-grid')
    function pile(parent,i){
      const a=p[i],c=a.at(-1),home=i>=10&&i<18
      const legal=r.valid(s,source,i)
      const cls=legal?'target':source===i?'picked':''
      const tap=legal?()=>commit(r.move(s,source,i)):!home&&c?()=>{source=source===i?null:i;draw()}:null
      const name=home?'Foundation '+(i-9):i===18?'Waste':'Column '+(i+1)
      let b
      if(c&&!home)b=card(parent,rankLabel(c.rank),'CDSH'.indexOf(c.suit),tap,cls)
      else{
        const suit='♣♦♠♥'[(i-10)%4]
        const label=home?(c?rankLabel(c.rank):'A')+suit:i===18?'Waste':'Empty'
        b=button(parent,label,tap,'ft-slot '+cls+(c?' built':''))
      }
      b.id='ft-'+i
      b.setAttribute('aria-label',name+' '+(b.getAttribute('aria-label')||b.textContent))
    }
    pile(controls,18)
    for(let i=10;i<18;i++)pile(homes,i)
    for(let i=0;i<10;i++){
      const col=el(grid,'div','ft-col')
      for(const c of p[i].slice(0,-1)){
        el(col,'span','ft-under'+('DH'.includes(c.suit)?' red':''),rankLabel(c.rank)+'♣♦♠♥'['CDSH'.indexOf(c.suit)])
      }
      pile(col,i)
    }
    if(total===104)return finish('All eight foundations complete in '+s.history.length+' moves!')
    status.textContent=source!==null?(table.querySelector('.target')?'Choose a glowing pile.':'No fit. Choose another card.'):
      !hint&&!p[19].length?'No useful moves left. Undo or try a new deal.':'Build down by suit. Send aces up first.'
    action('Undo',s.history.length?()=>commit(r.undo(s)):null,'')
    action('Hint',hint?()=>{source=hint[0];draw()}:null,'')
    const from=source??hint?.[0]
    const goal=p.findIndex((_,i)=>i>=10&&i<18&&r.valid(s,from,i))
    if(goal!==-1)action('To foundation',()=>commit(r.move(s,from,goal)))
  }
  return {start(){source=null;return r.start()},draw:render}
}
