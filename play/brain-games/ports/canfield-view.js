import { rankLabel } from './classic.js'
export function create({table,stats,status,play,draw,el,button,action,card,finish},rules) {
  let source,tip
  function reset(){source=tip=null}
  function commit(n){reset();play(n)}
  function render(s){
    table.className='canfield'
    const count=s.homes.flat().length
    const base=rankLabel(s.base)
    for(const label of ['Base · '+base,count+' / 52',s.moves+' moves'])el(stats,'span','',label)
    function select(pair){
      source=String(pair)===String(source)?null:pair
      tip=null
      draw()
    }
    function piece(row,c,act,id,cls=''){
      const b=card(row,rankLabel(c.rank),'CDSH'.indexOf(c.suit),act,cls)
      b.id=id
      return b
    }
    const top=el(table,'div','cf-top')
    const stock=button(top,s.stock.length?'Draw '+(s.mode==='one'?1:3)+'\n'+s.stock.length:'Recycle',
      s.stock.length||s.waste.length?()=>commit(rules.drawCards(s)):null,'stock')
    stock.id='stock'
    for(const p of ['waste','reserve']){
      const pile=s[p],slot=el(top,'div','slot')
      if(pile.length)piece(slot,pile.at(-1),()=>select([p,pile.length-1]),p,source?.[0]===p?'picked':'')
      else el(slot,'span','ghost','–')
      el(slot,'small','',(p==='reserve'?'Reserve ':'Waste ')+pile.length)
    }
    const row=el(table,'div','cf-grid')
    for(const d of [4,5,6,7,0,1,2,3]){
      const home=d>=4,a=home?s.homes[d-4]:s.cols[d]
      const n=source&&rules.move(s,source,d)
      const cls=n?'target':''
      const slot=el(row,'div',home?'slot':'column')
      const drop=n?()=>commit(n):null
      if(!a.length){
        const label=home?base+'♣♦♠♥'[d-4]:'Empty'
        const b=button(slot,label,drop,'ghost '+cls)
        b.id='pile-'+d
      }else if(home)piece(slot,a.at(-1),drop,'pile-'+d,cls)
      else a.forEach((c,i)=>{
        const picked=source?.[0]===d&&i>=source[1]
        piece(slot,c,drop||(()=>select([d,i])),'col-'+d+'-'+i,picked?'picked':cls)
      })
    }
    if(count===52)return finish('All four suits complete in '+s.moves+' moves!')
    const valid=table.querySelector('.target')
    status.textContent=tip||(source?(valid?'Choose a glowing pile or tap again to cancel.':'No move for this selection. Try another card or draw.'):'Build up by suit from '+base+'. Stack down in alternating colours.')
    action('Undo',s.history.length?()=>commit({...s.history.at(-1),history:s.history.slice(0,-1)}):null,'')
    action('Hint',()=>{
      const h=rules.hint(s)
      source=h?.[0]
      tip=h?'Try the highlighted '+(h[1]>=4?'foundation.':'column.'):'No useful placement. Try the stock, undo or a new deal.'
      draw()
    },'')
    const h=rules.hint(s)
    if(h&&h[1]>=4)action('To foundation',()=>commit(rules.move(s,...h)))
  }
  return {start(mode){reset();return rules.start(mode)},draw:render}
}
