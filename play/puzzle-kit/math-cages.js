import {grid,tile,random,mix,range,near,choose} from './common.js'
export default function build(seed,level){
 const n=level+3,roll=random(seed),nums=range(n),row=mix(nums,roll),col=mix(nums,roll),digits=mix(nums,roll)
 const all=range(n*n),answer=all.map(i=>1+digits[(row[Math.floor(i/n)]+col[i%n])%n])
 const cages=[],index=[]
 for(const i of mix(all,roll)){
  if(index[i]!=null)continue
  const j=mix(all,roll).find(j=>index[j]==null&&near(i,j,n))
  const a=answer[i],b=answer[j]
  const op=j==null?'':mix(['+','×','−',...(Math.max(a,b)%Math.min(a,b)?[]:['÷'])],roll)[0]
  const calc=(a,b)=>op==='+'?a+b:op==='×'?a*b:op==='−'?Math.abs(a-b):op==='÷'?Math.max(a,b)/Math.min(a,b):a
  const parts=[i,j].filter(v=>v!=null).sort((a,b)=>a-b)
  parts.forEach(v=>index[v]=cages.length)
  cages.push({parts,op,target:calc(a,b),calc})
 }
 return {width:n,answer,initial:{cells:all.map(i=>cages[index[i]].op?0:answer[i]),pick:all.find(i=>cages[index[i]].op)},render(ctx){
  const {state:s,change}=ctx
  const g=grid(ctx,n,'math')
  const ok=cages.map(({parts,target,calc})=>parts.every(i=>s.cells[i])&&calc(...parts.map(i=>s.cells[i]))===target)
  const good=all.filter(i=>ok[index[i]]&&!all.some(j=>i!==j&&s.cells[i]===s.cells[j]&&(i%n===j%n||Math.floor(i/n)===Math.floor(j/n))))
  for(const i of all){
   const k=index[i],c=cages[k]
   const btn=tile(ctx,g,s.cells[i]||'·',()=>{if(c.op)change(()=>s.pick=i,'',false)},s.pick===i,good.includes(i)?'correct':'')
   if(c.parts[0]===i)ctx.node(btn,'small','',c.target+c.op)
   if(i%n&&index[i-1]===k)btn.style.borderLeftColor='transparent'
   if(i%n<n-1&&index[i+1]===k)btn.style.borderRightColor='transparent'
   if(index[i-n]===k)btn.style.borderTopColor='transparent'
   if(index[i+n]===k)btn.style.borderBottomColor='transparent'
  }
  const put=v=>change(()=>{s.cells[s.pick]=v})
  choose(ctx,[...nums.map(x=>x+1),0],(r,v)=>tile(ctx,r,v||'Clear',()=>put(v)))
  ctx.keys(k=>{if(/^[1-5]$/.test(k)&&+k<=n){put(+k);return true}})
  ctx.hint(()=>change(()=>{const i=all.find(i=>s.cells[i]!==answer[i]);s.pick=i;s.cells[i]=answer[i]},'Placed a value from one valid solution.'))
  return ctx.score(good.length,n*n,'cells')
 }}
}
