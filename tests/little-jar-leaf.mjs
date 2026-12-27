import assert from "node:assert/strict";
import test from "node:test";
import {leafWalk,pieces,clue} from "../play/labs/little-jar-worlds/leaf-walk.js";
import {visitorIncluded} from "../play/labs/little-jar-worlds/access.js";
import {catalogue,worlds} from "../play/labs/little-jar-worlds/chapters.js";
import {patches} from "../play/labs/little-jar-worlds/neighbours.js";
import {habitatFor,tidy} from "../play/labs/little-jar-worlds/pond-life.js";
import {Ground,configureFloor} from "../play/labs/little-jar-worlds/ground.js";
import {Pond} from "../play/labs/little-jar-worlds/pond.js";
import {animal} from "../play/labs/little-jar-worlds/wildlife.js";
import {poseInch} from "../play/labs/little-jar-worlds/leaf-art.js";
import {Group} from "../play/labs/little-jar-worlds/vendor/three.module.min.js";

test("Visitors and decorations are free after Fern, including a restored shelf",()=>{
 const earned=[{worldId:"woodland",stamps:worlds[0].cards.map(c=>c.id)}];
 assert(visitorIncluded("inchworm",false));
 for(const id of pieces){
   assert(!catalogue(0,[]).includes(id));
   for(const slot of [0,1])assert(catalogue(slot,earned).includes(id));
   assert(catalogue(1,[],true).includes(id));
   assert(!catalogue(2,earned).includes(id));
 }
});

test("Only the matching dry pair remembers rain. Dusk requires a lit pod.",()=>{
 const j={},a={id:1,x:-.5,z:0},b={id:2,x:0,z:0},c={id:3,x:.35,z:0},lamp={id:4,x:0,z:.22,on:true};
 const h={of:t=>({curlslide:[a,b],thimble:[c],podlamp:[lamp]})[t],facts:{rain:1}};
 const g={topMaterialAt:()=>"moss"},p={at:()=>0};
 const look=(id)=>leafWalk(j,h,g,p,id);
 assert.equal(look().leaf,b);
 assert.deepEqual(j.dew,[2,3]);
 h.facts={morning:1};
 assert.equal(look(a.id).pose,"loop");
 assert.equal(look().pose,"drop");
 c.x=.351;look();assert(!j.dew);
 c.x=.35;assert.equal(look().pose,"loop");
 h.facts={dusk:1};assert.equal(look().pose,"curl");
 lamp.on=false;assert(!look().pose);
 h.facts={rain:1};look();assert(j.dew);
 p.at=()=>1;assert.equal(clue(look(),true)[1],"curlslide");assert(!j.dew);
 p.at=()=>0;g.topMaterialAt=()=>"soil";assert.equal(look().leaf,undefined);
});

test("Art follows the rotating slide and holds still with reduced motion",()=>{
 const worm=animal("inchworm"),slide=new Group();
 slide.position.set(.13,.21,-.34);
 for(const scale of [.8,1,1.25])for(const pose of ["loop","drop","curl"]){
   slide.rotation.y+=.785;slide.scale.setScalar(scale);
   let prev;
   for(const t of [0,.75,1.5,3,4,5,6]){
     poseInch(worm,slide,pose,t,true);
     assert(worm.position.equals(slide.position));
     assert(Math.abs(worm.scale.x-scale)<1e-6);
     assert(worm.quaternion.angleTo(slide.quaternion)<1e-6);
     const next=worm.userData.links.map(l=>l.position.toArray());
     if(prev)assert.deepEqual(next,prev);
     prev=next;
     poseInch(worm,slide,pose,t,false);
     assert(worm.userData.links.every(l=>l.position.toArray().every(Number.isFinite)));
   }
 }
});

test("Real divided ponds pay the flake once regardless of grid order",()=>{
 for(const wide of [false,true]){
   configureFloor(wide);
   const g=new Ground(),p=new Pond(g);
   for(let i=0;i<g.cols.length;i++)if(g.inside[i]&&i%p.n===p.n/2)g.add(i,"clay",.17);
   for(const x of [-.45,.45]){g.add(g.cell(x,0),"mud",.012);p.fill(x,0);}
   assert.notEqual(p.basin(-.45,0),p.basin(.45,0));
   const h={facts:{},of:()=>[]};
   for(const x of [.45,-.45]){
     const flake={x,z:0,age:0,work:0};
     const j={cleanup:{last:0,seen:0,news:0,flake}};
     const e=patches(g,p,h,flake);
     assert.equal(p.basin(e.shrimp.x,e.shrimp.z),p.basin(x,0));
     tidy(j,e,p,0);tidy(j,e,p,599999);assert.equal(j.cleanup.seen,0);
     tidy(j,e,p,600000);assert.equal(j.cleanup.seen,1);
     j.cleanup.news=0;tidy(j,e,p,86400000);assert.equal(j.cleanup.news,0);
   }
   g.add(g.cell(.45,0),"soil",.005);p.refresh();
   const flake={x:.45,z:0,age:0,work:0},j={cleanup:{last:0,seen:0,news:0,flake}};
   const e=patches(g,p,h,flake);
   tidy(j,e,p,0);tidy(j,e,p,600000);assert.equal(j.cleanup.seen,0);
   p.fill(.45,0,true);tidy(j,e,p,600001);assert(!j.cleanup.flake);
 }
 configureFloor(false);
});

test("Nearby damp litter wins over a distant pile, with a strict .65 radius",()=>{
 const p={at:()=>0,bank:()=>false,cells:[]};
 const near={x:.649,z:0},far={x:1,z:0};
 const h={facts:{rain:1},of:t=>t==="litter"?[far,near]:[]};
 const e=habitatFor({},h,p,false,{spring:{x:0,z:0}});
 assert.equal(e.litter,near);
 const j={};tidy(j,e,p,0);assert(j.cleanup.jumpers);
 near.x=.65;tidy(j,e,p,1);assert(!j.cleanup.jumpers);
});
