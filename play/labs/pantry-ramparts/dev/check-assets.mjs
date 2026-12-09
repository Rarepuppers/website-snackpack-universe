import assert from 'node:assert/strict';
import {readFile,readdir,stat} from 'node:fs/promises';
import { ARCHER_BRANCHES, BATTLE_IDS, MAGE_BRANCHES, ENEMIES, HEROES, TOWERS, kingdomFor } from '../data/content.js';
import { readGLB } from '../glb.js';

const path=name=>new URL('../'+name,import.meta.url);
const json=async name=>JSON.parse(await readFile(path(name),'utf8'));
const finitePoint=point=>['x','y','z'].every(key=>Number.isFinite(point[key]));
const bossRallies=new Set(Object.entries(ENEMIES).filter(([,stats])=>stats.boss).map(([id])=>id));
const requiredModels=new Set([
  'bakery_keep','paver_plot','arrow','gate_open','gate_closed',
  ...Object.values(HEROES).map(hero=>hero.model),...Object.values(ARCHER_BRANCHES).map(tower=>tower.model),...Object.values(MAGE_BRANCHES).map(tower=>tower.model),
  ...Object.keys(ENEMIES),...Object.values(TOWERS).flatMap(tower=>[tower.model,tower.tier2.model,tower.tier3.model]),
]);
const jsonNames=await readdir(path('data/battles'));
assert.deepEqual(jsonNames.sort(),BATTLE_IDS.map(id=>id+'.json').sort(),'Bakery Hills preview allowlist');
for (const [i,id] of BATTLE_IDS.entries()) {
  const battle=await json(`data/battles/${id}.json`);
  assert.equal(battle.id,id);
  assert.equal(battle.index,i);
  assert.equal(battle.kingdom,kingdomFor(id).id);
  assert(battle.waves.length>=6 && battle.waves.length<=15);
  assert.equal(battle.plots.length,6);
  assert.equal(new Set(battle.plots.map(plot=>plot.id)).size,battle.plots.length);
  assert(battle.plots.every(plot=>Number.isFinite(plot.x) && Number.isFinite(plot.z)));
  assert(Number.isInteger(battle.startGold) && battle.startGold>=70);
  const routes=new Map(battle.paths.map(path=>[path.id,path]));
  assert.equal(routes.size,battle.paths.length);
  for (const route of routes.values()) {
    assert(route.points.length>=2 && route.points.every(finitePoint));
    assert(route.points.slice(1).every((point,j)=>point.x!==route.points[j].x||point.z!==route.points[j].z));
    const last=route.points.at(-1);
    assert.deepEqual({x:last.x,z:last.z},battle.keep,`${id} path must reach Keep`);
  }
  const gate=battle.routingGate;
  if (gate) {
    const a=routes.get(gate.groundPathA), b=routes.get(gate.groundPathB);
    assert(!a.flying && !b.flying && a.id!==b.id);
    assert([a.id,b.id].includes(gate.initial));
    assert.deepEqual(a.points.slice(0,2),b.points.slice(0,2),'Shared gate entrance and fork');
  }
  for (const [waveIndex,wave] of battle.waves.entries()) {
    assert(Number.isFinite(wave.delay)&&wave.delay>=0&&(waveIndex===0||wave.delay<=20));
    assert(wave.groups.length>0);
    for (const group of wave.groups) {
      assert(Number.isInteger(group.count) && group.count>0 && group.at>=0 && group.spacing>0);
      const enemy=ENEMIES[group.enemy],route=routes.get(group.path);
      assert(enemy && route && !!enemy.flying===!!route.flying && (!group.useGate || (gate && !enemy.flying)));
    }
  }
  requiredModels.add(battle.decor.replace('.glb',''));
}
assert.deepEqual((await readdir(path('assets/models'))).sort(),[...requiredModels].map(m=>m+'.glb').sort());
for (const name of requiredModels) {
  const file=await readFile(path(`assets/models/${name}.glb`));
  const {json,accessor}=readGLB(file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength));
  const primitives=json.meshes.flatMap(mesh=>mesh.primitives);
  const triangles=primitives.reduce((sum,primitive)=>sum+accessor(primitive.indices).data.length/3,0);
  assert(triangles>0&&triangles<60000 && file.length<=1_500_000,name);
  if (bossRallies.has(name)) {
    assert.equal(json.skins?.length??0,0,`${name} uses rigid pivots`);
    assert.deepEqual(json.animations?.map(clip=>clip.name),['Rally'],`${name} rally clip`);
    const [clip]=json.animations;
    assert(clip.channels.length>=3 && clip.channels.length<=4);
    const pivots=new Set();
    for (const {target,sampler} of clip.channels) {
      assert.equal(target.path,'rotation');
      assert(json.nodes[target.node] && !pivots.has(target.node));
      pivots.add(target.node);
      const {input,output,interpolation}=clip.samplers[sampler];
      const times=accessor(input).data, rotations=accessor(output).data;
      assert.equal(interpolation??'LINEAR','LINEAR');
      assert(times[0]===0 && times.at(-1)>.90 && times.at(-1)<1.1);
      assert.equal(rotations.length,4*times.length);
      const first=rotations.slice(0,4), last=rotations.slice(-4);
      const rest=json.nodes[target.node].rotation??[0,0,0,1];
      const alignment=pose=>Math.abs(first.reduce((dot,value,i)=>dot+value*pose[i],0));
      assert(alignment(rest)>.999 && alignment(last)>.999,`${name} has matching neutral poses`);
      assert(times.some((_,i)=>alignment(rotations.slice(4*i,4*i+4))<.995),`${name} actually moves`);
    }
  }
  if (name.endsWith('_decor')) assert(primitives.every(p=>p.attributes.COLOR_0!==undefined),'Baked decor color');
}
const audio=await readdir(path('assets/audio'));
for (const base of new Set(audio.map(filename=>filename.replace(/\.(?:ogg|m4a)$/,'')))) {
  for (const name of [base+'.ogg',base+'.m4a']) {
    assert((await stat(path(`assets/audio/${name}`))).size>100,name);
  }
}
console.log(`PASS ${BATTLE_IDS.length} battle definitions and ${requiredModels.size} bundled GLBs; audio format pairs present`);
