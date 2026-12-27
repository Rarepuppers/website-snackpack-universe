import {guests as postGuests} from "./seed-post.js";
import {spot} from "./rain.js";
import {visitorIncluded} from "./access.js";
import {wildModel,newcomers} from "./fauna.js";
import {companion} from "./companions.js";
import {focus as destinations} from "./habitats.js";
import * as THREE from "./vendor/three.module.min.js";
import { residentModel } from "./sculpt.js";
import { buildProp } from "./props.js";
import { mergeGeometries } from "./vendor/utils/BufferGeometryUtils.js";
import { guests as visitors } from "./chapters.js";
import { eligible } from "./woodland.js";

const sphere = new THREE.SphereGeometry(1, 12, 8);
function bead(parent, color, x, y, z, w, h, d, glow = false) {
  const material = glow ? new THREE.MeshBasicMaterial({color}) :
    new THREE.MeshStandardMaterial({color, roughness: .6, emissive: color, emissiveIntensity: .22});
  const mesh = new THREE.Mesh(sphere, material);
  mesh.position.set(x,y,z);
  mesh.scale.set(w,h,d);
  parent.add(mesh);
  return mesh;
}

function insect(id) {
  if (id === "snail") return buildProp("snail");
  const group = new THREE.Group();
  const beetle = id === "ladybird", fire = id === "firefly";
  bead(group, "#362235", 0,.03,.05,.038,.034,.036);
  bead(group, fire ? "#fff45b" : "#51363c",0,.027,-.018,.047,.034,.07,fire);
  group.userData.wings = [];
  for (const side of [-1,1]) {
    bead(group,"#fff9df",side*.016,.04,.081,.008,.009,.006,true);
    if(!fire){
      bead(group,"#201726",side*.016,.041,.086,.0065,.008,.004);
      bead(group,"#ffffff",side*.016-.002,.044,.089,.0026,.0026,.0018);
      bead(group,"#392434",side*.024,.063,.077,.0025,.026,.0025).rotation.z=-side*.48;
      bead(group,beetle?"#392434":"#f9c574",side*.036,.086,.077,.005,.006,.005);
    }
    if (beetle) {
      bead(group,"#f03327",side*.029,.044,-.016,.0285,.036,.06);
      bead(group,"#ffad81",side*.023,.073,.014,.007,.003,.008);
      for(const z of [-.044,-.009]){
        const u=(z+.016)/.06;
        const y=.044+.036*Math.sqrt(1-u*u);
        bead(group,"#241725",side*.029,y-.002,z,.01,.004,.01).rotation.x=Math.atan(.6*u);
      }
      for(const z of [-.04,-.008,.022])
        bead(group,"#392434",side*.044,.018,z,.016,.004,.004).rotation.z=-side*.58;
    } else {
      const wing = new THREE.Group();
      group.add(wing);
      wing.position.y = .044;
      group.userData.wings.push(wing);
      bead(wing,fire?"#b3dcb3":"#ffe0a1",side*.049,0,.008,.055,.011,.039).rotation.y = side*-.44;
      bead(wing,fire?"#fff89d":"#b67971",side*.044,0,-.034,.034,.01,.029);
      if(!fire){
        for(let i=0;i<3;i++)bead(wing,i===1?"#b36d68":"#e99874",side*(.088-i*.006),0,.02-i*.022,.019,.008,.016);
        bead(wing,"#f6bc68",side*.071,.008,.014,.017,.004,.018);
      }
      bead(wing,"#743445",side*.071,.009,.014,.011,.004,.012);
    }
  }
  if(!fire)mergeParts(group);
  return group;
}

// Residents have separate joint groups for fanning wings and head movement.
// Bake the fixed parts into one geometry per joint to keep visits inexpensive.
function mergeParts(group) {
  const parts = [];
  for (const o of [...group.children]) {
    if (o.isGroup) { mergeParts(o); continue; }
    o.updateMatrix();
    const geo = o.geometry.clone().applyMatrix4(o.matrix);
    const rgb = new Float32Array(geo.attributes.position.count*3);
    for (let i=0;i<rgb.length;i+=3) o.material.color.toArray(rgb,i);
    geo.setAttribute("color",new THREE.BufferAttribute(rgb,3));
    parts.push(geo); group.remove(o);
  }
  if (parts.length) group.add(new THREE.Mesh(mergeGeometries(parts),
    new THREE.MeshStandardMaterial({vertexColors:true,roughness:.74,emissive:"#2a2118"})));
}
import {inchModel,poseInch} from "./leaf-art.js";
export function animal(id) {
  if(id==="inchworm")return inchModel(bead,mergeParts);
  const species=newcomers.find(v=>v.id===id)||postGuests.find(v=>v.id===id);
  if(species)return wildModel(species,bead);
  const residentMesh=companion(id)||residentModel(id.toLowerCase());
  if(residentMesh)return residentMesh;
  if (["snail","ladybird","moth","firefly"].includes(id)) return insect(id);
  const g = new THREE.Group(), head = new THREE.Group();
  const ink="#291e2a", beige="#f7d79e", amber="#eda334", pink="#fa9587";
  const round = (x,y,z,w,h,d,c,r=0)=>{const o=bead(g,c,x,y,z,w,h,d);o.rotation.z=r;return o;};
  const mammal=["Pip","Crumbs","mouse","hedgehog","snow"].includes(id);
  const bird=id==="robin", mouse=["mouse","Crumbs"].includes(id);
  const resident=["Pip","Crumbs","Luna"].includes(id);
  let coat=mouse?"#b88976":id==="snow"?"#fff7ef":bird?"#825448":"#72442f";
  const wings = g.userData.wings = [];
  if (mammal || bird) {
    round(0,.066,-.02,.083,.073,.105,coat);
    if (mouse) {
      for (let i=0;i<9;i++) round(-.069*Math.sin(i*.26),.014,-.104-i*.013,.009,.009,.014,pink);
    } else if (bird) {
      round(0,.06,.054,.059,.064,.045,"#ff712d");
      for (const s of [-1,1]) round(s*.066,.067,-.044,.026,.055,.083,"#634945");
    } else {
      for (let i=0;i<18;i++){
        const a=i*2.4, y=.03+i*.0056, d=Math.sqrt(1-((y-.066)/.078)**2);
        round(.075*d*Math.cos(a),y,-.03+.096*d*Math.sin(a),.024,.036,.025,
          id==="snow"?"#ede4d8":i%2?"#9f6945":"#694336",-.53*Math.cos(a));
      }
    }
    for(const s of [-1,1]) round(.041*s,.012,.031,.025,.016,.033,bird?amber:beige);
  } else if(id==="caterpillar") {
    for(let i=0;i<6;i++) round(0,.033+.014*Math.sin(i),.046-i*.036,.038,.035,.039,i%2?"#83a82b":"#b6d43c");
  } else {
    const fly=id==="dragonfly", bee=id==="bee";
    round(0,.057,fly?-.057:-.015,.035,.036,fly?.142:.086,bee?amber:fly?"#50aabb":ink);
    if (bee) for (const z of [-.048,-.01,.027]) round(0,.057,z,.037,.037,.012,ink);
    for(const s of [-1,1]){
      if (id==="gold"||id==="beetle") {
        round(.032*s,.064,-.016,.032,.046,.073,id==="gold"?"#ffbd21":"#31806d");
        if (id==="gold") for(const z of [.005,-.034]) round(.032*s,.108,z,.009,.006,.01,ink);
        continue;
      }
      const wing = new THREE.Group(); wing.position.y=.066;wing.position.z=-.01;
      wings.push(wing);g.add(wing);
      const silk=["Luna","silk"].includes(id);
      const c=silk?"#a4e8b1":id==="blue"?"#48aeff":fly||bee?"#d0f2f5":"#ff9044";
      for(const j of [-1,1]) {
        const w=(fly?.112:bee?.05:.079)*(j===1?1:.83);
        bead(wing,c,s*w,.003,j*.04,w,.013,fly?.021:bee?.029:.053).rotation.y=-j*s*.25;
        if(!fly&&!bee) bead(wing,silk?"#904e72":"#3a2553",s*w*1.46,.015,j*.042,.018,.006,.017);
      }
      if(silk) bead(wing,c,s*.083,0,-.115,.012,.009,.078);
    }
  }
  g.add(head); g.userData.head=head;
  const face=(x,y,z,w,h,d,c)=>bead(head,c,x,y,z,w,h,d);
  const size=resident?.067:mammal?.051:bird?.045:.029;
  head.position.set(0,bird?.129:mammal?.09:.065,.069);
  face(0,0,0,size,size*.91,size,bird?coat:mouse?"#d4a888":mammal?beige:id==="caterpillar"?"#b0cd48":ink);
  if (mammal||bird) {
    face(0,-.012,size*.84,size*.47,size*.32,size*.49,bird?amber:beige);
    if(!bird) face(0,-.008,size*1.31,.012,.009,.01,mouse?pink:ink);
  }
  for(const s of [-1,1]){
    if(mammal) {
      const r=mouse?size*.53:size*.27;
      face(s*size*.73,size*.61,0,r,r,.019,coat);
      face(s*size*.73,size*.61,.012,r*.72,r*.72,.011,pink);
    }
    if(!bird&&!mammal) face(s*.019,.041,.002,.005,.029,.005,ink).rotation.z=-s*.31;
    face(s*size*.48,.005,size*.84,.011,.013,.01,ink);
    face(s*size*.48+.002,.009,size*.84+.009,.004,.004,.003,"#ffffff");
  }
  mergeParts(g);
  return g;
}

export class Wildlife {
  constructor(stage, ground, pond) {
    Object.assign(this,{stage,ground,pond});
    this.fern = buildProp("frog");
    this.fern.children[0].material = this.fern.children[0].material.clone();
    this.fern.children[0].material.emissive.set("#121509");
    // Compress only the eye surfaces on Fern's own mesh. Keep the reusable
    // catalogue model and all placed ornaments untouched.
    const face=this.fern.children[0];
    face.geometry=face.geometry.clone();
    const {position,color}=face.geometry.attributes,closed=position.clone();
    for(let i=0;i<position.count;i++){
      const y=position.getY(i);
      if(y>.128 && position.getZ(i)>.018 && Math.abs(position.getX(i))>.012 &&
          (color.getX(i)>.75||color.getY(i)<.08))closed.setY(i,.16+.045*(y-.16));
    }
    face.geometry.morphAttributes.position=[closed];
    face.updateMorphTargets();
    // Ease lids to a curve. Preserve the eye glints and warm cheek colour.
    for(let i=0;i<position.count;i++){
      const x=Math.abs(position.getX(i)), y=position.getY(i);
      if(closed.getY(i)!==y)closed.setY(i,.158+.006*Math.cos((x-.05)*43)+(y-.16)*.03);
      if(y<.125&&y>.097&&color.getX(i)>.7&&color.getY(i)<.5)color.setXYZ(i,1,.22,.13);
    }
    this.models = Object.fromEntries(visitors.map(v => [v.id,animal(v.id)]));
    const head=this.models.snail.children[0];
    const base=head.geometry.attributes.position, tuck=base.clone();
    for(let i=0;i<base.count;i++){
      if(base.getZ(i)>.05&&base.getY(i)>.076)tuck.setY(i,.076+(base.getY(i)-.076)*.22);
    }
    head.geometry.morphAttributes.position=[tuck];head.updateMorphTargets();
    this.friends = {Fern:this.fern, Pip:animal("Pip"), Crumbs:animal("Crumbs"), Luna:animal("Luna"),Ripple:animal("Ripple"),Pico:animal("Pico"),Saffron:animal("Saffron")};
    for (const o of [...Object.values(this.friends),...Object.values(this.models)]) {
      o.traverse(part=>{
        if(part.isMesh && !part.userData.blob && !part.material.transparent){
          part.castShadow=true;
          part.receiveShadow=true;
        }
      });
      o.visible = false;
      stage.scene.add(o);
    }
    this.reset();
  }
  reset() {
    this.hide();
    this.friend = this.fern;
    for (const friend of Object.values(this.friends)) friend.visible = false;
    this.action = -1;
    this.elapsed = 0;
    this.hop = 0;
    this.last = null;
    this.wait = 4;
    this.pin = null;
  }
  hide() {
    if(this.companion)this.models[this.companion.id].visible=false;
    this.companion=null;
    if (this.guest) this.guest.visible = false;
    this.guest = this.current = null;
  }
  celebrate(index) {
    this.action = index;
    this.elapsed = 0;
    this.hop = 1;
  }
  point(x,z) {
    const k = Math.max(1, Math.hypot(x,z)/(this.pond.dx*this.pond.n/2-.12));
    x /= k; z /= k;
    return new THREE.Vector3(x, this.pond.at(x,z) || this.ground.heightAt(x,z), z);
  }
  resident(dt, scene, active, name) {
    const friend = this.friends[name] || this.fern;
    if (friend !== this.friend) this.friend.visible=false;
    this.friend = friend;
    if (!active) { friend.visible=false; return; }
    if (name !== "Fern") {
      const t=this.stage.time, i=this.action, fly=name==="Luna"||name==="Pico", reading=name==="Pip";
      const sets=destinations[name]??(reading?["armchair","table","shelf","ivy","player","armchair"]:
        fly?["moonflower","perch","paper","bridge","chime","geode"]:
        ["counter","oven","rack","stand","coffee","board"]);
      const focus=scene.of(sets[i>=0?i:Math.floor(t/6)%6])[0] || scene.of(sets[0])[0];
      const target=focus?this.lampPosition(focus):this.point(0,.28);
      if(fly) {
        target.x+=.17*Math.sin(t*1.4);
        target.z+=.17*Math.cos(t*1.4);
        target.y+=focus?.p==="jar"?-.51:.37+.08*Math.sin(t*2);
      } else if (focus?.t==="armchair") {
        target.y+=.213*focus.sc;target.z+=.049;
      } else {
        const spot=this.point(target.x+.11,target.z+.297);
        target.copy(spot);
      }
      if(!friend.visible) friend.position.copy(target).y+=.43;
      friend.visible=true;
      this.elapsed+=dt;
      if(this.elapsed>4) this.action=-1;
      this.hop=Math.max(0,this.hop-dt*1.7);
      const asleep=reading && (i===5 || (i<0 && !scene.facts.music && Math.sin(t*.52)<-.5));
      const beat=reading?scene.facts.music:!fly && i>=0;
      target.y+=.149*Math.sin(this.hop*Math.PI)+(beat?.034*Math.abs(Math.sin(t*7)):0);
      friend.position.lerp(target,1-Math.exp(-dt*6));
      friend.rotation.set(fly?.54:0,this.stage.orbit.az+(name==="Crumbs"&&i===5?Math.min(6.283,this.elapsed*6):.22*Math.sin(t)),asleep?.43:.05*Math.cos(t*3));
      friend.scale.set(1.31,(asleep?.95:1.3)+.038*Math.sin(t*3),1.31);
      friend.userData.head.rotation.x=name==="Crumbs" && this.cafe && i===3 ? -.45 : asleep?.65:.15*Math.sin(t*3);
      if(i!==3)this.cafe=false;
      friend.userData.wings.forEach((w,j)=>w.rotation.z=(j?1:-1)*(fly?.64+.55*Math.cos(t*9):.09+.14*Math.cos(t*4)));
      return;
    }
    const frog = this.fern;
    if (!active) { frog.visible = false; return; }
    const t = this.stage.time, a = this.action;
    this.elapsed += dt;
    const e = this.elapsed;
    const {of, floating, crossing, picnic, bank} = scene;
    const log = of("log")[0], leaf = of("fern")[0];
    let target = leaf ? this.point(leaf.x+.13, leaf.z+.12) : this.point(0,.32);
    let bounce = 0, roll = 0;
    if (log && a !== 0) {
      target = this.point(log.x,log.z);
      target.y = this.ground.heightAt(log.x,log.z) + .14*log.sc;
    }
    if (a === 1 && crossing.length >= 2) {
      const stone = crossing[Math.min(1, Math.floor(e/.68))];
      target = this.point(stone.x,stone.z);
      target.y += .035;
      bounce = Math.sin(Math.PI*((e%.68)/.68))*.18;
    } else if (a === 2 && of("flowers").length) {
      const flowers = of("flowers")[0];
      target = this.point(flowers.x+.12, flowers.z+.12);
      roll = Math.sin(e*6)*.17;
    } else if (picnic && (a === 3 || (scene.facts.rain && a < 0))) {
      const stump = of("stump").find(s => s.id === picnic.p);
      target = this.point(stump.x,stump.z+.16);
      bounce = Math.abs(Math.sin(t*10))*.035;
      roll = Math.sin(t*10)*.15;
    } else if (bank && (a === 5 || (scene.facts.dusk && a < 0))) {
      target = this.point(bank.x+.13,bank.z+.08);
      bounce = Math.abs(Math.sin(t*4))*.045;
    } else if (floating && (a === 4 || a < 0)) {
      const swim = a === 4 || t%16 < 6;
      const angle = a === 4 ? e*1.6 : t;
      const x = floating.x + Math.cos(angle)*.17, z = floating.z + Math.sin(angle)*.17;
      if (swim && this.pond.at(x,z)) {
        target = this.point(x,z);
        target.y -= .042;
        if (Math.floor(t*3) !== Math.floor((t-dt)*3)) this.pond.ripple(x,z);
      } else {
        target = this.point(floating.x-.04,floating.z);
        target.y += .023;
        if (a === 4) roll = Math.sin(t*22)*.12;
      }
    }
    if(a<0&&scene.facts.rain&&log&&!picnic&&!floating){
      const peek=this.stage.reduced?1:THREE.MathUtils.smoothstep(Math.sin(t*1.23),-.4,.45);
      target=this.point(log.x,log.z-.08+.19*peek);
      target.y+=.115*peek;roll=.16*peek;
    }
    if (!frog.visible) frog.position.copy(target).add(new THREE.Vector3(0,.38,0));
    frog.visible = true;
    frog.children[0].morphTargetInfluences[0]=this.stage.reduced?0:Math.max(0,1-Math.abs(t%5.6-4.3)/.11);
    frog.position.lerp(target,1-Math.exp(-dt*8));
    frog.rotation.set(0,this.stage.orbit.az + .16*Math.sin(t*1.6),roll);
    frog.scale.set(1.08,1.08+(this.stage.reduced?0:.031*Math.max(0,Math.sin(t*2))),1.08);
    this.hop = Math.max(0,this.hop-dt*1.6);
    frog.children[0].position.y = bounce + Math.sin(this.hop*Math.PI)*.18;
    if (e > (a === 1 ? 1.36 : 4)) this.action = -1;
  }
  update(dt, scene, journal, paused, announce) {
    if (paused) return;
    const possible = visitors.filter(v => (v.id!=="inchworm"||this.pin===v.id||this.current===v)&&visitorIncluded(v.id,this.full) && (!v.base || journal[v.base]) && eligible(v,scene.facts));
    if (this.pin && possible.some(v => v.id === this.pin)) {
      if (this.guest) this.hide();
      this.wait = Math.min(this.wait,1);
    }
    if (this.guest && (!possible.includes(this.current) || (this.stay -= dt) <= 0)) {
      const departed = this.stay <= 0;
      this.hide();
      this.wait = departed ? 24 : 4;
    }
    if (!this.guest) {
      if (!possible.length) { this.wait = 4; return; }
      if ((this.wait -= dt) > 0) return;
      const next = possible.find(v => v.id === this.pin) ||
        possible.find(v => !journal[v.id] && v.id !== this.last) ||
        possible.find(v => v.id !== this.last) || possible[0];
      this.current = next;
      this.guest = this.models[next.id];
      this.guest.visible = true;
      this.last = next.id;
      if (next.id === this.pin) this.pin = null;
      this.stay = 75;
      announce(next.id);
    }
    this.place(this.current,scene,this.stage.time);
    const other=this.current.id==="inchworm"?null:possible.find(v=>v!==this.current && v.anchor!==this.current.anchor &&
      !v.base && v.id!==this.current.base && v.anchor) ||
      possible.find(v=>v!==this.current && !v.base && !v.anchor && v.id!==this.current.base);
    if(this.companion && this.companion!==other)this.models[this.companion.id].visible=false;
    this.companion=other;
    if(other){
      const g=this.models[other.id];
      g.visible=true;
      this.place(other,scene,this.stage.time+2);
      const gap=g.position.distanceTo(this.guest.position);
      if(gap<.23){
        if(g.userData.wings?.length)g.position.y+=.22;
        else if(this.guest.userData.wings?.length)this.guest.position.y+=.22;
        else g.position.x+=g.position.x>0?-.13:.13;
      }
      if(gap<.6 && (this.stage.reduced||this.stage.time%6<2)){
        const delta=this.guest.position.clone().sub(g.position);
        const angle=Math.atan2(delta.x,delta.z);
        if(other.id!=="snail")g.rotation.y=angle;
        if(this.current.id!=="snail")this.guest.rotation.y=angle+Math.PI;
      }
    }
  }
  swap(){
    if(!this.companion)return;
    [this.current,this.companion]=[this.companion,this.current];
    this.guest=this.models[this.current.id];
  }
  place(visitor,scene,t){
    const id=visitor.id,g=this.models[id];
    const {of, lantern} = scene;
    let pos;
    if(id==="inchworm"){
      poseInch(g,scene.walk.obj,scene.walk.pose,t-scene.walk.start,this.stage.reduced);
      return;
    }
    if (visitor.anchor) {
      const key=visitor.anchor;
      const rec=scene.anchors[key] || of(key)[0];
      if (!rec) { g.visible=false; return; }
      pos=this.lampPosition(rec);
      const flying=g.userData.wings.length>0;
      if(visitor.needs.pond && visitor.kind && !flying){
        const pool=this.pond.cells;
        const p=pool[Math.floor(pool.length*.5)];
        if(!p){g.visible=false;return}
        const speed=visitor.kind==="fish"?2.4:.87;
        const x=p.x+.18*Math.sin(t*speed),z=p.z+.13*Math.cos(t*speed);
        pos=this.pond.at(x,z)?this.point(x,z):this.point(p.x,p.z);
        if(visitor.kind==="frog")pos.y+=.086*Math.max(0,Math.sin(t*2));
        if(visitor.kind==="fish")pos.y-=.023;
      }else if(["bee","butterfly","blue"].includes(id)&&scene.anchors.bloom){
        const stop=this.lampPosition(scene.anchors.bloom);
        const visit=this.stage.reduced?1:THREE.MathUtils.smoothstep(Math.sin(t*1.3),-.65,.62);
        pos.lerp(stop,visit);
        pos.y+=.36-.18*visit+.09*Math.sin(Math.PI*visit);
      } else if(id==="robin" && rec.t==="birdhouse"){
        const flight=this.stage.reduced?0:Math.max(0,Math.sin(t*1.2));
        pos.y+=.37+flight*.21;pos.z+=flight*.13;
      } else if(flying) {
        pos.x+=.138*Math.sin(t*1.5);pos.z+=.107*Math.cos(t*1.5);
        pos.y+=.32+.055*Math.sin(t*4);
      } else if(id==="robin" || id==="gold") pos.y+=id==="robin"?.297:.162;
      else pos=this.point(pos.x+.08*Math.sin(t),pos.z+.16);
    } else if (id === "ladybird") {
      const flower = of("flowers")[0];
      pos = this.lampPosition(flower); pos.x+=.065*Math.sin(t);pos.z+=.04;
      pos.y += .18+.02*Math.sin(3*t);
    } else if (id === "moth") {
      const lamp = lantern;
      pos = lamp.p === "jar" ? this.lampPosition(lamp) : this.point(lamp.x,lamp.z);
      pos.x += .16*Math.sin(t*2);
      pos.z += .14*Math.cos(t*2);
      pos.y += (lamp.p === "jar" ? -.34 : .31) + .052*Math.sin(t*4);
    } else if (id === "snail") {
      const path=scene.snailPath;
      pos=path?spot(path,.45+.38*Math.sin(t*.43),this.ground):this.point(0,0);
      g.children[0].morphTargetInfluences[0]=this.stage.reduced?0:Math.max(0,1-Math.abs(t%7-5)/.48);
    } else {
      const pad=scene.firePad;
      const p=pad?{x:pad.x,y:this.pond.at(pad.x,pad.z),z:pad.z}:this.pond.cells[Math.floor(this.pond.cells.length/2)];
      pos = new THREE.Vector3(p.x+.11*Math.sin(2*t),p.y+.18+.06*Math.sin(3*t),p.z+.07*Math.cos(t));
    }
    if(visitor.kind==="ears"||id==="cricket")pos.y+=.08*Math.max(0,Math.sin(t*3));
    if(id==="beetle"){
      const clean=this.stage.reduced?0:Math.max(0,Math.sin(t*.92));
      g.userData.head.rotation.set(clean*.7,Math.sin(t*9)*clean*.45,clean*.16);
    }
    g.position.copy(pos);
    g.rotation.y = this.stage.orbit.az + (id==="snail" ? 1.1 : .5)*Math.cos(t*.7);
    if(id==="snail")g.rotation.y=this.stage.orbit.az+.88+.17*Math.cos(t*.7);
    g.scale.setScalar(id==="snail" ? 1.4 : 1.18);
    g.userData.wings?.forEach((w,i) => w.rotation.z = (i ? 1 : -1)*(.5+.48*Math.sin(t*18)));
  }
}
