import {random,range,shuffle} from './kit.js'
export const theme='night'
export const colours=[['Red','●'],['Blue','■'],['Green','▲'],['Yellow','★'],['Purple','◆'],['Orange','♥'],['Teal','✚'],['Pink','☾']]
const kinds={classic:[4,6,true],unique:[4,6,false],five:[5,8,true],race:[4,6,true]}
const secret=([n,c,repeat])=>repeat?range(n).map(()=>random(c)):shuffle(range(c)).slice(0,n)
export function score(code,guess){
  const exact=code.filter((c,i)=>c===guess[i]).length
  let common=0
  for(const c of new Set(code))common+=Math.min(code.filter(x=>x===c).length,guess.filter(x=>x===c).length)
  return [exact,common-exact]
}
export const tries=10
export function start(mode){
  const kind=kinds[mode]
  return {mode,turn:0,code:secret(kind),mine:mode==='race'?secret(kind):null,guesses:[],rival:[],log:'',result:''}
}
/** Every code that still fits all the clues so far. */
export function candidates(kind,history){
  const [n,c,repeat]=kind,found=[]
  for(let x=0;x<c**n;x++){
    const code=[]
    for(let v=x,i=0;i<n;i++,v=Math.floor(v/c))code.push(v%c)
    if(!repeat&&new Set(code).size<n)continue
    if(history.every(([guess,clue])=>String(score(code,guess))===String(clue)))found.push(code)
  }
  return found
}
export function legal(s){return s.result?[]:[choose(s)]}
export function advance(s,m){
  const [n,c,repeat]=kinds[s.mode]
  if(s.result||!Array.isArray(m)||m.length!==n||m.some(x=>!(x>=0&&x<c))||!repeat&&new Set(m).size<n)return s
  const p=s.turn,next={...s,turn:s.mode==='race'?1-p:0}
  const side=p?'rival':'guesses'
  next[side]=[...s[side],[m,score(p?s.mine:s.code,m)]]
  const cracked=h=>h.at(-1)?.[1][0]===n
  const {guesses:a,rival:b}=next
  if(s.mode==='race'){
    // Both players get the same number of guesses.
    if(a.length===b.length){
      if(cracked(a)&&cracked(b))next.result='A draw. You both cracked it in '+a.length+'.'
      else if(cracked(a))next.result='You win! Cracked in '+a.length+'.'
      else if(cracked(b))next.result='Panda cracked your code first.'
      else if(a.length>=tries)next.result='Nobody cracked it.'
    }
  }else if(cracked(a))next.result='Cracked in '+a.length+' of '+tries+' tries!'
  else if(a.length>=tries)next.result='Out of tries. The code is shown above.'
  return next
}
export function choose(s){
  const fit=candidates(kinds[s.mode],s.turn?s.rival:s.guesses)
  return fit[random(fit.length)]
}
export function draw(s,k){
  const [n,c,repeat]=kinds[s.mode]
  const race=s.mode==='race'
  k.seat(0,race?'You · '+s.guesses.length:'Try '+Math.min(tries,s.guesses.length+1)+' of '+tries,{on:race&&!s.turn&&!s.result})
  if(race)k.seat(1,'Panda · '+s.rival.length,{on:!!s.turn&&!s.result})
  function peg(parent,x,o={}){
    const node=k.cell(parent,x===undefined?'':colours[x][1],{...o,cls:'cc-peg '+(x===undefined?'empty':'cc'+x)+' '+(o.cls||''),label:o.label||(x===undefined?'Empty':colours[x][0])})
    return node
  }
  function board(history,title){
    const log=k.box('cc-log')
    log.setAttribute('role','region')
    log.setAttribute('aria-label',title)
    if(race)k.box('sc-info',title,log)
    for(const [guess,[right,near]] of history){
      const row=k.box('cc-row','',log)
      guess.forEach(x=>peg(row,x))
      const clue=k.text(row,'●'.repeat(right)+'○'.repeat(near)||'–','cc-clue')
      clue.setAttribute('aria-label',right+' in the right place, '+near+' in the wrong place')
    }
    if(!history.length)k.box('bc-intro',race&&title!=='Your guesses'?'Panda starts after you.':'● right colour, right place\n○ right colour, wrong place',log)
    if(log.scrollHeight>log.clientHeight){log.tabIndex=0;log.scrollTop=log.scrollHeight}
  }
  board(s.guesses,'Your guesses')
  if(race){
    const own=k.box('cc-row cc-own')
    k.text(own,'Your code')
    s.mine.forEach(x=>peg(own,x))
    board(s.rival,'Panda’s guesses')
  }
  if(s.result){
    const row=k.box('cc-row cc-answer')
    s.code.forEach(x=>peg(row,x))
    return
  }
  if(s.turn)return
  const slots=k.box('cc-row cc-answer')
  range(n).forEach(i=>peg(slots,k.picked[i]?.x,{cls:i===k.picked.length?'next':'',tap:k.picked[i]?()=>k.pick(k.picked.slice(0,i)):undefined}))
  const pad=k.box('cc-pad')
  for(const x of range(c)){
    const used=!repeat&&k.picked.some(p=>p.x===x)
    peg(pad,x,{button:true,id:'colour-'+x,label:'Add '+colours[x][0],tap:used||k.picked.length===n?undefined:()=>k.pick([...k.picked,{x}])})
  }
  k.say(k.picked.length===n?'Check this guess?':repeat?'Fill the row. Colours can repeat.':'Fill the row. No colour repeats.')
  k.act('Erase',k.picked.length?()=>k.pick(k.picked.slice(0,-1)):null,'erase','')
  k.act('Check guess',k.picked.length===n?k.picked.map(p=>p.x):null,'check')
}
export const clicks=(s,m)=>[...m.map(x=>'colour-'+x),'check']
