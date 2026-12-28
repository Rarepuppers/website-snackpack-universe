import {random,range,mix,action,tile,choose,badge} from './common.js'
const ops=['+','−','×','÷']
const apply=(x,y,op)=>op==='+'?x+y:op==='−'?x-y:op==='×'?x*y:x/y
function solve(nums,target,depth,seen){
 if(!depth)return
 const key=nums.slice().sort().join()+':'+depth
 if(seen.has(key))return
 seen.add(key)
 for(const [i,x] of nums.entries())for(const [j,y] of nums.entries())if(i!==j)
 for(const op of ops){
  const n=apply(x,y,op)
  if(n<=0||!Number.isInteger(n)||n>9999)continue
  const rest=nums.filter((_,k)=>k!==i&&k!==j).concat(n)
  if(n===target||solve(rest,target,depth-1,seen))return x+' '+op+' '+y+' = '+n
 }
}
export default function build(seed,level){
 const roll=random(seed)
 const rounds=range(3).map(()=>{
  const nums=mix(range(12).map(i=>i+2),roll).slice(0,6)
  const [a,b,c,d,e]=nums.slice().sort((x,y)=>y-x)
  const target=a*b+c+(level?d:0)+(level===2?e:0)
  return {nums:mix(nums,roll),target}
 })
 return {rounds,initial:{round:0,nums:rounds[0].nums,pick:null,op:null,log:[]},render(ctx){
  const {state:s,change,say}=ctx
  const r=rounds[s.round]
  if(!r){badge(ctx,'Three targets hit!');ctx.node(ctx.board,'div','display',rounds.map(v=>v.target).join(' · '));return ctx.score(3,3,'targets')}
  badge(ctx,'Target · '+r.target)
  ctx.node(ctx.board,'div','display',s.nums[s.pick]!=null?s.nums[s.pick]+' '+(s.op||''):'?')
  function select(i){
   if(!s.op||s.pick===i)return change(()=>{s.op=null;s.pick=i},'',false)
   const a=s.nums[s.pick],b=s.nums[i],n=apply(a,b,s.op)
   if(!Number.isInteger(n)||n<1)return say('Use positive whole numbers only.')
   change(()=>{
    s.log.push(a+' '+s.op+' '+b+' = '+n)
    s.nums=s.nums.filter((_,k)=>k!==i&&k!==s.pick).concat(n)
    if(n===r.target){s.round++;s.nums=rounds[s.round]?.nums||[];s.log=[]}
    s.pick=s.op=null
   },n===r.target?'Target hit!':'')
  }
  choose(ctx,s.nums,(row,v,i)=>tile(ctx,row,v,()=>select(i),s.pick===i))
  choose(ctx,ops,(row,op)=>tile(ctx,row,op,()=>s.pick==null?say('Choose a number first.'):change(()=>s.op=op,'',false),s.op===op))
  badge(ctx,s.log.join(' · ')||'Combine two tiles')
  action(ctx,'Retry target',()=>change(()=>{s.nums=r.nums;s.pick=s.op=null;s.log=[]}))
  ctx.hint(()=>{
    for(let d=1;d<s.nums.length;d++){
      const step=solve(s.nums,r.target,d,new Set())
      if(step)return say('Try '+step)
    }
    say('Retry this target to recover a solution.')
  })
  return ctx.score(s.round,3,'targets')
 }}
}
