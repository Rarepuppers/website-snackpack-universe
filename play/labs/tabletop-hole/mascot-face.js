import * as THREE from "./vendor/three.module.min.js";
import { mergeGeometries } from "./vendor/utils/BufferGeometryUtils.js";
import { FACES } from "./faces.js";

const tilt = -1.04;
const white = new THREE.MeshLambertMaterial({ color: "#fff4dc" });
const black = new THREE.MeshBasicMaterial({ color: "#261d19" });
const shine = new THREE.MeshBasicMaterial({ color: "#fff9ee" });
const whiteGeo = new THREE.SphereGeometry(.182, 14, 10);
const pupilGeo = new THREE.SphereGeometry(.078, 12, 8).scale(1, 1, .36);
const shineGeo = new THREE.SphereGeometry(.020, 8, 6);
const glassesModels = new Map();
const eyeX = .263;
const baseY = [.277, .312];

function outline(radius, shape, yScale, hole = false) {
  const path = hole ? new THREE.Path() : new THREE.Shape();
  if (shape === "round") {
    path.absellipse(0, 0, radius, radius * yScale, 0, Math.PI * 2, hole);
    return path;
  }
  for (let i = 0; i < 12; i++) {
    const at = hole ? -i : i;
    const angle = Math.PI / 2 + at * Math.PI / 6;
    const length = radius * (i % 2 ? .79 : 1);
    const x = Math.cos(angle) * length, y = Math.sin(angle) * length * yScale;
    if (i === 0) path.moveTo(x,y);
    else path.lineTo(x,y);
  }
  path.closePath();
  return path;
}

function glassesMeshes(style) {
  const frames = [], lenses = [], details = [];
  const radius = style.shape === "star" ? .246 : .217;
  const height = style.wide ? .80 : .91;
  for (const [index, side] of [-1, 1].entries()) {
    const front = geometry => geometry.rotateX(tilt)
      .translate(side * eyeX, baseY[index] + .15, -.874);
    const frame = outline(radius, style.shape, height);
    frame.holes.push(outline(radius - (style.thick ? .046 : .030), style.shape, height, true));
    frames.push(front(new THREE.ExtrudeGeometry(frame, { depth: .022, bevelEnabled: false, curveSegments: 14 })));
    if (style.lens) lenses.push(front(new THREE.ShapeGeometry(outline(radius - .018, style.shape, height), 14)).translate(0,.009,.002));
    details.push(front(new THREE.SphereGeometry(style.thick ? .022 : .015, 8, 6)
      .translate(side * .169, .042, .035)));
    if (style.lens) details.push(front(new THREE.BoxGeometry(.09,.012,.005)
      .rotateZ(.35).translate(-.045,.062,.025)));
  }
  const bridge = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(-.081,.448,-.868), new THREE.Vector3(0,.495,-.852), new THREE.Vector3(.081,.480,-.868)),
  8,.020,6,false).toNonIndexed();
  const group = new THREE.Group();
  // Three.js must merge geometry with matching attribute sets and index state.
  function add(parts, color, flat = false) {
    const compatible = parts.map(part => part.index ? part.toNonIndexed() : part);
    const merged = mergeGeometries(compatible);
    for (const part of new Set([...parts,...compatible])) part.dispose();
    const material = flat ? new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide })
      : new THREE.MeshLambertMaterial({ color });
    group.add(new THREE.Mesh(merged,material));
  }
  add([...frames,bridge],style.frame);
  if (lenses.length) add(lenses,style.lens,true);
  add(details,style.detail,true);
  return group;
}

export class MascotFace {
  constructor() {
    this.root = new THREE.Group();
    this.eyes = [-1, 1].map((side,index) => {
      const mount = new THREE.Group();
      mount.position.set(side * eyeX,baseY[index],-.956);
      const pupil = new THREE.Group();
      const glint = new THREE.Mesh(shineGeo,shine);
      glint.position.set(-.023,.027,.023);
      pupil.add(new THREE.Mesh(pupilGeo,black),glint);
      mount.add(new THREE.Mesh(whiteGeo,white),pupil);
      this.root.add(mount);
      return { mount,pupil };
    });
    this.reset();
    this.set("googly",true);
  }

  reset() {
    this.lookX = this.lookY = this.bounce = 0;
    this.wasMoving = false;
  }

  set(id, visible) {
    this.root.visible = visible;
    if (id === this.id) return;
    this.id = id;
    this.style = FACES[id];
    this.glasses?.removeFromParent();
    this.glasses = null;
    if (this.style.glasses) {
      if (!glassesModels.has(id)) glassesModels.set(id,glassesMeshes(this.style.glasses));
      this.glasses = glassesModels.get(id).clone(true);
      this.root.add(this.glasses);
    }
    for (let index = 0; index < this.eyes.length; index++) {
      const { mount,pupil } = this.eyes[index];
      mount.scale.setScalar(this.style.scale || (this.style.bobble && index === 1 ? .91 : 1));
      pupil.visible = !this.style.glasses?.lens;
    }
    this.reset();
  }

  update(vx, vz, dt, reduceMotion, grew = false) {
    if (!this.root.visible) return;
    const speed = Math.hypot(vx,vz);
    const moving = speed > .12;
    const gaze = moving ? Math.min(1,(speed - .12) / .65) / speed : 0;
    const follow = 1 - Math.exp(-dt * (moving ? 13 : 9));
    this.lookX += (vx * gaze - this.lookX) * follow;
    this.lookY += (-vz * gaze - this.lookY) * follow;
    if (this.style.bobble && !reduceMotion) {
      if ((this.wasMoving && !moving) || grew) this.bounce = .44;
      this.bounce = Math.max(0,this.bounce - dt);
    } else this.bounce = 0;
    this.wasMoving = moving;
    const wobble = Math.sin(this.bounce * 26) * this.bounce * .12;
    for (let index = 0; index < this.eyes.length; index++) {
      const { mount,pupil } = this.eyes[index];
      mount.position.y = baseY[index] + (this.style.bobble ? .045 : 0) + wobble * (index ? -.59 : 1);
      mount.rotation.z = wobble * (index ? 2 : -2);
      const x = this.lookX * .065;
      const lift = tilt - this.lookY * .33;
      const depth = Math.sqrt(.177 ** 2 - x ** 2);
      pupil.position.set(x,-Math.sin(lift) * depth,Math.cos(lift) * depth);
      pupil.rotation.x = lift;
      pupil.rotation.y = this.lookX * .19;
    }
  }
}
