// Plays many computer games of every website-only game in Node, then checks the
// rules most likely to go wrong. Run one game with: node more-games-rules.mjs id
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {spawn} from 'node:child_process'
import {availableParallelism} from 'node:os'
const games=createRequire(import.meta.url)('../../scripts/more-games.cjs')
const only=process.argv.slice(2)
if(!only.length){
  // One process per game, a few at a time.
  const queue=games.map(g=>g.id)
  await Promise.all(Array.from({length:Math.min(6,availableParallelism())},async()=>{
    for(let id;id=queue.shift();)await new Promise(done=>spawn(process.execPath,['--no-warnings',import.meta.filename,id],{stdio:'inherit'}).on('close',code=>{if(code)process.exit(1);done()}))
  }))
  console.log('All rules passed')
  process.exit()
}
const load=id=>import('../../play/brain-games/ports/'+id+'.js')
const c=(rank,suit='S')=>({rank,suit,id:suit+rank})
const cards={
  switch:s=>assert.equal(s.hands.flat().length+s.stock.length+s.pile.length,52),
  'fives-and-threes':s=>assert.equal(s.hands.flat().length+s.yard.length+s.line.length,28),
  escoba:s=>assert.equal(s.hands.flat().length+s.stock.length+s.table.length+s.taken.flat().length,40),
}
const skip={'russian-solitaire':1}
const runs={'colour-code':20,'tic-tac-toe':40,'sea-battle':80}
async function simulate(g){
  const r=await load(g.id),out=[]
  for(const mode of Object.keys(g.modes)){
    const count=runs[g.id]||200,ends={}
    let most=0
    for(let i=0;i<count;i++){
      let s=r.start(mode),n=0
      for(;!s.result||g.id==='escoba'&&!s.done;n++){
        assert(n<6000,g.id+' '+mode+' stalled '+JSON.stringify(s).slice(0,900))
        if(g.id==='escoba'&&s.result){s=r.start(mode,s);continue}
        const move=r.choose(s),before=JSON.stringify(s)
        const next=g.id==='escoba'?r.advance(s,...move):r.advance(s,move)
        assert.notEqual(next,s,g.id+' refused '+JSON.stringify(move)+before.slice(0,600))
        assert.equal(JSON.stringify(s),before,g.id+' changed the old state')
        s=JSON.parse(JSON.stringify(next))
        cards[g.id]?.(s)
      }
      most=Math.max(most,n)
      const end=typeof s.result==='string'?s.result.replace(/\d+/g,'#').slice(0,44):'done'
      ends[end]=(ends[end]||0)+1
    }
    out.push('  '+mode+' ×'+count+', longest '+most+' '+JSON.stringify(ends))
  }
  console.log(g.id+'\n'+out.join('\n'))
}
const special={
  async 'tic-tac-toe'(){
    const r=await load('tic-tac-toe')
    // Hard never loses from either side, whatever the player tries.
    function walk(s){
      if(s.result)return assert(s.result!=='You win!')
      if(s.turn)return walk(r.advance(s,r.choose(s)))
      for(const m of r.legal(s))walk(r.advance(s,m))
    }
    for(const turn of [0,1])walk({...r.start('hard'),turn})
  },
  async 'fives-and-threes'(){
    const r=await load('fives-and-threes')
    assert.deepEqual([15,10,9,5,3,20,6,7,0].map(n=>r.points(n,'threes')),[8,2,3,1,1,4,2,0,0])
    assert.deepEqual([15,9,20].map(n=>r.points(n,'fives')),[15,0,20])
    assert.equal(r.open([[5,5]]),10)
    assert.equal(r.open([[5,5],[5,3]]),13)
    assert.equal(r.open([[2,4],[4,6],[6,6]]),14)
    const s={...r.start('threes'),turn:0,line:[[6,3]],scores:[58,0],hands:[[[3,3],[3,0]],[[1,1]]]}
    assert.equal(r.worth(s,[0,'right']),0,'12 is worth four and would pass 61')
    assert.equal(r.worth(s,[1,'right']),2)
  },
  async switch(){
    const r=await load('switch')
    const base=(mode,hands,x={})=>({mode,hands,stock:[c(5,'C'),c(9,'C'),c(10,'C'),c(12,'C')],pile:[c(6,'H')],suit:'H',turn:0,way:1,owed:0,drawn:false,passes:0,choosing:false,log:'',result:'',...x})
    let s=r.advance(base('pair',[[c(2,'H'),c(4)],[c(2,'S'),c(1,'D'),c(7)]]),0)
    assert.deepEqual([s.owed,s.turn,r.legal(s)],[2,1,[0,'take']])
    s=r.advance(s,0)
    assert.deepEqual([s.owed,r.legal(s)],[4,['take']])
    assert.equal(r.advance(s,'take').hands[0].length,5)
    assert.equal(r.advance(base('pair',[[c(11,'H'),c(4)],[c(3)]]),0).turn,0,'Jack returns play with two')
    s=r.advance(base('switch',[[c(11,'H'),c(4)],[c(3)],[c(3)],[c(3)]]),0)
    assert.deepEqual([s.turn,s.way],[3,-1])
    assert.equal(r.advance(base('switch',[[c(8,'H'),c(4)],[c(3)],[c(3)],[c(3)]]),0).turn,2)
    assert.equal(r.advance(base('sevens',[[c(3,'H'),c(4)],[c(3)],[c(3)],[c(3)]]),0).turn,0)
    assert.equal(r.advance(base('switch',[[c(2,'H')],[c(3)],[c(3)],[c(3)]]),0).result,'You win!')
    // An empty stock pays what it can.
    s=r.advance(base('pair',[[c(4)],[c(5)]],{stock:[],owed:4}),'take')
    assert.equal(s.hands[0].length,1)
  },
  async 'colour-code'(){
    const r=await load('colour-code')
    for(const [code,guess,want] of [[[0,0,1,2],[0,1,0,0],[1,2]],[[1,1,2,2],[1,1,1,2],[3,0]],[[0,1,2,3],[3,2,1,0],[0,4]],[[4,4,4,4],[4,5,5,5],[1,0]],[[0,1,2,3],[5,5,5,5],[0,0]]])
      assert.deepEqual(r.score(code,guess),want)
    assert.equal(r.candidates([4,6,true],[]).length,1296)
    assert.equal(r.candidates([4,6,false],[]).length,360)
  },
  async escoba(){
    const r=await load('escoba')
    const s={...r.start('quick'),turn:0,table:[c(7,'D'),c(5),c(3)],stock:[c(1)],hands:[[c(11),c(2)],[c(4)]]}
    assert.deepEqual(r.options(s,0),[[0],[1]].slice(0,1),'Eight takes the seven')
    s.hands[0]=[c(7)]
    assert.deepEqual(r.options(s,0),[[1,2]])
    assert.equal(r.advance({...s,table:[c(5),c(3)]},0,[0,1]).sweeps[0],s.sweeps[0]+1)
    for(let i=0;i<4000;i++){
      const x=r.start('quick')
      if(x.table.length)assert(![15,30].includes(x.table.reduce((a,b)=>a+r.value(b),0)))
      else assert.equal(x.taken[1-x.lead].length,4)
    }
  },
  async 'sea-battle'(){
    const r=await load('sea-battle')
    for(let i=0;i<200;i++){
      const ships=r.scatter(10,[5,4,3,3,2]).flat()
      assert.equal(new Set(ships).size,17)
    }
    assert.equal(r.cells(10,8,3,0),null,'Ships do not wrap')
    // The computer sees only its own shots: moving unseen ships changes nothing it knows.
    let s=r.advance(r.start('hard'),'ready')
    s={...s,turn:1,shots:[[0],[5,17]]}
    const free=x=>!x.flat().some(v=>[5,17].includes(v))
    let a,b
    do{a=r.scatter(10,[5,4,3,3,2])}while(!free(a))
    do{b=r.scatter(10,[5,4,3,3,2])}while(!free(b))
    assert.deepEqual(r.known({...s,ships:[a,s.ships[1]]},1),r.known({...s,ships:[b,s.ships[1]]},1))
  },
}
await Promise.all(games.filter(g=>only.includes(g.id)).map(async g=>{
  if(!skip[g.id])await simulate(g)
  await special[g.id]?.()
}))
