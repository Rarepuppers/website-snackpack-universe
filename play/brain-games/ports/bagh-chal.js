import {range} from './kit.js'
import {lines,make} from './boards.js'
export const theme='walnut'
const at=(r,c)=>r>=0&&r<5&&c>=0&&c<5?r*5+c:-1
const ways=range(25).map(i=>{
  const r=Math.floor(i/5),c=i%5,all=(r+c)%2?[[0,1],[1,0],[0,-1],[-1,0]]:[[0,1],[1,0],[0,-1],[-1,0],[1,1],[1,-1],[-1,1],[-1,-1]]
  return all.map(([a,b])=>[at(r+a,c+b),at(r+2*a,c+2*b)]).filter(x=>x[0]>=0)
})
const pairs=range(25).map(i=>ways[i].flatMap(([a])=>{const b=2*i-a;return a<b&&ways[i].some(w=>w[0]===b)?[[a,b]]:[]}))
// cells: 0 empty, 1 goat, 2 tiger
function moves(p,turn){
  if(!turn&&p.hand)return p.cells.flatMap((v,i)=>v?[]:[i])
  return p.cells.flatMap((v,i)=>v!==turn+1?[]:ways[i].flatMap(([a,b])=>!p.cells[a]?[[i,a]]:turn&&p.cells[a]===1&&b>=0&&!p.cells[b]?[[i,b]]:[]))
}
function play(p,m,turn){
  const cells=[...p.cells]
  if(!Array.isArray(m)){cells[m]=1;return {...p,cells,hand:p.hand-1}}
  const [a,b]=m
  cells[a]=0
  cells[b]=turn+1
  if(ways[a].some(w=>w[0]===b))return {...p,cells}
  cells[(a+b)/2]=0
  return {...p,cells,lost:p.lost+1}
}
export const {start,legal,advance,choose,draw,auto,pace,clicks}=make({
  reserve(p,k){
    if(!window.tabletop)return
    const seats=k.stats.querySelectorAll('.bd-seat')
    for(const [i,n] of [p.hand,p.lost].entries()){
      if(!n)continue
      const row=k.el(seats[i],'span','herd')
      row.setAttribute('aria-hidden','true')
      for(let j=0;j<n;j++)k.el(row,'i',i?'lost':'')
    }
  },
  sides:['Goats','Tigers'],side:m=>m==='tigers'?1:0,depth:6,limit:70,
  start:()=>({cells:range(25).map(i=>[0,4,20,24].includes(i)?2:0),hand:20,lost:0}),moves,play,
  over:(p,turn)=>p.lost>=5?1:turn&&!moves(p,1).length?0:!turn&&!moves(p,0).length?1:undefined,
  rate(p,turn){
    const m=moves(p,1),jumps=m.filter(([a,b])=>!ways[a].some(w=>w[0]===b)).length,stuck=p.cells.filter((v,i)=>v===2&&!ways[i].some(([a,b])=>!p.cells[a]||p.cells[a]===1&&b>=0&&!p.cells[b])).length
    // A goat with an open point on both sides of it can be jumped sooner or later.
    let bare=0
    if(p.hand)p.cells.forEach((g,i)=>{if(g===1)for(const [a,b] of pairs[i])if(p.cells[a]!==1&&p.cells[b]!==1)bare++})
    const v=bare*7+p.lost*120+m.length*2+jumps*25-stuck*30
    return turn?v:-v
  },
  quiet:(a,b)=>a.lost===b.lost&&a.hand===b.hand,score:(p,i)=>i?p.lost+'/5 caught':p.hand?p.hand+' to place':'all placed',
  tell:(p,m,n)=>Array.isArray(m)?n.lost>p.lost?'caught a goat.':'moved.':'placed a goat.',why:(p,e)=>e?'Five goats were caught.':'All four tigers are trapped.',
  points:p=>p.cells,place:i=>[10+i%5*20,10+Math.floor(i/5)*20],name:i=>'Row '+(Math.floor(i/5)+1)+', column '+(i%5+1),
  piece:v=>v?{cls:v===2?'tiger':'goat',name:v===2?'tiger':'goat'}:null,
  ask:(p,t)=>!t&&p.hand?'Place a goat on any empty point.':'Choose '+(t?'a tiger':'a goat')+' to move.',cls:'lined wood',
  back:()=>lines(range(5).map(i=>`M10 ${10+i*20}H90M${10+i*20} 10V90`).join('')+'M10 10 90 90M90 10 10 90M50 10 10 50 50 90 90 50Z'),
})
