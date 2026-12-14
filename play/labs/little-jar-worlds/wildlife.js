import * as THREE from "./vendor/three.module.min.js";
import { buildProp } from "./props.js";
import { visitors, eligible } from "./woodland.js";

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
    if (beetle) {
      bead(group,"#f03327",side*.029,.044,-.016,.029,.036,.06);
      for (const z of [-.042,.002]) bead(group,"#281a29",side*.031,.075,z,.01,.006,.01);
    } else {
      const wing = new THREE.Group();
      group.add(wing);
      wing.position.y = .044;
      group.userData.wings.push(wing);
      bead(wing,fire?"#b3dcb3":"#ffe0a1",side*.049,0,.008,.055,.011,.039).rotation.y = side*-.44;
      bead(wing,fire?"#fff89d":"#b67971",side*.044,0,-.034,.034,.01,.029);
      bead(wing,"#743445",side*.071,.009,.014,.011,.004,.012);
    }
  }
  return group;
}

export class Wildlife {
  constructor(stage, ground, pond) {
    Object.assign(this,{stage,ground,pond});
    this.fern = buildProp("frog");
    this.fern.children[0].material = this.fern.children[0].material.clone();
    this.fern.children[0].material.emissive.set("#274318");
    this.models = Object.fromEntries(visitors.map(v => [v.id,insect(v.id)]));
    for (const o of [this.fern,...Object.values(this.models)]) {
      o.visible = false;
      stage.scene.add(o);
    }
    this.reset();
  }
  reset() {
    this.hide();
    this.fern.visible = false;
    this.action = -1;
    this.elapsed = 0;
    this.hop = 0;
    this.last = null;
    this.wait = 4;
    this.pin = null;
  }
  hide() {
    if (this.guest) this.guest.visible = false;
    this.guest = this.current = null;
  }
  celebrate(index) {
    this.action = index;
    this.elapsed = 0;
    this.hop = 1;
  }
  point(x,z) {
    const k = Math.max(1, Math.hypot(x,z)/.82);
    x /= k; z /= k;
    return new THREE.Vector3(x, this.pond.at(x,z) || this.ground.heightAt(x,z), z);
  }
  resident(dt, scene, active) {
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
    if (!frog.visible) frog.position.copy(target).add(new THREE.Vector3(0,.38,0));
    frog.visible = true;
    frog.position.lerp(target,1-Math.exp(-dt*8));
    frog.rotation.set(0,this.stage.orbit.az + .16*Math.sin(t*1.6),roll);
    frog.scale.set(1.35,1.35+.055*Math.sin(t*3),1.35);
    this.hop = Math.max(0,this.hop-dt*1.6);
    frog.children[0].position.y = bounce + Math.sin(this.hop*Math.PI)*.18;
    if (e > (a === 1 ? 1.36 : 4)) this.action = -1;
  }
  update(dt, scene, journal, paused, announce) {
    const possible = visitors.filter(v => eligible(v,scene.facts));
    if (paused) return;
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
    const t = this.stage.time, id = this.current.id, g = this.guest;
    const {of, lantern} = scene;
    let pos;
    if (id === "ladybird") {
      const flower = of("flowers")[0];
      pos = this.point(flower.x+.065*Math.sin(t),flower.z+.04);
      pos.y += .18+.02*Math.sin(3*t);
    } else if (id === "moth") {
      const lamp = lantern;
      pos = lamp.p === "jar" ? this.lampPosition(lamp) : this.point(lamp.x,lamp.z);
      pos.x += .16*Math.sin(t*2);
      pos.z += .14*Math.cos(t*2);
      pos.y += (lamp.p === "jar" ? -.34 : .31) + .052*Math.sin(t*4);
    } else if (id === "snail") {
      const m = this.ground.cols.findIndex((_,i) => this.ground.top(i)==="moss");
      const n = this.pond.n;
      pos = this.point(((m%n+.5)/n-.5)*1.88+.07*Math.sin(t*.6), ((Math.floor(m/n)+.5)/n-.5)*1.88+.09);
      pos.y += .018;
    } else {
      const p = this.pond.cells[Math.floor(this.pond.cells.length/2)];
      pos = new THREE.Vector3(p.x+.11*Math.sin(2*t),p.y+.18+.06*Math.sin(3*t),p.z+.07*Math.cos(t));
    }
    g.position.copy(pos);
    g.rotation.y = this.stage.orbit.az + (id==="snail" ? 1.1 : .5)*Math.cos(t*.7);
    g.scale.setScalar(id==="snail" ? 1.4 : 1.18);
    g.userData.wings?.forEach((w,i) => w.rotation.z = (i ? 1 : -1)*(.5+.48*Math.sin(t*18)));
  }
}
