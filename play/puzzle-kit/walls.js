import {grid,range,action,badge,tile,random} from './common.js'
const n=7,all=range(n*n),x=i=>i%n,y=i=>Math.floor(i/n)
const horizontal=w=>w[1]==='H'
function blocked(a,b,walls){
 const pos=Math.min(a,b)
 return walls.some(([p,o])=>Math.abs(a-b)===n?o==='H'&&(pos===p||pos===p+1):o==='V'&&(pos===p||pos===p+n))
}
function around(p,walls){
 return [p+n,p-n,p+1,p-1].filter(i=>i>=0&&i<n*n&&Math.abs(x(i)-x(p))<=1&&!blocked(p,i,walls))
}
function moves(a,b,walls){
 return around(a,walls).flatMap(i=>{
  if(i!==b)return [i]
  const next=around(b,walls).filter(j=>j!==a)
  return next.includes(2*b-a)?[2*b-a]:next
 })
}
function path(a,goal,walls){
 const queue=[[a]],seen=new Set([a])
 for(const route of queue){
  const i=route.at(-1)
  if(y(i)===goal)return route
  for(const j of around(i,walls))if(!seen.has(j)){seen.add(j);queue.push([...route,j])}
 }
 return []
}
function fence(s,i,o){
 if(x(i)>=6||y(i)>=6||s.walls.some(([p,d])=>p===i||d===o&&Math.abs(p-i)===(o==='H'?1:n)))return
 const walls=[...s.walls,[i,o]]
 if(path(s.me,0,walls).length&&path(s.cpu,6,walls).length)return walls
}
function best(a,b,g,w){return moves(a,b,w).sort((i,j)=>path(i,g,w).length-path(j,g,w).length)[0]}
function respond(s,level,seed){
 let gain=0,choice
 const step=best(s.cpu,s.me,6,s.walls)
 const distance=w=>path(s.me,0,w).length-path(s.cpu,6,w).length
 if(s.red&&y(step)!==6&&random(seed+s.turn)(5)<[1,3,5][level]){
   const base=distance(s.walls)
   for(const v of all)for(const o of ['H','V']){
    const walls=fence(s,v,o)
    if(walls&&distance(walls)-base>gain){gain=distance(walls)-base;choice=walls}
   }
 }
 if(choice){s.walls=choice;s.red--}
 else s.cpu=step
}
export default function build(seed,level){
 const col=random(seed)(5)+1
 return {width:n,initial:{me:42+col,cpu:6-col,blue:6,red:4+level,turn:0,walls:[],tool:''},render(ctx){
  const {state:s,change,say}=ctx
  const options=moves(s.me,s.cpu,s.walls)
  badge(ctx,'Blue fences '+s.blue+' · Red fences '+s.red)
  const g=grid(ctx,n,'walls')
  function play(i){
    const w=s.tool&&fence(s,i,s.tool)
    if(s.tool?!w||!s.blue:!options.includes(i))return say(s.tool?'Leave an open path and avoid other fences.':'Move to a marked square.')
    change(()=>{
      if(s.tool){s.walls=w;s.blue--;s.tool=''}
      else s.me=i
      s.turn++
      if(y(s.me)!==0)respond(s,level,seed)
    })
  }
  for(const i of all){
    const b=tile(ctx,g,i===s.me?'♟':i===s.cpu?'♟':!s.tool&&options.includes(i)?'•':s.tool&&x(i)<6&&y(i)<6?'＋':'',()=>play(i),false,i===s.me?'blue':i===s.cpu?'red':'','Square '+(i+1))
    for(const [p,d] of s.walls)if(p===i)ctx.node(b,'i','fence '+d)
  }
  for(const [tool,label] of [['','Move'],['H','Fence ━'],['V','Fence ┃']])action(ctx,label,()=>change(()=>s.tool=tool,'',false),s.tool===tool)
  ctx.message(s.tool?'Tap the square above and left of the fence centre.':'Reach the top row with your blue pawn.')
  ctx.hint(()=>{s.tool='';ctx.draw();ctx.board.querySelectorAll('.walls button')[best(s.me,s.cpu,0,s.walls)]?.classList.add('suggest')})
  ctx.score(6-y(s.me),6,'rows')
  if(y(s.cpu)===6)ctx.lose('Red reached your edge first.')
  return y(s.me)===0
 }}
}
