import {best,bySuit,glyph,names,pack,random,range,rankLabel,total,who} from './kit.js'
export const theme='walnut'
// Each seat measures its own steps: -1 is home base, 0 its start, 0 to 63 the loop, 64 to 67 its finish.
const LOOP=64
export const place=(p,step)=>(p*16+step)%LOOP
const partner=(s,p)=>s.mode==='teams'?(p+2)%4:p
export function start(mode){
  const s={mode,men:range(4).map(()=>[-1,-1,-1,-1]),hands:[],deck:pack(),dealer:random(4),size:5,turn:0,turns:0,last:null,log:'An ace or king brings a marble out.',result:''}
  return deal(s)
}
function deal(s){
  if(s.deck.length<s.size*4)s.deck=pack()
  s.hands=range(4).map(()=>s.deck.splice(0,s.size).sort((a,b)=>a.rank-b.rank||bySuit(a,b)))
  s.size=s.size===5?4:s.size===4?3:5
  s.dealer=(s.dealer+1)%4
  s.turn=(s.dealer+1)%4
  return s
}
const all=s=>s.men.flatMap((m,p)=>m.flatMap((v,i)=>v>=0&&v<LOOP?[{p,i,at:place(p,v),safe:v===0}]:[]))
/** Whose marbles this seat moves now. A finished team player helps the partner. */
const owner=(s,p)=>s.men[p].every(v=>v>=LOOP)?partner(s,p):p
/** Where a marble lands after n steps, or null. Marbles cannot pass one resting on its own start. */
export function walk(s,p,i,n){
  const from=s.men[p][i]
  if(from<0)return null
  const others=all(s).filter(x=>x.p!==p||x.i!==i)
  if(n<0){
    if(from>=LOOP)return null
    for(let k=1;k<=-n;k++)if(others.some(x=>x.safe&&x.at===((place(p,from)-k)%LOOP+LOOP)%LOOP))return null
    return (from+n+LOOP)%LOOP
  }
  const to=from+n
  if(to>LOOP+3)return null
  for(let v=from+1;v<=to;v++){
    if(v<LOOP){if(others.some(x=>x.safe&&x.at===place(p,v)))return null}
    else if(s.men[p].includes(v))return null
  }
  return to
}
const steps=r=>r===4?[-4]:r===1?[1]:r===11||r===13||r===7?[]:[r]
function movesFor(s,c){
  const p=owner(s,s.turn),men=s.men[p],out=[]
  if((c.rank===1||c.rank===13)&&men.includes(-1)&&!men.includes(0))out.push(['out',men.indexOf(-1)])
  for(const n of steps(c.rank))men.forEach((_,i)=>{if(walk(s,p,i,n)!==null)out.push(['go',i,n])})
  if(c.rank===7){
    men.forEach((_,i)=>{if(walk(s,p,i,7)!==null)out.push(['go',i,7])})
    // Split a seven between two marbles.
    for(const i of range(4))for(const j of range(4))if(i!==j)for(let n=1;n<7;n++){
      if(walk(s,p,i,n)===null)continue
      const half=step(structuredClone(s),p,i,walk(s,p,i,n))
      if(walk(half,p,j,7-n)!==null)out.push(['split',i,n,j])
    }
  }
  if(c.rank===11)men.forEach((v,i)=>{
    if(v>0&&v<LOOP)for(const x of all(s))if(x.p!==p&&!x.safe)out.push(['swap',i,x.p,x.i])
  })
  return out
}
function step(n,p,i,to){
  if(to<LOOP){
    const at=place(p,to)
    n.men.forEach((m,q)=>m.forEach((v,j)=>{if((q!==p||j!==i)&&v>=0&&v<LOOP&&place(q,v)===at){n.men[q][j]=-1;(n.bumped??=[]).push(q)}}))
  }
  n.men[p][i]=to
  return n
}
export function legal(s){
  if(s.result)return []
  const h=s.hands[s.turn],plays=h.flatMap((c,k)=>movesFor(s,c).map(m=>[k,...m]))
  return plays.length?plays:h.map((_,k)=>[k,'drop'])
}
export function advance(s,m){
  if(!legal(s).some(x=>String(x)===String(m)))return s
  const n=structuredClone(s),seat=s.turn,p=owner(s,seat),[k,type,i,a,b]=m,[c]=n.hands[seat].splice(k,1)
  n.bumped=[]
  if(type==='out')step(n,p,i,0)
  if(type==='go')step(n,p,i,walk(n,p,i,a))
  if(type==='split'){step(n,p,i,walk(n,p,i,a));step(n,p,b,walk(n,p,b,7-a))}
  if(type==='swap'){
    const mine=place(p,n.men[p][i]),theirs=place(a,n.men[a][b])
    n.men[p][i]=(theirs-p*16+LOOP)%LOOP
    n.men[a][b]=(mine-a*16+LOOP)%LOOP
  }
  n.last=c
  n.moved=type==='drop'?null:[p,i]
  n.log=who(seat,type==='drop'?'drop':'play')+' '+glyph(c)+(type==='drop'?' without a move.':type==='swap'?' and '+(seat?'swaps':'swap')+' places with '+names[a]+'.':type==='out'?' to bring a marble out.':'.')+(n.bumped.length?' '+new Intl.ListFormat('en-GB').format([...new Set(n.bumped)].map(q=>q?names[q]:'You'))+(n.bumped.length>1||!n.bumped[0]?' go':' goes')+' back to base.':'')
  delete n.bumped
  const home=q=>n.men[q].every(v=>v>=LOOP)
  if(home(p)&&home(partner(n,p))){
    n.result=s.mode==='teams'?(p%2?'Panda and Honey win.':'You and Beakon win!'):p?names[p]+' wins.':'You win!'
    return n
  }
  n.turn=(seat+1)%4
  n.turns++
  if(n.hands.every(h=>!h.length))deal(n)
  if(n.turns>=1500)n.result='Time to stop. A draw.'
  return n
}
const mark=(s,p)=>total(s.men[p],v=>v<0?0:v>=LOOP?92:12+v)
export function choose(s){
  const o=legal(s),p=s.turn,mate=partner(s,p),bare={...s,hands:s.hands.map(()=>[{},{}])}
  if(o[0][1]==='drop')return best(o,m=>-({1:9,13:9,11:5,7:6,4:3})[s.hands[p][m[0]].rank]||0)
  return best(o,m=>{
    const [k,type,i,a,b]=m,n=structuredClone(bare),q=owner(s,p),c=s.hands[p][k]
    if(type==='out')step(n,q,i,0)
    if(type==='go')step(n,q,i,walk(n,q,i,a))
    if(type==='split'){step(n,q,i,walk(n,q,i,a));step(n,q,b,walk(n,q,b,7-a))}
    if(type==='swap'){const x=place(q,n.men[q][i]),y=place(a,n.men[a][b]);n.men[q][i]=(y-q*16+LOOP)%LOOP;n.men[a][b]=(x-a*16+LOOP)%LOOP}
    const good=mark(n,p)+(mate===p?0:mark(n,mate)),bad=total(range(4).filter(x=>x!==p&&x!==mate),x=>mark(n,x))
    return good-bad*.45-(c.rank===1||c.rank===13?type==='out'?0:8:0)
  })
}
export const pace=()=>1000
const ring=range(LOOP).map(i=>{const side=Math.floor(i/16),t=(i%16)/16*88+6;return [[t,94],[94,100-t],[100-t,6],[6,t]][side]})
const label=m=>{
  const [,type,i,a,b]=m
  return type==='go'?(a<0?'Back 4':'Move '+a):type==='out'?'Bring out':type==='swap'?'Swap '+names[a]:type==='split'?a+' here, '+(7-a)+' on '+(b+1):'Drop'
}
export function draw(s,k){
  for(const p of [1,2,3])k.seat(p,names[p]+(s.mode==='teams'&&p===2?' · partner':'')+' · '+s.men[p].filter(v=>v>=LOOP).length+'/4',{on:s.turn===p&&!s.result})
  k.stat('You · '+s.men[0].filter(v=>v>=LOOP).length+'/4 home')
  const mine=!s.turn&&!s.result,o=mine?legal(s):[],card=k.picked[0],man=k.picked[1],mineNow=owner(s,s.turn),forCard=o.filter(m=>m[0]===card)
  const board=k.box('bd lined tk-board')
  const dot=(x,y,cls)=>{const d=k.text(board,'','tc-hole '+cls);d.style.left=x+'%';d.style.top=y+'%'}
  ring.forEach(([x,y],i)=>dot(x,y,i%16?'':'s'+i/16))
  const spot=(p,v,i)=>{
    if(v>=0&&v<LOOP)return ring[place(p,v)]
    const n=v<0?i:v-LOOP
    // Finish lanes run towards the middle. Bases sit in the corners of the board.
    if(v>=0)return [[50,84-n*9],[84-n*9,50],[50,16+n*9],[16+n*9,50]][p]
    return [[22+(n%2)*8,72+(n>1?8:0)],[72+(n%2)*8,72+(n>1?8:0)],[72+(n%2)*8,20+(n>1?8:0)],[22+(n%2)*8,20+(n>1?8:0)]][p]
  }
  for(const p of range(4))for(const n of range(4))dot(...spot(p,LOOP+n,n),'lane s'+p)
  s.men.forEach((m,p)=>m.forEach((v,i)=>{
    const can=p===mineNow&&forCard.some(x=>x[2]===i),[x,y]=spot(p,v,i)
    const node=k.cell(board,p===mineNow&&mine?i+1:'',{button:can,id:'man-'+p+'-'+i,tap:can?()=>k.pick([card,i]):undefined,cls:'tc-man s'+p+(can?' ready':'')+(man===i&&p===mineNow&&card!==undefined?' chosen':'')+(s.moved?.[0]===p&&s.moved[1]===i?' latest':''),label:names[p]+' marble '+(i+1)})
    node.style.left=x+'%'
    node.style.top=y+'%'
  }))
  if(s.last)k.face(k.box('tc-last','',board),s.last)
  k.log(s.log)
  const row=k.box('shed-hand')
  s.hands[0].forEach((c,i)=>{
    const list=o.filter(m=>m[0]===i),men=[...new Set(list.map(m=>m[2]))]
    k.face(row,c,{id:'hand-'+i,tap:mine&&list.length?()=>k.pick(card===i?[]:men.length===1?[i,men[0]]:[i]):undefined,cls:card===i?'chosen':''})
  })
  if(!mine)return
  const ready=forCard.filter(m=>m[1]==='drop'||m[2]===man)
  k.say(o[0][1]==='drop'?'No card can move a marble. Drop one.':card===undefined?'Choose a card.':man===undefined?'Choose a glowing marble.':'Choose what the '+rankLabel(s.hands[0][card].rank)+' does.')
  for(const m of ready)k.act(label(m),m,'do-'+m.join('_'),ready.length>4?'k-num':'primary')
}
export const clicks=(s,m)=>{const men=new Set(legal(s).filter(x=>x[0]===m[0]).map(x=>x[2]));return ['hand-'+m[0],...(m[1]!=='drop'&&men.size>1?['man-'+owner(s,s.turn)+'-'+m[2]]:[]),'do-'+m.join('_')]}
