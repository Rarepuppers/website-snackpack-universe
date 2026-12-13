import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Group, Box3 } from '../vendor/three.module.min.js';
import { kitchenScene } from '../kitchen.js';
import { vergePosition } from '../render3d.js';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeTrack } from '../track.js';
const native=process.env.SNACK_KARTS_NATIVE_CONTENT;
const extra=native ? (await import(pathToFileURL(resolve(native,'../game/picnic-pilot.mjs')))).picnicPilot : null;
for(const id of ['checkered-meadow','ant-hill-expressway','fountain-plaza','sink-spiral','stovetop-circuit']) {
  const file = 'tracks/'+id+'.json';
  const path = new URL('../data/'+file,import.meta.url);
  if (!native && !fs.existsSync(path)) continue;
  const source = fs.existsSync(path) ? path : process.env.SNACK_KARTS_NATIVE_CONTENT+'/'+file;
  const data = JSON.parse(fs.readFileSync(source));
  for(const mirror of [false,true]) for (const low of [false,true]) {
    const track = makeTrack(data,mirror);
    const group = new Group();
    kitchenScene(group,track,low,vergePosition,extra);
    assert.equal(group.children.length,0);
    track.scenic = true;
    const update=kitchenScene(group,track,low,vergePosition,extra);
    assert.equal(group.children.length,1);
    let calls=0,tris=0,bytes=0;
    group.traverse(obj=>{
      if(!obj.isMesh) return;
      assert(obj.userData.owned);
      calls++;
      for(const attr of Object.values(obj.geometry.attributes)) bytes+=attr.array.byteLength;
      tris+=obj.geometry.attributes.position.count/3;
    });
    assert(calls<=2);
    for (const tick of [-180,0,100,142,180,212,288,600]) {
      update({tick,player:{lap:Math.floor(Math.max(0,tick)/300)}},false);
      const bounds = new Box3().setFromObject(group);
      assert(Number.isFinite(bounds.max.y));
      assert(bounds.max.y>bounds.min.y);
    }
    console.log(id,mirror?'Mirror':'Normal',low?'Low':'High',calls,tris,bytes);
  }
}
