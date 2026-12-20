// Render-only rig for trucks/reindeer_team. Never move a physics body or change
// the cached GLB (also used by the garage and by other trucks in a replay).
import * as THREE from "./vendor/three.module.min.js";

const clamp01 = t => Math.min(1, Math.max(0, t));
const SIZE = 1.19;
const HOOF = .584;

// Each animal is one indexed mesh. Weld duplicate vertices at hard normals
// just for identifying disconnected parts, retaining the original shading.
function islands(geo) {
  const pos = geo.attributes.position, parent = [], welded = new Map();
  for (let i = 0; i < pos.count; i++) {
    const key = [pos.getX(i), pos.getY(i), pos.getZ(i)].map(v => Math.round(v * 1e5)).join(",");
    if (!welded.has(key)) welded.set(key, i);
    parent.push(welded.get(key));
  }
  function root(i) {
    while (i !== parent[i]) i = parent[i];
    return i;
  }
  const idx = geo.index.array;
  for (let i = 0; i < idx.length; i += 3) {
    const a = root(idx[i]);
    parent[root(idx[i + 1])] = a;
    parent[root(idx[i + 2])] = a;
  }
  const sets = new Map();
  for (let i = 0; i < pos.count; i++) {
    const id = root(i);
    if (!sets.has(id)) sets.set(id, []);
    sets.get(id).push(i);
  }
  return sets.values();
}

function rigDeer(node) {
  const rig = { node, legs: [], head: [], ears: [], traces: [], shadow: null };
  // The procedural fallback has a single baked body. It can still follow hills.
  const body = node.getObjectByName(node.name + "_geometry");
  const mesh = body?.children.find(o => o.isMesh && o.geometry.attributes.position.count > 500);
  if (!mesh?.geometry.index) return rig;
  const rest = mesh.geometry.attributes.position;
  const legs = new Map();
  for (const ids of islands(mesh.geometry)) {
    const bounds = new THREE.Box3();
    const point = new THREE.Vector3();
    for (const i of ids) bounds.expandByPoint(point.fromBufferAttribute(rest, i));
    const mid = bounds.getCenter(point);
    if (bounds.min.y < -.4) {
      const key = (mid.x > 0 ? 2 : 0) + (mid.z > 0 ? 1 : 0);
      if (!legs.has(key)) legs.set(key, { key, ids: [] });
      const leg = legs.get(key);
      leg.ids.push(...ids);
      if (bounds.min.y < -.55) leg.foot = mid.x;
      else leg.hip = mid.x;
    } else if (bounds.min.x < -.6 && bounds.min.y > .18) {
      rig.traces.push(...ids);
    } else if (bounds.min.y > .52 && Math.abs(mid.z) > .14) {
      rig.ears.push(...ids);
    } else if (bounds.min.y > .32) {
      rig.head.push(...ids);
    }
  }
  if (legs.size !== 4 || [...legs.values()].some(l => l.foot == null || l.hip == null)) return rig;
  rig.legs = [...legs.values()];
  mesh.geometry = mesh.geometry.clone();
  rig.rest = rest;
  rig.live = mesh.geometry.attributes.position.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  return rig;
}

// Short, flexible traces. Keep the original wooden crossbar attached to the
// sleigh, and bend the leather between it and each moving collar.
function makeRein(team) {
  const geometry = new THREE.CylinderGeometry(.021, .021, 1, 6);
  const leather = new THREE.MeshStandardMaterial({ color: 0x74341d });
  const segments = new THREE.InstancedMesh(geometry, leather, 12);
  segments.frustumCulled = false;
  team.add(segments);
  return segments;
}

export function rigTeam(team) {
  const deer = ["deer_a", "deer_b"].map(name => team.getObjectByName(name)).filter(Boolean);
  const rigs = deer.map(rigDeer);
  for (const rig of rigs) rig.rein = makeRein(team);
  return { rigs, phase: 0, time: 0, matrix: new THREE.Object3D(), lift: 0, dust: 0 };
}

function drawRein(rig, temp, slack) {
  const n = rig.node, z = n.position.z, side = Math.sign(z);
  // Blend the strips already modelled on the deer into the loose reins.
  // Pull their rear tips toward the bar so the straps never end in mid-air.
  const c = Math.cos(n.rotation.z), s = Math.sin(n.rotation.z);
  const backX = n.position.x - SIZE * (.62*c + .323*s);
  const backY = n.position.y + SIZE * (.323*c - .62*s);
  const dx = (.05 - backX) * .23;
  const dy = (.02 - backY) * .23 - slack * .45;
  if (rig.live) for (const i of rig.traces) {
    const x = rig.rest.getX(i), y = rig.rest.getY(i);
    const weight = clamp01((-x - .16) / .46) ** 2 / SIZE;
    rig.live.setXY(i, x + (dx*c + dy*s)*weight, y + (dy*c - dx*s)*weight);
  }
  const endX = rig.live ? backX + dx : n.position.x;
  const endY = rig.live ? backY + dy : n.position.y + .18;
  for (let strap = 0; strap < 2; strap++) {
    let x = .05, y = .02;
    const offset = z + (strap ? side : -side) * .16;
    for (let j = 1; j <= 6; j++) {
      const u = j / 6;
      const nx = .05 + u * (endX - .05), ny = .02 + u * (endY - .02) - slack * 4 * u * (1 - u);
      temp.position.set((x + nx) / 2, (y + ny) / 2, offset);
      temp.rotation.z = -Math.atan2(nx - x, ny - y);
      temp.scale.y = Math.hypot(nx - x, ny - y) + .012;
      temp.updateMatrix();
      rig.rein.setMatrixAt(strap * 6 + j - 1, temp.matrix);
      x = nx; y = ny;
    }
  }
  rig.rein.instanceMatrix.needsUpdate = true;
}

function nod(rig, angle, flick) {
  const { live, rest } = rig;
  const c = Math.cos(angle), s = Math.sin(angle);
  for (const ids of [rig.head, rig.ears]) {
    for (const i of ids) {
      const x = rest.getX(i) - .33, y = rest.getY(i) - .4;
      const ear = ids === rig.ears ? flick * (.35 - rest.getX(i)) : 0;
      live.setXY(i, .33 + c*x - s*y, .4 + s*x + c*y + ear);
    }
  }
}

// Solve hoof contact in road coordinates, then bring the target back into
// the animal's local frame. The knee folds forward on the return stroke.
function stride(rig, leg, phase, run, flight, h, x, y, angle) {
  const { live, rest } = rig;
  const front = leg.key >= 2;
  // Opposite pairs trot at low speed, then gather into a staggered gallop.
  const t = phase + (front ? Math.PI - .55 * run : 0) + (leg.key % 2) * (Math.PI - 2.05 * run);
  const reach = run * .39 * Math.cos(t);
  const raise = run * .32 * Math.max(0, -Math.sin(t));
  const tuck = front ? -.23 : .18;
  const c = Math.cos(angle), s = Math.sin(angle);
  const toe = leg.foot + reach * (1 - flight) + flight * tuck;
  const wx = x + SIZE * (c * toe + s * HOOF);
  const road = Math.max(h(wx - .09), h(wx), h(wx + .09));
  const planted = road + .021 + raise;
  const folded = y + SIZE * (s * toe - c * HOOF + flight * .22);
  const wy = Math.max(planted, folded - .16 * (1 - flight));
  const dx = ((wx-x)*c + (wy-y)*s) / SIZE - leg.foot;
  const dy = ((wy-y)*c - (wx-x)*s) / SIZE + HOOF;
  const bend = (front ? 1 : -1) * Math.min(.23, .68 * Math.max(0, dy));
  for (const i of leg.ids) {
    const v = rest.getY(i), u = clamp01(-v / .46);
    live.setXY(i, rest.getX(i) + dx*u + bend*4*u*(1-u), v + dy*u);
  }
}

export function paceTeam(truck, game, pose, dt, reduceMotion, world) {
  const state = truck.harness;
  if (!state) return;
  const { team } = truck, speed = game.speed(), run = reduceMotion ? 0 : clamp01(Math.abs(speed) / 4);
  const h = x => window.SnackHaul.heightAt(game.terrain, x);
  const c = Math.cos(pose.a), s = Math.sin(pose.a);
  const hx = pose.x + c*team.position.x - s*team.position.y;
  const hy = pose.y + s*team.position.x + c*team.position.y;
  // The team clears the crest before the runners do. Limit the drop relative
  // to the hitch so it follows the jump arc instead of diving into the dip.
  const floor = hy - .68 + .48 * Math.max(0, s);
  const airborne = !game.grounded();
  state.lift = 0;
  state.phase += Math.sign(speed) * Math.min(16, Math.abs(speed) * 3.65) * dt;
  state.time += dt;
  for (const [i, rig] of state.rigs.entries()) {
    const node = rig.node, phase = state.phase + i * 1.25;
    const idle = reduceMotion ? 0 : (1-run) * Math.sin(state.time * 3.4 + i);
    const x = hx + (i ? 1.81 : 1.42);
    const ground = h(x);
    const lift = Math.max(0, floor - ground - SIZE * HOOF);
    state.lift = Math.max(state.lift, lift);
    const flight = clamp01(lift / .48);
    const slope = Math.atan2(h(x+.48) - h(x-.48), .96);
    // Raise the shoulders as the front legs reach. Ease out of the stride
    // in flight, then reach for the snow before the runners come down.
    const effort = run * (1 - flight);
    const pitch = effort * .067 * Math.sin(phase - .65);
    const angle = slope + (pose.a * .55 - slope) * flight + pitch;
    const bounce = effort * (.077 * Math.sin(phase + .6) + .021 * Math.sin(phase * 2));
    const y = ground + SIZE * HOOF + bounce + .022 * idle + lift;
    node.position.set((x-hx)*c + (y-hy)*s, (y-hy)*c - (x-hx)*s, node.position.z);
    node.rotation.z = angle - pose.a;
    node.scale.setScalar(SIZE);
    drawRein(rig, state.matrix, .035 + .09 * (1-run));
    if (rig.live) {
      for (const leg of rig.legs) stride(rig, leg, phase, run, reduceMotion ? 0 : flight, h, x, y, angle);
      const flick = reduceMotion ? 0 : .6 * Math.pow(Math.max(0, Math.sin(state.time * 2.1 + i)), 28);
      const lookAhead = Math.atan2(h(x + 1.1) - ground, 1.1) - slope;
      const nodAngle = idle * .12 + effort * (.145 * Math.sin(phase - 1.25)
        + Math.max(-.12, Math.min(.12, lookAhead * .45))) + .15 * flight;
      nod(rig, reduceMotion ? 0 : nodAngle, flick);
      rig.live.needsUpdate = true;
    }
    if (rig.shadow) world.placeBlob(rig.shadow, game, x, lift, 1.45, 1, .49, node.position.z);
  }
  if (!world || reduceMotion || world.quality.level === 0 || run < .25 || game.status !== "driving") return;
  state.dust += dt * run;
  if (state.dust > .09) {
    state.dust = 0;
    if (airborne && state.lift > .45) world.puff(hx, hy, .4, -1, .4, 0, .075, .43, world.sparkle ||= new THREE.Color("#ffcd54"), 1);
    else if (!airborne && (game.spec.snowRegions.includes(game.region.id) || world.theme.snowy)) {
      const x = hx + 1.06;
      world.puff(x, h(x)+.06, .52, -1.7, 1.1, 0, .095, .31, world.hoofSnow ||= new THREE.Color("#ffffff"), 6);
    }
  }
}
