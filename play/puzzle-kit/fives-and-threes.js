import {random,range,mix,choose,action,tile,badge} from './common.js'
const deck=range(7).flatMap(a=>range(a+1).map(b=>[a,b]))
const label=t=>t.join('│')
function deal(seed,hand){
 const bag=mix(deck,random(seed+hand*691))
 return {bag,me:bag.splice(0,7),cpu:bag.splice(0,7),line:[],pass:0,pick:null,hand}
}
function moves(s,who){
 const out=[]
 s[who].forEach(([a,b],i)=>{
  for(const left of [false,true]){
   const v=left?s.line[0]?.[0]:s.line.at(-1)?.[1]
   if(v!=null&&a!==v&&b!==v)continue
   const pair=(left?b===v:a===v)||v==null?[a,b]:[b,a]
   const line=left?[pair,...s.line]:[...s.line,pair]
   const first=line[0],last=line.at(-1)
   const n=first[0]+last[1]+(line.length>1?(first[0]===first[1]?first[0]:0)+(last[0]===last[1]?last[1]:0):0)
   const score=(n%5?0:n/5)+(n%3?0:n/3)
   out.push({left,i,line,score,pair})
  }
 })
 return out.sort((a,b)=>b.score-a.score)
}
function step(s,who,move){
 if(move){
  s[who].splice(move.i,1);s.line=move.line;s.scores[who]+=move.score;s.pass=0
 }else s.pass++
 if(s.scores[who]>=61)return true
 if(!s[who].length||s.pass===2){
  const total=side=>s[side].flat().reduce((a,b)=>a+b,0)
  const winner=total('me')===total('cpu')?who:total('me')<total('cpu')?'me':'cpu'
  s.scores[winner]++
  s.note=winner==='me'?'You open the next hand.':'Rival won the hand.'
  Object.assign(s,deal(s.seed,s.hand+1))
  return winner==='me'||s.scores[winner]>=61
 }
 return who==='cpu'
}
export default function build(seed,level){
 return {initial:{...deal(seed,0),seed,scores:{me:0,cpu:0},note:'Choose a domino.'},render(ctx){
  const {state:s,change,say}=ctx
  const options=moves(s,'me')
  badge(ctx,'You '+s.scores.me+' · Rival '+s.scores.cpu+' · Bag '+s.bag.length)
  const line=ctx.node(ctx.board,'div','chain')
  for(const d of s.line)ctx.node(line,'b','',label(d))
  if(!s.line.length)ctx.node(line,'span','notice','Hand '+(s.hand+1)+' · Open the line')
  function turn(m){
    change(()=>{
      s.pick=null
      if(!m&&s.bag.length){s.me.push(s.bag.pop());s.note='Drew '+label(s.me.at(-1));return}
      if(step(s,'me',m))return
      do{
       while(!moves(s,'cpu').length&&s.bag.length)s.cpu.push(s.bag.pop())
       const choices=moves(s,'cpu')
       const best=level===2?choices.sort((a,b)=>{
        const value=m=>m.score-(moves({...s,line:m.line},'me')[0]?.score||0)*.6
        return value(b)-value(a)
       })[0]:choices[level===0?choices.length-1:0]
       s.note=best?'Rival played '+label(best.pair)+' · +'+best.score:'Rival passed'
       if(step(s,'cpu',best))break
      }while(true)
    })
  }
  choose(ctx,s.me,(row,d,i)=>tile(ctx,row,label(d),()=>change(()=>s.pick=i,'',false),s.pick===i))
  for(const left of [true,false]){
    const m=options.find(o=>o.i===s.pick&&o.left===left)
    action(ctx,(left?'Left':'Right')+(m?' +'+m.score:''),()=>turn(m)).disabled=!m
  }
  if(!options.length)action(ctx,s.bag.length?'Draw':'Pass',()=>turn(null),true)
  ctx.hint(()=>options.length?change(()=>s.pick=options[0].i,'Play on the '+(options[0].left?'left.':'right.')):say('Draw or pass.'))
  ctx.message(s.note)
  ctx.score(Math.min(s.scores.me,61),61,'points')
  if(s.scores.cpu>=61)ctx.lose('Rival reached 61 points first.')
  return s.scores.me>=61
 }}
}
