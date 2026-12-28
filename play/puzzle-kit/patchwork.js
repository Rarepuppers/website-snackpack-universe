import {grid,tile,action,badge,random,mix,range,near,choose} from './common.js'
function build(seed){
 const roll=random(seed),cells=range(16).map(()=>roll(6)+1)
 const regions=[[0,1,4],[2,3,7],[5,6,9,10],[8,12,13],[11,14,15]]
 cells[0]=cells[1]=cells[4]
 const total=(r,a)=>r.reduce((n,i)=>n+a[i],0)
 const goals=regions.map(r=>total(r,cells))
 const labels=['=',String(goals[1]),String(goals[2]),'<'+(goals[3]+1),'>'+(goals[4]-1)]
 const solution=[]
 for(const i of [0,2,8,10]){
   const d=roll(2)?1:4,e=5-d
   solution.push([i,i+d],[i+e,i+5])
 }
 const order=mix(range(8),roll)
 return {width:4,initial:{laid:{},selected:order[0],first:null,flip:false},render(ctx){
  const {state:s,change,say}=ctx
  const a=Array(16).fill(0),owner=[]
  for(const [k,spots] of Object.entries(s.laid))spots.forEach((i,j)=>{a[i]=cells[solution[k][j]];owner[i]=+k})
  const ok=regions.map((r,k)=>r.every(i=>a[i])&&(k===0?r.every(i=>a[i]===a[0]):k===3?total(r,a)<=goals[k]:k===4?total(r,a)>=goals[k]:total(r,a)===goals[k]))
  badge(ctx,'Regions · '+ok.filter(Boolean).length+' of 5')
  const face=(k,f)=>solution[k].map(i=>cells[i])[+f]
  function put(i){
   const k=s.selected
   if(a[i])return change(()=>{s.selected=owner[i];delete s.laid[s.selected];s.first=null;s.flip=false})
   if(k==null)return say('Lift a domino to reposition it.')
   if(s.first==null||s.first===i)return change(()=>s.first=s.first===i?null:i,'',false)
   if(!near(s.first,i,4))return say('Select a neighbouring square.')
   change(()=>{s.laid[k]=s.flip?[i,s.first]:[s.first,i];s.selected=order.find(j=>!s.laid[j])??null;s.first=null;s.flip=false})
  }
  const g=grid(ctx,4,'patch')
  for(const i of range(16)){
   const k=regions.findIndex(r=>r.includes(i))
   const btn=tile(ctx,g,a[i]||'',()=>put(i),s.first===i,'color'+k)
   if(i===regions[k][0])ctx.node(btn,'small','',labels[k]+(ok[k]?' ✓':''))
   if(a[i]){
    const d=s.laid[owner[i]].find(j=>j!==i)-i
    btn.dataset.link=({1:'→','-1':'←',4:'↓','-4':'↑'})[d]
   }
  }
  choose(ctx,order.filter(k=>!s.laid[k]),(row,k)=>{
   const flip=k===s.selected&&s.flip
   tile(ctx,row,face(k,flip)+' | '+face(k,!flip),()=>change(()=>{s.selected=k;s.first=null;s.flip=false},'',false),k===s.selected)
  })
  action(ctx,'Flip',()=>change(()=>s.flip=!s.flip,'',false))
  ctx.message(s.selected==null?'Lift a domino to fix an unmet clue.':'Place '+face(s.selected,s.flip)+' then '+face(s.selected,!s.flip)+' on adjacent squares.')
  ctx.hint(()=>change(()=>{
    const k=order.find(k=>String(s.laid[k])!==String(solution[k]))
    for(const i of solution[k])delete s.laid[owner[i]]
    s.laid[k]=solution[k];s.first=null;s.flip=false;s.selected=order.find(j=>!s.laid[j])??null
  },'Placed a domino from a valid arrangement.'))
  return ctx.score(ok.filter(Boolean).length,5,'regions')
 }}
}
build.goal='Place every domino across the fabric patches. Meet all five clues.'
build.rules='Choose a domino, then tap two neighbouring squares. Flip reverses its ends. Tap a placed piece to lift it. Arrows point to the other half.'
build.tip='A number gives the patch total. < and > set limits. An equals sign means every value in that patch must match.'
export default build
