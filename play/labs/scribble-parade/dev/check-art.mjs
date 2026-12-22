// Checks every pal and place folder against what the game needs. node dev/check-art.mjs [folder]
// Give a folder such as pals/ted-e-bear to check new art before it is in catalogue.json.
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("../", import.meta.url)), bad = [], at = (...p) => path.join(root, ...p), list = JSON.parse(fs.readFileSync(at("catalogue.json")));
const folders = process.argv[2] ? [process.argv[2].replace(/\/$/, "")] : [...list.pals.map(p => "pals/" + p.id), ...list.places.map(p => "places/" + p.id), ...(list.gifts || []).map(p => "gifts/" + p.id)];
function glb(file) { const b = fs.readFileSync(file); if (b.toString("ascii", 0, 4) !== "glTF") throw new Error("is not a GLB"); const j = JSON.parse(b.toString("utf8", 20, 20 + b.readUInt32LE(12))); return { kb: b.length / 1024, nodes: j.nodes.filter(n => n.mesh !== undefined), images: j.images?.length || 0, tris: j.nodes.reduce((a, n) => a + (n.mesh === undefined ? 0 : j.meshes[n.mesh].primitives.reduce((s, p) => s + j.accessors[p.indices].count / 3, 0)), 0), painted: j.meshes.every(m => m.primitives.every(p => p.attributes.COLOR_0 !== undefined)), once: j.nodes.every(n => !n.scale && !n.rotation) }; }
const size = file => { const b = fs.readFileSync(file); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
for (const f of folders) {
  const no = (ok, what) => { if (!ok) bad.push(`${f}: ${what}`); }, need = n => { const ok = fs.existsSync(at(f, n)); no(ok, "missing " + n); return ok; };
  const model = (file, tris, kb) => { const m = glb(at(f, file)); no(m.tris <= tris, `${file} has ${m.tris} triangles, limit ${tris}`); no(m.kb <= kb, `${file} is ${m.kb | 0} KB, limit ${kb}`); no(m.painted, file + " needs vertex colours on every mesh"); no(!m.images, file + " must not contain textures"); no(m.once, file + " has unapplied scale or rotation"); console.log(`${f}/${file}: ${m.tris} triangles, ${m.kb | 0} KB`); return m.nodes.map(n => n.name); };
  if (f.startsWith("gifts/")) {
    if (!need("gift.json")) continue; const d = JSON.parse(fs.readFileSync(at(f, "gift.json"))), numbers = [...d.shapes, ...(d.lines || [])].join(" ").match(/-?[\d.]+/g).map(Number);
    no(["fly", "float", "wave", "wear"].includes(d.use), `cannot be used to ${d.use}`); no(["card", "round"].includes(d.form), `form must be card or round, not ${d.form}`); no(d.shapes.length >= 1 && d.shapes.length <= 16, `${d.shapes.length} shapes, wanted 1 to 16`); no([...d.shapes, ...(d.lines || [])].every(s => /^M/.test(s)) && d.shapes.every(s => /Z\s*$/i.test(s)), "each shape must start with M and end with Z");
    no(Math.min(...numbers) >= 0 && Math.max(...numbers) <= 1000, "keep every number from 0 to 1000"); no(d.grip?.length === 2, "needs a grip point"); no(d.size >= .5 && d.size <= 1.4, "size must be from 0.5 to 1.4"); console.log(`${f}: ${d.shapes.length} shapes, ${d.form}, ${d.use}`);
  } else if (f.startsWith("pals/")) {
    if (!["toy.glb", "toy-lite.glb", "ink.png", "map.png", "meta.json"].map(need).every(Boolean)) continue; const meta = JSON.parse(fs.readFileSync(at(f, "meta.json"))), names = Object.keys(meta.parts).sort();
    for (const [file, tris, kb] of [["toy.glb", 40000, 1100], ["toy-lite.glb", 16500, 450]]) no(model(file, tris, kb).sort().join() === names.join(), file + " parts differ from meta.json");
    for (const p of ["ink.png", "map.png"]) no(size(at(f, p)).join() === "1024,1024", p + " must be 1024 x 1024");
    for (const r of ["body", "head", "eyes"]) no(meta.parts[r], `needs a part called ${r}`); const ids = new Set();
    for (const [n, p] of Object.entries(meta.parts)) { no(p.id > 0 && p.id < 32 && !ids.has(p.id), `${n} needs its own id from 1 to 31`); ids.add(p.id); no(n === "body" ? !p.parent : meta.parts[p.parent], `${n} needs a parent part`); no(p.fixed || meta.regions[p.region], `${n} has no region on the page`); let up = n, k = 0; while ((up = meta.parts[up]?.parent) && k++ < 40); no(k < 40, n + " is its own ancestor"); }
    const shapes = Object.entries(meta.regions).filter(([r]) => r !== "0"); for (const [r, q] of shapes) { no(+r < 30, `region ${r} is above 29`); no(q.area >= 1500, `region ${r} is too small for a finger (${q.area})`); } no(shapes.length >= 8 && shapes.length <= 26, `${shapes.length} shapes to colour, wanted 8 to 26`);
    for (const a of ["mouth", "tail"]) no(meta.anchors?.[a]?.length === 3, `needs anchors.${a}`); no(meta.page === 1024 && meta.frame?.size > 0, "page or frame is wrong");
  } else {
    if (!["place.glb", "place.json", ...(list.places.length > 1 ? ["card.webp"] : [])].map(need).every(Boolean)) continue; const parts = new Set(model("place.glb", 85000, 2000)), d = JSON.parse(fs.readFileSync(at(f, "place.json")));
    for (const q of d.props) { for (const n of [...(q.parts || []), ...(q.items || []), ...(q.ride || []), q.sway, q.hinge, q.lid].filter(Boolean)) no(parts.has(n), `${q.id} names a missing part ${n}`); no(["fall", "bounce", "lift", "spin", "open"].includes(q.do), `${q.id} cannot ${q.do}`); no(q.hit?.length && q.hit.every(h => h.length === 4), `${q.id} needs a touch area`); }
    for (const n of Object.keys(d.snacks)) no(parts.has("snack_" + n), `snack_${n} is missing`); no(Object.keys(d.snacks).length === 3, "needs three snacks"); no(d.props.length >= 3, "needs at least three things to tap"); no(d.sky?.length === 3 && d.fog, "needs sky and fog colours");
  }
}
if (bad.length) { console.log("PROBLEMS\n" + bad.join("\n")); process.exit(1); } console.log("art is ready");
