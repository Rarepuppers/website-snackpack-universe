import {grid,tile,action,random,range,mix,badge} from './common.js'
import {curated,dictionary} from './dictionary.js'
export default function build(seed,level,mode){
 const roll=random(seed),n=level===2?5:4,goal=[5,8,12][level]
 const words=curated.filter(w=>w.length===n)
 const paths=new Map()
 const prefix=new Set(curated.flatMap(w=>range(w.length).map(i=>w.slice(0,i+1))))
 function near(a,b){return Math.abs(a%n-b%n)<=1&&Math.abs(Math.floor(a/n)-Math.floor(b/n))<=1}
 let letters
 do{
  paths.clear()
  letters=range(n).map(()=>words[roll(words.length)]).join('')
  function walk(path,word){
    if(!prefix.has(word))return
    if(word.length>=3&&dictionary.has(word))paths.set(word,path)
    if(word.length<5)for(let j=0;j<n*n;j++)if(!path.includes(j)&&near(path.at(-1),j))walk([...path,j],word+letters[j])
  }
  for(let i=0;i<n*n;i++)walk([i],letters[i])
 }while(paths.size<goal+3)
 return {width:n,paths,initial:{found:[],path:[],until:null},render(ctx){
  const {state:s,change,board,say}=ctx
  document.querySelector('#goal').textContent='Trace '+goal+' words through neighbouring letters.'
  const timer=badge(ctx,mode?'3:00 · Start tracing':'Trace a word')
  const g=grid(ctx,n,'letters')
  const word=()=>s.path.map(i=>letters[i]).join('')
  function refresh(){
    ;[...g.children].forEach((el,i)=>ctx.pressed(el,s.path.includes(i)))
    timer.textContent=(mode?Math.max(0,Math.ceil(((s.until||Date.now()+180000)-Date.now())/1000))+'s · ':'')+(word()||'Trace a word')
  }
  function add(i){
    if(ctx.finished||s.until&&Date.now()>=s.until)return
    if(s.path.at(-2)===i)s.path.pop()
    else if(!s.path.includes(i)&&(!s.path.length||near(s.path.at(-1),i))&&s.path.length<5)s.path.push(i)
    else return
    if(mode&&!s.until)s.until=Date.now()+180000
    ctx.begin();refresh();ctx.save()
  }
  for(const i of range(n*n)){
    const b=tile(ctx,g,letters[i],()=>add(i))
    b.dataset.index=i
    b.onclick=e=>{if(e.detail===0)add(i)}
  }
  g.onpointerdown=e=>{
    if(e.target.dataset.index==null)return
    g.setPointerCapture(e.pointerId)
    add(+e.target.dataset.index)
  }
  g.onpointermove=e=>{
    if(!g.hasPointerCapture(e.pointerId))return
    const b=document.elementFromPoint(e.clientX,e.clientY)
    if(b?.parentElement===g)add(+b.dataset.index)
  }
  refresh()
  if(mode&&!ctx.finished&&s.found.length<goal){
    if(s.until&&Date.now()>=s.until&&s.found.length<goal)ctx.lose('Time is up. You found '+s.found.length+' words.')
    else{
      const interval=setInterval(()=>{refresh();if(s.until&&Date.now()>=s.until){ctx.draw();ctx.save()}},250)
      ctx.cleanup(()=>clearInterval(interval))
    }
  }
  if(s.found.length)badge(ctx,s.found.join(' · '))
  action(ctx,'Clear',()=>change(()=>s.path=[],'',false))
  action(ctx,'Submit',()=>{
    if(s.until&&Date.now()>=s.until)return ctx.draw()
    const w=word()
    if(!dictionary.has(w))return say('Try another word of three to five letters.')
    if(s.found.includes(w))return say('Already found.')
    change(()=>{s.found.push(w);s.path=[]},'Found '+w+'!')
  },true)
  ctx.hint(()=>change(()=>{s.path=[...paths.get([...paths.keys()].find(w=>!s.found.includes(w)))];if(mode&&!s.until)s.until=Date.now()+180000}))
  ctx.message('Find '+goal+' words of three to five letters.')
  return ctx.score(s.found.length,goal,'words')
 }}
}
