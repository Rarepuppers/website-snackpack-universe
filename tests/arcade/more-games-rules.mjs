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
const packs=(size,s)=>assert.equal([s.stock,s.hands,s.feet,s.pile,...s.melds.map(m=>Object.values(m))].flat(3).length+s.reds[0]+s.reds[1],size)
Object.assign(cards,{
  canasta:s=>{packs(108,s);s.melds.forEach(m=>Object.values(m).forEach(x=>assert(x.length>=3&&x.filter(c=>c.rank===0||c.rank===2).length<=3)))},
  'hand-and-foot':s=>packs(162,s),
  rummy:s=>assert.equal([s.stock,s.hands,s.pile,s.melds].flat(2).length,52),
  pinochle:s=>s.phase!=='between'&&!s.result&&assert.equal(s.hands.flat().length+s.trick.length+4*(s.tricks[0]+s.tricks[1]),48),
  'koi-koi':s=>{const r=s.round;assert.equal(r.hands.flat().length+r.field.length+r.stock.length+r.captures.flat().length+(r.pending?1:0),48)},
  go:s=>assert.equal(s.board.length,s.n*s.n),
})
const skip={'russian-solitaire':1,'scorpion-solitaire':1,spit:1}
const runs={'colour-code':20,'tic-tac-toe':40,'sea-battle':80,oware:12,canasta:60,'hand-and-foot':60,rummy:120,pinochle:60,go:2}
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
  async 'koi-koi'(){
    const r=await load('koi-rules')
    const points=(...ids)=>r.score(ids).total
    assert.equal(r.DECK.length,48)
    assert.deepEqual(['bright','animal','ribbon','plain'].map(k=>r.DECK.filter(x=>x.kind===k).length),[5,9,10,24])
    assert.equal(points('01-crane','03-curtain','08-moon'),5)
    assert.equal(points('01-crane','03-curtain','11-rain'),0,'The rain man does not count towards three')
    assert.equal(points('01-crane','03-curtain','08-moon','11-rain'),7)
    assert.equal(points('01-crane','03-curtain','08-moon','12-phoenix'),8)
    assert.equal(points('08-moon','09-cup'),3)
    assert.equal(points('06-blue','09-blue','10-blue'),5)
    // A rival who scores after your call gets double.
    const base=r.deal(5)
    const called={...base,phase:'decide',turn:1,calledAt:[3,0],captures:[['01-crane'],['08-moon','09-cup']]}
    assert.equal(r.advance(called,{type:'bank'}).result.points,6)
  },
  async canasta(){
    const r=await load('canasta')
    const base=x=>({...r.start('deal'),phase:'meld',turn:0,opened:[true,true],melds:[{},{}],feet:[[],[]],pile:[c(9,'H')],frozen:false,...x})
    assert.deepEqual([r.first(-5),r.first(0),r.first(1500),r.first(3000)],[15,50,90,120])
    const hand=[c(9),c(9,'D'),c(2),c(0,'X'),c(4),c(5)]
    let s=base({hands:[hand,[c(4)]]})
    assert(!r.allowed(s,['meld',9,[0,2,3]]),'A meld needs two natural cards')
    assert(r.allowed(s,['meld',9,[0,1,2,3]]))
    assert(!r.allowed(s,['meld',3,[4]]))
    s=base({phase:'draw',hands:[hand,[c(4)]]})
    assert(r.allowed(s,'pile'))
    assert(!r.allowed({...s,pile:[c(3)]},'pile'),'A black three blocks the pile')
    const one=[c(9),c(2),c(4),c(5)]
    assert(r.allowed({...s,hands:[one,[c(4)]]},'pile'))
    assert(!r.allowed({...s,hands:[one,[c(4)]],frozen:true},'pile'),'A frozen pile needs a natural pair')
    s=base({hands:[[c(9)],[c(4)]]})
    assert(!r.allowed(s,['discard',0]),'Two canastas are needed to go out')
    const seven=k=>Array.from({length:7},()=>c(k))
    s=base({hands:[[c(9)],[c(4)]],melds:[{8:seven(8),10:[...seven(10).slice(1),c(2)]},{}],reds:[1,2],opened:[true,false],scores:[0,0]})
    s=r.advance(s,['discard',0])
    assert.deepEqual(s.sheet[0],{cards:70+80,canastas:800,threes:100,out:100,held:0,total:1150})
    assert.deepEqual([s.sheet[1].threes,s.sheet[1].held],[-200,-5])
  },
  async rummy(){
    const r=await load('rummy')
    assert(r.valid([c(4),c(5),c(6)])&&r.valid([c(4),c(4,'H'),c(4,'D')]))
    assert(!r.valid([c(12),c(13),c(1)])&&!r.valid([c(4),c(5,'H'),c(6)])&&!r.valid([c(4),c(5)]))
    const s={...r.start('two'),turn:0,phase:'draw',pile:[c(9)]}
    const n=r.advance(s,'pile'),i=n.hands[0].findIndex(x=>x.id===c(9).id)
    assert(!r.allowed(n,['discard',i]),'The card just taken cannot go back')
  },
  async pinochle(){
    const r=await load('pinochle'),sum=h=>r.meld(h,'S').reduce((a,x)=>a+x[1],0)
    const run=[c(1),c(10),c(13),c(12),c(11)]
    assert.equal(sum(run),15)
    assert.equal(sum([...run,c(13),c(12)]),19)
    assert.equal(sum([c(12),c(11,'D')]),4)
    assert.equal(sum([c(12),c(11,'D'),c(12),c(11,'D')]),30)
    assert.equal(sum([c(1),c(1,'H'),c(1,'D'),c(1,'C')]),10)
    assert.equal(sum([c(13,'H'),c(12,'H'),c(9)]),3)
    const trick=[{p:1,c:c(13,'H')}]
    assert.deepEqual(r.follow([c(10,'H'),c(9,'H'),c(9)],trick,'S'),[0],'You must beat the card if you can')
    assert.deepEqual(r.follow([c(9),c(1,'D')],trick,'S'),[0],'You must trump')
    assert.equal(r.winning([{p:1,c:c(1,'H')},{p:2,c:c(1,'H')}],'S').p,1,'The first equal card wins')
  },
  async cryptogram(){
    const r=await load('cryptogram'),{QUOTES,BOOKS}=await load('quotes')
    assert(QUOTES.length>=150&&new Set(QUOTES.map(q=>q[1])).size===QUOTES.length)
    assert(QUOTES.every(([book,text])=>BOOKS[book]&&/^[A-Za-z ’.,;:!?-]+$/.test(text)))
    assert.equal(JSON.stringify(r.start('daily',20000)),JSON.stringify(r.start('daily',20000)))
    const long=QUOTES.filter(([,t])=>t.replace(/[^A-Za-z]/g,'').length>38).length
    assert.equal(new Set(Array.from({length:long},(_,i)=>r.start('daily',21000+i).quote)).size,long,'No daily repeats')
    const s=r.start('long'),x=r.used(s)[0],right=r.plain(s,x)
    assert.notEqual(x,right)
    let n=r.advance({...s,at:0},['set',right==='Z'?'Q':'Z'])
    while(!r.full(n)){const m=['at',[...r.text(n)].findIndex(ch=>/[A-Z]/.test(ch)&&!n.guess[r.secret(n,ch)])];n=r.advance(n,m);const t=r.plain(n,r.secret(n,r.text(n)[n.at]));n=r.advance(n,['set',t]);if(n.result)break}
    assert(n.result||r.full(n))
  },
  async go(){
    const r=await load('go'),b=await load('go-board')
    const board=rows=>rows.join('').replaceAll('.','0').replaceAll('X','1').replaceAll('O','2')
    const s={...r.start('local'),board:board(['.XO......','XO.O.....','.XO......','.........','.........','.........','.........','.........','.........'])}
    const taken=r.advance(s,11)
    assert.deepEqual([taken.taken[0],taken.board[10]],[1,'0'],'A surrounded stone is captured')
    assert.equal(r.advance(taken,10),taken,'Ko: the board may not repeat')
    const eye={...r.start('local'),turn:1,board:board(['.X.......','X........',...Array(7).fill('.........')])}
    assert.equal(r.advance(eye,0),eye,'Suicide is not allowed')
    const wall=board(Array(9).fill('...XO....'))
    const score=b.area(9,wall)
    assert.deepEqual([score.black,score.white],[36,45+b.KOMI])
    assert.equal(b.area(9,wall,[4,13,22,31,40,49,58,67,76]).white,b.KOMI,'Dead stones leave the board')
    // Two big groups share one last space. Whoever plays there wins the fight.
    const free={n:9,colour:1,tries:4000,time:9e4,board:board(['XXXXXXXXX','XXXXXXXXX','OOOOOOOO.','XXXXXXXXX','.........','OOOOOOOOO','.........','.........','.........'])}
    assert.equal(b.search(free).move,26)
    assert.equal(b.search({...free,colour:2}).move,26)
  },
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
