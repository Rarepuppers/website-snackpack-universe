import {grid,tile,action,badge,random,mix,range} from './common.js'
import {dictionary,curated} from './dictionary.js'
const rows=[3,4,5].map(n=>[n+' letters',w=>w.length===n])
const cols=[...'ABCDEFGHILMNOPRSTUW'].map(c=>[c+'…',w=>w.startsWith(c)]).concat([...'AEIOU'].map(c=>['Has '+c,w=>w.includes(c)]))
function build(seed){
 const roll=random(seed)
 const r=mix(rows,roll)
 const c=mix(cols,roll).filter(col=>r.every(row=>curated.filter(w=>row[1](w)&&col[1](w)).length>=4)).slice(0,3)
 const valid=(i,w)=>r[Math.floor(i/3)][1](w)&&c[i%3][1](w)
 return {initial:{words:Array(9).fill(''),pick:0},width:3,render(ctx){
  const {state:s,board,node,say,change}=ctx
  const used=s.words.filter(Boolean)
  const pts=w=>curated.includes(w)?w.length*2:w.length*4
  badge(ctx,used.reduce((n,w)=>n+pts(w),0)+' points · uncommon words score double')
  const g=grid(ctx,4,'cluegrid')
  node(g,'b','', '↓')
  c.forEach(([t])=>node(g,'b','',t))
  for(const i of range(9)){
   if(i%3===0)node(g,'b','',r[i/3][0])
   tile(ctx,g,s.words[i]||'＋',()=>change(()=>s.pick=i,'',false),s.pick===i)
  }
  const field=node(board,'input','guess')
  field.placeholder='Enter a word';field.maxLength=5;field.autocomplete='off'
  field.setAttribute('aria-label','Word for selected square')
  function commit(){
   const word=field.value.toUpperCase().trim()
   if(!valid(s.pick,word))return say('Check the row and column clues.')
   if(!dictionary.has(word))return say('Try another word from the dictionary.')
   if(used.includes(word))return say('Use a different word in every square.')
   change(()=>{s.words[s.pick]=word;s.pick=Math.max(0,s.words.indexOf(''))},'Added '+pts(word)+' points.')
  }
  field.onkeydown=e=>{if(e.key==='Enter')commit()}
  action(ctx,'Enter word',commit,true)
  ctx.hint(()=>{field.value=curated.find(w=>valid(s.pick,w)&&!used.includes(w));field.focus()})
  return ctx.score(used.length,9,'words')
 }}
}
build.goal='Fill nine squares. Each word must fit the clues above and beside it.'
build.rules='Select a square and enter a different word for each crossing. A letter followed by dots means starts with that letter. Tap a word to replace it.'
build.tip='Common words earn two points per letter. Words outside the common list earn four.'
export default build
