// Solitaires with columns of open cards. Moves are [from, count, to].
// Places: a column number, 'c' plus a cell number, or 'h' plus a home number.
import {glyph,pack,plural,range,rankLabel,shuffle,symbol,total} from './kit.js'
import {make} from './patience.js'
export const red=c=>'DH'.includes(c.suit)
/** Four homes building up from the ace. */
export const aces=()=>[...'CDSH'].map(suit=>({suit,step:1,top:0,count:0}))
export const goes=(c,h)=>c.suit===h.suit&&c.rank===h.top+h.step&&h.count<13
export function columns(g){
  const card=(b,from,n=1)=>typeof from==='number'?b.columns[from].at(-n):b.cells[from.slice(1)]
  const free=b=>b.cells.filter(c=>!c).length
  const vacant=b=>b.columns.filter(c=>!c.length).length
  function run(col,b){
    let n=1
    while(g.runs&&n<col.length&&g.fits(col.at(-n),col.at(-n-1),b))n++
    return n
  }
  function moves(b){
    const out=[],sources=[...b.columns.flatMap((c,i)=>c.length?[i]:[]),...b.cells.flatMap((c,i)=>c?['c'+i]:[])]
    for(const from of sources){
      const c=card(b,from),home=b.homes.findIndex(h=>goes(c,h))
      if(home>=0)out.push([from,1,'h'+home])
      const most=typeof from==='number'?run(b.columns[from],b):1
      b.columns.forEach((col,to)=>{
        if(to===from)return
        for(let n=1;n<=most;n++){
          const x=card(b,from,n)
          if(col.length?!g.fits(x,col.at(-1),b):!g.empty?.(x))continue
          // Moving a run needs spare places, as if each card moved alone.
          const spare=(free(b)+1)*(g.empty?.({rank:5})?2**(vacant(b)-(col.length?0:1)):1)
          if(n<=spare&&!(typeof from==='number'&&!col.length&&n===b.columns[from].length))out.push([from,n,to])
        }
      })
      const spot=b.cells.indexOf(null)
      if(typeof from==='number'&&spot>=0)out.push([from,1,'c'+spot])
    }
    return b.redeals?[...out,'redeal']:out
  }
  function apply(b,m){
    if(m==='redeal'){b.redeals--;g.redeal(b);return b}
    if(m==='home'){
      for(let x;x=moves(b).find(y=>String(y[2])[0]==='h');)b=apply(b,x)
      return b
    }
    const [from,n,to]=m,cards=typeof from==='number'?b.columns[from].splice(-n):[b.cells[from.slice(1)]]
    if(typeof from!=='number')b.cells[from.slice(1)]=null
    if(typeof to==='number')b.columns[to].push(...cards)
    else if(to[0]==='c')b.cells[to.slice(1)]=cards[0]
    else{const h=b.homes[to.slice(1)];h.top=cards[0].rank;h.count++}
    return b
  }
  const left=b=>b.columns.flat().length+b.cells.filter(Boolean).length
  function worth(m,b){
    if(m==='home')return -99
    if(m==='redeal')return -20
    const [from,n,to]=m
    if(to[0]==='h')return 100-card(b,from).rank
    if(typeof from!=='number')return 40
    const col=b.columns[from],under=col.at(-n-1),low=total(col.slice(0,-n),c=>c.rank<=Math.min(...b.homes.map(h=>h.top))+2?6:0)
    const next=under&&b.homes.some(h=>goes(under,h))?25:0
    if(String(to)[0]==='c')return -14+low+next-col.length-(free(b)<2?14:0)
    return (under&&g.fits(card(b,from,n),under,b)?-12:4)+low+next+(n===col.length?20:0)-(b.columns[to].length?0:14)
  }
  const id=x=>'pile-'+x
  return make({tested:g.tested??true,noise:g.noise,patience:g.patience,
    setup:g.setup,moves:b=>{const l=moves(b);return l.some(m=>String(m[2])[0]==='h')?[...l,'home']:l},apply,worth,won:b=>!left(b),
    over:b=>plural(left(b),'card')+' left. Try another deal.',stat:b=>'Home · '+total(b.homes,h=>h.count)+'/'+total(b.homes,h=>h.full||13),
    ask:(b,k)=>k.picked.length?'Choose a glowing place.':g.ask||'Tap a card, then a glowing place for it.',
    tell:(h,b)=>h==='redeal'?'No good moves left. Use a redeal.':'Move the '+glyph(card(b,h[0],h[1]))+(h[2][0]==='h'?' home.':h[2][0]==='c'?' to a spare space.':'.'),
    actions(b,k,list){
      k.act('Send home',list.includes('home')?'home':null,'home','')
      if(b.redeals!==undefined)k.act((g.redealName||'Redeal')+' · '+b.redeals,b.redeals?'redeal':null,'redeal','')
    },
    draw(b,k,hint,list){
      const [from,n=1]=k.picked[0]||[],mine=list.filter(m=>m[0]===from&&m[1]===n&&from!==undefined),target=to=>mine.find(m=>m[2]===to)
      const pick=(place,count)=>()=>{
        const again=from===place&&n===count
        k.pick(again?[]:[[place,count]])
      }
      const tap=(place,count)=>{
        const drop=target(place)
        if(drop)return {move:drop,cls:'landing'}
        const on=from===place&&n>=count
        return {tap:pick(place,count),cls:(on?'chosen':'')+(hint?.[0]===place&&hint[1]>=count?' hinted':''),on}
      }
      const top=k.box('pt-top')
      b.homes.forEach((h,i)=>{
        const o={id:id('h'+i),move:target('h'+i),cls:'pt-slot'+(target('h'+i)?' landing':'')+(hint?.[2]==='h'+i?' hinted':''),label:'Home '+symbol(h.suit)+', '+(h.count?rankLabel(h.top):'empty')}
        if(h.count)k.face(top,{rank:h.top,suit:h.suit},o)
        else k.cell(top,symbol(h.suit)+(h.step<0?'K':''),{...o,button:!!o.move})
      })
      if(b.cells.length){
        const row=k.box('pt-top')
        b.cells.forEach((c,i)=>{
          const o={id:id('c'+i),label:c?undefined:'Spare space '+(i+1)}
          if(c)k.face(row,c,{...o,...tap('c'+i,1)})
          else k.cell(row,'',{...o,move:target('c'+i),cls:'pt-slot'+(target('c'+i)?' landing':'')})
        })
      }
      const area=k.box(g.fan?'pt-fans':g.piles?'pt-piles':'pt-cols')
      area.style.setProperty('--n',g.across||b.columns.length)
      b.columns.forEach((col,i)=>{
        const pile=k.box('pt-col','',area)
        if(!col.length)return k.cell(pile,'',{id:id(i),move:target(i),cls:'pt-slot'+(target(i)?' landing':''),label:'Empty column '+(i+1)})
        const most=run(col,b),shown=g.piles?col.slice(-1):col
        shown.forEach((c,j)=>{
          const count=shown.length-j,holder=k.box('pt-card','',pile),last=count===1
          const o=target(i)&&last?tap(i,1):count<=most?tap(i,count):{}
          k.face(holder,c,{id:last?id(i):id(i)+'-'+count,...o})
        })
        if(g.piles)k.text(pile,col.length,'pt-count')
      })
    },
    clicks:(s,m)=>Array.isArray(m)?[id(m[0])+(m[1]>1?'-'+m[1]:''),id(m[2])]:[m],
  })
}
export const dealt=(n,cards=pack())=>range(n).map(i=>cards.filter((_,j)=>j%n===i))
export const bare=(columns,cells=0,homes=aces())=>({columns,cells:Array(cells).fill(null),homes})
export {shuffle}
