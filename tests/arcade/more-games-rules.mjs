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
Object.assign(cards,{
  'oh-hell':s=>assert(s.phase==='bid'||s.hands.flat().length%4===(4-s.trick.length)%4),
  whist:s=>s.phase!=='between'&&!s.result&&assert.equal(s.hands.flat().length+s.trick.length+4*(s.won[0]+s.won[1]),52),
  idiot:s=>assert.equal([s.hands,s.up,s.down].flat(2).length+s.stock.length+s.pile.length+s.burnt,52),
  oware:s=>assert.equal(s.pits.reduce((a,b)=>a+b,0)+s.scores[0]+s.scores[1],48),
})
const skip={'russian-solitaire':1,'scorpion-solitaire':1,spit:1}
const runs={'colour-code':20,'tic-tac-toe':40,'sea-battle':80,oware:12}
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
  async 'oh-hell'(){
    const r=await load('oh-hell')
    for(let i=0;i<300;i++){
      let s=r.start('short')
      while(s.turn!==s.dealer)s=r.advance(s,r.choose(s))
      const open=r.legal(s).map(b=>+b.slice(4)),sum=s.bids.reduce((a,b)=>a+(b||0),0)
      assert(!open.includes(5-sum),'Dealer may not make the bids fit')
    }
  },
  async whist(){
    const t=await load('tricks')
    assert.deepEqual(t.follow([c(3),c(4,'H'),c(9)],'S'),[0,2])
    assert.deepEqual(t.follow([c(3),c(4,'H')],'D'),[0,1])
    const trick=[{p:0,c:c(13)},{p:1,c:c(1)},{p:2,c:c(2,'H')},{p:3,c:c(1,'D')}]
    assert.equal(t.winning(trick,'H').p,2)
    assert.equal(t.winning(trick,'C').p,1)
  },
  async 'scorpion-solitaire'(){
    const r=await load('scorpion-solitaire'),{SEEDS}=await load('scorpion-deals')
    assert(SEEDS.length>100&&new Set(SEEDS).size===SEEDS.length)
    const size=s=>s.columns.flat().length+s.reserve.length+13*s.homes.length
    // Repeat a depth-first search on a sample to show the deals can be won.
    for(const seed of SEEDS.filter((_,i)=>i%12===0)){
      const seen=new Set()
      let left=2600,won=false
      const go=s=>{
        assert.equal(size(s),52)
        if(s.homes.length===4)return won=true
        const code=s.columns.map(x=>x.map(y=>y.id+y.faceUp).join()).sort().join('|')+s.reserve.length
        if(seen.has(code)||!left--)return false
        seen.add(code)
        for(const m of r.moves(s))if(go({...r.move({...s,source:m.col,index:m.index},m.dest),history:[]})||left<0)return won
        return s.reserve.length>0&&go({...r.draw3(s),history:[]})
      }
      go({mode:'classic',...r.layout(seed),homes:[],history:[],moves:0})
      assert(won,'Deal '+seed+' has no known solution')
    }
  },
  async idiot(){
    const r=await load('idiot')
    const base=x=>({mode:'two',hands:[[c(5),c(5,'H'),c(9)],[c(3),c(4)]],up:[[],[]],down:[[c(6)],[c(7)]],stock:[],pile:[c(5,'D'),c(5,'C')],burnt:0,out:[],turn:0,phase:'play',log:'',result:'',...x})
    let s=r.advance(base(),[0,1])
    assert.deepEqual([s.pile.length,s.burnt,s.turn],[0,4,0],'Four of a kind clears and plays again')
    assert(r.playable(c(3),[c(2)])&&r.playable(c(2),[c(1)])&&!r.playable(c(13),[c(1)]))
    s=r.advance(base({hands:[[],[c(3)]],down:[[c(4)],[c(7)]],pile:[c(9)]}),['blind',0])
    assert.deepEqual([s.hands[0].length,s.turn],[2,1],'A failed hidden card picks up the pile')
    s=r.advance(base({hands:[[c(10)],[c(3)]],down:[[],[c(7)]]}),[0])
    assert.match(s.result,/You win/)
  },
  async oware(){
    const r=await load('oware')
    const long=r.sow([0,0,0,0,0,13,0,0,0,0,0,0],5)
    assert.equal(long.pits[5],0,'The first pit is skipped')
    assert.equal(long.pits.reduce((a,b)=>a+b)+long.won,13)
    const take=r.sow([0,0,0,0,0,2,2,1,4,0,0,0],5)
    assert.deepEqual([take.won,take.pits[6],take.pits[7]],[5,0,0],'Captures run back')
    assert.equal(r.sow([0,0,0,0,0,2,1,1,0,0,0,0],5).won,0,'Taking everything captures nothing')
    assert.deepEqual(r.moves([1,0,0,0,0,1,0,0,0,0,0,0],0),[5],'You must feed an empty side')
  },
  async 'count-the-hand'(){
    const r=await load('count-the-hand'),{handScore}=await load('cribbage'),{pack}=await load('kit')
    for(let i=0;i<6000;i++){
      const x=pack().slice(0,5),crib=i%2===1
      assert.equal(r.explain(x.slice(0,4),x[4],crib).reduce((a,g)=>a+g[2],0),handScore(x.slice(0,4),x[4],crib))
    }
    assert.equal(r.explain([c(5),c(5,'H'),c(5,'D'),c(11,'C')],c(5,'C')).reduce((a,g)=>a+g[2],0),29)
  },
  async spit(){
    const r=await load('spit')
    const all=s=>s.phase==='between'?s.packs.flat().length:[...s.sides.flatMap(x=>[...x.piles.flat(),...x.spit]),...s.centre.flat()].length
    const ends={}
    for(const mode of ['relaxed','quick','match'])for(let i=0;i<150;i++){
      let s=r.start(mode),at=0
      for(let n=0;!s.result;n++){
        assert(n<20000,'Spit stalled')
        if(s.phase==='between'){s=r.nextRound(s);continue}
        at=s.elapsed+400
        r.advance(s,at,Math.random()<.18?r.options(s,0)[0]:undefined)
        assert.equal(all(s),52)
        s=JSON.parse(JSON.stringify(s))
      }
      const e=mode+' '+s.result.replace(/\d+/g,'#');ends[e]=(ends[e]||0)+1
    }
    console.log('spit',ends)
  },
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
