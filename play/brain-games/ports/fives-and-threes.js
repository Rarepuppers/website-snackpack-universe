import {best,names,random,shuffle,total,who} from './kit.js'
export const theme='walnut'
const goals={threes:61,fives:100,quick:0}
const pips=hand=>total(hand,t=>t[0]+t[1])
const double=t=>t[0]===t[1]
export function deal(s){
  const tiles=[]
  for(let a=0;a<=6;a++)for(let b=a;b<=6;b++)tiles.push([a,b])
  const yard=shuffle(tiles)
  return {...s,hands:[yard.splice(0,7),yard.splice(0,7)],yard,line:[],turn:s.lead,passes:0,phase:'play',gain:null}
}
export const start=mode=>{
  const lead=random(2)
  return {...deal({mode,scores:[0,0],lead,result:''}),log:(lead?'Panda leads.':'You lead.')+' Any tile can start.'}
}
/** Both open ends, counting each half of a double. */
export function open(line){
  if(!line.length)return 0
  const first=line[0],last=line.at(-1)
  if(line.length===1)return first[0]+first[1]
  return first[0]*(double(first)?2:1)+last[1]*(double(last)?2:1)
}
export const points=(sum,mode)=>mode==='fives'?(sum%5?0:sum):(sum%5?0:sum/5)+(sum%3?0:sum/3)
function place(line,t,end){
  if(!line.length)return [t]
  if(end==='right')return [...line,t[0]===line.at(-1)[1]?t:[t[1],t[0]]]
  return [t[1]===line[0][0]?t:[t[1],t[0]],...line]
}
export function legal(s){
  if(s.result)return []
  if(s.phase==='between')return ['next']
  const found=[]
  s.hands[s.turn].forEach((t,i)=>{
    if(!s.line.length)return found.push([i,'right'])
    if(t.includes(s.line[0][0]))found.push([i,'left'])
    if(t.includes(s.line.at(-1)[1]))found.push([i,'right'])
  })
  return found.length?found:[s.yard.length?'draw':'pass']
}
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
/** What a play would score. Sixty one must be hit exactly. */
export function worth(s,[i,end]){
  const p=points(open(place(s.line,s.hands[s.turn][i],end)),s.mode)
  return s.mode==='threes'&&s.scores[s.turn]+p>61?0:p
}
function over(n,winner){
  if(n.mode==='fives'&&winner!==null){
    const extra=Math.round(pips(n.hands[1-winner])/5)*5
    n.scores=n.scores.with(winner,n.scores[winner]+extra)
    if(extra)n.log+=' Tiles left in hand add '+extra+'.'
  }
  const goal=goals[n.mode]
  if(goal?Math.max(...n.scores)>=goal:true)return end(n)
  n.phase='between'
  return n
}
function end(n){
  const [a,b]=n.scores
  n.result=(a===b?'Draw':a>b?'You win!':'Panda wins.')+' '+a+' – '+b+'.'
  return n
}
export function advance(s,m){
  if(!legal(s).some(x=>same(x,m)))return s
  if(m==='next'){
    const lead=1-s.lead
    return {...deal({...s,lead}),log:(lead?'Panda leads.':'You lead.')+' New tiles.'}
  }
  const p=s.turn,n={...s,gain:null}
  if(m==='draw'){
    const yard=[...s.yard]
    n.hands=s.hands.with(p,[...s.hands[p],yard.pop()])
    return {...n,yard,log:who(p,'draw')+' a tile.'}
  }
  n.turn=1-p
  if(m==='pass'){
    n.passes++
    n.log=who(p,'pass')+'.'
    if(n.passes<2)return n
    n.log='Nobody can move. The hand ends.'
    const [a,b]=n.hands.map(pips)
    return over(n,a===b?null:a<b?0:1)
  }
  const [i,side]=m,t=s.hands[p][i],gain=worth(s,m)
  n.passes=0
  n.line=place(s.line,t,side)
  n.hands=s.hands.with(p,s.hands[p].filter((_,j)=>j!==i))
  n.scores=s.scores.with(p,s.scores[p]+gain)
  n.gain=gain?{p,gain}:null
  n.log=who(p,'play')+' '+t[0]+'-'+t[1]+'. Ends make '+open(n.line)+(gain?' for '+gain+'.':'.')
  if(goals[s.mode]&&n.scores[p]>=goals[s.mode])return end(n)
  if(!n.hands[p].length){
    n.log+=' '+(p?'Panda is':'You are')+' out of tiles.'
    return over(n,p)
  }
  return n
}
export function choose(s){
  const options=legal(s)
  if(typeof options[0]==='string')return options[0]
  return best(options,m=>{
    const [i,side]=m,t=s.hands[s.turn][i],line=place(s.line,t,side)
    // Leave a total that is hard to score from, and drop heavy tiles early.
    let risk=0
    for(let v=0;v<=6;v++)for(const sum of [open(line)-line[0][0]*(double(line[0])?2:1)+v,open(line)-line.at(-1)[1]*(double(line.at(-1))?2:1)+v])risk+=points(Math.max(0,sum),s.mode)
    return worth(s,m)*10-risk*(s.mode==='fives'?.2:.8)+(t[0]+t[1])*.4+(double(t)?1:0)
  })
}
export function draw(s,k){
  const goal=goals[s.mode]
  for(const p of [0,1])k.seat(p,names[p]+' · '+s.scores[p]+(goal?' / '+goal:''),{on:s.turn===p&&s.phase==='play'&&!s.result})
  k.stat('Yard · '+s.yard.length)
  if(s.phase==='between'||s.result){
    k.standings(s.result?'Final score':'Hand over',[0,1].map(p=>[p,names[p],s.hands[p].length?s.hands[p].length+' left in hand':'Out',s.scores[p]]))
    k.log(s.log)
    if(s.phase==='between'&&!s.result){k.say(s.mode==='threes'?'First to exactly 61.':'First to 100.');k.act('Next hand','next','next')}
    return
  }
  const chain=k.box('k-chain cars')
  if(!s.line.length)k.text(chain,s.turn?'Panda leads':'Your lead','pr-empty')
  for(const t of s.line)k.domino(chain,...t,{cls:double(t)?'cross':''})
  const sum=k.box('k-sum')
  k.text(sum,'Ends make '+open(s.line))
  if(s.gain)k.text(sum,(s.gain.p?'Panda ':'You ')+'+'+s.gain.gain,'k-gain')
  k.log(s.log)
  k.text(k.box('sc-info'),'Panda holds '+s.hands[1].length)
  const options=s.turn?[]:legal(s),rack=k.box('rack')
  s.hands[0].forEach((t,i)=>{
    const ways=options.filter(m=>m[0]===i&&Array.isArray(m))
    const one=ways.length===1
    k.domino(rack,...t,{id:'tile-'+i,cls:(k.picked.includes(i)?'picked':ways.length?'playable':''),
      ...(one?{move:ways[0]}:ways.length?{tap:()=>k.toggle(i,1),on:k.picked.includes(i)}:{})})
  })
  if(s.turn)return
  if(typeof options[0]==='string'){
    k.say(options[0]==='draw'?'No match. Draw a tile.':'No match and no tiles left. Pass.')
    return k.act(options[0]==='draw'?'Draw tile':'Pass',options[0],options[0])
  }
  const i=k.picked[0]
  if(i===undefined)return k.say(s.mode==='fives'?'Make the ends add to a multiple of five.':'Score when the ends divide by five or three.')
  k.say('Which end?')
  for(const side of ['left','right']){
    const gain=worth(s,[i,side])
    k.act((side==='left'?'Left · '+s.line[0][0]:'Right · '+s.line.at(-1)[1])+(gain?' (+'+gain+')':''),[i,side],side)
  }
}
