import {best,random} from './kit.js'
import {words} from './hangman-words.js'
export const theme='night'
const lives={easy:9,classic:7,hard:6}
const long=(mode,w)=>mode==='hard'||(mode==='easy'?w.length<8:w.length>5)
export function start(mode){
  const list=words.filter(x=>long(mode,x.word)),{topic,word}=list[random(list.length)]
  return {mode,turn:0,topic:mode==='hard'?'':topic,word,used:mode==='easy'?[word[0]]:[],log:'Choose a letter.',result:''}
}
const wrong=s=>s.used.filter(c=>!s.word.includes(c)).length
export const legal=s=>s.result?[]:[...'abcdefghijklmnopqrstuvwxyz'].filter(c=>!s.used.includes(c))
export const auto=()=>false
export function advance(s,m){
  if(!legal(s).includes(m))return s
  const n={...s,used:[...s.used,m]},hits=[...s.word].filter(c=>c===m).length
  n.log=hits?'Yes! '+hits+' × '+m.toUpperCase()+'.':'No '+m.toUpperCase()+'. A balloon pops.'
  if([...s.word].every(c=>n.used.includes(c)))n.result='You found it! '+s.word.toUpperCase()+'.'
  else if(wrong(n)>=lives[s.mode])n.result='The word was '+s.word.toUpperCase()+'.'
  return n
}
/** The most useful letter among words that still fit. */
export function choose(s){
  const bad=s.used.filter(c=>!s.word.includes(c)),fits=words.filter(({word})=>word.length===s.word.length&&!bad.some(c=>word.includes(c))&&[...word].every((c,i)=>s.used.includes(s.word[i])?c===s.word[i]:!s.used.includes(c)))
  return best(legal(s),c=>fits.filter(x=>x.word.includes(c)).length)
}
export function draw(s,k){
  const total=lives[s.mode],left=total-wrong(s)
  k.stat('Balloons · '+left+'/'+total)
  if(s.topic)k.stat(s.topic)
  const sky=k.box('hm-sky')
  for(let i=0;i<total;i++)k.text(sky,'',i<left?'hm-balloon b'+i%4:'hm-pop')
  const row=k.box('hm-word')
  row.style.setProperty('--n',s.word.length)
  for(const c of s.word)k.text(row,s.used.includes(c)||s.result?c.toUpperCase():'','hm-letter'+(s.result&&!s.used.includes(c)?' missed':''))
  row.setAttribute('role','img')
  row.setAttribute('aria-label',[...s.word].map(c=>s.used.includes(c)||s.result?c.toUpperCase():'blank').join(' '))
  k.log(s.log)
  if(s.result)return
  const keys=k.box('hm-keys')
  for(const line of ['qwertyuiop','asdfghjkl','zxcvbnm']){
    const r=k.box('cg-row','',keys)
    for(const c of line)k.cell(r,c.toUpperCase(),{button:true,id:'key-'+c,move:s.used.includes(c)?undefined:c,cls:'cg-key'+(s.used.includes(c)?s.word.includes(c)?' right':' used':'')})
  }
  k.say('Find the word before the balloons run out.')
}
