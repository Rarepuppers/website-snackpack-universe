import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { ids, limits, newGame } from '../play/together/catalog.js'
import { active, room, snapshot, update } from '../play/together/room.js'
import { countRound } from '../play/together/counts.js'

const source = readFileSync('play/game-events.js','utf8')
function browser(navigator = {}, off = false) {
  const window = { navigator, SP_EVENTS_DEBUG: [] }
  runInNewContext(source, {window, location:{pathname:'/play/together/oware/'},
    localStorage:{getItem:()=>off?'1':null}, document:{addEventListener(){}}})
  return window
}
for (const env of [browser({globalPrivacyControl:true}), browser({doNotTrack:'1'}), browser({},true)])
  assert.equal(env.gameNightEvent, undefined)
const env = browser(), emit = env.gameNightEvent
let total = 0
for (const [g,id] of ids.entries()) {
  assert.equal(newGame(g), existsSync('play/together/'+id+'/index.html'))
  if (!newGame(g)) continue
  total++
  const r = room(g,Math.max(2,limits(g)[0]))
  const view = () => snapshot(r,0,true)
  const lobby = view()
  assert(update(r,0,{type:'start'},true,true),id)
  const initial = view()
  countRound(lobby,initial,false,emit)
  assert(!update(r,active(r),{type:'play',rev:r.rev,action:'999999'}))
  assert.equal(view().game.humanPlayed,false)
  const played = {...initial,game:{...initial.game,humanPlayed:true}}
  const end = {...played,game:{...played.game,result:'finished'}}
  countRound(initial,played,true,emit)
  countRound(initial,{...played,host:false},false,emit)
  countRound(initial,{...played,i:-1},false,emit)
  countRound(initial,played,false,emit)
  countRound(played,played,false,emit)
  countRound(played,end,false,emit)
  countRound(end,end,false,emit)
  countRound(null,end,false,emit)
  countRound(initial,{...end,round:2},false,emit)
  assert.deepEqual(env.SP_EVENTS_DEBUG.splice(0),['/arcade/'+id+'/start','/arcade/'+id+'/complete'])
}
assert.equal(total,65)
const r = room(ids.indexOf('oware'),2)
const move = () => {
  const i=active(r)
  const action=snapshot(r,i,false).game.actions[0].id
  assert(update(r,i,{type:'play',action,rev:r.rev}))
}
for(let round=0;round<2;round++){
  assert(update(r,0,{type:'start'},true,true))
  assert(!snapshot(r,0,true).game.humanPlayed)
  r.players[active(r)].sub=true
  move()
  assert(!snapshot(r,0,true).game.humanPlayed)
  r.players.forEach(p=>p.sub=false)
  let prev=snapshot(r,0,true)
  for(let k=0;k<1600&&!r.game.done;k++){
    move()
    const now=snapshot(r,0,true)
    countRound(prev,now,false,emit)
    prev=now
  }
  assert.deepEqual(env.SP_EVENTS_DEBUG.splice(0),['/arcade/oware/start','/arcade/oware/complete'])
}
console.log(total,'Game Night titles, host transitions, opt-outs and Oware rematch passed')
