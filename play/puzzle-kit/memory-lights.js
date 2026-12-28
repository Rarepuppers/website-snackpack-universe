import {grid,tile,action,random,range} from './common.js'
import {musicNote} from './club.js'
export default function build(seed,level){
 const roll=random(seed),sequence=range(6+level*2).map(()=>roll(4))
 return {sequence,width:2,initial:{length:2,step:0,ready:false},render(ctx){
  const {state:s,change,say}=ctx
  const g=grid(ctx,2,'lights')
  let watching=false
  const lights=range(4).map(i=>tile(ctx,g,['◆','▲','●','★'][i]+' '+(i+1),()=>press(i),false,'color'+i))
  function flash(i){
   musicNote([262,330,392,523][i],.36)
   lights[i].classList.add('lit')
   setTimeout(()=>lights[i].classList.remove('lit'),290)
  }
  function press(i){
   if(watching||!s.ready)return say('Watch the pattern first.')
   const hit=i===sequence[s.step]
   change(()=>{
    if(hit)s.step++
    if(!hit||s.step===s.length){if(hit)s.length++;s.step=0;s.ready=false}
   },hit?'Correct!':'Missed a light. Watch again.')
   g.parentNode?.focus()
   const next=ctx.board.querySelectorAll('.lights button')[i]
   if(next){next.classList.add('lit');setTimeout(()=>next.classList.remove('lit'),270)}
   musicNote([262,330,392,523][i],.28)
  }
  function watch(){
   if(watching)return
   watching=true
   say('Watch '+s.length+' lights…')
   const speed=750-level*110
   const timers=sequence.slice(0,s.length).map((v,j)=>setTimeout(()=>flash(v),100+j*speed))
   timers.push(setTimeout(()=>change(()=>{s.ready=true;s.step=0},'Your turn.',false),s.length*speed+80))
   ctx.cleanup(()=>timers.forEach(clearTimeout))
  }
  action(ctx,'Watch',watch,true)
  ctx.keys(k=>{if(/^[1-4]$/.test(k)){press(+k-1);return true}})
  ctx.hint(()=>s.ready&&!watching?flash(sequence[s.step]):watch())
  ctx.message(s.ready?'Your turn · '+s.step+' of '+s.length:'Watch '+s.length+' lights, then repeat.')
  return ctx.score(s.length-2,sequence.length-1,'rounds')
 }}
}
