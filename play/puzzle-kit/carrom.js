import {range,random,badge,action} from './common.js'
const pockets=[[6,6],[94,6],[6,94],[94,94]]
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
function piece(x,y,type){return {x,y,type,r:type==='striker'?3.6:3,vx:0,vy:0}}
function replace(board,type){
 for(const i of range(100)){
  const p=piece(50+Math.cos(i*2.4)*Math.sqrt(i)*3,50+Math.sin(i*2.4)*Math.sqrt(i)*3,type)
  if(board.every(b=>distance(b,p)>6)){board.push(p);return}
 }
}
export function simulate(s,side,x,angle,power){
 const shot=piece(x,side==='me'?82:18,'striker')
 const table=[...s.board,shot],frames=[],sunk=[]
 shot.vx=Math.sin(angle)*power
 shot.vy=(side==='me'?-1:1)*Math.cos(angle)*power
 for(let t=0;t<1200;t++){
   for(const b of table){
     if(b.out)continue
     b.x+=b.vx;b.y+=b.vy;b.vx*=.993;b.vy*=.993
     if(pockets.some(([x,y])=>Math.hypot(b.x-x,b.y-y)<4.9)){sunk.push(b.type);b.out=true;continue}
     for(const k of ['x','y']){
      const limit=3+b.r
      if(b[k]<limit||b[k]>100-limit){
        b[k]=Math.max(limit,Math.min(100-limit,b[k]))
        b['v'+k]*=-.83
      }
     }
   }
   for(let i=0;i<table.length;i++)for(let j=0;j<i;j++){
     const a=table[i],b=table[j],d=distance(a,b)
     if(a.out||b.out||d>=a.r+b.r||!d)continue
     const dx=(a.x-b.x)/d,dy=(a.y-b.y)/d
     const overlap=(a.r+b.r-d)/2
     const impulse=Math.max(0,(b.vx-a.vx)*dx+(b.vy-a.vy)*dy)*.95
     a.x+=overlap*dx;a.y+=overlap*dy;b.x-=overlap*dx;b.y-=overlap*dy
     a.vx+=impulse*dx;a.vy+=impulse*dy;b.vx-=impulse*dx;b.vy-=impulse*dy
   }
   if(t%6===0)frames.push(table.map(p=>p.out?null:[p.x,p.y]))
   if(table.every(b=>b.out||Math.hypot(b.vx,b.vy)<.012))break
 }
 s.board=table.filter(b=>!b.out&&b!==shot)
 s.board.forEach(b=>{b.vx=0;b.vy=0})
 const other=side==='me'?'cpu':'me'
 const foul=sunk.includes('striker'),own=sunk.includes(side)&&!foul
 const count=k=>s.board.filter(b=>b.type===k).length
 if(foul&&count(side)<6)replace(s.board,side)
 if(s.cover||sunk.includes('queen')){
   if(own)s.queen=side
   else if(s.cover||foul)replace(s.board,'queen')
   s.cover=!own&&!foul&&!s.cover&&sunk.includes('queen')
 }
 if(!s.queen&&!count(side))replace(s.board,side)
 if(!s.queen&&!count(other))replace(s.board,other)
 if(!count(side)||!count(other))s.winner=count(side)?other:side
 s.note=(side==='me'?'You':'Rival')+(foul?' fouled.':s.cover?' must cover the queen.':own?' scored!':' missed.')
 s.side=own||s.cover?side:other;s.turn++
 return {frames,table}
}
function aim(s,side){
 const from=side==='me'?82:18
 let best=Infinity,plan
 for(const b of s.board.filter(b=>b.type===side||b.type==='queen'))for(const [px,py] of pockets){
  const d=Math.hypot(b.x-px,b.y-py)
  const target={x:b.x+(b.x-px)*6.6/d,y:b.y+(b.y-py)*6.6/d}
  for(let x=22;x<=78;x+=4){
    const a={x,y:from}
    if(s.board.some(v=>distance(v,a)<6.7))continue
    const dy=(from-target.y)*(side==='me'?1:-1)
    if(dy<=1)continue
    const angle=Math.atan2(target.x-x,dy)
    const cost=Math.abs(Math.sin(angle)-(px-b.x)/d)+Math.abs(Math.cos(angle)*(side==='me'?-1:1)-(py-b.y)/d)+d/200+(b.type==='queen'?-0.35:0)
    if(cost<best){best=cost;plan={x,angle,power:1.45}}
  }
 }
 return plan||{x:50,angle:0,power:1.7}
}
export default function build(seed,level){
 const offset=random(seed)(360)
 const pieces=range(12).map(i=>{
   const a=offset+i*Math.PI/3+(i>=6?.52:0),r=i<6?6.2:12.5
   return piece(50+Math.cos(a)*r,50+Math.sin(a)*r,i%2?'cpu':'me')
 })
 return {initial:{board:[...pieces,piece(50,50,'queen')],side:'me',turn:0,cover:false,note:'Pull back and release.'},render(ctx){
   const {state:s,change,board,node,level}=ctx
   const count=k=>s.board.filter(b=>b.type===k).length
   badge(ctx,'Ivory '+(6-count('me'))+' · Dark '+(6-count('cpu'))+' · Queen '+(s.queen||'open'))
   const field=node(board,'div','carrom')
   for(const [x,y] of pockets){const hole=node(field,'i','hole');hole.style.left=x+'%';hole.style.top=y+'%'}
   const discs=[...s.board.map(b=>b.type),'striker'].map(t=>node(field,'span','disc '+t))
   function place(i,x,y){discs[i].style.left=x+'%';discs[i].style.top=y+'%'}
   s.board.forEach((b,i)=>place(i,b.x,b.y))
   const guide=node(field,'div','aim')
   const plan={x:50,angle:0,power:1.5}
   let busy=false,raf,timer
   function preview(){
    place(s.board.length,plan.x,82)
    guide.style.left=plan.x+'%';guide.style.height=plan.power*22+'%'
    guide.style.transform='rotate('+plan.angle+'rad)'
   }
   const knobs=[]
   for(const [k,label,min,max,step] of [['x','Position',22,78,1],['angle','Angle',-1.55,1.55,.005],['power','Power',.2,2.5,.05]]){
    const row=node(board,'label','slider',label)
    const knob=node(row,'input','')
    Object.assign(knob,{type:'range',min,max,step,value:plan[k]})
    knob.oninput=()=>{if(!busy){plan[k]=+knob.value;preview()}}
    knobs.push(()=>knob.value=plan[k])
   }
   preview()
   function shoot(){
    if(busy||ctx.finished||s.winner)return
    let p=plan
    if(s.side==='cpu'){
      p=aim(s,'cpu')
      p.angle+=(random(seed+s.turn)(101)-50)*[.005,.002,.0005][level]
    }else if(s.board.some(b=>distance(b,{x:p.x,y:82})<6.6))return ctx.say('Slide the striker to a clear spot.')
    busy=true;guide.hidden=true
    const next=structuredClone(s)
    const {frames}=simulate(next,s.side,p.x,p.angle,p.power)
    let t=0
    function frame(){
      const coords=frames[t++]
      if(!coords)return change(()=>Object.assign(s,next),next.note,s.side==='me')
      coords.forEach((pos,i)=>{if(pos)place(i,...pos);else discs[i].hidden=true})
      raf=requestAnimationFrame(frame)
    }
    frame()
   }
   function drag(e){
    const r=field.getBoundingClientRect(),dx=plan.x-(e.clientX-r.x)*100/r.width,dy=(e.clientY-r.y)*100/r.height-82
    plan.angle=Math.atan2(dx,Math.max(.5,dy));plan.power=Math.min(2.5,Math.max(.2,Math.hypot(dx,dy)/7))
    knobs.forEach(f=>f());preview()
   }
   field.onpointerdown=e=>{if(!busy&&s.side==='me')field.setPointerCapture(e.pointerId)}
   field.onpointermove=e=>{if(field.hasPointerCapture(e.pointerId))drag(e)}
   field.onpointerup=e=>{if(field.hasPointerCapture(e.pointerId)){drag(e);shoot()}}
   action(ctx,'Shoot',shoot,true).disabled=s.side==='cpu'
   if(s.side==='cpu'&&!s.winner&&!ctx.finished)timer=setTimeout(shoot,650)
   ctx.cleanup(()=>{cancelAnimationFrame(raf);clearTimeout(timer)})
   ctx.hint(()=>{if(!busy){Object.assign(plan,aim(s,'me'));knobs.forEach(f=>f());preview();ctx.say('Try this angle. Check for obstacles.')}})
   ctx.message(s.note)
   ctx.score(6-count('me'),6,'ivory discs')
   if(s.winner==='cpu')ctx.lose('The rival cleared the table.')
   return s.winner==='me'
 }}
}
