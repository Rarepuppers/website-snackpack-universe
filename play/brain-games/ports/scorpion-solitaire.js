import {deal as shuffled} from './classic.js'
import {card} from './deck.js'
import {key} from './scene.js'
import {SEEDS} from './scorpion-deals.js'
export function layout(seed){
  const s=shuffled(seed),cards=s.tableau.flat().concat(s.stock).map(c=>({...c,faceUp:true}))
  const columns=Array.from({length:7},(_,i)=>cards.slice(i*7,i*7+7))
  for(let i=0;i<4;i++)for(let j=0;j<3;j++)columns[i][j].faceUp=false
  return {columns,reserve:cards.slice(49)}
}
export const start=mode=>({mode,...layout(SEEDS[Math.floor(Math.random()*SEEDS.length)]),homes:[],source:-1,index:-1,history:[],moves:0})
/** Send finished suits home and turn over newly exposed cards. */
export function tidy(columns,homes){
  const done=[...homes]
  const next=columns.map(col=>{
    let pile=col
    const run=pile.slice(-13)
    if(run.length===13&&run.every((c,i)=>c.faceUp&&c.suit===run[0].suit&&c.rank===13-i)){
      done.push(run[0].suit)
      pile=pile.slice(0,-13)
    }
    return pile.length&&!pile.at(-1).faceUp?pile.with(-1,{...pile.at(-1),faceUp:true}):pile
  })
  return {columns:next,homes:done}
}
export const fits=(c,top)=>top?c.suit===top.suit&&c.rank===top.rank-1:c.rank===13
function commit(s,columns,reserve=s.reserve){
  const history=s.history.slice(-49).concat({columns:s.columns,reserve:s.reserve,homes:s.homes})
  return {...s,...tidy(columns,s.homes),reserve,history,moves:s.moves+1,source:-1,index:-1}
}
export function move(s,dest){
  const {source,index}=s,cards=s.columns[source]?.slice(index)
  if(!cards?.[0]?.faceUp||dest===source||!s.columns[dest]||!fits(cards[0],s.columns[dest].at(-1))||!index&&!s.columns[dest].length)return s
  return commit(s,s.columns.with(source,s.columns[source].slice(0,index)).with(dest,s.columns[dest].concat(cards)))
}
export const draw3=s=>s.reserve.length?commit(s,s.columns.map((c,i)=>i<3?c.concat(s.reserve[i]):c),[]):s
/** Every legal move, best first. */
export function moves(s){
  const found=[]
  s.columns.forEach((pile,col)=>pile.forEach((c,index)=>{
    if(!c.faceUp)return
    s.columns.forEach((_,dest)=>{
      const from={...s,source:col,index}
      if(move(from,dest)===from)return
      const above=pile[index-1]
      found.push({col,index,dest,worth:(above&&!above.faceUp?4:0)+(index?0:3)+(s.columns[dest].length?1:above&&above.faceUp?1:2)})
    })
  }))
  return found.sort((a,b)=>b.worth-a.worth)
}
export function view(s,set){
  const home=s.homes.length
  const scene={layout:'tableau',stats:['Suits home · '+home+'/4','Moves · '+s.moves],rows:[],actions:[],end:home===4?'All four suits home!':'',
    message:s.source<0?'Pick any face-up card and the cards below it.':'Choose the highlighted column.'}
  scene.rows.push([...'CDSH'].map(suit=>key('♣♦♠♥'['CDSH'.indexOf(suit)]+(s.homes.includes(suit)?'✓':''),undefined,'slot','Suit '+(s.homes.includes(suit)?'finished':'open'))))
  s.columns.forEach((pile,col)=>{
    const next=move(s,col),target=next!==s?()=>set(next):undefined
    scene.rows.push(!pile.length?[key('K',target,target?'target':'slot')]:pile.map((c,i)=>{
      const drop=i===pile.length-1&&target,again=s.source===col&&i===s.index
      return card(c,drop||(()=>set({...s,source:again?-1:col,index:i},false)),drop?'target':s.source===col&&i>=s.index?'selected':'')
    }))
  })
  const options=home<4?moves(s):[]
  if(s.source>=0&&!options.some(m=>m.col===s.source&&m.index===s.index))scene.message='No landing for this card. Pick another.'
  scene.actions.push(key('Undo',s.history.length?()=>set({...s,...s.history.at(-1),history:s.history.slice(0,-1),source:-1,moves:s.moves-1},false):undefined))
  if(options[0])scene.actions.push(key('Hint',()=>set({...s,source:options[0].col,index:options[0].index},false)))
  if(home<4)scene.actions.push(key('Deal last 3',s.reserve.length?()=>set(draw3(s)):undefined))
  if(home<4&&!options.length)scene.message=s.reserve.length?'No moves. Deal the last three cards.':'No moves left. Undo or start a new game.'
  return scene
}
