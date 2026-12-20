// Run with node dev/check-harbour.mjs from the lab directory.
import assert from 'node:assert/strict';
import {visits, harbourToys} from '../harbour.js';
import * as T from '../vendor/three.module.min.js';

const visit=visits(()=>.5);
assert.equal(visit(7,true),-1);
assert.equal(visit(90,false),-1);
assert.equal(visit(1,true),0);
assert.equal(visit(2,true),.5);
assert.equal(visit(30,false),-1);
assert.equal(visit(2,true),-1);
assert.equal(visit(25,true),-1);

const toys=harbourToys(), mooring=new T.Vector4();
const camera=new T.PerspectiveCamera(28,.5,1,200);
camera.position.set(2,10,13);camera.lookAt(2,0,4);camera.updateMatrixWorld();
const view={camera,viewW:390,viewH:844,insetBottom:132,insetTop:60,
  water:{material:{uniforms:{uShoal:{value:new T.Vector4()}}}}};
const children=toys.group.children;
for(let i=1;i<=12;i++){
  view.L={w:6,h:6,id:'hh-'+i};
  toys.enter(view.L);
  let crab=false;
  for(let n=0;n<300;n++){
    toys.update(n/20,view,mooring,.05,true);
    const [,bird,boat,sand,visitor]=children;
    assert(!bird.visible || !visitor.visible);
    assert(!boat.visible || !sand.visible);
    if(i===1)assert(!bird.visible && !visitor.visible);
    crab ||= visitor.visible;
  }
  assert.equal(crab,children[3].visible);
  toys.update(0,view,mooring,0,false);
  assert(!children[1].visible && !children[4].visible);
}
assert.equal(children.length,5);
console.log('Harbour timing, tutorial, pooled props and quiet states passed');
