import {best,random,shuffle} from './kit.js'
export const theme='night'
const lines=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]]
export const line=b=>lines.find(([x,y,z])=>b[x]!==null&&b[x]===b[y]&&b[x]===b[z])
let first=random(2)
// The first move alternates from game to game.
export const start=mode=>({mode,turn:first=1-first,cells:Array(9).fill(null),last:null,result:''})
export const legal=s=>s.result?[]:s.cells.flatMap((v,i)=>v===null?[i]:[])
export function advance(s,i){
  if(!legal(s).includes(i))return s
  const cells=s.cells.with(i,s.turn),n={...s,cells,last:i,turn:1-s.turn}
  if(line(cells))n.result=s.mode==='local'?'XO'[s.turn]+' wins!':s.turn?'Panda wins.':'You win!'
  else if(!cells.includes(null))n.result=s.mode==='hard'?'Draw. That is the best anyone can do here.':'Draw!'
  return n
}
function value(b,turn,me){
  if(line(b))return turn===me?-10:10
  const open=b.flatMap((v,i)=>v===null?[i]:[])
  if(!open.length)return 0
  const scores=open.map(i=>value(b.with(i,turn),1-turn,me)*.9)
  return turn===me?Math.max(...scores):Math.min(...scores)
}
export function choose(s){
  const open=shuffle(legal(s))
  if(s.mode==='easy'&&Math.random()<.4)return open[0]
  return best(open,i=>value(s.cells.with(i,s.turn),1-s.turn,s.turn))
}
export function draw(s,k){
  const names=s.mode==='local'?['Player X','Player O']:['You','Panda']
  for(const p of [0,1])k.seat(p,names[p]+' · '+'XO'[p],{on:s.turn===p&&!s.result})
  const win=line(s.cells)||[],mine=!s.turn||s.mode==='local'
  const grid=k.box('ttt')
  s.cells.forEach((v,i)=>k.cell(grid,v===null?'':'XO'[v],{button:true,id:'cell-'+i,move:v===null&&mine&&!s.result?i:undefined,
    cls:(v===null?'':v?'o':'x')+(win.includes(i)?' win':'')+(s.last===i?' latest':''),
    label:'Row '+(Math.floor(i/3)+1)+', column '+(i%3+1)+', '+(v===null?'empty':'XO'[v])}))
  k.say(mine?(s.mode==='local'?names[s.turn]+' to play.':'Your turn. Get three in a row.'):'')
}
