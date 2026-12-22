import {rankLabel} from './classic.js'
export function create({el,card,button,action,table,stats,status,draw,play,finish},r){
  let space=null,tip=''
  function clear(){space=null;tip=''}
  function commit(n){clear();play(n)}
  function render(s){
    table.className='aces'
    const left=r.remaining(s)
    for(const t of ['Deals · '+s.stock.length/4,'Cleared · '+(52-left)+'/48'])el(stats,'span','',t)
    const grid=el(table,'div','au-grid')
    s.piles.forEach((pile,i)=>{
      const col=el(grid,'div','au-col')
      const c=pile.at(-1)
      if(!c){
        const b=button(col,'+ Space',()=>{space=space===i?null:i;tip='';draw()},'au-empty'+(space===i?' picked':''))
        b.id='space-'+i
        return
      }
      for(const under of pile.slice(0,-1))el(col,'div','ft-under'+('DH'.includes(under.suit)?' red':''),rankLabel(under.rank)+'♣♦♠♥'['CDSH'.indexOf(under.suit)])
      const valid=space!==null||r.lower(s,i)
      const b=card(col,rankLabel(c.rank),'CDSH'.indexOf(c.suit),valid?()=>commit(r.move(s,i,space??undefined)):null,valid?'playable':'')
      b.id='au-'+i
    })
    el(table,'div','au-mark','♣  ♦  ♠  ♥')
    const hint=r.hint(s)
    if(!hint)return finish(left===4?'All four aces stand alone!':'No moves left · '+(52-left)+' of 48 cards cleared.')
    status.textContent=tip||(space!==null?'Choose a card to move into the empty space.':hint.length===2?'Tap an empty space to uncover another card.':hint[0]==='deal'?'Deal four more cards.':'Discard a lower card of a matching suit.')
    action('Undo',s.history.length?()=>commit({...s.history.at(-1),history:s.history.slice(0,-1)}):null,'')
    action('Hint',()=>{
      space=hint[1]??null
      tip=hint[0]==='deal'?'Deal four more cards.':(space===null?'Discard':'Move')+' the card in column '+(hint[0]+1)+'.'
      draw()
    },'')
    action('Deal 4',s.stock.length?()=>commit(r.move(s,'deal')):null).id='deal'
  }
  return {start(){clear();return r.start()},draw:render}
}
