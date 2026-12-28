import {random,range,mix,choose,action,tile,badge} from './common.js'
const suit=i=>Math.floor(i/10),rank=i=>i%10+1
const label=i=>'◆●▲★'[suit(i)]+rank(i)
function meld(a){
 if(a.length<3)return false
 a=a.slice().sort((x,y)=>x-y)
 return a.every(v=>rank(v)===rank(a[0]))||a.every((v,i)=>suit(v)===suit(a[0])&&v===a[0]+i)
}
function options(hand,sets){
 const moves=[]
 for(const v of hand)sets.forEach((row,i)=>{if(meld([...row,v]))moves.push([[v],i])})
 for(let i=0;i<hand.length;i++)for(let j=0;j<i;j++)for(let k=0;k<j;k++){
  const group=[hand[i],hand[j],hand[k]]
  if(meld(group))moves.push([group,-1])
 }
 return moves.sort((a,b)=>b[0].length-a[0].length)
}
const sum=a=>a.reduce((s,i)=>s+rank(i),0)
export default function build(seed,level){
 const roll=random(seed)
 let bag,me
 do{bag=mix(range(40),roll);me=bag.splice(0,10)}while(!options(me,[]).length)
 const cpu=bag.splice(0,11-level)
 return {initial:{bag,me,cpu,sets:[],pick:[],passes:0,note:'Your turn'},render(ctx){
  const {state:s,change,say}=ctx
  const sorted=s.me.slice().sort((a,b)=>a-b)
  const over=!s.me.length||!s.cpu.length||s.passes>=2
  const win=over&&sum(s.me)<=sum(s.cpu)
  badge(ctx,'Rival · '+s.cpu.length+' tiles   /   Bag · '+s.bag.length)
  function play(who,pick,index){
    if(!pick.length){
      if(s.bag.length)s[who].push(s.bag.pop())
      else s.passes++
      return
    }
    s.passes=0
    s[who]=s[who].filter(v=>!pick.includes(v))
    if(index===-1)s.sets.push([])
    const row=index===-1?s.sets.at(-1):s.sets[index]
    row.push(...pick);row.sort((a,b)=>a-b)
  }
  function turn(index){
    const pick=index===null?[]:s.pick
    if(index!==null&&(!pick.length||!meld([...pick,...s.sets[index]||[]])))return say('Select a valid set, run or extension.')
    change(()=>{
      play('me',pick,index);s.pick=[]
      if(!s.me.length||s.passes>=2)return
      const move=options(s.cpu,s.sets)[0]||[[],null]
      s.note=move[0].length?'Rival played '+move[0].map(label).join(' '):s.bag.length?'Rival drew a tile':'Rival passed'
      play('cpu',...move)
    })
  }
  const table=ctx.node(ctx.board,'div','melds')
  s.sets.forEach((row,i)=>{
    const group=ctx.button(table,'',()=>turn(i),'meld')
    for(const v of row)ctx.node(group,'span','ink'+suit(v),label(v))
  })
  if(!s.sets.length)ctx.node(table,'div','notice','Play a run or a matching set')
  choose(ctx,sorted,(row,v)=>tile(ctx,row,label(v),()=>change(()=>{s.pick=s.pick.includes(v)?s.pick.filter(t=>t!==v):[...s.pick,v]},'',false),s.pick.includes(v),'ink'+suit(v)))
  action(ctx,s.bag.length?'Draw':'Pass',()=>turn(null))
  action(ctx,'Play meld',()=>turn(-1),true)
  ctx.message(s.note+' · Tap a meld to extend it.')
  ctx.hint(()=>{
    const move=options(s.me,s.sets)[0]
    if(!move)return say(s.bag.length?'Draw a tile.':'Pass.')
    change(()=>s.pick=move[0],move[1]===-1?'Play these tiles.':'Add to row '+(move[1]+1)+'.')
  })
  ctx.score(Math.max(0,10-s.me.length),10,'tiles cleared · '+s.me.length+' left')
  if(over&&!win)ctx.lose('Rival wins. Remaining points '+sum(s.me)+' to '+sum(s.cpu)+'.')
  return win
 }}
}
