// One table for the website-only games. The rules file says what to show and
// which move each button makes. This file handles taps, turns and the result.
import {names,suits,rankLabel} from './kit.js'
const pips=['','5','19','159','1379','13579','134679','1345679','12346789','123456789']
export function create(ui,r){
  const {el,button,card,portrait,table,stats,status,moves}=ui
  let picked=[],stamp='',state
  const cpu=s=>r.auto?r.auto(s):s.turn>0&&s.mode!=='local'&&s.phase!=='between'
  function go(move,human=true){
    const next=r.advance(state,move)
    if(next!==state)ui.play(next,human)
  }
  function wire(node,{move,tap,id,label,on}={}){
    if(id)node.id=id
    if(label)node.setAttribute('aria-label',label)
    if(move!==undefined&&!node.disabled)node.dataset.move=JSON.stringify(move)
    if(on!==undefined)node.setAttribute('aria-pressed',String(!!on))
    return node
  }
  const handler=({move,tap})=>tap||(move===undefined||move===null?null:()=>go(move))
  const k={
    ...ui,names,go,
    get picked(){return picked},
    pick(list){picked=list;ui.draw()},
    toggle(x,max=99){k.pick(picked.includes(x)?picked.filter(y=>y!==x):[...picked,x].slice(-max))},
    box:(cls,text='',parent=table)=>el(parent,'div',cls,text),
    text:(parent,text,cls='')=>el(parent,'span',cls,text),
    stat:text=>el(stats,'span','',text),
    seat(i,text,{on=false,idle=false}={}){
      const node=el(stats,'span','sv-seat'+(on?' thinking':'')+(idle?' k-idle':''))
      portrait(node,i)
      el(node,'span','',text)
      return node
    },
    /** A playing card. Give it a move or a tap to make it a button. */
    face(parent,c,o={}){
      const act=handler(o)
      let node
      if(!c.rank){
        node=act?button(parent,'',act,'card k-joker '+(o.cls||'')):el(parent,'span','card k-joker '+(o.cls||''))
        el(node,'b','','★')
        el(node,'small','','Joker')
        node.setAttribute('aria-label','Joker')
      }else node=card(parent,rankLabel(c.rank),suits.indexOf(c.suit),act,o.cls||'')
      if(act)node.classList.add('playable')
      return wire(node,o)
    },
    back:(parent,text='',cls='')=>el(parent,'span','k-back '+cls,text),
    cell(parent,text,o={}){
      const act=handler(o)
      const node=act||o.button?button(parent,text,act,o.cls||''):el(parent,'span',o.cls||'',text)
      return wire(node,o)
    },
    domino(parent,a,b,o={}){
      const node=k.cell(parent,'',{...o,cls:'bone '+(o.cls||''),label:o.label||a+' and '+b})
      for(const v of [a,b]){
        const half=el(node,'span','dots v'+v)
        for(const pos of pips[v])el(half,'i').style.gridArea=Math.ceil(pos/3)+' / '+((pos-1)%3+1)
      }
      return node
    },
    act(label,move,id,cls='primary'){
      const o=typeof move==='function'?{tap:move,id}:{move:move??undefined,id}
      return wire(ui.action(label,handler(o),cls),o)
    },
    log:text=>el(table,'div','sc-log',text),
    say:text=>{status.textContent=text},
    /** rows: [seat, name, note, score] */
    standings(title,rows){
      el(table,'div','pr-title',title)
      const list=el(table,'ol','pr-standings')
      for(const [seat,name,note,score] of rows){
        const row=el(list,'li',seat===0?'pr-you':'')
        if(seat!==null)portrait(row,seat)
        el(row,'b','',name)
        el(row,'span','',note)
        if(score!==undefined)el(row,'span','pr-points',score)
      }
    },
  }
  function draw(s){
    state=s
    const now=JSON.stringify(s)
    if(now!==stamp){stamp=now;picked=[]}
    table.className='kit shed '+(r.theme||'felt')
    r.draw(s,k)
    if(s.result)return ui.finish(s.result)
    if(!cpu(s))return
    const seat=s.turn
    if(!status.textContent)status.textContent=names[seat]+' is playing…'
    if(r.think){
      // Long thinking happens off the page, so controls keep working.
      ui.later(()=>r.think(s).then(move=>{if(state===s)ui.later(()=>go(move,false),20)}),200)
    }else ui.later(()=>go(r.choose(s),false),r.pace?.(s)??520)
  }
  return {start(mode){picked=[];return window.BoardDay?.suffix('cryptogram')?r.start(mode,window.BoardDay.number):r.start(mode)},draw}
}
