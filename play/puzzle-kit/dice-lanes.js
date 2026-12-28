import {random,range,badge,action,tile,grid} from './common.js'
export default function build(seed,level){
 const roll=random(seed)
 const rolls=range(12).map(()=>range(6).map(()=>roll(6)+1))
 const goal=[14,21,28][level]
 return {rolls,goal,width:11,initial:{turn:0,marks:[[],[],[],[]]},render(ctx){
  const {state:s,change}=ctx
  const dice=rolls[s.turn]||rolls[11],points=s.marks.reduce((a,row)=>a+row.length*(row.length+1)/2,0)
  badge(ctx,'Roll '+Math.min(s.turn+1,12)+' of 12 · '+points+' points')
  const pile=ctx.node(ctx.board,'div','roll')
  dice.forEach((d,i)=>ctx.node(pile,'span',i<2?'':'color'+(i-2),'⚀⚁⚂⚃⚄⚅'[d-1]))
  const choices=[]
  for(const [i,row] of s.marks.entries()){
    const g=grid(ctx,11,'lanes color'+i)
    const options=[dice[0]+dice[1],dice[i+2]+dice[0],dice[i+2]+dice[1]]
    for(const j of range(11)){
      const n=i<2?j+2:12-j
      const live=j>(row.at(-1)??-1)&&options.includes(n)
      const b=tile(ctx,g,row.includes(j)?'✓':n,()=>change(()=>{row.push(j);s.turn++}),row.includes(j),live?'live':'')
      if(!live)b.disabled=true
      else choices.push({b,cost:j-(row.at(-1)??-1)-row.length*.6})
    }
  }
  action(ctx,'Skip roll',()=>change(()=>s.turn++))
  ctx.hint(()=>{const best=choices.sort((a,b)=>a.cost-b.cost)[0];if(best)best.b.focus();ctx.say(best?'Try '+best.b.textContent+' in the highlighted lane.':'Skip this roll.');best?.b.classList.add('suggest')})
  ctx.message('Score '+goal+' points in twelve rolls.')
  ctx.score(Math.min(points,goal),goal,'points')
  if(s.turn===12&&points<goal)ctx.lose('You scored '+points+'. Aim for '+goal+'.')
  return points>=goal
 }}
}
