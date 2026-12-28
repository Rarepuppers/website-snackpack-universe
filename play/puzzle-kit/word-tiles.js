import {random,mix,range,grid,badge,tile,choose,action} from './common.js'
import {dictionary,curated} from './dictionary.js'
const width=9,all=range(81),center=40
const inRow=(i,j)=>Math.floor(i/9)===Math.floor(j/9)
function line(cells,i,d){
 let start=i
 while(cells[start-d]&&(d===9||inRow(start,start-d)))start-=d
 const run=[]
 while(cells[start]&&(d===9||inRow(start,i))){run.push(start);start+=d}
 return run
}
function evaluate(board,letters,gold){
 const added=Object.keys(letters).map(Number)
 if(!added.length)return null
 const cells={...board,...letters}
 if(!cells[center])return null
 const lines=new Map()
 let together=false,touch=!Object.keys(board).length
 for(const i of added)for(const d of [1,9]){
   const run=line(cells,i,d)
   if(run.length<2)continue
   if(added.every(x=>run.includes(x)))together=true
   if(run.some(x=>board[x]))touch=true
   const word=run.map(x=>cells[x]).join('')
   if(!dictionary.has(word))return null
   lines.set(String(run),{word,points:run.length*(run.some(x=>letters[x]&&gold.includes(x))?2:1)})
 }
 if(!together||!touch)return null
 return {letters,words:[...lines.values()].map(o=>o.word),points:[...lines.values()].reduce((n,o)=>n+o.points,0)}
}
function find(board,hand,gold,level){
 let best
 const occupied=Object.keys(board).map(Number)
 for(const word of curated){
  const anchors=occupied.length?occupied:[center]
  for(const i of anchors)for(let j=0;j<word.length;j++){
   if(board[i]&&word[j]!==board[i])continue
   for(const d of [1,9]){
    const a=i-j*d,b=a+(word.length-1)*d
    if(a<0||b>80||d===1&&!inRow(a,b))continue
    const letters={},rack=hand.slice()
    let valid=true
    for(let k=0;k<word.length;k++){
     const cell=a+k*d,c=word[k]
     if(board[cell]){if(board[cell]!==c){valid=false;break}}
     else{
      const index=rack.indexOf(c)
      if(index<0){valid=false;break}
      rack.splice(index,1);letters[cell]=c
     }
    }
    if(!valid)continue
    const move=evaluate(board,letters,gold)
    if(move&&(!best||best.points<move.points))best=move
    if(best&&best.points>=[3,6,10][level])return best
   }
  }
 }
 return best
}
export default function build(seed,level){
 const roll=random(seed)
 const gold=mix(all.filter(i=>i!==center),roll).slice(0,13)
 const bag=range(24).flatMap(()=>[...curated[roll(curated.length)]])
 const me=mix(bag.splice(0,7),roll)
 const cpu=bag.splice(0,7)
 return {gold,initial:{board:{},me,cpu,bag,turn:0,score:0,rival:0,pending:{},pick:null,note:'Start through the star.'},width,render(ctx){
  const {state:s,change,say}=ctx
  const used=Object.values(s.pending)
  const pieces=Object.fromEntries(Object.entries(s.pending).map(([i,k])=>[i,s.me[k]]))
  const g=grid(ctx,9,'letterboard')
  function put(i){
    if(s.board[i])return
    if(s.pending[i]!=null)return change(()=>delete s.pending[i])
    if(s.pick==null)return say('Select a letter from your rack.')
    change(()=>{s.pending[i]=s.pick;s.pick=null})
  }
  for(const i of all)tile(ctx,g,s.board[i]||pieces[i]||(i===40?'★':gold.includes(i)?'2×':''),()=>put(i),!!pieces[i],s.board[i]?'fixedletter':gold.includes(i)?'gold':'','Square '+(i+1)+' '+(s.board[i]||pieces[i]||'empty'))
  choose(ctx,s.me,(row,v,i)=>{const b=tile(ctx,row,v,()=>change(()=>s.pick=i,'',false),s.pick===i);if(used.includes(i))b.disabled=true})
  badge(ctx,'You '+s.score+' · Rival '+s.rival+' · Turn '+Math.min(6,s.turn+1)+'/6')
  function commit(side,move){
    if(move){
     Object.assign(s.board,move.letters)
     for(const c of Object.values(move.letters))s[side].splice(s[side].indexOf(c),1)
     s[side==='me'?'score':'rival']+=move.points
    }else s.bag.push(...s[side].splice(0))
    while(s[side].length<7)s[side].push(s.bag.shift())
  }
  function play(trade){
   const move=trade?null:evaluate(s.board,pieces,gold)
   if(!move&&!trade)return say('Connect one straight word. Check every crossing, including short ones.')
   change(()=>{
    commit('me',move);s.pending={};s.pick=null;s.turn++
    const rival=find(s.board,s.cpu,gold,level)
    commit('cpu',rival)
    s.note=(move?'You +'+move.points:'Traded')+' · '+(rival?'Rival '+rival.words.join('/')+' +'+rival.points:'Rival traded')
   })
  }
  action(ctx,'Recall',()=>change(()=>{s.pending={};s.pick=null}))
  action(ctx,'Trade',()=>play(true))
  action(ctx,'Play',()=>play(false),true)
  ctx.hint(()=>{
    const move=find(s.board,s.me,gold,2)
    if(!move)return say('Try trading this rack.')
    change(()=>{
      s.pending={};s.pick=null
      const rack=s.me.slice()
      for(const [j,c] of Object.entries(move.letters)){s.pending[j]=rack.indexOf(c);rack[s.pending[j]]=null}
    },'Try '+move.words.join(' and ')+'.')
  })
  ctx.message(s.note)
  ctx.score(s.turn,6,'turns')
  if(s.turn===6&&s.rival>=s.score)ctx.lose(s.rival===s.score?'Draw. Play another round.':'Rival wins by '+(s.rival-s.score)+'.')
  return s.turn===6&&s.score>s.rival
 }}
}
