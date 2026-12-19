import assert from 'node:assert/strict';
import { accessFor } from '../access.js';
import { cards, award, reaction } from '../cards.js';
import { createRun, takeShot, applyEvents } from '../rules.js';
import { createWorld } from '../engine.js';
import { STAGES, WORLDS, stageById } from '../stages.js';

const save = { stages: {}, settings: {} };
const gates = (owned = false) => accessFor(save, owned);
const stage = id => gates().board(stageById(id));
const cellar = owned => gates(owned).world(WORLDS[3]);
assert.equal(gates().next().id, 'bh-01');
assert(!stage('bh-02').open && !stage('bh-02').purchase);
assert(!gates().endless.open && gates(true).endless.open);
assert.equal(cellar(false).label, 'Full Game + 0/3 bosses');
assert.equal(cellar(true).label, '0/3 bosses');
assert(STAGES.every(s => accessFor(save,false,true).board(s).open));
for (const s of STAGES.slice(0,12)) save.stages[s.id] = {stars:3};
assert(gates().ball('acorn').open && gates().host('dot').open);
assert(gates().host('nora').purchase && gates().ball('jawbreaker').purchase);
assert.equal(gates().next().id,'bh-01');
assert.equal(gates(true).next().id,'hh-01');
assert(!gates(true).host('comb').open);
save.stages['hh-01']={stars:1};
save.lastBoard='hh-01';
assert.equal(gates(true).next().id,'hh-02');
assert(gates(true).host('comb').open && !gates().host('comb').open);
assert(!gates().board(stageById(save.lastBoard)).open);
save.stages['hh-12']={stars:2};
assert.equal(cellar(true).target.id,'cr-12');
save.stages['cr-12']={stars:1};
assert(cellar(true).open && !cellar(false).open);
for(const s of STAGES) save.stages[s.id]={stars:3};
assert(gates().ball('golden').open && gates().host('nora').open);
assert(!gates().world(WORLDS[2]).open);
assert.equal(gates(true).total,126);
assert.equal(new Set(cards.map(c=>c.id)).size,12);
for(const world of WORLDS)assert.equal(cards.filter(c=>stageById(c.id).world===world.id).length,3);
const contacts={'hh-02':['honey',5],'hh-12':['bell',1],'cr-04':['warp',3],'cr-06':['vent',4],'cr-12':['cart',5]};
for(const card of cards){
  const board=stageById(card.id);
  const r=createRun(board),w=createWorld(board,1);
  takeShot(r,w,0);
  if(card.id==='bh-10'){
    const ids=w.pegs.filter(p=>p.move&&p.kind==='gold').map(p=>p.id);
    const hit=id=>applyEvents(r,w,[{type:'peg',kind:'gold',id}]);
    hit(ids[0]);assert(!card.pass(r));
    w.phase='aim';takeShot(r,w,0);hit(ids[1]);assert(!card.pass(r));
    hit(ids[2]);
  }else if(card.id==='bh-12'){
    applyEvents(r,w,[{type:'basket',value:2}]);assert(!card.pass(r));
    applyEvents(r,w,[{type:'basket',value:5}]);
  }else if(contacts[card.id]){
    const [type,n]=contacts[card.id];
    applyEvents(r,w,Array(n-1).fill({type}));
    assert(!card.pass(r));
    r.rushStarted=true;applyEvents(r,w,[{type}]);assert(!card.pass(r));
    r.rushStarted=false;applyEvents(r,w,[{type}]);
  }else if(card.id==='hh-06'||card.id==='cc-03'){
    const gold=card.id==='hh-06', n=gold?5:18;
    const hit=()=>applyEvents(r,w,[{type:'peg',kind:gold?'gold':'blue'}]);
    hit();w.phase='aim';takeShot(r,w,0);
    for(let i=1;i<n;i++)hit();
    assert(!card.pass(r));hit();
    w.phase='aim';takeShot(r,w,0);
  }else if(card.id==='cc-01'){
    applyEvents(r,w,[{type:'warp'}]);assert(!card.pass(r));applyEvents(r,w,[{type:'honey'}]);
  }else if(card.id==='cc-06'){
    r.score=10999;assert(!card.pass(r));r.score++;
  }else{
    r.log.nudges=1;assert(!card.pass(r));r.log.nudges=0;
  }
  assert(card.pass(r),card.id);
  assert(card.progress(r));
  assert(card.miss(createRun(board)));
  if(card.id!=='bh-01')assert(!card.pass(createRun(board)));
  assert(!award(save,'campaign',r));
  r.outcome='won';
  assert(!award({stages:{}},'campaign',r));
  for(const mode of ['practice','daily','endless'])assert(!award(save,mode,r));
  assert.equal(award(save,'campaign',r),card);
  assert(!award(save,'campaign',r));
}
const r=createRun(STAGES[0]);
r.savesLeft=0;r.outcome='lost';
const replies=Array.from({length:5},()=>reaction(save,'campaign',r,{}));
assert.equal(replies[0].art,'mina1');
assert.equal(replies[4].text,replies[0].text);
assert(replies.slice(1,4).every(x=>x.text!==replies[0].text));
save.settings.tips=false;
assert.equal(reaction(save,'campaign',r,{}),null);
console.log('Passed access, mixed gates, earned rewards, revocation, stamps and coaching.');
