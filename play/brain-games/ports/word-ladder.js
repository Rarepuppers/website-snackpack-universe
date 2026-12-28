import '../../snackwords/words.js'

const {ANSWERS,DICT}=window.SnackWordsData
const words=ANSWERS.match(/.{5}/g)
const dictionary=new Set([...words,...DICT.match(/.{5}/g)])
export const changes=(a,b)=>[...a].filter((c,i)=>c!==b[i]).length
// Only suggest words from SnackWords' curated answers. Accept the broader
// guess dictionary when players find a different route.
const buckets=new Map()
function patterns(word){
  return [...word].map((_,i)=>word.slice(0,i)+'_'+word.slice(i+1))
}
for(const word of words)for(const key of patterns(word)){
  if(!buckets.has(key))buckets.set(key,[])
  buckets.get(key).push(word)
}
function neighbours(word){
  return patterns(word).flatMap(k=>buckets.get(k)||[]).filter(w=>w!==word)
}
export const puzzles=[]
function explore(from,goal,limit){
  const seen=new Set([from]),queue=[[from]]
  for(const path of queue){
    const last=path.at(-1)
    if(last===goal)return path
    if(path.length===limit+1){
      // Four differing letters rule out shortcuts even in the larger dictionary.
      if(!goal&&from<last&&changes(from,last)===4)puzzles.push(path)
      continue
    }
    for(const w of neighbours(last))if(!seen.has(w)){
      seen.add(w)
      queue.push([...path,w])
    }
  }
}
for(const word of words)explore(word,null,4)
export function start(mode,edition){
  const date=mode==='daily'?(edition||new Date().toISOString().slice(0,10)):null
  const n=date?Date.parse(date)/86400000:Math.floor(Math.random()*puzzles.length*2)
  const index=(n*137)%puzzles.length
  const route=puzzles[index]
  const reverse=Math.floor(n/puzzles.length)%2
  return {date,goal:reverse?route[0]:route.at(-1),steps:[reverse?route.at(-1):route[0]]}
}
export function hint(s){
  return explore(s.steps.at(-1),s.goal,12)?.[1]
}
export function move(s,word){
  if(s.steps.at(-1)===s.goal||!dictionary.has(word)||changes(s.steps.at(-1),word)!==1||s.steps.includes(word))return s
  return {...s,steps:[...s.steps,word]}
}
