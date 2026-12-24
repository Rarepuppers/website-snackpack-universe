import {names,range,shuffle} from './kit.js'
export const theme='night'
const lines=[...range(5).map(r=>range(5).map(c=>r*5+c)),...range(5).map(c=>range(5).map(r=>r*5+c)),[0,6,12,18,24],[4,8,12,16,20]]
const goals={line:c=>lines.some(l=>l.every(i=>c[i])),corners:c=>[0,4,20,24].every(i=>c[i]),full:c=>c.every(Boolean)}
/** Column B holds 1 to 15, I 16 to 30, and so on. The middle square is free. */
export function card(){
  const cols=range(5).map(c=>shuffle(range(15,c*15+1)).slice(0,5))
  return range(25).map(i=>i===12?0:cols[i%5][Math.floor(i/5)])
}
export const start=mode=>({mode,turn:0,cards:range(4).map(card),bag:shuffle(range(75,1)),called:[],marks:[12],phase:'call',log:'Call the first ball.',result:''})
const has=(s,p)=>goals[s.mode](s.cards[p].map((n,i)=>p?!n||s.called.includes(n):s.marks.includes(i)))
export const waiting=s=>s.cards[0].flatMap((n,i)=>n&&s.called.includes(n)&&!s.marks.includes(i)?[i]:[])
export const legal=s=>s.result?[]:[...waiting(s),...(has(s,0)?['bingo']:[]),'call']
export const auto=()=>false
export const choose=s=>{const l=legal(s);return l.includes('bingo')?'bingo':l[0]}
export function advance(s,m){
  if(!legal(s).includes(m))return s
  const n=structuredClone(s)
  if(m==='bingo'){n.result='Bingo! You win after '+s.called.length+' balls.';return n}
  if(typeof m==='number'){n.marks.push(m);n.log=has(n,0)?'You have it. Shout Bingo!':'Marked '+s.cards[0][m]+'.';return n}
  // A rival who finished on the last ball shouts just before the next one.
  const first=range(3,1).find(p=>has(s,p))
  if(first){n.result=names[first]+' shouts Bingo after '+s.called.length+' balls.';n.winner=first;return n}
  const ball=n.bag.pop()
  n.called.push(ball)
  n.log=(waiting(n).length>waiting(s).length?'You have it! ':'')+'Ball '+'BINGO'[Math.floor((ball-1)/15)]+' '+ball+'.'
  return n
}
export function draw(s,k){
  for(const p of [1,2,3]){
    const got=s.cards[p].map(n=>!n||s.called.includes(n)),sets=s.mode==='line'?lines:s.mode==='corners'?[[0,4,20,24]]:[range(25)]
    k.seat(p,names[p]+' · '+Math.min(...sets.map(l=>l.filter(i=>!got[i]).length))+' to go')
  }
  const ball=s.called.at(-1),top=k.box('bg-top')
  k.text(top,ball?'BINGO'[Math.floor((ball-1)/15)]+' '+ball:'–','bg-ball')
  k.text(top,s.called.slice(-6,-1).reverse().join(' · ')||'No balls yet','k-note')
  const grid=k.box('bg-card')
  for(const c of 'BINGO')k.text(grid,c,'bg-head')
  s.cards[0].forEach((n,i)=>{
    const on=s.marks.includes(i),can=!s.result&&waiting(s).includes(i)
    k.cell(grid,n||'★',{button:true,id:'sq-'+i,move:can?i:undefined,cls:'bg-sq'+(on?' on':'')+(s.mode==='corners'&&![0,4,20,24].includes(i)?' dim':''),label:(n||'Free')+(on?', marked':'')})
  })
  k.log(s.log)
  if(s.result)return
  k.say(s.mode==='line'?'Mark five in a row in any direction.':s.mode==='corners'?'Mark all four corners.':'Mark every number.')
  k.act('Bingo!',has(s,0)?'bingo':null,'bingo')
  k.act('Next ball','call','call',has(s,0)?'':'primary')
}
