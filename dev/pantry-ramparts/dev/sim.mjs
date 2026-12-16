import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import { BATTLE_IDS, HONEY_CHALLENGE, RIDGE_CHALLENGE, entryKit } from '../data/content.js';
import { createBattle, HZ, replay } from '../engine.js';
import { runBot } from '../ai-bot.js';
import { groundWalk } from '../paths.js';
import { compatible, readSave, writeSave } from '../save.js';

const battles=await Promise.all(BATTLE_IDS.map(async id=>JSON.parse(await readFile(new URL(`../data/battles/${id}.json`,import.meta.url)))));
const seeds=[11,29,47];
const bridge=battles[2];
const cases=battles.flatMap(battle=>seeds.map(seed=>({battle,seed})));
const base=cases.map(({battle,seed})=>runBot(battle,createBattle,{seed}));
const routes=['mill','bridge'].flatMap(route=>seeds.map(seed=>runBot(bridge,createBattle,{seed,route})));
const results=[...base,...routes];
const summary=({game,measures})=>{
  const s=game.state;
  return {id:game.battle.id,seed:game.checkpoint().seed,route:s.route,hero:game.kit.hero,
    status:s.status,hearts:s.hearts,stars:s.stars,seconds:+(s.tick/HZ).toFixed(1),
    builds:s.log.filter(c=>c.type==='build').map(({plotId,tower})=>`${plotId}:${tower}`),
    mode:game.battle.mode??'campaign',survived:s.survived,peakEnemies:s.peakEnemies,peakProjectiles:s.peakProjectiles,leaks:measures};
};

function equalReplay(a,b) {
  const keys=['tick','wave','hearts','gold','status','stars','waves','spawns','enemies','hero','towers','projectiles','queued'];
  for (const key of keys) assert.deepEqual(a.state[key],b.state[key],key);
}

const checks={
  determinism() {
    for (const {game} of results) {
      const checkpoint=game.checkpoint();
      assert(compatible(checkpoint));
      equalReplay(game,replay(game.battle,checkpoint));
      const forcedRoute=game.battle.routingGate?game.state.route:undefined;
      const matched=runBot(game.battle,createBattle,{seed:checkpoint.seed,route:forcedRoute,hero:game.kit.hero});
      const repeat=runBot(game.battle,createBattle,{seed:checkpoint.seed,route:forcedRoute,hero:game.kit.hero});
      equalReplay(matched.game,repeat.game);
      const half=Math.floor(checkpoint.tick/2);
      const resumed=replay(game.battle,{...checkpoint,tick:half,commands:checkpoint.commands.filter(c=>c.tick<=half)});
      const commands=checkpoint.commands.filter(c=>c.tick>half);
      let cursor=0;
      while (resumed.state.tick<checkpoint.tick) {
        resumed.step();
        while (commands[cursor]?.tick===resumed.state.tick) assert(resumed.order(commands[cursor++]));
        resumed.drainEvents();
      }
      equalReplay(game,resumed);
    }
    assert(!compatible({...base[0].game.checkpoint(),revision:'future'}));
    const storage={setItem(_key,value){this.value=value},getItem(){return this.value}};
    assert(writeSave({stars:{flourmill:3},battle:{id:'flourmill',revision:'old'}},storage));
    assert.equal(readSave(storage).stars.flourmill,3);
    assert(!compatible(readSave(storage).battle));
    storage.value='{corrupt';
    assert.deepEqual(readSave(storage).stars,{});
  },
  winnable() {
    for (const result of base) assert.equal(result.game.state.status,'won',JSON.stringify(summary(result)));
  },
  stars() {
    cases.forEach(({battle,seed},i)=>{
      const options=[base[i],...[1,2].map(variant=>runBot(battle,createBattle,{seed,variant,strategy:'best'}))];
      assert(options.some(({game})=>game.state.stars===3),options.map(summary).map(JSON.stringify).join('\n'));
    });
    const ferry=battles.find(battle=>battle.id===HONEY_CHALLENGE);
    const drawbridge=battles.find(battle=>battle.id===RIDGE_CHALLENGE);
    for (const battle of [bridge,ferry,drawbridge]) for (const mode of ['heroic','iron']) for (const seed of seeds) {
      const routes=battle.routingGate?[battle.routingGate.groundPathA,battle.routingGate.groundPathB]:[undefined];
      const candidates=[0,1,2].flatMap(variant=>routes.map(route=>
        runBot(battle,createBattle,{seed,mode,route,variant,strategy:'best'})));
      assert(candidates.some(({game})=>game.state.status==='won'),candidates.map(summary).map(JSON.stringify).join('\n'));
    }
  },
  'no-idle'() {
    for (const battle of battles.slice(2)) for (const seed of seeds) {
      const result=runBot(battle,createBattle,{seed,idle:3});
      assert.equal(result.game.state.status,'lost',JSON.stringify(summary(result)));
    }
  },
  curve() {
    seeds.forEach((seed,index)=>{
      const margins=battles.map((_,i)=>base[i*seeds.length+index].game.state.hearts);
      for (let i=1;i<margins.length;i++) {
        if (battles[i].kingdom!==battles[i-1].kingdom || ['rat-king','gullbeak-road','baron-hold'].includes(battles[i].id)) continue;
        assert(Math.abs(margins[i]-margins[i-1])<=4,`${seed}: ${margins}`);
      }
    });
  },
  length() {
    for (const result of base) {
      const {game}=result;
      const seconds=game.state.tick/HZ;
      const [min,max]=game.battle.index?[240,480]:[120,240];
      assert(seconds>=min && seconds<=max,JSON.stringify(summary(result)));
      assert(game.battle.waves.slice(1).every(wave=>wave.delay<=20));
    }
  },
  perf() {
    for (const result of results) {
      const s=result.game.state;
      assert(s.peakEnemies<120 && s.peakProjectiles<200,JSON.stringify(summary(result)));
    }
  },
  variety() {
    const eligible=battles.filter(battle=>entryKit(battle).towers.length>=3);
    for (const family of new Set(eligible.flatMap(battle=>entryKit(battle).towers))) {
      const won=eligible.filter(battle=>seeds.some(seed=>
        runBot(battle,createBattle,{seed,family,strategy:'specialist'}).game.state.stars===3));
      assert(won.length<=eligible.length*.2,`${family} with Barracks mastered ${won.map(battle=>battle.name).join(', ')}`);
    }
  },
  endless() {
    for (const seed of seeds) {
      const balanced=runBot(bridge,createBattle,{seed,mode:'endless',stopWave:50});
      assert(balanced.game.state.survived>=20 && balanced.game.state.survived<50,JSON.stringify(summary(balanced)));
      const best=[0,1,2].flatMap(variant=>['mill','bridge'].map(route=>
        runBot(bridge,createBattle,{seed,mode:'endless',route,variant,strategy:'best',stopWave:50})));
      assert(best.some(({game})=>game.state.survived>=50),best.map(summary).map(JSON.stringify).join('\n'));
    }
  },
  routing() {
    const game=createBattle(bridge,11);
    const groundCrossing=groundWalk(game.paths,{x:0,z:-1.65},{x:0,z:.89});
    assert(groundCrossing.some(point=>point.x < -2.8 || point.x > 2.5),'Hero switches banks at an authored junction');
    assert(game.order({type:'route',route:'bridge'}));
    assert(game.preview().every(group=>group.route==='bridge'));
    assert(game.order({type:'wave'}));
    assert(game.state.queued.length && !game.state.enemies.length);
    assert(!game.order({type:'route',route:'mill'}));
    game.step();
    assert(game.state.enemies.length);
    assert(!game.order({type:'route',route:'mill'}));
    const reverse=createBattle(bridge,11);
    assert(reverse.order({type:'wave'}));
    assert(!reverse.order({type:'route',route:'bridge'}));
    for (const seed of seeds) {
      const pair=routes.filter(result=>result.game.checkpoint().seed===seed);
      const a=pair[0].game,b=pair[1].game;
      assert(a.state.status==='won' && b.state.status==='won',pair.map(summary).map(JSON.stringify).join('\n'));
      assert.notEqual(a.state.log.find(c=>c.type==='build')?.plotId,b.state.log.find(c=>c.type==='build')?.plotId);
      const flying=({state})=>state.spawns.filter(spawn=>spawn.type==='wasp_rider').map(({wave,route})=>({wave,route}));
      assert(flying(a).length>0);
      assert.deepEqual(flying(a),flying(b));
      for (const run of [a,b]) {
        assert(run.state.spawns.every(spawn=>spawn.route===(spawn.type==='wasp_rider'?'air':run.state.route)));
        equalReplay(run,replay(bridge,run.checkpoint()));
      }
    }
  },
};
const mode=process.argv[2]??'all';
if (mode!=='all' && !Object.hasOwn(checks,mode)) {
  throw new Error(`Unknown check ${mode}`);
} else {
  for (const [name,run] of Object.entries(checks)) {
    if (mode!=='all' && name!==mode) continue;
    try {
      run();
      console.log(`PASS ${name}`);
    } catch (error) {
      console.error(`FAIL ${name}: ${error.message}`);
      process.exitCode=1;
    }
  }
  if (mode==='all') {
    for (const result of results) console.log(JSON.stringify(summary(result)));
  }
}
