// Two-player boards with full information: turns, search and tapping a piece then its target.
// A game supplies start, moves, play, rate, over and how to draw a point.
import {best,shuffle} from './kit.js'
const now=()=>performance.now()
export function make(g){
  const mine=mode=>g.side?.(mode)??0
  const local=s=>s.mode==='local'
  const human=s=>local(s)||s.turn===mine(s.mode)
  const label=(s,p)=>local(s)?g.sides[p]:p===mine(s.mode)?'You · '+g.sides[p]:'Panda · '+g.sides[p]
  const start=mode=>({mode,turn:0,pos:g.start(mode),last:null,count:0,quiet:0,seen:[],log:g.intro||'',result:''})
  const list=(pos,turn)=>g.moves(pos,turn)
  const legal=s=>s.result?[]:list(s.pos,s.turn)
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
  function advance(s,m){
    if(!legal(s).some(x=>same(x,m)))return s
    const pos=g.play(s.pos,m,s.turn),n={...s,pos,turn:1-s.turn,last:m,count:s.count+1}
    n.quiet=g.quiet?.(s.pos,pos)??true?s.quiet+1:0
    const stamp=JSON.stringify([pos,n.turn])
    n.seen=n.quiet?[...s.seen,stamp].slice(-40):[stamp]
    n.log=(local(s)?g.sides[s.turn]:s.turn===mine(s.mode)?'You':'Panda')+' '+g.tell(s.pos,m,pos)
    let end=g.over(pos,n.turn)
    if(end===undefined&&(n.quiet>=(g.limit||80)||n.seen.filter(x=>x===stamp).length>2))end=g.tie?.(pos)??-1
    if(end!==undefined)n.result=end<0?'A draw.':(local(s)?g.sides[end]+(g.sides[end].endsWith('ts')||g.sides[end].endsWith('rs')?' win! ':' wins! '):end===mine(s.mode)?'You win! ':'Panda wins. ')+(g.why?.(pos,end)||'')
    return n
  }
  function choose(s){
    const options=shuffle(legal(s)),level=s.mode==='easy'?1:s.mode==='sharp'?9:g.depth||3
    if(options.length===1)return options[0]
    if(s.mode==='easy'&&Math.random()<.25)return options[0]
    const until=now()+(s.mode==='sharp'?900:350)
    let late=false
    function search(pos,turn,d,a,b){
      const end=g.over(pos,turn)
      if(end!==undefined)return end<0?0:(end===turn?1:-1)*(9000+d)
      if(!d||(late=late||now()>until))return g.rate(pos,turn)
      const l=list(pos,turn)
      if(g.order)l.sort((x,y)=>g.order(pos,y)-g.order(pos,x))
      for(const m of l){
        const v=-search(g.play(pos,m,turn),1-turn,d-1,-b,-a)
        if(v>a)a=v
        if(a>=b)break
      }
      return a
    }
    let order=options,pick=options[0]
    for(let d=1;d<=level&&!late;d++){
      const marks=new Map()
      let a=-1e5
      for(const m of order){
        const pos=g.play(s.pos,m,s.turn),again=s.seen.includes(JSON.stringify([pos,1-s.turn]))?30:0
        const v=-search(pos,1-s.turn,d-1,-1e5,-a)-again
        if(late&&d>1)break
        marks.set(m,v)
        a=Math.max(a,v)
      }
      if(late&&d>1)break
      order=[...order].sort((x,y)=>marks.get(y)-marks.get(x))
      pick=best(order,m=>marks.get(m))
    }
    return pick
  }
  let previous
  function draw(s,k){
    const moved=previous&&s.count===previous.count+1
    const prior=previous
    previous=s
    for(const p of [0,1]){
      const node=k.text(k.el(document.querySelector('#stats'),'span','sv-seat'+(s.turn===p&&!s.result?' thinking':'')),label(s,p)+(g.score?' · '+g.score(s.pos,p):''))
      node.className='bd-seat'
      if(window.tabletop){
        k.portrait(node,local(s)?p:p===mine(s.mode)?0:1)
        node.prepend(node.lastChild)
      }
    }
    g.reserve?.(s.pos,k)
    const options=human(s)?legal(s):[],from=k.picked[0],pair=options.filter(m=>Array.isArray(m))
    const board=k.box('bd '+(g.cls||''))
    if(g.back)board.innerHTML=g.back(s.pos)
    if(g.wide)board.style.setProperty('--n',g.wide(s.pos))
    const flip=!local(s)&&g.flip&&mine(s.mode)===1
    g.points(s.pos).forEach((v,i)=>{
      const direct=options.find(m=>m===i),hits=pair.filter(m=>m[0]===from&&m.at(-1)===i),own=pair.some(m=>m[0]===i)
      const piece=g.piece(v,s.pos,i),[x,y]=g.place(i,s.pos)
      const o={id:'spot-'+i,button:true,label:g.name(i,s.pos)+', '+(piece?.name||'empty'),cls:'bd-spot '+(g.spot?.(i,s.pos)||'')+(from===i?' chosen':'')+(hits.length||direct!==undefined?' landing':'')+(own&&from===undefined?' ready':'')+(s.last!==null&&[].concat(s.last).includes(i)?' latest':'')}
      if(direct!==undefined)o.move=direct
      else if(hits.length)o.move=hits[0]
      else if(own)o.tap=()=>k.pick(from===i?[]:[i])
      const node=k.cell(board,'',o)
      node.style.left=(flip?100-x:x)+'%'
      node.style.top=(flip?100-y:y)+'%'
      if(piece){const p=k.text(node,piece.text||'','bd-piece '+piece.cls);if(piece.small)k.text(p,piece.small,'bd-small')}
    })
    if(window.tabletop){
      const pieceAt=i=>board.querySelector('#spot-'+i+' .bd-piece')
      const trace=d=>{
        const path=document.createElementNS('http://www.w3.org/2000/svg','path')
        path.setAttribute('d',d)
        path.classList.add('capture-rail')
        board.querySelector('svg').append(path)
        return path
      }
      if(g.paths&&from!=null)for(const d of g.paths(s.pos,from).values())trace(d)
      if(moved&&s.last!=null){
        const [a,b]=[].concat(s.last)
        const piece=pieceAt(b??a)
        const route=g.paths?.(prior.pos,a).get(b)
        if(piece&&route){
          const path=trace(route), length=path.getTotalLength()
          const [x,y]=g.place(b,s.pos),scale=board.clientWidth/100
          const frames=Array.from({length:49},(_,i)=>{
            const p=path.getPointAtLength(i*length/48)
            return {transform:'translate('+(p.x-x)*scale+'px,'+(p.y-y)*scale+'px)'}
          })
          piece.parentNode.style.zIndex=3
          window.tabletop.animate(piece,frames,420)
          window.tabletop.animate(path,[{opacity:1},{opacity:0}],440)
          path.style.opacity=0
        }else if(piece&&b!=null){
          const origin=board.querySelector('#spot-'+a).getBoundingClientRect()
          const target=piece.parentElement.getBoundingClientRect()
          piece.parentElement.style.zIndex=3
          window.tabletop.hop(piece,origin.x-target.x,origin.y-target.y)
        }else window.tabletop.pop(piece)
      }
    }
    k.log(s.log)
    if(human(s)&&!s.result)k.say((local(s)?g.sides[s.turn]+': ':'')+(from===undefined?g.ask(s.pos,s.turn):'Choose a glowing place.'))
    else if(!s.result)k.say('Panda is thinking…')
  }
  return {start,legal,advance,choose,draw,auto:s=>!human(s),pace:()=>450,clicks:(s,m)=>Array.isArray(m)?['spot-'+m[0],'spot-'+m.at(-1)]:['spot-'+m]}
}
export const lines=(paths,box='0 0 100 100')=>`<svg viewBox="${box}" preserveAspectRatio="none" aria-hidden="true"><path d="${paths}" fill="none" stroke="currentColor" stroke-width=".55"/></svg>`
