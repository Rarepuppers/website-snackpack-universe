// Checks Codex's Snack Haul assets against the plan:
// docs/audit-briefs/2026-11-12-snack-haul-codex-asset-plan.md
// Run from website-snackpack-universe:
//   node play/labs/snack-haul/dev/check-assets.mjs [--upto N] [--all]
//   node play/labs/snack-haul/dev/check-assets.mjs --winter [--upto N] [--all]
//   node play/labs/snack-haul/dev/check-assets.mjs --crew [--upto N]
// --crew checks the Crew assets through Wave 3 by default.
// Set SNACKHAUL_APP to find native store art from a standalone website worktree.
// --upto N checks milestones 1 to N only (default 6, everything).
// --winter checks only the Winter Haul batch instead (milestones W1 to W3, so --upto 1 to 3):
// docs/audit-briefs/2026-11-21-snack-haul-codex-winter-assets.md
// Sizes come from engine.js, so a physics change cannot silently drift from the art.
import fs from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const game = path.resolve(here, "..");
const repo = path.resolve(game, "../../../..");
const SH = createRequire(import.meta.url)("../engine.js");
const A = path.join(game, "assets");
const APP = process.env.SNACKHAUL_APP ? path.resolve(process.env.SNACKHAUL_APP) : fs.existsSync(path.resolve(game, "../../../../../app.json")) ? path.resolve(game, "../../../../..") : path.join(repo, "apps", "snackpack-snack-haul");
const WINTER = process.argv.includes("--winter");
const CREW = process.argv.includes("--crew");
const limitArg = process.argv.indexOf("--upto");
const crewWaves = 3;
const defaultLimit = CREW ? crewWaves : 6;
const upto = (limitArg < 0 ? defaultLimit : Number(process.argv[limitArg + 1])) || defaultLimit;
const problems = [], notes = [];
let found = 0, missing = 0, later = 0, stage = 1;

const rel = (file) => path.relative(repo, file).replace(/\\/g, "/");
const fail = (file, msg) => problems.push(`[${CREW ? "Crew " : WINTER ? "W" : "M"}${stage}] ${rel(file)}: ${msg}`);
function exists(file, maxKB) {
  if (stage > upto) { later += 1; return false; }
  if (!fs.existsSync(file)) { missing += 1; fail(file, "missing"); return false; }
  found += 1;
  const kb = fs.statSync(file).size / 1024;
  if (maxKB && kb > maxKB) fail(file, `${kb.toFixed(0)} KB, limit ${maxKB} KB`);
  return true;
}

// ── GLB ───────────────────────────────────────────────────────────
function readGlb(file) {
  const b = fs.readFileSync(file);
  if (b.readUInt32LE(0) !== 0x46546c67) throw new Error("not a binary glTF file");
  return JSON.parse(b.toString("utf8", 20, 20 + b.readUInt32LE(12)));
}
function measure(json, scaledNodes) {
  let tris = 0;
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  const names = (json.nodes || []).map((n) => n.name);
  const bad = [];
  const visit = (index, offset) => {
    const n = json.nodes[index];
    if (n.rotation && n.rotation.some((v, i) => Math.abs(v - (i === 3 ? 1 : 0)) > 1e-4)) bad.push(n.name);
    if (n.scale && !scaledNodes.includes(n.name) && n.scale.some((v) => Math.abs(v - 1) > 1e-4)) bad.push(n.name);
    const t = n.translation || [0, 0, 0], at = offset.map((v, i) => v + t[i]);
    if (n.mesh != null) {
      for (const p of json.meshes[n.mesh].primitives) {
        const pos = json.accessors[p.attributes.POSITION];
        tris += (p.indices != null ? json.accessors[p.indices].count : pos.count) / 3;
        for (let i = 0; i < 3; i++) { min[i] = Math.min(min[i], pos.min[i] + at[i]); max[i] = Math.max(max[i], pos.max[i] + at[i]); }
      }
    }
    (n.children || []).forEach((c) => visit(c, at));
  };
  (json.scenes[json.scene || 0].nodes || []).forEach((n) => visit(n, [0, 0, 0]));
  return { tris: Math.round(tris), min, max, names, bad, materials: (json.materials || []).map((x) => x.name) };
}
function glb(file, { maxTris, maxKB, nodes = [], materials = [], maxMaterials, scaledNodes = [], check }) {
  if (!exists(file, maxKB)) return;
  try {
    const json = readGlb(file), m = measure(json, scaledNodes);
    if (m.tris > maxTris) fail(file, `${m.tris} triangles, limit ${maxTris}`);
    if (m.tris === 0) fail(file, "has no geometry");
    if (m.bad.length) fail(file, `unapplied rotation or scale on: ${[...new Set(m.bad)].join(", ")}`);
    nodes.forEach((n) => { if (!m.names.includes(n)) fail(file, `node "${n}" is missing`); });
    materials.forEach((n) => { if (!m.materials.includes(n)) fail(file, `material "${n}" is missing`); });
    if (maxMaterials && m.materials.length > maxMaterials) fail(file, `${m.materials.length} materials, limit ${maxMaterials}`);
    if ((json.animations || []).length) fail(file, "contains animations");
    if ((json.extensionsUsed || []).some((e) => /draco|meshopt|ktx/i.test(e))) fail(file, "uses a compression extension the game does not load");
    if (check) check(m, (msg) => fail(file, msg), json);
  } catch (e) { fail(file, "unreadable: " + e.message); }
}
const near = (a, b, tol) => Math.abs(a - b) <= tol;

// ── Images ────────────────────────────────────────────────────────
function imageSize(file) {
  const b = fs.readFileSync(file);
  if (b.toString("ascii", 1, 4) === "PNG") return [b.readUInt32BE(16), b.readUInt32BE(20)];
  if (b.toString("ascii", 0, 4) === "RIFF") {
    const kind = b.toString("ascii", 12, 16);
    if (kind === "VP8X") return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
    if (kind === "VP8 ") return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
    if (kind === "VP8L") { const v = b.readUInt32LE(21); return [(v & 0x3fff) + 1, ((v >> 14) & 0x3fff) + 1]; }
  }
  return null;
}
function image(file, w, h, maxKB) {
  if (!exists(file, maxKB)) return;
  const s = imageSize(file);
  if (!s) fail(file, "not a PNG or WebP");
  else if (s[0] !== w || s[1] !== h) fail(file, `${s[0]}x${s[1]}, expected ${w}x${h}`);
}
const art = (name, w, h, kb) => image(path.join(A, "art", `${name}.webp`), w, h, kb);
const icon = (name) => image(path.join(A, "ui", `${name}.webp`), 128, 128, 16);
const audio = (folder, name, kb) => exists(path.join(A, "audio", folder, `${name}.ogg`), kb);

if (!WINTER && !CREW) {
// ── Trucks and wheels: limits come straight from the physics ──────
const WIDTH = { pickup: 1.8, tuktuk: 1.6, van: 1.8, buggy: 1.8, hauler: 1.95, monster: 2.0, rooute: 1.8 };
const TYRE = { tuktuk: 0.26, buggy: 0.44, monster: 0.6 };
const OPEN_CAB = ["buggy"];
for (const t of SH.TRUCKS) {
  const D = SH.dimsFor(t), id = t.id;
  stage = id === "pickup" ? 1 : 2;
  glb(path.join(A, "models/trucks", `truck_${id}.glb`), {
    maxTris: 8000, maxKB: 500, maxMaterials: 6, materials: ["paint", "trim"],
    nodes: ["body", "lights_front", "lights_brake", "seat", "exhaust", "topper", "headlight", ...(OPEN_CAB.includes(id) ? [] : ["glass"])],
    check(m, bad) {
      if (m.min[0] < -D.bedHalf - 0.3) bad(`rear reaches x ${m.min[0].toFixed(2)}, limit ${(-D.bedHalf - 0.3).toFixed(2)}`);
      if (m.max[0] > D.bedHalf + 0.65) bad(`front reaches x ${m.max[0].toFixed(2)}, limit ${(D.bedHalf + 0.65).toFixed(2)}`);
      if (m.max[2] - m.min[2] > WIDTH[id] + 0.3) bad(`width ${(m.max[2] - m.min[2]).toFixed(2)}, limit ${(WIDTH[id] + 0.3).toFixed(2)}`);
      if (!near(m.min[2] + m.max[2], 0, 0.05)) bad("not centred on z");
      if (m.max[1] < 1.2) bad(`cab roof at y ${m.max[1].toFixed(2)}, expected 1.2 or more`);
    }
  });
  glb(path.join(A, "models/wheels", `wheel_${id}.glb`), {
    maxTris: id === "monster" ? 1000 : 700, maxKB: 90,
    check(m, bad) {
      const r = (m.max[0] - m.min[0]) / 2, w = m.max[2] - m.min[2];
      if (!near(r, D.wheelR, 0.03)) bad(`radius ${r.toFixed(3)}, expected ${D.wheelR}`);
      if (!near(m.min[0] + m.max[0], 0, 0.02) || !near(m.min[1] + m.max[1], 0, 0.02)) bad("hub is not at the origin");
      if (!near(w, TYRE[id] || 0.32, 0.06)) bad(`tyre width ${w.toFixed(2)}, expected ${TYRE[id] || 0.32}`);
    }
  });
}

// ── Drivers ───────────────────────────────────────────────────────
stage = 1;
glb(path.join(A, "models/driver/corgi_driver.glb"), { maxTris: 1800, maxKB: 200, nodes: ["corgi"] });

// ── Cargo: each file is one unit, sized by engine.js cargoSize() ──
const CARGO_FILES = { crate: [""], eggs: ["", "_broken"], milk: [""], jelly: [""], melon: [""], cake: ["", "_ruined"], popcorn: [""], icecream: ["", "_melted"] };
for (const type of SH.CARGO_TYPES || Object.keys(CARGO_FILES)) {
  const size = SH.cargoSize(type);
  for (const suffix of CARGO_FILES[type] || [""]) {
    stage = type === "crate" || type === "eggs" ? 1 : 2;
    glb(path.join(A, "models/cargo", `cargo_${type}${suffix}.glb`), {
      maxTris: 320, maxKB: 90,
      check(m, bad) {
        const w = m.max[0] - m.min[0], d = m.max[2] - m.min[2], h = m.max[1] - m.min[1];
        if (w > size.w + 0.005 || d > size.w + 0.005) bad(`footprint ${w.toFixed(2)} x ${d.toFixed(2)}, limit ${size.w}`);
        if (!suffix && !near(h, size.h, 0.06)) bad(`height ${h.toFixed(2)}, expected ${size.h}`);
        if (suffix && h > size.h + 0.02) bad(`height ${h.toFixed(2)}, limit ${size.h}`);
        if (!suffix && !near(m.min[1] + m.max[1], 0, 0.06)) bad("not centred on its origin");
        if (suffix && !near(m.min[1], -size.h / 2, 0.04)) bad(`base at y ${m.min[1].toFixed(2)}, expected ${(-size.h / 2).toFixed(2)}`);
      }
    });
  }
}

// ── Road items and features ───────────────────────────────────────
const road = (name, tris, kb, check) => glb(path.join(A, "models/road", `${name}.glb`), { maxTris: tris, maxKB: kb, check });
const grounded = (m, bad) => { if (!near(m.min[1], 0, 0.12)) bad(`base sits at y ${m.min[1].toFixed(2)}, expected 0`); };
stage = 1;
road("coin", 160, 30, (m, bad) => { if (!near((m.max[0] - m.min[0]) / 2, 0.34, 0.03)) bad("radius is not 0.34"); });
stage = 2;
road("log", 200, 40);
road("fuel_can", 320, 50);
road("depot", 4000, 300, grounded);
road("start_shop", 3000, 250, grounded);
road("zone_gate", 800, 80, grounded);
road("bridge_plank", 120, 20, (m, bad) => { if (!near(m.max[0] - m.min[0], 1.5, 0.05)) bad("length along x is not 1.5"); });
road("bridge_post", 300, 30, grounded);
road("ramp", 300, 40, (m, bad) => { grounded(m, bad); if (!near(m.max[1], 1, 0.06)) bad(`lip at y ${m.max[1].toFixed(2)}, expected 1`); if (!near(m.min[0], 0, 0.06)) bad("low end is not at x 0"); });
road("speed_bump", 80, 15, grounded);
road("pickup_stand", 2500, 220, grounded);
road("wind_sock", 200, 25, grounded);
road("ice_marker", 150, 20, grounded);
road("checkpoint_flag", 200, 25, grounded);

// ── Scenery ───────────────────────────────────────────────────────
const sunkLandmarks = new Set(["silo", "lighthouse", "windmill"]);
const prop = (name, tris, kb) => glb(path.join(A, "models/props", `${name}.glb`), {
  maxTris: tris, maxKB: kb, check: sunkLandmarks.has(name)
    ? (m, bad) => { if (!near(m.min[1], -1, 0.12)) bad("expected a one-metre ground plinth"); }
    : grounded
});
stage = 1;
prop("oak", 700, 80); prop("bush", 300, 80);
stage = 3;
for (const [name, tris] of [["fence", 200], ["pine", 500], ["cactus", 400], ["hay", 250], ["crag", 400], ["chilli_plant", 400], ["palm", 600], ["beach_hut", 800], ["lantern_post", 300], ["market_stall", 900], ["crate_stack", 250], ["planter", 250],
  ["rock_bakery", 150], ["rock_dunes", 150], ["rock_harbour", 150], ["rock_frost", 150], ["rock_chilli", 150]]) prop(name, tris, 80);
for (const name of ["cottage", "windmill", "barn", "silo", "lighthouse", "honey_shop", "cabin", "ski_lodge", "chilli_stall", "chilli_shrine", "townhouse", "clock_tower"]) prop(name, 3000, 250);
glb(path.join(A, "models/props/boat.glb"), { maxTris: 900, maxKB: 80 });

// ── Art ───────────────────────────────────────────────────────────
stage = 3;
for (const r of SH.REGIONS) { art(`sky_${r.id}`, 2048, 1024, 350); art(`ridge_${r.id}`, 2048, 512, 300); art(`region_${r.id}`, 1280, 720, 220); }
stage = 4;
art("logo", 1600, 800, 260);
for (const t of SH.TRUCKS) art(`portrait_${t.id}`, 640, 360, 90);
art("unlock_hero", 1280, 720, 240); art("map", 2048, 1024, 380); art("longhaul", 1280, 720, 220);

// ── Interface icons and goal badges ───────────────────────────────
const GOLDEN_ICONS = ["coin", "fuel", "load", "star_on", "star_off", "pause"];
const ICONS = ["clock", "back", "settings", "lock", "sound_on", "sound_off", "music_on", "music_off", "haptics", "restore", "pro", "gas", "brake",
  "daily", "routes", "garage", "goals", "map", "long_haul", "contracts", "ghost", "paint", "topper", "driver",
  "up_engine", "up_suspension", "up_tyres", "up_straps", "up_tank", "medal_bronze", "medal_silver", "medal_gold",
  "feature_bridge", "feature_ramp", "feature_ice", "feature_wind", "feature_pickup",
  ...(SH.CARGO_TYPES || Object.keys(CARGO_FILES)).map((c) => `cargo_${c}`), ...SH.REGIONS.map((r) => `region_${r.id}`)];
const GOALS = ["first", "intact", "express", "air", "eggs", "crates", "bakery", "dunes", "chilli", "fleet", "maxed", "streak", "done",
  "harbour", "frost", "market", "melon", "cake", "popcorn", "icecream", "bridge", "ramp", "gold", "longhaul", "longhaul5", "contracts", "tuktuk", "monster", "paint", "stars"];
stage = 1; GOLDEN_ICONS.forEach(icon);
stage = 4; ICONS.forEach(icon); GOALS.forEach((n) => icon(`goal_${n}`));

// ── App and store art (these folders are gitignored or app-only) ──
image(path.join(APP, "assets/icon.png"), 1024, 1024, 1500);
image(path.join(APP, "assets/adaptive-icon.png"), 1024, 1024, 1500);
image(path.join(APP, "assets/adaptive-icon-background.png"), 1024, 1024, 1500);
image(path.join(APP, "assets/adaptive-icon-monochrome.png"), 1024, 1024, 500);
image(path.join(APP, "assets/splash.png"), 1024, 1024, 800);
image(path.join(APP, "store/play-icon-512.png"), 512, 512, 1024);
image(path.join(APP, "store/feature-graphic.png"), 1024, 500, 1024);
image(path.join(APP, "store/unlock-product-icon-512.png"), 512, 512, 1024);

// ── Audio ─────────────────────────────────────────────────────────
const GOLDEN_SFX = ["crate_thud", "coin", "delivered"];
const SFX = ["crate_lost", "egg_crack", "jelly_boing", "milk_clink", "melon_roll", "melon_splat", "cake_squash", "popcorn_pop", "icecream_melt",
  "land_soft", "land_hard", "log_bump", "brake_skid", "bridge_creak", "splash", "ramp_whoosh", "speed_bump", "pickup_load", "wind_gust",
  "fuel", "low_fuel", "stop_tick", "failed", "saved", "medal", "contract_done", "button", "buy", "unlock", "goal", "star",
  "horn_pickup", "horn_tuktuk", "horn_monster"];
// The Roo Ute reuses the Pickup's engine loops.
for (const t of SH.TRUCKS.filter((truck) => truck.id !== "rooute")) { stage = t.id === "pickup" ? 1 : 5; for (const s of ["idle", "drive"]) audio("engine", `${t.id}_${s}`, 260); }
stage = 1; GOLDEN_SFX.forEach((n) => audio("sfx", n, 60));
stage = 5; SFX.forEach((n) => audio("sfx", n, 60));
for (const n of ["road_gravel", "road_sand", "road_snow", "road_planks", "road_cobble", "road_ice", "wind", "waves", "night"]) audio("road", n, 260);
for (const n of ["menu", ...SH.REGIONS.map((r) => r.id)]) audio("music", `music_${n}`, 1400);

// ── Extras ────────────────────────────────────────────────────────
stage = 6;
for (const n of ["barkbq", "waffle", "booklava"]) glb(path.join(A, "models/driver", `${n}_driver.glb`), { maxTris: 1800, maxKB: 200 });
for (const n of ["croissant", "corn", "chilli", "cone", "pretzel", "donut", "honey", "crown"]) {
  glb(path.join(A, "models/toppers", `topper_${n}.glb`), {
    maxTris: 300, maxKB: 40,
    check(m, bad) {
      if (m.max[0] - m.min[0] > 0.7 || m.max[2] - m.min[2] > 0.7) bad("wider than 0.7");
      if (m.max[1] > 0.6) bad("taller than 0.6");
      if (!near(m.min[1], 0, 0.03)) bad("base is not at y 0");
    }
  });
}

stage = 1;
exists(path.join(A, "CREDITS.md"));
}

// ── Winter Haul batch (--winter) ──────────────────────────────────
if (WINTER && !CREW) {
  const W = (sub, name) => path.join(A, "models", sub, `${name}.glb`);
  const groundedW = (m, bad) => { if (!near(m.min[1], 0, 0.12)) bad(`base sits at y ${m.min[1].toFixed(2)}, expected 0`); };
  // Buildings may carry a 1 m foundation below ground (asked for in W2), so they
  // never float over a slope; the floor still has to be at y = 0 or above.
  const plinthW = (m, bad) => { if (!near(m.min[1], 0, 0.12) && !near(m.min[1], -1, 0.12)) bad(`base sits at y ${m.min[1].toFixed(2)}, expected 0 or a 1 m plinth at -1`); };
  const centredX = (m, bad) => { if (!near(m.min[0] + m.max[0], 0, 0.2)) bad("not centred on x"); };
  const facesCamera = (m, bad) => { if (!near(m.min[2] + m.max[2], 0, 0.6)) bad("not centred on z"); };

  // Jingle Sleigh: sizes from engine.js EVENT_TRUCKS, like the trucks
  const s = SH.truckSpec("sleigh"), D = SH.dimsFor(s), runnerY = D.axleY - D.wheelR;
  stage = 1;
  glb(W("trucks", "truck_sleigh"), {
    maxTris: 7000, maxKB: 450, maxMaterials: 6, materials: ["paint", "trim"],
    nodes: ["body", "lights_front", "lights_brake", "seat", "exhaust", "topper", "headlight"],
    check(m, bad) {
      if (m.min[0] < -D.bedHalf - 0.3) bad(`rear reaches x ${m.min[0].toFixed(2)}, limit ${(-D.bedHalf - 0.3).toFixed(2)}`);
      if (m.max[0] > s.hitchX + 0.05) bad(`front reaches x ${m.max[0].toFixed(2)}, limit ${s.hitchX} (the reindeer hitch)`);
      if (m.max[2] - m.min[2] > 1.8 + 0.3) bad(`width ${(m.max[2] - m.min[2]).toFixed(2)}, limit 2.10`);
      if (!near(m.min[2] + m.max[2], 0, 0.05)) bad("not centred on z");
      if (!near(m.min[1], runnerY, 0.05)) bad(`runner bottom at y ${m.min[1].toFixed(3)}, expected ${runnerY.toFixed(3)}`);
      if (m.max[1] < 1.2) bad(`seat back or front scroll tops out at y ${m.max[1].toFixed(2)}, expected 1.2 or more`);
    }
  });
  glb(W("trucks", "reindeer_team"), {
    maxTris: 3500, maxKB: 300, nodes: ["deer_a", "deer_b"],
    check(m, bad) {
      if (m.min[0] < -0.15) bad(`reaches back to x ${m.min[0].toFixed(2)}: the team starts at the hitch (x 0)`);
      if (m.max[0] > 1.45) bad(`reaches forward to x ${m.max[0].toFixed(2)}, limit 1.4`);
      const hoof = runnerY - s.hitchY;
      if (!near(m.min[1], hoof, 0.08)) bad(`hooves at y ${m.min[1].toFixed(2)}, expected ${hoof.toFixed(2)} (ground, relative to the hitch)`);
      if (!near(m.min[2] + m.max[2], 0, 0.05)) bad("not centred on z");
    }
  });

  // Cargo
  const cargoW = (name, type, damaged) => {
    const size = SH.cargoSize(type);
    glb(W("cargo", name), {
      maxTris: 320, maxKB: 90,
      check(m, bad) {
        const w = m.max[0] - m.min[0], d = m.max[2] - m.min[2], h = m.max[1] - m.min[1];
        if (w > size.w + 0.005 || d > size.w + 0.005) bad(`footprint ${w.toFixed(2)} x ${d.toFixed(2)}, limit ${size.w}`);
        if (!damaged && !near(h, size.h, 0.06)) bad(`height ${h.toFixed(2)}, expected ${size.h}`);
        if (damaged && h > size.h + 0.02) bad(`height ${h.toFixed(2)}, limit ${size.h}`);
        if (!damaged && !near(m.min[1] + m.max[1], 0, 0.06)) bad("not centred on its origin");
        if (damaged && !near(m.min[1], -size.h / 2, 0.04)) bad(`base at y ${m.min[1].toFixed(2)}, expected ${(-size.h / 2).toFixed(2)}`);
      }
    });
  };
  stage = 1;
  for (const c of ["red", "green", "blue"]) cargoW(`cargo_present_${c}`, "present");
  stage = 2;
  cargoW("cargo_present_crushed", "present", true);
  cargoW("cargo_sack", "sack"); cargoW("cargo_pudding", "pudding"); cargoW("cargo_pudding_ruined", "pudding", true);

  // Scenery, landmarks and depot decorations
  const winterProp = (name, tris, kb, ...checks) => glb(W("winter", name), { maxTris: tris, maxKB: kb, check: (m, bad) => checks.forEach((c) => c(m, bad)) });
  stage = 1;
  winterProp("house_a", 2500, 250, groundedW, centredX, facesCamera);
  winterProp("workshop", 8000, 250, groundedW, centredX);
  stage = 2;
  winterProp("house_b", 2500, 250, plinthW, centredX, facesCamera);
  winterProp("house_c", 2500, 250, plinthW, centredX, facesCamera);
  winterProp("big_tree", 6000, 250, groundedW);
  winterProp("cane_arch", 1200, 80, groundedW, (m, bad) => { if (m.max[1] < 4.5) bad(`only ${m.max[1].toFixed(2)} m tall; the opening needs 4.5 m`); });
  for (const [name, tris] of [["pine_snow", 600], ["snowman", 400], ["lamp_garland", 500], ["present_pile", 600], ["ice_rock", 200], ["fence_candy", 250]]) winterProp(name, tris, 80, groundedW);
  winterProp("igloo", 700, 80, plinthW);
  winterProp("drift", 300, 80, groundedW, (m, bad) => {
    if (!near(m.max[0] - m.min[0], 8, 0.3)) bad(`length along x ${(m.max[0] - m.min[0]).toFixed(2)}, expected 8`);
    if (!near(m.max[1], 0.6, 0.1)) bad(`height ${m.max[1].toFixed(2)}, expected 0.6`);
  });
  for (const name of ["depot_tree", "depot_lights", "depot_wreath", "depot_snowman"]) winterProp(name, 1500, 120);
  for (const n of ["santa_hat", "antlers", "star"]) {
    glb(W("toppers", `topper_${n}`), {
      maxTris: 300, maxKB: 40,
      check(m, bad) {
        if (m.max[0] - m.min[0] > 0.7 || m.max[2] - m.min[2] > 0.7) bad("wider than 0.7");
        if (m.max[1] > 0.6) bad("taller than 0.6");
        if (!near(m.min[1], 0, 0.03)) bad("base is not at y 0");
      }
    });
  }

  // Art, interface, effects
  stage = 1; art("sky_northpole", 2048, 1024, 350);
  stage = 3;
  art("ridge_northpole", 2048, 512, 300); art("region_northpole", 1280, 720, 220);
  art("event_winter", 1280, 400, 150); art("advent_bg", 1280, 720, 200); art("portrait_sleigh", 640, 360, 90);
  for (const n of ["santa", "tinsel"]) art(`customer_${n}`, 512, 512, 60);
  for (const n of ["event_winter", "advent", "feature_dropoff", "feature_drift", "cargo_present", "cargo_sack", "cargo_pudding", "truck_sleigh"]) icon(n);
  for (const n of ["sleigh", "presents", "advent", "christmas_eve", "workshop"]) icon(`goal_${n}`);
  for (const [n, size] of [["snowflake", 64], ["sparkle", 64], ["snow_puff", 128]]) image(path.join(A, "art", "fx", `${n}.webp`), size, size, 30);

  // Audio
  for (const n of ["sleigh_idle", "sleigh_drive"]) audio("engine", n, 260);
  for (const n of ["music_northpole", "music_carol_jingle_bells", "music_winter_menu"]) audio("music", n, 1024);
  for (const n of ["present_drop", "door_open", "jingle_sting", "horn_sleigh", "snow_drift", "pudding_wobble"]) audio("sfx", n, 60);

  // Store
  image(path.join(APP, "store/winter/feature-graphic-winter.png"), 1024, 500, 1024);
  image(path.join(APP, "store/winter/promo-event-card.png"), 1920, 1080, 2048);
}

if (!WINTER && !CREW) {
  stage = 6;
  const f2Model = (folder, name, maxTris, options = {}) =>
    glb(path.join(A, "models", folder, name + ".glb"), { maxTris, maxKB: 90, ...options });
  for (const [type, suffix, depth] of [["baguette", "_broken", 0.4], ["cheese", "_cut", 0.22],
    ["pizza", "_squashed", 0.56], ["soda", "_popped", 0.52]]) {
    const size = SH.cargoSize(type);
    icon("cargo_" + type);
    for (const variant of ["", suffix]) f2Model("cargo", "cargo_" + type + variant, 320, {
      check(m, bad) {
        const [w, h, d] = m.max.map((v, i) => v - m.min[i]);
        if (w > size.w + 0.015 || h > size.h + 0.02 || d > depth + 0.025) bad("exceeds the cargo envelope");
        if (!variant && (!near(w, size.w, 0.02) || !near(h, size.h, 0.02))) bad("does not match the cargo body");
      }
    });
  }
  const grounded = (m, bad) => { if (!near(m.min[1], 0, 0.01)) bad("origin is not at ground level"); };
  f2Model("road", "hay_stack", 300, {
    check(m, bad) {
      grounded(m, bad);
      if (!m.max.map((v, i) => v - m.min[i]).every((length, i) => near(length, [1.16, .64, 1.30][i], .02))) bad("does not match the in-game bale");
    }
  });
  f2Model("road", "hay_stack_broken", 300, { check: grounded });
  f2Model("road", "duck", 250, { nodes: ["head", "body"], check: grounded });
  for (const [name, budget, nodes] of [
    ["seesaw_plank", 200, []], ["seesaw_base", 300, []], ["awning", 300, []],
    ["mill_wheel", 600, ["wheel"]], ["windmill_sails", 500, ["sails"]],
    ["tray_gate", 400, ["arm"]], ["fair_gate", 1200, []], ["honey_gate", 1200, []],
  ]) f2Model("road", name, budget, { nodes });
  f2Model("toppers", "topper_moonpie", 300, { maxKB: 40, check: grounded });
  const plinth = (m, bad) => { if (!near(m.min[1], -1, 0.12)) bad("expected a one-metre ground plinth"); };
  // Duncan has no shop: his order ends at Mabel's Bakery.
  for (const customer of SH.CUSTOMERS.filter((c) => c.track !== "depot")) {
    const file = path.join(A, "models/road", "shop_" + customer.id + ".glb");
    f2Model("road", "shop_" + customer.id, 4000, { nodes: ["doorway", "sign"], scaledNodes: ["doorway"], check: plinth });
    if (!fs.existsSync(file)) continue;
    const door = readGlb(file).nodes.find((n) => n.name === "doorway");
    if (!door || door.mesh != null || door.translation?.[1] || door.scale?.[0] <= 0 || door.scale?.[1] <= 0
        || !door.scale || door.translation?.[0] >= 0) fail(file, "doorway must be an empty at the base of the front opening with width and height in its scale");
  }
  for (const part of ["wall_a", "wall_b", "wall_window", "door", "roof_red", "roof_thatch",
    "chimney", "awning", "sign_blank", "fence", "bunting", "lamp"]) {
    f2Model("props", "kit_" + part, 1500, part === "lamp" ? { materials: ["glow"] } : {});
  }
  f2Model("props", "windmill", 1500, { nodes: ["sails"], check: plinth });
  f2Model("props", "lighthouse", 1500, { nodes: ["beam"], check: plinth });
  f2Model("props", "silo", 1500, { check: plinth });
  f2Model("props", "bird", 650, { nodes: ["wing_l", "wing_r"] });
  for (const name of ["butterfly", "kite", "boat_small", "balloon_hot_air"]) f2Model("props", name, 650);
  f2Model("props", "firefly", 40, { materials: ["glow"] });
  for (const variant of "abcdef") f2Model("props", "crowd_" + variant, 650, { nodes: ["arm_l", "arm_r"] });
  f2Model("props", "crowd_duncan", 1200, { nodes: ["arm_r"], check: grounded });
  for (const type of ["ramp", "bridge", "ford", "slick", "wind", "bump", "pickup", "ducks", "hay",
    "seesaw", "sails", "rollers", "drop", "hill"]) icon("feature_" + type);
  for (const id of ["mabel", "dot", "comb", "yolanda", "pepper", "nora", "crust", "brie", "corgi"]) art("customer_" + id, 512, 512, 60);
  for (const id of ["bakery", "sand", "planks", "snow", "rock", "cobble"]) art("road_texture_" + id, 256, 256, 40);
  for (const id of ["dawn", "gold", "night"]) art("sky_backroads_" + id, 2048, 1024, 350);
  for (const id of ["harbour", "frost", "chilli", "market"]) art("testdrive_" + id, 1280, 720, 220);
  for (const id of ["tab_backroads", "topup"]) art(id, 1280, 400, 150);
  art("tab_honeyfestival", 1280, 400, 100);
  image(path.join(A, "ui", "goal_honeyfest.webp"), 128, 128, 10);
  for (const { id } of SH.REGIONS) {
    art("ridge_" + id + "_near", 2048, 512, 250);
    art("postcard_" + id, 800, 500, 90);
  }
  for (const sound of [
    "crate_knock", "crate_knock_1", "crate_knock_2", "crate_knock_3", "milk_clink_soft", "egg_tick",
    "jelly_wobble", "tin_rattle", "box_slide", "cheese_roll", "baguette_clatter", "soda_fizz", "soda_pop", "pizza_slide",
    "suspension_creak_1", "suspension_creak_2", "suspension_creak_3", "spring_bounce", "strap_strain", "gear_clunk",
    "reverse_beep", "tyre_chirp", "plank_rattle", "mud_squelch", "hay_crash", "seesaw_groan", "awning_boing", "gravel_spray",
    "ducks", "chickens", "sheep", "gulls", "crickets", "church_bell", "tram_bell", "market_chatter",
    "driver_whoop", "driver_gasp", "driver_uhoh", "star_1", "star_2", "star_3", "crumb", "near_miss", "stamp",
    "gate_open", "tick", "open", "close", "denied", "equip", "spray_can", "page_turn",
  ]) audio("sfx", sound, 60);
  for (let i = 1; i <= 5; i++) audio("sfx", "coin_combo_" + i, 60);
  for (const c of SH.CUSTOMERS) for (const mood of ["happy", "worried", "delighted"]) audio("sfx", c.id + "_" + mood, 60);
  for (const loop of ["wind_speed", "engine_strain"]) audio("road", loop, 260);
}

// ── Crew 1.2 (--crew) ──────────────────────────────────────────
if (CREW) {
  const markers = ["seat", "topper", "exhaust", "headlight", "plate", "bobble"];
  const groups = ["body", "glass", "lights_front", "lights_brake", "door", "tailgate", "strap", "axle_f", "axle_r"];
  const materials = ["detail", "paint", "trim", "glass", "lamp_front", "lamp_brake"];
  const epsilon = 0.001;
  const origin = [0, 0, 0];

  function rootOf(json, name, bad) {
    const roots = json.scenes[json.scene ?? 0].nodes;
    if (roots.length !== 1 || json.nodes[roots[0]].name !== name) bad(`expected one root named ${name}`);
    return json.nodes[roots[0]];
  }

  function checkFormat(file, json, bad) {
    const bytes = fs.readFileSync(file);
    if (bytes.readUInt32LE(4) !== 2 || json.asset.version !== "2.0") bad("expected binary glTF 2.0");
    if (json.cameras?.length || json.extensionsUsed?.includes("KHR_lights_punctual")) bad("contains cameras or lights");
    if (json.images?.length || json.textures?.length) bad("contains textures");
    const binary = 28 + bytes.readUInt32LE(12);
    for (const { primitives } of json.meshes) {
      for (const primitive of primitives) {
        if ((primitive.mode ?? 4) !== 4 || primitive.attributes.COLOR_0 == null) {
          bad("every primitive must be triangles with baked vertex colours");
          return;
        }
        const material = json.materials[primitive.material]?.name;
        if (material !== "paint" && material !== "trim") continue;
        const colour = json.accessors[primitive.attributes.COLOR_0];
        const view = json.bufferViews[colour.bufferView];
        const start = binary + (view.byteOffset ?? 0) + (colour.byteOffset ?? 0);
        const channels = colour.type === "VEC4" ? 4 : 3;
        const readers = { 5121: ["readUInt8", 1], 5123: ["readUInt16LE", 2], 5126: ["readFloatLE", 4] };
        const [reader, width] = readers[colour.componentType];
        const stride = view.byteStride ?? channels * width;
        for (let i = 0; i < colour.count; i++) {
          const offset = start + i * stride;
          const red = bytes[reader](offset);
          if (red !== bytes[reader](offset + width) || red !== bytes[reader](offset + 2 * width)) {
            bad(`${material} vertex colours must be neutral for game recolouring`);
            break;
          }
        }
      }
    }
  }

  // The Crew body uses Blender's uncompressed float POSITION buffers. Check
  // actual vertex coordinates so a broad primitive across multiple panels
  // cannot mask an intrusion into the cargo bed or tyre envelope.
  function visitVertices(file, json, visit) {
    const bytes = fs.readFileSync(file);
    const binary = 28 + bytes.readUInt32LE(12);
    function walk(index, at, group) {
      const node = json.nodes[index];
      const translation = at.map((v, i) => v + (node.translation ?? origin)[i]);
      const area = groups.includes(node.name) ? node.name : group;
      for (const primitive of json.meshes[node.mesh]?.primitives ?? []) {
        const positions = json.accessors[primitive.attributes.POSITION];
        const view = json.bufferViews[positions.bufferView];
        const start = binary + (view.byteOffset ?? 0) + (positions.byteOffset ?? 0);
        const stride = view.byteStride ?? 12;
        for (let i = 0; i < positions.count; i++) {
          const point = translation.map((v, axis) => v + bytes.readFloatLE(start + i * stride + 4 * axis));
          visit(area, point);
        }
      }
      for (const child of node.children ?? []) walk(child, translation, area);
    }
    for (const node of json.scenes[json.scene ?? 0].nodes) walk(node, origin);
  }

  function crewDriver(name) {
    const driver = path.join(A, "models/driver", `${name}_driver.glb`);
    glb(driver, {
      maxKB: 95, maxTris: 1800, maxMaterials: 1,
      check(m, bad, json) {
        checkFormat(driver, json, bad);
        const root = rootOf(json, name, bad);
        if (root.translation?.some((v) => Math.abs(v) > epsilon)) bad("driver root must be at the head centre");
        if (m.materials.length !== 1) bad("expected one material");
        const min = [-0.21, -0.39, -0.24], max = [0.26, 0.40, 0.27];
        if (m.min.some((v, i) => v < min[i] - epsilon) || m.max.some((v, i) => v > max[i] + epsilon)) {
          bad("driver exceeds the cab fit box");
        }
      }
    });
  }

  function crewImage(name, width, height, maxKB, alpha) {
    const file = path.join(A, "art", `${name}.webp`);
    if (!exists(file, maxKB)) return;
    const bytes = fs.readFileSync(file);
    if (bytes.length < 30 || bytes.toString("ascii", 0, 4) !== "RIFF" ||
        bytes.toString("ascii", 8, 12) !== "WEBP") {
      fail(file, "expected WebP");
      return;
    }
    const dimensions = imageSize(file);
    if (!dimensions || dimensions[0] !== width || dimensions[1] !== height) {
      fail(file, `expected ${width} × ${height}`);
    }
    if (alpha && (bytes.toString("ascii", 12, 16) !== "VP8X" || !(bytes[20] & 0x10))) {
      fail(file, "expected a WebP with an alpha channel");
    }
  }

  function crewPortrait(name) {
    crewImage(`crew_${name}`, 512, 512, 45, true);
  }

  function crewTruck(id, maxKB, maxTris) {
    const truck = path.join(A, "models/trucks", `${id}.glb`);
    glb(truck, {
      maxKB, maxTris, maxMaterials: 6, nodes: [...groups, ...markers], materials,
      check(m, bad, json) {
        checkFormat(truck, json, bad);
        rootOf(json, id, bad);
        const nodes = new Map(json.nodes.map((node) => [node.name, node]));
        for (const name of groups) {
          const hasMesh = (node) => node && (node.mesh != null || node.children?.some((i) => hasMesh(json.nodes[i])));
          if (!hasMesh(nodes.get(name))) bad(`${name} must have geometry`);
        }
        for (const name of markers) {
          const node = nodes.get(name);
          if (node?.mesh != null || node?.children?.length) bad(`${name} must be an empty marker`);
        }
        for (const [name, expected, tolerance] of [
          ["seat", [0.81, 1.02, 0.40], 0.05],
          ["axle_f", [1.05, -0.58, 0], epsilon],
          ["axle_r", [-0.95, -0.58, 0], epsilon],
        ]) {
          const actual = nodes.get(name)?.translation ?? origin;
          if (actual.some((v, i) => !near(v, expected[i], tolerance))) bad(`${name} has an incorrect position`);
        }
        if (m.min[0] < -1.8 - epsilon || m.max[0] > 2.15 + epsilon || m.max[1] > 1.65 + epsilon ||
            m.min[2] < -1.05 - epsilon || m.max[2] > 1.05 + epsilon) bad("truck exceeds the body limits");
        if (!near(m.min[2] + m.max[2], 0, 0.02)) bad("truck is not centred on z");

        let blockedBed = false, tyreClearance = false;
        const deckX = [];
        visitVertices(truck, json, (group, [x, y, z]) => {
          if (x < 0.35 - epsilon && y > 0.14 + epsilon && group !== "tailgate") blockedBed = true;
          if (group === "body" && near(y, 0.14, epsilon) && near(Math.abs(z), 0.90, 0.0001)) deckX.push(x);
          if (group === "axle_f" || group === "axle_r" || Math.abs(z) < 0.66 - epsilon ||
              Math.abs(z) > 0.98 + epsilon) return;
          for (const axleX of [-0.95, 1.05]) {
            const dx = Math.abs(x - axleX);
            if (dx < 0.50 && y < -0.58 + Math.sqrt(0.50 ** 2 - dx ** 2) + 0.22 - epsilon) tyreClearance = true;
          }
        });
        if (blockedBed) bad("geometry intrudes above the open cargo bed");
        if (!near(Math.min(...deckX), -1.41, epsilon) || !near(Math.max(...deckX), 0.31, epsilon)) {
          bad("bed floor must span x -1.41 to 0.31 at y 0.14 across the 1.80 m body");
        }
        if (tyreClearance) bad("tyre envelope has less than 0.22 m of overhead clearance");
      }
    });
  }

  let skipLoudness = false;
  function crewHorn(name) {
    const file = path.join(A, "audio/sfx", `horn_${name}.ogg`);
    if (!exists(file)) return;
    const bytes = fs.readFileSync(file);
    if (bytes.length >= 10000) fail(file, `${bytes.length} bytes, must be under 10,000`);
    let offset = 0;
    let granule = 0;
    let header;
    while (offset + 27 <= bytes.length && bytes.toString("ascii", offset, offset + 4) === "OggS") {
      const first = offset + 27;
      const payload = first + bytes[offset + 26];
      if (payload > bytes.length) break;
      header ??= bytes.subarray(payload, payload + 30);
      const size = bytes.subarray(first, payload).reduce((sum, lacing) => sum + lacing, 0);
      const nextPage = payload + size;
      if (nextPage > bytes.length) break;
      granule = Number(bytes.readBigUInt64LE(offset + 6));
      offset = nextPage;
    }
    if (offset !== bytes.length || !header || header.length < 30 ||
        header[0] !== 1 || header.toString("ascii", 1, 7) !== "vorbis") {
      fail(file, "expected a complete Ogg Vorbis stream");
      return;
    }
    const rate = header.readUInt32LE(12);
    if (header[11] !== 1 || rate !== 44100 || header.readInt32LE(20) !== 96000) {
      fail(file, "expected mono, 44.1 kHz and nominal 96 kbps");
    }
    if (granule <= 0 || granule / rate >= 0.95) fail(file, "expected duration under 0.95 s");
    if (skipLoudness) return;

    const meter = spawnSync("ffmpeg", ["-hide_banner", "-i", file, "-af",
      "volumedetect,apad=pad_dur=0.4,loudnorm=print_format=json", "-f", "null", "-"], { encoding: "utf8" });
    if (meter.error?.code === "ENOENT") {
      notes.push("ffmpeg unavailable. Ogg metadata checked. Check decoded loudness and true peaks separately.");
      skipLoudness = true;
      return;
    }
    const peak = meter.stderr?.match(/"input_tp"\s*:\s*"(-?\d+(?:\.\d+)?)"/)?.[1];
    const mean = meter.stderr?.match(/mean_volume:\s*(-?\d+(?:\.\d+)?) dB/)?.[1];
    if (meter.status !== 0 || peak == null || mean == null) fail(file, "could not measure decoded loudness");
    else {
      if (Number(peak) >= -2) fail(file, `true peak ${peak} dBTP must be below -2 dBTP`);
      notes.push(`horn_${name}: ${(granule / rate).toFixed(3)} s, ${mean} dBFS average, ${peak} dBTP peak`);
    }
  }

  crewDriver("hoptart");
  crewPortrait("hoptart");
  crewTruck("truck_rooute", 275, 5000);

  stage = 2;
  for (const id of ["subzero", "honeybeats", "snackspector"]) {
    crewDriver(id);
    crewPortrait(id);
  }
  for (const id of ["barkbq", "waffle", "booklava"]) crewPortrait(id);

  stage = 3;
  crewTruck("truck_rooute_lod1", 75, 1000);
  const wheel = path.join(A, "models/wheels/wheel_rooute.glb");
  glb(wheel, {
    maxKB: 30, maxTris: 700,
    check(m, bad, json) {
      checkFormat(wheel, json, bad);
      rootOf(json, "wheel", bad);
      if (m.min.some((v, i) => !near(v + m.max[i], 0, epsilon))) bad("wheel hub is not centred");
      if (!near(m.max[0] - m.min[0], 1, epsilon) || !near(m.max[1] - m.min[1], 1, epsilon)) {
        bad("expected 0.50 m tyre radius");
      }
      if (!near(m.max[2] - m.min[2], 0.32, epsilon)) bad("expected 0.32 m tyre width");
    },
  });
  crewImage("portrait_rooute", 640, 360, 35, true);
  crewImage("crew_meet", 1024, 576, 60, false);
  crewImage("manager_duncan", 512, 512, 60, true);
  crewImage("unlock_hero_crew", 1280, 720, 110, false);
  for (const id of ["hoptart", "subzero", "honeybeats", "snackspector", "rooute"]) crewHorn(id);
}

// ── Totals ────────────────────────────────────────────────────────
function folderKB(dir) {
  if (!fs.existsSync(dir)) return 0;
  return fs.readdirSync(dir, { withFileTypes: true }).reduce((n, e) => n + (e.isDirectory() ? folderKB(path.join(dir, e.name)) : fs.statSync(path.join(dir, e.name)).size / 1024), 0);
}
for (const [dir, limitMB] of (CREW ? [] : [["models", 13], ["art", 5], ["ui", 1], ["audio", 19]])) {
  const mb = folderKB(path.join(A, dir)) / 1024;
  notes.push(`${dir}: ${mb.toFixed(1)} MB of ${limitMB} MB`);
  if (mb > limitMB) problems.push(`assets/${dir}: ${mb.toFixed(1)} MB, limit ${limitMB} MB`);
}

if (WINTER && !CREW) {
  // The whole batch is held to 7 MB (brief section 2). Files are spread over shared folders, so add up what the batch names.
  const winterKB = [path.join(A, "models/winter"), path.join(A, "art/fx")].reduce((n, d) => n + folderKB(d), 0)
    + ["models/trucks/truck_sleigh.glb", "models/trucks/reindeer_team.glb", "models/cargo/cargo_present_red.glb", "models/cargo/cargo_present_green.glb",
      "models/cargo/cargo_present_blue.glb", "models/cargo/cargo_present_crushed.glb", "models/cargo/cargo_sack.glb", "models/cargo/cargo_pudding.glb",
      "models/cargo/cargo_pudding_ruined.glb", "models/toppers/topper_santa_hat.glb", "models/toppers/topper_antlers.glb", "models/toppers/topper_star.glb",
      "art/sky_northpole.webp", "art/ridge_northpole.webp", "art/region_northpole.webp", "art/event_winter.webp", "art/advent_bg.webp", "art/portrait_sleigh.webp",
      "art/customer_santa.webp", "art/customer_tinsel.webp", "audio/engine/sleigh_idle.ogg", "audio/engine/sleigh_drive.ogg", "audio/music/music_northpole.ogg", "audio/music/music_carol_jingle_bells.ogg",
      "audio/music/music_winter_menu.ogg", ...["present_drop", "door_open", "jingle_sting", "horn_sleigh", "snow_drift", "pudding_wobble"].map((n) => `audio/sfx/${n}.ogg`),
      ...["event_winter", "advent", "feature_dropoff", "feature_drift", "cargo_present", "cargo_sack", "cargo_pudding", "truck_sleigh",
        "goal_sleigh", "goal_presents", "goal_advent", "goal_christmas_eve", "goal_workshop"].map((n) => `ui/${n}.webp`)]
      .reduce((n, f) => n + (fs.existsSync(path.join(A, f)) ? fs.statSync(path.join(A, f)).size / 1024 : 0), 0);
  notes.push(`winter batch: ${(winterKB / 1024).toFixed(1)} MB of 7 MB`);
  if (winterKB / 1024 > 7) problems.push(`winter batch: ${(winterKB / 1024).toFixed(1)} MB, limit 7 MB`);
}
console.log(`${CREW ? `Crew through Wave ${Math.min(upto, crewWaves)}` : WINTER ? `Winter W1 to ${upto}` : `Milestones 1 to ${upto}`}: found ${found} files, ${missing} missing${later ? `, ${later} belong to later milestones` : ""}.`);
notes.forEach((n) => console.log("  " + n));
if (problems.length) {
  const shown = process.argv.includes("--all") ? problems : problems.slice(0, 40);
  console.log(`\n${problems.length} problem(s):`);
  shown.forEach((p) => console.log("  " + p));
  if (shown.length < problems.length) console.log("  ... run with --all for the rest");
  process.exit(1);
}
console.log("All assets pass.");
