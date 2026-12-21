import assert from "node:assert/strict";
import test from "node:test";
import * as T from "../play/labs/little-jar-worlds/vendor/three.module.min.js";
import {pondActors} from "../play/labs/little-jar-worlds/pond-art.js";
import {nurseryScene} from "../play/labs/little-jar-worlds/cycles.js";

const host={id:3,t:"lily_pad",x:.1,z:.2,stage:2};
const jar={nests:{pondFrog:{hostId:host.id,host:host.t,since:1,elapsed:0,choice:0}}};
const pond={at:()=>.3,basin:(x,z)=>z>.31?0:1};
const ground={heightAt:()=>0};

test("Leaf Green stays on the clear half of a floating, rotated pad",()=>{
  const pad=new T.Group();
  pad.add(new T.Group());
  const actors=pondActors(T,new T.Scene(),()=>pad);
  for(const size of [.8,1,1.25]){
    pad.scale.setScalar(size*1.06);
    for(let k=0;k<8;k++){
      pad.rotation.y=k*Math.PI/4;
      for(let i=0;i<=180;i++){
        const t=i/60;
        pad.position.set(host.x,.3+.004*Math.sin(t*2),host.z);
        actors.draw(jar,{host,spots:{}},pond,ground,t,false,null,3,false);
        const frog=actors.subject;
        const local=pad.worldToLocal(frog.position.clone());
        assert.ok(Math.abs(local.x+.045)<1e-6 && Math.abs(local.z+.008)<.01801);
        assert.ok(Math.abs(local.y-.0175-.058*Math.max(0,Math.sin(t*3)))<1e-6);
        assert.ok(Math.abs(frog.scale.x/pad.scale.x-.69)<1e-6);
        // Check the feet against the cutout and the mature bloom on every landing.
        if(local.y<.018){
          for(const foot of frog.children.filter(c=>c.position.y===.014)){
            const point=pad.worldToLocal(foot.getWorldPosition(new T.Vector3()));
            assert.ok(Math.hypot(point.x,point.z)<.128);
            assert.ok(point.x<-.164*point.z-.009||point.x>.332*point.z);
            assert.ok(Math.hypot(point.x-.075,point.z)>.055);
          }
        }
      }
    }
  }
});

test("Tadpoles turn back at the bank without jumping onto the leaf",()=>{
  const draw=nurseryScene(T,new T.Scene());
  for(const sc of [.8,1,1.25]){
    const leaf={...host,sc};
    const habitat={of:()=>[leaf],facts:{}};
    let prior;
    for(let i=0;i<600;i++){
      draw(jar,habitat,pond,ground,(i<300?3:7)*3600000,i/60,false);
      const p=draw.young.position;
      assert.ok(pond.basin(p.x,p.z));
      assert.ok(Math.hypot(p.x-leaf.x,p.z-leaf.z)>.14*1.06*sc+.03);
      if(prior)assert.ok(p.distanceTo(prior)<.005);
      prior=p.clone();
    }
  }
});
