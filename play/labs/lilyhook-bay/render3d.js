import {resident,residentSwim} from "./residents.js";
import {specimen,profiles,ids} from "./specimens.js";
import {aquarium} from "./aquarium.js";
import {findMesh} from "./finds.js";
import {landscape,shoreKit} from "./shoreline.js";
import {cove,scenery as waterShader} from "./cove.js";
import { habitat } from "./habitat.js";
/* Lilyhook Bay renderer (phase 2). Two scenes share one WebGL renderer:
 *   pond  the pier and a cutaway slice of the current water. World x is the
 *         engine's x, world y is minus the engine's depth, depth offsets preserve projected centres.
 *         setWater() repaints it for each water and weather.
 *   tank  one of five tanks on a desk, with the fish and decorations in it.
 * Lily Pond uses baked Blender geometry with procedural fallbacks. */
import {swimmer,steer,advance,haul,swimLane} from "./swimming.js";
import { lilyArt } from "./glb.js";
import * as THREE from "./vendor/three.module.min.js";
import { finishMotion, buildFishGeometry, swimMaterial, swimTime } from "./fish.js";

const BB = window.LilyhookBay;
const ROD_TIP = new THREE.Vector3(2.3, 4.1, 0.3);
const SLICE = BB.SLICE;

function col(h) { return new THREE.Color(h); }
function std(c, o = {}) { return new THREE.MeshStandardMaterial(Object.assign({ color: col(c), roughness: 0.8 }, o)); }
const VS_UV = "varying vec2 vu; void main(){ vu=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }";

export function createRenderer(canvas, opts = {}) {
  let economy = opts.quality === "low";
  const low = opts.quality === "low";
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !low, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, low ? 1 : opts.quality === "standard" ? 1.5 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const camera = new THREE.PerspectiveCamera(38, 1, 3, 180);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v3 = new THREE.Vector3(), s3 = new THREE.Vector3();
  let seed = 20261217;
  const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

  /* ---------------- fish ---------------- */
  const art = lilyArt(window.LilyhookArt,low);
  const originalSwim=art.swim;
  art.swim=id=>profiles[ids.indexOf(id)]||residentSwim(id)||originalSwim(id);
  const tier=value=>typeof value==="boolean"?(value?2:0):(value??0);
  const fishGeo = {}, fishMat = {}, glowMats = [];
  function speciesKey(sp, rare) {
    return BB.BY_ID[sp]?sp+"#"+tier(rare):sp; }
  function bonusGeometry(sp,level) {
    const [body,belly,accent]=[
      ["#809743","#fff5cc","#224633"],["#469980","#fff9cc","#14384c"],
      ["#5285c6","#d7fafa","#1b3152"],["#c58740","#ffebba","#5c2920"],
      ["#ef642b","#ffdd8e","#712b24"],["#603c9f","#9aefdc","#231d47"]
    ][level];
    const look={...BB.BY_ID[sp].look};
    if(sp==="bass")Object.assign(look,{body,belly,accent,pattern:"bass"});
    else if(level>0){
      for(const [key,c] of Object.entries({body,belly,accent}))
        look[key]=new THREE.Color(look[key]).lerp(new THREE.Color(c),level===1?.26:.5);
    }
    look.resident=!!BB.BY_ID[sp].spot;
    const geo=buildFishGeometry(look,false);
    const p=geo.attributes.position,coat=new Float32Array(p.count*4);
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i);
      coat.set([(x+.42)/.92,y/.18,level+1,x>-.42 && x<.29 && Math.abs(y)<.16?1:0],i*4);
    }
    return geo.setAttribute("coat",new THREE.BufferAttribute(coat,4));
  }
  function geoFor(sp, rare, animate=false) {
    const k = speciesKey(sp, rare)+(animate?":tank":"");
    if (!fishGeo[k]) { const s = BB.BY_ID[sp]; fishGeo[k] = s?.spot && resident(sp,tier(rare),low,animate) || (s?.spot || sp==="bass"?bonusGeometry(sp,tier(rare)):ids.includes(sp)?specimen(sp,tier(rare),low,animate):art.geometry(sp, tier(rare), animate) || buildFishGeometry(Object.assign({ seed: sp.length * 1.7 }, s.look), tier(rare)>=2)); }
    return fishGeo[k];
  }
  // Glowing fish draw after the darkness veil, so they shine in the deep.
  function matFor(sp, caught) {
    const k = sp + (caught ? ":c" : "");
    if (!fishMat[k]) {
      const s = BB.BY_ID[sp];
      fishMat[k] = swimMaterial({ ...art.swim(sp), rate: (caught ? 16 : art.swim(sp)?.rate ?? 4 + s.speed * 2.5), amp: caught ? 0.09 : art.swim(sp)?.amp ?? 0.05, glow: s.look.glow ? 0.3 : 0, rim: s.look.glow ? "#fff1b0" : "#cdeeff" });
      if (s.look.glow) { fishMat[k].transparent = true; fishMat[k].fog = false; glowMats.push(fishMat[k]); }
    }
    return fishMat[k];
  }

  /* ---------------- pond ---------------- */
  const pond = new THREE.Scene();
  const shores=habitat(pond,low), reef=cove(pond,low);
  const hemi = new THREE.HemisphereLight(col("#ffe9c4"), col("#2b7378"), 1.25);
  const sun = new THREE.DirectionalLight(col("#ffd59a"), 2.4);
  sun.position.set(-8, 14, 10);
  pond.add(hemi, sun);
  pond.fog = new THREE.Fog(col("#f0c48a"), 60, 220);

  // Sky, sun or moon, stars.
  const skyU = { uPondSky: { value: false }, uA: { value: col("#ffc785") }, uB: { value: col("#fa9a6b") }, uC: { value: col("#739ed9") } };
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(400, 120), new THREE.ShaderMaterial({
    uniforms: skyU, depthWrite: false, fog: false,
    vertexShader: "varying float vy; void main(){ vy = position.y; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }",
    fragmentShader: "uniform bool uPondSky; uniform vec3 uA,uB,uC; varying float vy; void main(){ float t = clamp(uPondSky ? (vy+50.)/99. : (vy+10.)/60.,0.,1.); vec3 col = t<0.35? mix(uA,uB,t/0.35) : mix(uB,uC,(t-0.35)/0.65); gl_FragColor=vec4(col,1.); }"
  }));
  sky.position.set(0, 50, -80); pond.add(sky);
  const sunDisc = new THREE.Mesh(new THREE.CircleGeometry(5, 32), new THREE.MeshBasicMaterial({ color: col("#fff3c8"), fog: false }));
  sunDisc.position.set(-22, 9, -79); pond.add(sunDisc);
  const glow = new THREE.Mesh(new THREE.CircleGeometry(16, 32), new THREE.MeshBasicMaterial({ color: col("#ffd28a"), transparent: true, opacity: 0.35, fog: false, depthWrite: false }));
  glow.position.set(-22, 9, -79.5); pond.add(glow);
  const STARS = 160, starPos = new Float32Array(STARS * 3);
  for (let i = 0; i < STARS; i++) { starPos[i * 3] = (rand() - 0.5) * 220; starPos[i * 3 + 1] = 8 + rand() * 50; starPos[i * 3 + 2] = -78; }
  const starGeo = new THREE.BufferGeometry(); starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: col("#fff8e0"), size: 0.45, fog: false, transparent: true, opacity: 0.85 }));
  pond.add(stars);

  // Far shore: hills and instanced trees (one draw per material).
  const hills = new THREE.Group(); pond.add(hills);
  const hillMats = [std("#6b9252"), std("#7fa35a"), std("#7fa35a")];
  [[-30, -6, -60, 40, 14], [20, -7, -55, 36, 12], [-4, -8, -40, 30, 9]].forEach(([x, y, z, sx, sy], i) => {
    const h = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), hillMats[i]); h.scale.set(sx, sy, 10); h.position.set(x, y, z); hills.add(h);
  });
  const TREES = 16;
  const crowns = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), std("#ffffff"), TREES);
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.15, 0.22, 1.6, 6), std("#7a5136"), TREES);
  for (let i = 0; i < TREES; i++) {
    const x = -34 + i * 4.6 + Math.sin(i * 7) * 1.5, z = -30 - (i % 3) * 5, s = 1.2 + (i % 4) * 0.35;
    crowns.setMatrixAt(i, m4.compose(v3.set(x, 1.6 + s * 1.2, z), q.identity(), s3.set(s * 1.3, s * 1.6, s * 1.3)));
    crowns.setColorAt(i, col("#4f7d47"));
    trunks.setMatrixAt(i, m4.compose(v3.set(x, 0.8, z), q.identity(), s3.set(1, 1, 1)));
  }
  pond.add(crowns, trunks);
  // Stone lanterns on the shore (Lantern Garden).
  const shoreLanterns = new THREE.Group();
  const stoneMat = std("#9a988c", { roughness: 0.95 }), lampGlowMat = new THREE.MeshBasicMaterial({ color: col("#ffcf80") });
  for (const [x, z] of [[-12, -6], [-17, -9], [10.5, -7], [15, -10]]) {
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, 1.2, 6), stoneMat);
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.6, 0.8), stoneMat); box.position.y = 0.9;
    const light = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.38, 0.84), lampGlowMat); light.position.y = 0.9;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.75, 0.5, 4), stoneMat); roof.position.y = 1.45; roof.rotation.y = Math.PI / 4;
    g.add(base, box, light, roof); g.position.set(x, 0.6, z); shoreLanterns.add(g);
  }
  pond.add(shoreLanterns);

  // Water: a back wall that carries depth colour, caustics and light beams.
  const waterU = {
    uTime: { value: 0 }, uTop: { value: col("#54a899") }, uMid: { value: col("#1f6b78") }, uDeep: { value: col("#081f33") },
    uLily: {value:false}, uQuarter:{value:col("#0aa69e")},
    uTiles:{value:art.water?.caustic || null}, uShaft:{value:art.water?.beam || null},
    uCaus: { value: 1 }, uBeam: { value: 1 }
  };
  const back = new THREE.Mesh(new THREE.PlaneGeometry(40, SLICE + 6, 1, 1), new THREE.ShaderMaterial({
    uniforms: waterU, fog: false,
    vertexShader: "varying vec3 wp; void main(){ wp=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.); }",
    fragmentShader: `uniform float uTime, uCaus, uBeam; uniform vec3 uTop, uMid, uDeep, uQuarter; uniform bool uLily; uniform sampler2D uTiles; varying vec3 wp;
      float c(vec2 p){ float v=0.; for(int i=0;i<3;i++){ p += vec2(sin(p.y*1.3+uTime*.6), cos(p.x*1.1-uTime*.5)); v += 1./(1.+12.*abs(sin(p.x)*sin(p.y))); p*=1.7; } return v/3.; }
      void main(){
        float d = clamp(-wp.y/60., 0., 1.);
        vec3 col = d<.4 ? mix(uTop,uMid,d/.4) : mix(uMid,uDeep,(d-.4)/.6);
        if(uLily){
          col = d < .25 ? mix(uTop,uQuarter,d*4.) : d < .5 ? mix(uQuarter,uMid,d*4.-1.) : mix(uMid,uDeep,d*2.-1.);
          vec2 uv=wp.xy*.094;
          float tile = texture2D(uTiles,uv+vec2(uTime*.018,sin(uv.x*4.+uTime*.31)*.035)).r;
          float ray=wp.x+wp.y*.46+.25*sin(uTime*.33);
          float light=pow(.5+.5*sin(ray*.97),5.)*(.67+.33*sin(5.*ray));
          col += vec3(.55,.39,.11)*light*uBeam*(1.-smoothstep(.0,.54,d));
          col += vec3(.32,.48,.27)*tile*.29*uCaus*(1.-smoothstep(.0,.48,d));
          col *= 1.-smoothstep(2.6,9.,abs(wp.x))*.38;
          gl_FragColor=vec4(pow(col,vec3(.52)),1.);
          return;
        }
        float ca = c(wp.xy*.55) * (1.-smoothstep(.0,.45,d));
        col += vec3(.75,.95,.8)*pow(ca,3.)*.55*uCaus;
        float beam = sin((wp.x + wp.y*.45)*.55 + sin(uTime*.3)*.6) * .5 + .5;
        beam = pow(beam, 6.) * (1.-smoothstep(.0,.55,d)) * .22 * uBeam;
        col += vec3(1.,.92,.7)*beam;
        gl_FragColor = vec4(col,1.);
      }`
  }));
  back.position.set(0, -(SLICE + 6) / 2 + 0.01, -3.2); pond.add(back);
  // Light beams in front of the fish, additive, one instanced draw.
  const beamMat = new THREE.ShaderMaterial({
    uniforms: waterU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    vertexShader: "varying vec2 vu; void main(){ vu=uv; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }",
    fragmentShader: "uniform float uTime, uBeam; uniform bool uLily; uniform sampler2D uShaft; varying vec2 vu; void main(){ float a = smoothstep(0.,.3,vu.x)*smoothstep(1.,.7,vu.x)*pow(vu.y,1.6)*(.6+.4*sin(uTime*.7+vu.x*3.)); if(uLily) a=texture2D(uShaft,vu).r; gl_FragColor=vec4(vec3(1.,.93,.72)*a*.16*uBeam,1.); }"
  });
  const beams = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 26), beamMat, 4);
  for (let i = 0; i < 4; i++) beams.setMatrixAt(i, m4.compose(v3.set(-6 + i * 4.2, -12, 1.2 - i * 0.6), q.setFromEuler(e.set(0, 0, -0.38)), s3.set(2.2 + i * 0.6, 1, 1)));
  beams.frustumCulled = false;
  pond.add(beams);
  beams.visible = !low;
  // Floor.
  const floorMat = std("#c9a46e");
  const floor = new THREE.Mesh(new THREE.BoxGeometry(40, 2, 9, 40, 1, 6), floorMat);
  { const p = floor.geometry.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setY(i, 1 + Math.sin(p.getX(i) * 0.8) * 0.25 + Math.sin(p.getZ(i) * 1.3 + p.getX(i)) * 0.15); floor.geometry.computeVertexNormals(); }
  floor.position.set(0, -SLICE - 1.6, -0.5); pond.add(floor);
  // Banks: instanced rocks down both sides of the slice.
  const ROCKS = 190;
  const rocks = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), std("#ffffff", { flatShading: true, roughness: 0.95 }), ROCKS);
  const rockY = [];
  for (let i = 0; i < ROCKS; i++) {
    const side = i % 2 ? 1 : -1, y = -((i / ROCKS) * (SLICE + 2)) - rand() * 1.5;
    const r = 0.9 + rand() * 1.6;
    v3.set(side * (BB.HALF + 0.8 + r * 0.8 + rand() * 0.8), Math.min(y, -r * 0.8), -3.0 + rand() * 1.8);
    q.setFromEuler(e.set(rand() * 3, rand() * 3, rand() * 3)); s3.set(r, r * (0.7 + rand() * 0.4), r);
    rocks.setMatrixAt(i, m4.compose(v3, q, s3)); rocks.setColorAt(i, col("#6f7e6a")); rockY.push(y);
  }
  pond.add(rocks);
  // Ruin columns on the banks of the Midnight Deep.
  const ruins = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.45, 0.55, 1, 8), std("#6a6888", { roughness: 0.9 }), 12);
  for (let i = 0; i < 12; i++) {
    const side = i % 2 ? 1 : -1, h = 3 + rand() * 6;
    ruins.setMatrixAt(i, m4.compose(v3.set(side * (BB.HALF + 1.3 + rand() * 1.5), -8 - i * 4.2 - rand() * 2 + h / 2 - 2, -2.2 + rand()), q.setFromEuler(e.set(0, 0, (rand() - 0.5) * 0.3)), s3.set(1, h, 1)));
  }
  pond.add(ruins);
  // Weed ribbons that sway, instanced. Kelp Cove's grow tall.
  const weedU = { uTime: waterU.uTime };
  const weedMat = std("#ffffff", { side: THREE.DoubleSide });
  weedMat.onBeforeCompile = (sh) => { sh.uniforms.uTime = weedU.uTime; sh.vertexShader = "uniform float uTime;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n float ph = instanceMatrix[3].x*1.3 + instanceMatrix[3].y*.7; transformed.x += sin(uTime*1.3 + ph + position.y*1.6) * .18 * (position.y+1.);"); };
  const weedGeo = new THREE.PlaneGeometry(0.35, 2, 1, 6); weedGeo.translate(0, 1, 0);
  const WEEDS = 90;
  const weeds = new THREE.InstancedMesh(weedGeo, weedMat, WEEDS);
  const weedBase = [];
  for (let i = 0; i < WEEDS; i++) {
    const side = i % 2 ? 1 : -1, onFloor = i < 30;
    weedBase.push({ x: onFloor ? -7 + rand() * 14 : side * (BB.HALF + 0.2 + rand() * 0.8), y: onFloor ? -SLICE - 0.4 : -2 - rand() * (SLICE - 4), z: -1.8 + rand() * 1.2, s: 0.8 + rand() * 1.6 });
    weeds.setColorAt(i, col("#4f8a46"));
  }
  pond.add(weeds);

  // Surface, lily pads, reeds.
  // Bridge the painted horizon at z=-11 and the underwater plate at
  // z=-3.15. Keep the distant water opaque until it covers the plate.
  // Filter the glints in screen space instead of moving tiny intersecting
  // solids through the water. One pass also avoids a separate hard edge.
  const surfaceMat = new THREE.ShaderMaterial({
    transparent:true, side:THREE.DoubleSide, depthWrite:false, forceSinglePass:true,
    uniforms:{tint:{value:col("#5fb3a6")},farTint:{value:col("#0b7280")},clock:{value:0}},
    vertexShader:VS_UV,
    fragmentShader:`varying vec2 vu;
      uniform vec3 tint,farTint;
      uniform float clock;
      void main(){
        float x=(vu.x-.5)*60., d=1.-vu.y;
        float phase=52.*d+.8*sin(3.*x+clock*.9)+.5*sin(x*6.-clock*.67);
        float gleam=smoothstep(.74,.99,sin(phase))*(1.-smoothstep(.6,2.7,fwidth(phase)));
        float light=.5+.5*sin(4.*x+13.*d+clock*.6);
        vec3 color=mix(farTint,tint,smoothstep(0.,.88,d));
        color+=vec3(.22,.21,.13)*gleam*light*smoothstep(.01,.25,d);
        float alpha=1.-.77*smoothstep(.57,1.,d);
        gl_FragColor=vec4(color,alpha);
        #include <colorspace_fragment>
      }`
  });
  const surface = new THREE.Mesh(new THREE.PlaneGeometry(60, 14), surfaceMat);
  surface.rotation.x = -Math.PI / 2; surface.position.set(0, 0, -4); pond.add(surface);
  const padSpots = [[-5.5, -1.5, 0.9], [-3.6, 0.8, 0.6], [-7.2, 1.2, 0.7], [-1.2, -2.4, 0.8], [0.8, 1.6, 0.5], [-8.6, -2.6, 1.1], [5.4, -3.2, 0.7]];
  const pads = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 20, 0.3, Math.PI * 2 - 0.5), std("#5f9a3e", { roughness: 0.6 }), padSpots.length);
  for (let i = 0; i < padSpots.length; i++) { const [x, z, r] = padSpots[i]; pads.setMatrixAt(i, m4.compose(v3.set(x, 0.04, z), q.setFromEuler(e.set(-Math.PI / 2, 0, i * 1.7)), s3.set(r, r, r))); }
  const lilies = new THREE.Group();
  const flowerMat = std("#f6a5c0", { roughness: 0.5 }), flowerMid = std("#ffd86b");
  for (const [x, z] of [[-5.3, -1.3], [-8.4, -2.4]]) {
    const f = new THREE.Group();
    const petals = new THREE.InstancedMesh(new THREE.ConeGeometry(0.16, 0.45, 5), flowerMat, 6);
    for (let k = 0; k < 6; k++) petals.setMatrixAt(k, m4.compose(v3.set(Math.cos(k) * 0.14, 0.2, Math.sin(k) * 0.14), q.setFromEuler(e.set(Math.sin(k) * 0.5, 0, Math.cos(k) * 0.5)), s3.set(1, 1, 1)));
    const mid = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), flowerMid); mid.position.y = 0.2;
    f.add(petals, mid); f.position.set(x, 0.02, z); lilies.add(f);
  }
  lilies.add(pads); pond.add(lilies);
  const REEDS = 14;
  const reedStems = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.04, 0.06, 1, 5), std("#7d9a4a"), REEDS);
  const reedTops = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.09, 0.4, 3, 6), std("#8a5a34"), REEDS);
  for (let i = 0; i < REEDS; i++) {
    const x = -11.5 + rand() * 3.5, z = -3 + rand() * 4, h = 2 + rand() * 1.8;
    reedStems.setMatrixAt(i, m4.compose(v3.set(x, h / 2 - 0.3, z), q.setFromEuler(e.set(0, 0, (rand() - 0.5) * 0.2)), s3.set(1, h, 1)));
    reedTops.setMatrixAt(i, m4.compose(v3.set(x, h - 0.2, z), q.identity(), s3.setScalar(i % 2 ? 1 : 0.001)));
  }
  pond.add(reedStems, reedTops);
  // The pier: planks and posts instanced.
  const pier = new THREE.Group();
  const postMat = std("#7a5134");
  const planks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.62, 0.18, 4), std("#ffffff"), 9);
  for (let i = 0; i < 9; i++) {
    planks.setMatrixAt(i, m4.compose(v3.set(3.4 + i * 0.66, 0.9, -0.4), q.setFromEuler(e.set((rand() - 0.5) * 0.03, 0, 0)), s3.set(1, 1, 1)));
    planks.setColorAt(i, col(i % 2 ? "#b07a4a" : "#9c6a3e"));
  }
  const posts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.18, 4.5, 8), postMat, 7);
  let pi = 0;
  for (const x of [3.3, 6.0, 8.8]) for (const z of [-2.2, 1.4]) posts.setMatrixAt(pi++, m4.compose(v3.set(x, -1.2, z), q.identity(), s3.set(1, 1, 1)));
  posts.setMatrixAt(pi, m4.compose(v3.set(8.4, 2.1, -1.8), q.identity(), s3.set(0.37, 0.49, 0.37)));
  pier.add(planks, posts);
  const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.26, 0.5, 12), std("#5fa1b3", { metalness: 0.3, roughness: 0.4 })); bucket.position.set(6.2, 1.25, 0.6); pier.add(bucket);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8), new THREE.MeshBasicMaterial({ color: col("#ffe3a0") })); lamp.position.set(8.4, 3.3, -1.8); pier.add(lamp);
  // Rod resting on the rail, tip over the water.
  const rodBase = new THREE.Vector3(5.6, 1.1, 0.5);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.06, rodBase.distanceTo(ROD_TIP), 6), std("#6b4428"));
  rod.position.copy(rodBase).add(ROD_TIP).multiplyScalar(0.5);
  rod.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), ROD_TIP.clone().sub(rodBase).normalize());
  pier.add(rod);
  const reel = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.12, 12), std("#d9dde0", { metalness: 0.6, roughness: 0.3 }));
  reel.position.copy(rodBase).lerp(ROD_TIP, 0.12); reel.rotation.x = Math.PI / 2; pier.add(reel);
  pond.add(pier);
  const docks={}, pending=new Set();
  let dock, environment, currentWeather,bank,bankKey,variant=0;
  const rodPoint=ROD_TIP.clone();
  const variations={};
  function visit(id){
    if(!docks[id]) {
      const group=art.pier(id);
      if(group){
        if(!opts.pierReview){
          for(const o of group.children)o.visible=false;
          group.userData.shore=shoreKit(id);
          group.add(group.userData.shore.root);
        }
        const host=art.model("host-"+id);
        if(host){
          host.position.set(4.12,1.59,.38);
          host.rotation.y=-.48;
          if(group.userData.shore){
            host.position.y+=.14;host.scale.multiplyScalar(1.24);
            group.userData.shore.rig.add(host);
          }else group.add(host);
        }
        docks[id]=group;
        pond.add(group);
      }else if(!pending.has(id) && !window.LilyhookArt?.["pier_"+id] && !location.protocol.startsWith("file")){
        pending.add(id);
        const script=document.createElement("script");
        script.src="assets/pier-"+id+".js";
        script.onload=()=>{ if(water.id===id)setWater(id,currentWeather,environment); };
        script.onerror=()=>pending.delete(id);
        document.head.append(script);
      }
    }
    if(dock)dock.visible=false;
    dock=docks[id];
    if(dock)dock.visible=true;
    if(dock?.userData.shore && bankKey!==environment+currentWeather){
      if(bank){pond.remove(bank);bank.material.map.dispose();bank.material.dispose();bank.geometry.dispose();}
      const choice=variations[id]===undefined?Math.floor(Math.random()*2):1-variations[id];
      if(!bankKey?.startsWith(id))variant=variations[id]=choice;
      bankKey=environment+currentWeather;
      bank=landscape(environment,currentWeather,variant);
      pond.add(bank);
    }
    if(bank)bank.visible=!!dock?.userData.shore;
    if(dock?.userData.shore){
      // Warm edge light on the foreground only. Keep underwater lighting stable.
      dock.userData.shore.root.traverse(o=>{
        if(o.isMesh && o.material.emissive){
          if(!o.userData.localLight){
            const fill=o.userData.localLight={value:0};
            o.material=o.material.clone();
            o.material.onBeforeCompile=shader=>{
              shader.uniforms.dockFill=fill;
              shader.fragmentShader="uniform float dockFill;\n"+shader.fragmentShader.replace(
                "#include <opaque_fragment>",
                "outgoingLight+=diffuseColor.rgb*vec3(1.,.76,.54)*dockFill;\n#include <opaque_fragment>");
            };
            o.material.customProgramCacheKey=()=>"pier-fill";
          }
          o.userData.localLight.value=dark ? .52 : currentWeather==="rain" ? .12 : 0;
        }
      });
    }
  }

  // Preview only active residents, never reserve fish or a decorative
  // stand-in. The same IDs reappear in the simulation at rod release.
  const school = new THREE.Group();
  pond.add(school);
  const dockFish = new Map();
  function previewSchool(next) {
    school.clear();
    dockFish.clear();
    for (const f of next.fish) {
      if(f.arrival!=null || f.d>12) continue;
      const m=new THREE.Mesh(geoFor(f.sp,f.finish??f.rare),matFor(f.sp,false));
      m.scale.setScalar(f.len);
      m.userData.f=f;
      m.position.set(f.x,-f.d,0);
      m.rotation.y=f.dir>0?0:Math.PI;
      if(f.glow)m.renderOrder=920;
      school.add(m);
      dockFish.set(f.id,m);
    }
  }

  // Bobber, line and hook.
  const bobber = new THREE.Group();
  const bTopMat = std("#e5432f", { roughness: 0.35 }), bBotMat = std("#fff7ea", { roughness: 0.35 });
  const bTop = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), bTopMat);
  const bBot = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), bBotMat);
  const bStick = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.3, 5), bBotMat); bStick.position.y = 0.28;
  bobber.add(bTop, bBot, bStick); pond.add(bobber);
  const lineGeo = new THREE.BufferGeometry(); lineGeo.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(30), 3));
  const line = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: col("#f4fbff"), transparent: true, opacity: 0.85 }));
  // One shared, depth-tested line buffer for the short dropper leaders.
  const leaders=new THREE.LineSegments(new THREE.BufferGeometry(),line.material.clone());
  leaders.material.opacity=.56;
  leaders.material.depthWrite=false;
  leaders.frustumCulled=false;
  const links=new THREE.BufferAttribute(new Float32Array(Math.max(...BB.UPGRADES.hook.levels)*6),3);
  links.setUsage(THREE.DynamicDrawUsage);
  leaders.geometry.setAttribute("position",links);
  pond.add(leaders);
  line.frustumCulled = false; line.renderOrder = 960; pond.add(line);
  const hook = new THREE.Group();
  const hookMetal = std("#e8eef2", { metalness: 0.85, roughness: 0.25 });
  const crook = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.035, 6, 14, Math.PI * 1.35), hookMetal); crook.rotation.z = Math.PI * 0.85; crook.position.y = -0.18;
  const shank = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.4, 6), hookMetal); shank.position.set(0.15, 0, 0);
  const sinker = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), std("#7d8790", { metalness: 0.5, roughness: 0.4 })); sinker.position.set(0.15, 0.3, 0);
  const halo = new THREE.Mesh(new THREE.CircleGeometry(1.1, 24), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: VS_UV,
    fragmentShader: "varying vec2 vu; void main(){ float d=length(vu-.5)*2.; gl_FragColor=vec4(vec3(1.,.95,.75)*pow(1.-clamp(d,0.,1.),2.)*.35,1.); }" }));
  halo.position.z = -0.2; halo.renderOrder = 940;
  hook.add(crook, shank, sinker, halo); pond.add(hook);
  // The lantern: a warm light that travels with the hook in dark water.
  const lantern = new THREE.PointLight(col("#ffe2a8"), 0, 10, 1.2);
  pond.add(lantern);

  // Darkness: a full-screen veil with a hole for the lantern. Glowing fish,
  // the hook and bursts draw after it.
  const darkU = { uHook: { value: new THREE.Vector2() }, uR: { value: 100 }, uDark: { value: 0 }, uTint: { value: col("#04040f") } };
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: {...darkU,...reef.uniforms}, transparent: true, depthTest: false, depthWrite: false, fog: false,
    vertexShader: "varying vec2 screen; void main(){screen=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}",
    fragmentShader: `varying vec2 screen;uniform vec2 uHook;uniform float uR,uDark;uniform vec3 uTint;uniform bool abyss;
    ${waterShader}
    void main(){
      float d=distance(gl_FragCoord.xy,uHook);
      float a=smoothstep(uR*.55,uR*1.15,d)*uDark*.93;
      // Only scenery contributes to the outer blue light. Preserve fish attenuation.
      vec3 tint=abyss?scenery(screen)*vec3(.41,.52,.63):uTint;
      gl_FragColor=vec4(tint,a);
    }`
  }));
  veil.frustumCulled = false; veil.renderOrder = 900; pond.add(veil);

  // Marine snow and rain.
  const SNOW = low ? 160 : 360, snowPos = new Float32Array(SNOW * 3);
  for (let i = 0; i < SNOW; i++) { snowPos[i * 3] = (rand() - 0.5) * 18; snowPos[i * 3 + 1] = -rand() * 30; snowPos[i * 3 + 2] = -2.5 + rand() * 5; }
  const snowGeo = new THREE.BufferGeometry(); snowGeo.setAttribute("position", new THREE.BufferAttribute(snowPos, 3));
  const snowMat = new THREE.PointsMaterial({ color: col("#e8fff4"), size: 0.07, transparent: true, opacity: 0.55, depthWrite: false });
  const snow = new THREE.Points(snowGeo, snowMat);
  snow.frustumCulled = false; pond.add(snow);
  const RAIN = low ? 200 : 420, rainPos = new Float32Array(RAIN * 3);
  for (let i = 0; i < RAIN; i++) { rainPos[i * 3] = (rand() - 0.5) * 30; rainPos[i * 3 + 1] = rand() * 14; rainPos[i * 3 + 2] = -6 + rand() * 9; }
  const rainGeo = new THREE.BufferGeometry(); rainGeo.setAttribute("position", new THREE.BufferAttribute(rainPos, 3));
  const rain = new THREE.Points(rainGeo, new THREE.PointsMaterial({ color: col("#d8ecff"), size: 0.09, transparent: true, opacity: 0.7, depthWrite: false }));
  rain.frustumCulled = false; pond.add(rain);
  // Bursts for catches, bubbles and splashes.
  const BURST = 200, burstPos = new Float32Array(BURST * 3), burstVel = new Float32Array(BURST * 3), burstLife = new Float32Array(BURST);
  const burstGeo = new THREE.BufferGeometry(); burstGeo.setAttribute("position", new THREE.BufferAttribute(burstPos, 3));
  const bursts = new THREE.Points(burstGeo, new THREE.PointsMaterial({ color: col("#ffffff"), size: 0.16, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }));
  bursts.frustumCulled = false; bursts.renderOrder = 950; pond.add(bursts);
  let burstNext = 0;
  let calm = false;
  function burst(x, y, n = 18, speed = 2.5, up = 0) {
    if (calm) { n = Math.ceil(n / 3); speed *= 0.6; }
    for (let i = 0; i < n; i++) {
      const k = burstNext++ % BURST, a = Math.random() * Math.PI * 2, s = speed * (0.4 + Math.random() * 0.8);
      burstPos[k * 3] = x; burstPos[k * 3 + 1] = y; burstPos[k * 3 + 2] = 0.3;
      burstVel[k * 3] = Math.cos(a) * s; burstVel[k * 3 + 1] = Math.sin(a) * s + up; burstVel[k * 3 + 2] = 0;
      burstLife[k] = 0.6 + Math.random() * 0.5;
    }
  }
  for (let k = 0; k < BURST; k++) burstPos[k * 3 + 1] = 999;

  /* setWater repaints the pond for a water and weather. */
  let water = BB.WATERS[0], dark = false;
  const fogCol = col("#1f6670"), deepCol = col("#081f33");
  const baseLight = { hemi: 1.25, sun: 2.4 };
  // Compile representative variants on idle dock frames where parallel linking
  // is available. Skip synchronous drivers and never wait on this during input.
  const preheat=renderer.extensions.has("KHR_parallel_shader_compile") ? [
    ()=>new THREE.InstancedMesh(geoFor("minnow",false),matFor("minnow",false),2),
    ()=>new THREE.Mesh(bubbleShell,bubbleMat),
    ()=>new THREE.Mesh(driftwood(false),bark),
    ()=>new THREE.Mesh(geoFor("minnow",false,true),matFor("minnow",true)),
    ()=>new THREE.Mesh(bubbleShell,waterInMat),
    ()=>new THREE.Mesh(bubbleShell,waterTopMat),
    ()=>new THREE.Mesh(bubbleShell,glassMat),
    ()=>rooms.backdrop,
    ()=>rooms.accessory,
    ...(low?[]:[()=>focusScene,()=>glassScene]),
  ] : [];
  let compiling=false, warmStep=0, prepareGlass=false;
  const android=/Android/i.test(navigator.userAgent);
  function prepareProgram(){
    if(compiling||!preheat.length)return;
    const mesh=preheat.shift()();
    const tank=warmStep++>=3;
    const screen=mesh===focusScene || mesh===glassScene;
    // Match the output colour space of the offscreen aquarium pass.
    // Restore the dock target immediately, before polling the program.
    const previous=renderer.getRenderTarget();
    compiling=true;
    try {
      if(tank&&!screen&&!economy)renderer.setRenderTarget(focusTarget);
      renderer.compileAsync(mesh,mesh===focusScene?focusCam:tank?tankCam:camera,
        screen?mesh:tank?room:pond)
        .catch(()=>{preheat.length=0;})
        .finally(()=>{if(mesh.isInstancedMesh)mesh.dispose();compiling=false;});
    } finally {renderer.setRenderTarget(previous);}
  }
  let warmIndex=0;
  function setWater(id, wx, spot) {
    environment=(spot==="reef" && id==="kelp" || spot==="river" && id==="lily") ? spot : id;
    if(water?.id!==id)warmIndex=0;
    water = BB.WATER_BY_ID[id] || BB.WATERS[0];
    const weather = water.dark ? "clear" : (wx || "clear");
    const L = water.look, night = weather === "night" || water.dark, wet = weather === "rain";
    dark = water.dark || weather === "night";
    currentWeather=weather;
    const previousDock=dock;
    visit(water.id);
    if(dock?.userData.shore)dock.userData.shore.flowers.visible=environment!=="river";
    const kit=art.water;
    if(kit)kit.palette=window.LilyhookArt["water_"+water.id]?.stops ? window.LilyhookArt["water_"+water.id] : window.LilyhookArt.water_lily.palette;
    skyU.uPondSky.value = !!kit;
    const sky3 = night ? ["#2a3470", "#161c46", "#070a1c"] : kit ? ["#ffcf85","#f38464","#6c98c8"] : L.sky;
    skyU.uA.value.set(sky3[0]); skyU.uB.value.set(sky3[1]); skyU.uC.value.set(sky3[2]);
    sunDisc.position.x = glow.position.x = kit ? -9 : -22;
    sunDisc.position.y = glow.position.y = kit ? 11 : 9;
    if (kit && night) for (const k of ["uA","uB","uC"]) skyU[k].value.convertLinearToSRGB();
    if (kit && !night) {
      skyU.uA.value.setRGB(1,.76,.43);
      skyU.uB.value.setRGB(.84,.41,.34);
      skyU.uC.value.setRGB(.31,.48,.69);
    }
    if (wet) for (const k of ["uA", "uB", "uC"]) skyU[k].value.lerp(col("#8a96a6"), 0.55);
    sunDisc.visible = glow.visible = !wet; stars.visible = night;
    if(dock?.userData.shore)sunDisc.visible=glow.visible=stars.visible=false;
    sunDisc.material.color.set(night ? "#f4f2ff" : "#fff3c8"); glow.material.color.set(night ? "#8a9ad8" : "#ffd28a");
    sunDisc.scale.setScalar(night ? 0.6 : 1); glow.material.opacity = night ? 0.18 : 0.35;
    rain.visible = wet;
    waterU.uTop.value.set(L.top); waterU.uMid.value.set(L.mid); waterU.uDeep.value.set(L.deep);
    if (night) { waterU.uTop.value.lerp(col("#0c1430"), 0.6); waterU.uMid.value.lerp(col("#060a1c"), 0.5); }
    waterU.uCaus.value = night ? 0.15 : wet ? 0.5 : 1; waterU.uBeam.value = night ? 0 : wet ? 0.35 : 1;
    fogCol.set(L.fog); if (night) fogCol.lerp(col("#050818"), 0.6);
    waterU.uLily.value = !!kit;
    if (kit) {
      const pal = kit.palette;
      [waterU.uTop,waterU.uQuarter,waterU.uMid,waterU.uDeep].forEach((u,i)=>{
        u.value.set(pal.stops[i]);
        if (night) u.value.lerp(col("#05142c"),.81);
        else if (wet) u.value.lerp(col("#527997"),.35);
      });
      waterU.uCaus.value = pal[weather].caustic;
      waterU.uBeam.value = pal[weather].beam;
      fogCol.set(pal.fog);
    }
    if (low) waterU.uBeam.value = 0;
    const sprite = kit ? kit.particle : null;
    if (sprite !== snowMat.alphaMap) { snowMat.alphaMap = sprite; snowMat.needsUpdate = true; }
    deepCol.set(kit ? kit.palette.stops[3] : L.deep);
    surfaceMat.uniforms.tint.value.set(kit ? kit.palette.surface : L.surface);
    surfaceMat.uniforms.farTint.value.set(night ? "#0b244f" : id==="kelp" ? "#0b7280" : "#367872");
    if(night) surfaceMat.uniforms.tint.value.lerp(col("#0b244f"),.7);
    if(wet) surfaceMat.uniforms.farTint.value.lerp(col("#54768a"),.27);
    floorMat.color.set(L.floor);
    const rc = [col(L.rock), col(L.rock).multiplyScalar(0.85), col(L.rock).lerp(col("#a8a090"), 0.3), col(L.rock).multiplyScalar(0.7)];
    for (let i = 0; i < ROCKS; i++) { const c = rc[i % 4].clone(); if (water.id === "lily" && rockY[i] > -20 && i % 3 === 0) c.lerp(col("#5f8f4b"), 0.6); c.multiplyScalar(1 - Math.min(0.55, -rockY[i] / 110)); rocks.setColorAt(i, c); }
    rocks.instanceColor.needsUpdate = true;
    const tall = water.id === "kelp" ? 3.2 : 1;
    for (let i = 0; i < WEEDS; i++) {
      const b = weedBase[i];
      weeds.setMatrixAt(i, m4.compose(v3.set(b.x, b.y, b.z), q.identity(), s3.set(1, b.s * tall, 1)));
      weeds.setColorAt(i, col(L.weed).offsetHSL((i % 3) * 0.03, 0, (i % 3 - 1) * 0.05).multiplyScalar(1 - Math.min(0.5, -b.y / 120)));
    }
    weeds.instanceMatrix.needsUpdate = true; weeds.instanceColor.needsUpdate = true;
    lilies.visible = water.id === "lily" || water.id === "lantern";
    reedStems.visible = reedTops.visible = water.id !== "deep";
    {
      const usePier = !!dock;
      for (const mesh of [pier,hills,crowns,trunks,rocks,floor]) mesh.visible = !usePier;
      if (usePier) {
        lilies.visible = reedStems.visible = reedTops.visible = false;
        dock.userData.target=new THREE.Vector3(night||wet?0:1,wet?1:0,night?1:0);
        if(previousDock!==dock || calm)dock.userData.weights.copy(dock.userData.target);
      }
    }
    hookMetal.color.set(kit ? "#ffbc26" : "#e8eef2");
    hookMetal.emissive.set(kit ? "#bf6715" : "#000000");
    sinker.material.color.set(kit ? "#ff5138" : "#7d8790");
    sinker.material.emissive.set(kit ? "#aa2412" : "#000000");
    shoreLanterns.visible = !dock && water.id === "lantern";
    ruins.visible = !dock && water.id === "deep";
    const treeCols = { lily: ["#4f7d47", "#f4b6c6"], kelp: ["#3f8a5a", "#5aa86a"], lantern: ["#f4b6c6", "#e88aa8"], deep: ["#1c2448", "#2a3460"] }[water.id];
    for (let i = 0; i < TREES; i++) crowns.setColorAt(i, col(treeCols[i % 5 === 2 ? 1 : 0]));
    crowns.instanceColor.needsUpdate = true;
    hillMats[0].color.set(night ? "#1e2a3a" : water.id === "kelp" ? "#c8b880" : "#6b9252");
    hillMats[1].color.set(night ? "#243246" : water.id === "kelp" ? "#d8c890" : "#7fa35a");
    hillMats[2].color.copy(hillMats[1].color);
    lampGlowMat.color.set(night ? "#ffd890" : "#ffcf80");
    lamp.material.color.set(night ? "#fff0b0" : "#ffe3a0");
    hemi.color.set(night ? "#8a9ad8" : wet ? "#d8e0e8" : "#ffe9c4"); hemi.groundColor.set(L.mid);
    sun.color.set(night ? "#a8b8ff" : "#ffd59a");
    baseLight.hemi = night ? 0.55 : wet ? 0.95 : 1.25; baseLight.sun = night ? 0.6 : wet ? 1.2 : 2.4;
    darkU.uTint.value.set(water.dark ? L.deep : "#05081a");
    snowMat.color.set(water.id === "deep" ? "#b8c8ff" : "#e8fff4");
  }
  function setBobber(colours) {
    const sculpt=art.model("float-"+BB.BOBBERS.find(b=>b.colours[0]===colours[0])?.id);
    bobber.clear();
    if(sculpt)bobber.add(sculpt);else bobber.add(bTop,bBot,bStick);
    bTopMat.color.set(colours[0]); bBotMat.color.set(colours[1]); }

  // Per-cast objects.
  const castGroup = new THREE.Group(); pond.add(castGroup);
  let fishMeshes = [], hazardMeshes = [], bubbleMeshes = [], relicMesh = null;
  const shellGeo = new THREE.SphereGeometry(0.7, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), shellMat = std("#5f7d3a", { roughness: 0.6 });
  const skinMat = std("#9bb06a"), bubbleMat = new THREE.MeshStandardMaterial({ color: col("#dff8ff"), transparent: true, opacity: 0.35, roughness: 0.05, metalness: 0.2 });
  const pearlMat = std("#f6eef8", { roughness: 0.2, metalness: 0.3, emissive: col("#7a6a86"), emissiveIntensity: 0.25 });
  const brass = std("#d9a441", { metalness: 0.8, roughness: 0.3, emissive: col("#6b4a10"), emissiveIntensity: 0.4 });
  const pufferMat = std("#e8c860", { roughness: 0.5 }), spikeMat = std("#a87a30");
  const pillarMat = std("#7a7898", { roughness: 0.9 });
  const eelMat = swimMaterial({ rate: 9, amp: 0.12, rim: "#b0ffe0" });
  const passingMat=swimMaterial({rate:7,amp:.115,rim:"#71f8ea",glow:.24});
  passingMat.emissive.setRGB(.035,.23,.19);
  passingMat.transparent=true;
  passingMat.fog=false;
  const eelGeo = buildFishGeometry({ depth: 0.09, body: "#2a5a4a", belly: "#8ac0a0", accent: "#e8f060", pattern: "spots", tail: "round", seed: 3 }, false);
  const currentMat = new THREE.ShaderMaterial({
    uniforms: { uTiles: waterU.uTiles, uTime: waterU.uTime, uDir: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: VS_UV,
    fragmentShader: "uniform sampler2D uTiles; uniform float uTime, uDir; varying vec2 vu; void main(){ float s = fract(vu.x*6. - uTime*.9*uDir + sin(vu.y*9.)*.08); float a = smoothstep(.0,.15,s)*smoothstep(.45,.15,s) * sin(vu.y*3.14159) * (.22+.12*texture2D(uTiles,vec2(s,vu.y)).r); gl_FragColor=vec4(vec3(.8,1.,.95)*a,1.); }"
  });
  const relicGeo = {}; // shared shapes for relic stand-ins

  function relicModel(id) {
    const model=art.model(id); if(model){model.children[0].renderOrder=930;return model;}
    const g = new THREE.Group();
    const add = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
    if (id === "teacup") {
      add(new THREE.CylinderGeometry(0.3, 0.2, 0.3, 14, 1, true), std("#f4f0ea", { side: THREE.DoubleSide, roughness: 0.3 }));
      add(new THREE.TorusGeometry(0.1, 0.03, 6, 10), std("#f4f0ea"), 0.32);
      add(new THREE.TorusGeometry(0.29, 0.025, 6, 16), std("#4d86c9"), 0, 0.1).rotation.x = Math.PI / 2;
    } else if (id === "compass" || id === "starmap") {
      add(new THREE.CylinderGeometry(0.3, 0.3, 0.09, 16), brass).rotation.x = Math.PI / 2;
      add(new THREE.ConeGeometry(0.05, 0.4, 4), std(id === "starmap" ? "#8fd8ff" : "#d8442f"), 0, 0, 0.06).rotation.z = 0.6;
    } else if (id === "bell" || id === "chime") {
      add(new THREE.CylinderGeometry(0.12, 0.3, 0.42, 14, 1, true), id === "chime" ? std("#8ac0a0", { side: THREE.DoubleSide, metalness: 0.6 }) : brass);
      add(new THREE.TorusGeometry(0.08, 0.025, 6, 10), brass, 0, 0.26);
    } else if (id === "bottle") {
      add(new THREE.CapsuleGeometry(0.14, 0.35, 4, 10), new THREE.MeshStandardMaterial({ color: col("#8fd8c8"), transparent: true, opacity: 0.55, roughness: 0.1 }));
      add(new THREE.CylinderGeometry(0.07, 0.07, 0.3, 8), std("#f6ecd0")); g.rotation.z = 1.2;
    } else if (id === "spyglass") {
      add(new THREE.CylinderGeometry(0.07, 0.12, 0.7, 10), brass).rotation.z = 1.3;
    } else if (id === "frog") {
      add(new THREE.SphereGeometry(0.28, 12, 8), stoneMat).scale.set(1.1, 0.7, 1);
      for (const s of [-1, 1]) add(new THREE.SphereGeometry(0.09, 8, 6), stoneMat, 0.12, 0.2, s * 0.12);
    } else if (id === "jadekey") {
      const jade = std("#5ab88a", { metalness: 0.2, roughness: 0.3 });
      add(new THREE.TorusGeometry(0.12, 0.04, 6, 12), jade); add(new THREE.BoxGeometry(0.4, 0.06, 0.06), jade, 0.3);
    } else if (id === "helmet") {
      add(new THREE.SphereGeometry(0.32, 14, 10), brass);
      add(new THREE.CircleGeometry(0.14, 12), std("#1a2a3a", { metalness: 0.6, roughness: 0.1 }), 0, 0, 0.31);
    } else if (id === "crown") {
      const gold = std("#f2c94a", { metalness: 0.9, roughness: 0.25, side: THREE.DoubleSide, emissive: col("#7a5a10"), emissiveIntensity: 0.5 });
      add(new THREE.CylinderGeometry(0.3, 0.26, 0.22, 10, 1, true), gold);
      for (let k = 0; k < 5; k++) add(new THREE.ConeGeometry(0.05, 0.16, 4), gold, Math.cos(k * 1.256) * 0.28, 0.17, Math.sin(k * 1.256) * 0.28);
    } else {
      add(new THREE.SphereGeometry(0.28, 12, 10), brass).scale.set(1.2, 0.9, 1);
      add(new THREE.SphereGeometry(0.17, 12, 10), brass, 0.24, 0.28);
      add(new THREE.ConeGeometry(0.07, 0.16, 6), std("#e5682f"), 0.44, 0.27).rotation.z = -Math.PI / 2;
    }
    g.traverse((o) => { if (o.isMesh) o.renderOrder = 930; });
    return g;
  }
  void relicGeo;

  // Bark, split edges, end grain and branches are baked into one cached mesh.
  const timber=new Map(), bark=std("#ffffff",{vertexColors:true,side:THREE.DoubleSide,emissive:0x281709,emissiveIntensity:.62});
  function driftwood(garden,profile=0){
    const key=profile+4*Number(garden);
    if(timber.has(key))return timber.get(key);
    const points=[],colors=[],triangles=[],sides=low?12:20;
    const rand=BB.mulberry32(815+key);
    const [dark,mid,light]=[
      ["#593928","#995635","#c77d45"],["#905939","#dda673","#ffe2a3"],
      ["#442e29","#71462e","#bb7a59"],["#573528","#86553e","#ba9770"]
    ][profile];
    function tube(rows){
      let base=points.length/3;
      for(let i=0;i<rows.length;i++){
        const [x,y,z,r,hue]=rows[i];
        for(let j=0;j<sides;j++){
          const a=j*2*Math.PI/sides,c=new THREE.Color(hue);
          const k=base+j,n=base+(j+1)%sides;
          const radius=r*(1+.055*Math.sin(7*a+4*x));
          points.push(x+.055*r*Math.sin(a),y+radius*Math.cos(a),z+radius*Math.sin(a));
          colors.push(...c.multiplyScalar(.89+.12*Math.cos(a)+.18*Math.sin(a*7+x*3)).toArray());
          if(i)triangles.push(k-sides,n-sides,k,k,n-sides,n);
        }
        base+=sides;
      }
    }
    const bend=x=>[.025*Math.sin(10*x),.04*x,.042*Math.cos(7*x),-.035*Math.sin(8*x)][profile];
    const trunk=[];
    for(let i=0;i<=24;i++){
      const x=i/24-.5;
      const end=i===0||i===24;
      const r=.21-.047*x+.013*Math.sin(x*19+profile);
      const knot=[0,.24,.34,.57,.67,.86,1];
      if(end){
        for(const f of i?knot.slice().reverse():knot)
          trunk.push([x*(1-.015*f),bend(x),0,r*f,f===1?dark:f===.34||f===.67?"#bc7845":"#f8c278"]);
      }else trunk.push([x,bend(x),0,r,profile===1&&i>7&&i<18?light:i%7===2?dark:mid]);
    }
    tube(trunk);
    // Broken bark ridges sit just proud of the wet wood.
    for(let i=0;i<26;i++){
      const x=rand()*.8-.45,y=rand()*.28-.14,z=Math.sqrt(Math.max(.01,(.212-.047*x)**2-y*y));
      const w=.03+rand()*.1;
      tube([[x,y+bend(x),z,0,dark],[x+w*.45,y+bend(x)+.009,z,.006+rand()*.012,i%3?dark:light],[x+w,y+bend(x+w),z,0,light]]);
    }
    if(profile===0 || profile===2){
      tube([[.03,.1,0,.087,dark],[.11,.28,.04,.066,mid],[.15,.4,.08,.04,dark],[.151,.4,.08,0,"#ffe097"]]);
      if(profile===2)tube([[.07,.2,.02,.056,dark],[.04,.34,.08,.031,mid],[-.017,.45,.07,.01,light]]);
    }
    if(profile===0 || profile===3){
      for(let i=0;i<(profile===3?21:7);i++){
        const x=-.4+i*.037,y=bend(x)+.21+.046*rand();
        tube([[x-.05,y,0,0,"#365339"],[x,y,.05,.033+rand()*.088,garden?"#dd8490":i%3?"#659041":"#9eb94e"],[x+.039,y,.07,0,"#afc454"]]);
      }
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute("position",new THREE.Float32BufferAttribute(points,3));
    geo.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));
    geo.setIndex(triangles);geo.computeVertexNormals();timber.set(key,geo);
    return geo;
  }
  const flowPlane=new THREE.PlaneGeometry(BB.HALF*2+2,1);
  const flowMaterials=new Map();
  function hazardModel(z) {
    if(z.kind==="log"){
      const wood=new THREE.Mesh(driftwood(water.id==="lantern",z.profile),bark);
      wood.userData.z=z;
      wood.scale.x=z.w;
      wood.rotation.y=z.profile%2?-.21:.21;
      wood.position.set(z.x,-z.d,0);
      return wood;
    }
    const model=art.model(z.kind);
    if(model){
      model.userData.z=z;
      model.position.set(z.x,-z.d,0);
      if(z.kind==="pillar")model.scale.set(z.w,z.h,1);
      if(z.kind==="turtle")model.userData.fl=[];
      if(z.kind==="eel"){
        model.scale.setScalar(z.len);
        model.children[0].material=eelMat;
      }
      return model;
    }
    const o = new THREE.Group();
    if (z.kind === "pillar") {
      const p = new THREE.Mesh(new THREE.BoxGeometry(z.w, z.h, 1.2), pillarMat);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(z.w * 1.3, 0.22, 1.4), pillarMat); cap.position.y = z.h / 2;
      o.add(p, cap); o.position.set(z.x, -z.d, -0.1); o.rotation.z = ((z.d * 7) % 1 - 0.5) * 0.2;
    } else if (z.kind === "turtle") {
      const shell = new THREE.Mesh(shellGeo, shellMat); shell.scale.set(1.1, 0.75, 0.9);
      const belly = new THREE.Mesh(new THREE.CircleGeometry(0.7, 16), std("#d9c27a")); belly.rotation.x = Math.PI / 2; belly.scale.set(1.1, 0.9, 1);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), skinMat); head.position.set(0.85, 0.12, 0);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 5), std("#1d2326")); eye.position.set(0.98, 0.2, 0.15);
      const fl = []; for (const [x, zz] of [[0.45, 0.6], [0.45, -0.6], [-0.5, 0.5], [-0.5, -0.5]]) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.18), skinMat); f.position.set(x, 0, zz); o.add(f); fl.push(f); }
      o.add(shell, belly, head, eye); o.userData.fl = fl;
    } else if (z.kind === "puffer") {
      const b = new THREE.Mesh(new THREE.SphereGeometry(z.r, 14, 10), pufferMat);
      const spikes = new THREE.InstancedMesh(new THREE.ConeGeometry(0.05, 0.18, 4), spikeMat, 18);
      const up = new THREE.Vector3(0, 1, 0);
      for (let k = 0; k < 18; k++) {
        const a = k * 2.4, y = (k / 17) * 2 - 1, r = Math.sqrt(1 - y * y), n = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
        spikes.setMatrixAt(k, m4.compose(n.clone().multiplyScalar(z.r), q.setFromUnitVectors(up, n), s3.set(1, 1, 1)));
      }
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 5), std("#1d2326")); eye.position.set(z.r * 0.8, 0.15, z.r * 0.45);
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.3, 4), pufferMat); tail.rotation.z = Math.PI / 2; tail.position.x = -z.r - 0.1;
      o.add(b, spikes, eye, tail);
    } else if (z.kind === "current") {
      if(!flowMaterials.has(z.dir)){
        const mat=currentMat.clone();
        mat.uniforms.uDir.value=z.dir;
        mat.uniforms.uTime=waterU.uTime;
        flowMaterials.set(z.dir,mat);
      }
      const flow=new THREE.Mesh(flowPlane,flowMaterials.get(z.dir));
      flow.scale.y=z.h;
      o.add(flow);o.position.set(0,-z.d,.6);
    } else if (z.kind === "eel") {
      const m = new THREE.Mesh(eelGeo, eelMat); m.scale.setScalar(z.len); o.add(m);
    }
    o.userData.z = z;
    return o;
  }

  // Batch identical swimmers in every water. Geometry is unique per species
  // and finish. Keep the whole luminous school above the darkness veil,
  // and let caught fish switch to their individual morphs.
  const batches = new Map(), finds=new Map();
  // Use the existing Blender LOD only for repeated swimmers in dense views.
  // Share attributes and keep the full mesh for solitary, landed and tank fish.
  const schoolLods=new Map();
  function schoolLod(geo){
    if(!geo.userData.schoolIndex)return geo;
    if(!schoolLods.has(geo)){
      const lod=new THREE.BufferGeometry();
      lod.setIndex(geo.userData.schoolIndex);
      for(const [key,value] of Object.entries(geo.attributes))lod.setAttribute(key,value);
      schoolLods.set(geo,lod);
    }
    return schoolLods.get(geo);
  }
  function pickup(id){
    if(!finds.has(id))finds.set(id,findMesh(id));
    return finds.get(id);
  }
  const bubbleShell=new THREE.SphereGeometry(.3,14,10);
  const bubblePearl=new THREE.SphereGeometry(.11,10,8);
  const bubblePool=[];
  function setCast(g) {
    for (const group of batches.values()) group.dispose();
    batches.clear();
    castGroup.clear();
    if(g.find){
      const f=pickup(g.find.id);
      f.position.set(g.find.x,-g.find.d,.25);
      castGroup.add(f);
    }
    if(g.scatter)castGroup.add(pickup("crumbs"));
    fishMeshes = g.fish.filter(f=>f.arrival!==Infinity || f.lead).map((f) => {
      const m = new THREE.Mesh(geoFor(f.sp,f.finish??f.rare), matFor(f.sp, false));
      m.rotation.y=f.dir>0?0:Math.PI;
      m.visible=false; m.scale.setScalar(f.len); m.userData.f = f; if (f.glow) m.renderOrder = 920;
      castGroup.add(m); return m;
    });
    const counts = new Map();
    for (const m of fishMeshes) {
      const f = m.userData.f;
      if (art.swim(f.sp)) counts.set(m.geometry,(counts.get(m.geometry)||0)+1);
    }
    for (const m of fishMeshes) {
      const count = counts.get(m.geometry);
      if (!(count>1) || batches.has(m.geometry)) continue;
      const group = new THREE.InstancedMesh(m.geometry,m.material,count);
      group.count=0;
      group.renderOrder = m.renderOrder;
      group.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      group.frustumCulled = false;
      batches.set(m.geometry,group);
      castGroup.add(group);
    }
    hazardMeshes = g.hazards.map((z) => { const o = hazardModel(z); castGroup.add(o); return o; });
    if(g.run?.kind==="eel"){
      // A far-bank visitor, separate from the electric eel collision list.
      const eel=hazardModel({kind:"eel",x:0,d:0,len:2.35,dir:g.run.dir,passing:true});
      eel.children[0].material=passingMat;
      eel.children[0].renderOrder=920;
      eel.visible=false;castGroup.add(eel);hazardMeshes.push(eel);
    }
    bubbleMeshes = g.bubbles.map((b,i) => {
      if(!bubblePool[i]){
        const node=bubblePool[i]=new THREE.Group();
        node.add(new THREE.Mesh(bubbleShell,bubbleMat),new THREE.Mesh(bubblePearl,pearlMat));
      }
      const o=bubblePool[i];
      o.visible=true;
      o.position.set(b.x, -b.d, 0.1); o.userData.b = b; castGroup.add(o); return o;
    });
    relicMesh = null;
    if (g.relic) { relicMesh = relicModel(g.relic.id); relicMesh.position.set(g.relic.x, -g.relic.d, 0.1); castGroup.add(relicMesh); }
  }

  /* ---------------- tanks ---------------- */
  const room = new THREE.Scene();
  room.background = col("#f3dcb8");
  room.add(new THREE.HemisphereLight(col("#fff3dc"), col("#b07a4a"), 1.3));
  const rsun = new THREE.DirectionalLight(col("#ffe0b0"), 2.2); rsun.position.set(-5, 8, 6); room.add(rsun);
  const wallMat = std("#efd6b0");
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(40, 24), wallMat); wall.position.set(0, 4, -6); room.add(wall);
  const win = new THREE.Mesh(new THREE.PlaneGeometry(7, 5.4), new THREE.ShaderMaterial({ vertexShader: VS_UV, fragmentShader: "varying vec2 vu; void main(){ vec3 c=mix(vec3(1.,.8,.55), vec3(.55,.75,.95), vu.y); gl_FragColor=vec4(c,1.); }" }));
  win.position.set(-4.5, 5.2, -5.95); room.add(win);
  const winFrames = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 0.2), std("#fff5e6"), 5);
  [[7.4, 0.25, -4.5, 7.9], [7.4, 0.25, -4.5, 2.5], [0.25, 5.6, -8.1, 5.2], [0.25, 5.6, -0.9, 5.2], [0.18, 5.4, -4.5, 5.2]].forEach(([w2, h2, x2, y2], i) => winFrames.setMatrixAt(i, m4.compose(v3.set(x2, y2, -5.85), q.identity(), s3.set(w2, h2, 1))));
  room.add(winFrames);
  const desk = new THREE.Mesh(new THREE.BoxGeometry(20, 0.6, 9), std("#b5804e")); desk.position.set(0, -2.6, -1); room.add(desk);
  const scenery=art.model("room"); if(scenery)room.add(scenery);
  const tankG = new THREE.Group(); room.add(tankG);

  /* Each tank: a glass shape, a floor, a water line, decoration spots, and
   * an inside() test the fish swim within. */
  const glassMat = new THREE.MeshStandardMaterial({ color: col("#e9fbff"), transparent: true, opacity: .08, roughness: 0.05, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false });
  glassMat.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace("#include <opaque_fragment>", "float fr = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 3.0); outgoingLight += vec3(1.)*fr*.9; diffuseColor.a = clamp(diffuseColor.a + fr*.6, 0., 1.);\n#include <opaque_fragment>"); };
  const waterInMat = new THREE.MeshStandardMaterial({ color: col("#6cc3c0"), transparent: true, opacity: 0.12, roughness: 0.1, depthWrite: false });
  const waterTopMat = new THREE.MeshStandardMaterial({ color: col("#9fe0da"), transparent: true, opacity: 0.45, roughness: 0.05, side: THREE.DoubleSide, depthWrite: false });
  let shape = null;
  function boxShape(w, h, d, trim, extra) {
    const bottom = -2.25, top = bottom + h;
    const g = new THREE.Group();
    const glass = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), glassMat); glass.position.y = bottom + h / 2;
    const wl = top - 0.3;
    const wIn = new THREE.Mesh(new THREE.BoxGeometry(w - 0.08, wl - bottom, d - 0.08), waterInMat); wIn.position.y = bottom + (wl - bottom) / 2;
    const wTop = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.08, d - 0.08), waterTopMat); wTop.rotation.x = -Math.PI / 2; wTop.position.y = wl;
    const bars = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), std(trim), 12);
    let n = 0; const t = 0.14;
    for (const y of [bottom, top]) for (const z of [-d / 2, d / 2]) bars.setMatrixAt(n++, m4.compose(v3.set(0, y, z), q.identity(), s3.set(w + t, t, t)));
    for (const y of [bottom, top]) for (const x of [-w / 2, w / 2]) bars.setMatrixAt(n++, m4.compose(v3.set(x, y, 0), q.identity(), s3.set(t, t, d + t)));
    for (const x of [-w / 2, w / 2]) for (const z of [-d / 2, d / 2]) bars.setMatrixAt(n++, m4.compose(v3.set(x, bottom + h / 2, z), q.identity(), s3.set(t, h, t)));
    g.add(wIn, wTop, glass, bars);
    if (extra) extra(g, { w, h, d, bottom, top });
    return { group: g, floorY: bottom + 0.15, waterY: wl, glass, size: [w, d], surf: { w: w - 0.08, d: d - 0.08 },
      inside: (p, m) => Math.abs(p.x) < w / 2 - m && Math.abs(p.z) < d / 2 - m && p.y < wl - 0.15 && p.y > bottom + 0.35 + m * 0.3,
      spots: (k) => Array.from({ length: k }, (_, i) => [(-0.5 + (i + 0.5) / k) * (w - 0.9), (i % 2 ? -0.25 : 0.2) * d]),
      floor: { w: w - 0.2, d: d - 0.2 }, fit: Math.max(w * 1.25, h * 1.9) + 4, half: [w / 2 + 0.3, h / 2 + 0.5, d / 2] };
  }
  function bowlShape() {
    const R = 2.4, g = new THREE.Group();
    const glass = new THREE.Mesh(new THREE.SphereGeometry(R, 48, 32, 0, Math.PI * 2, 0.55, Math.PI - 0.55 - 0.32), glassMat);
    const wIn = new THREE.Mesh(new THREE.SphereGeometry(R - 0.05, 40, 24, 0, Math.PI * 2, 1.0, Math.PI - 1.0 - 0.32), waterInMat);
    const WY = (R - 0.05) * Math.cos(1.0);
    const wTop = new THREE.Mesh(new THREE.CircleGeometry((R - 0.05) * Math.sin(1.0), 40), waterTopMat); wTop.rotation.x = -Math.PI / 2; wTop.position.y = WY;
    g.add(wIn, wTop, glass); g.position.y = 0.05;
    return { group: g, floorY: -R * 0.84, waterY: WY, glass, size: [2.8, 2.8], surf: { r: (R - 0.05) * Math.sin(1.0) },
      inside: (p, m) => p.length() < R - m && p.y < WY - 0.15 && p.y > -R * 0.72,
      spots: (k) => [[-0.9, -0.4], [0.85, 0.25], [0.1, -0.9]].slice(0, k), floor: { r: 1.45 }, fit: 10.5, half: [R - 0.4, R, 0] };
  }
  function cylShape() {
    const R = 2.1, H = 4.2, bottom = -2.25, g = new THREE.Group();
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(R, R, H, 40, 1, true), glassMat); glass.position.y = bottom + H / 2;
    const WY = bottom + H - 0.3;
    const wIn = new THREE.Mesh(new THREE.CylinderGeometry(R - 0.05, R - 0.05, WY - bottom, 32, 1, true), waterInMat); wIn.position.y = bottom + (WY - bottom) / 2;
    const wTop = new THREE.Mesh(new THREE.CircleGeometry(R - 0.05, 32), waterTopMat); wTop.rotation.x = -Math.PI / 2; wTop.position.y = WY;
    const neon = [];
    for (const [y, c] of [[bottom, "#ff6aa8"], [bottom + H, "#6ae0ff"]]) {
      const r = new THREE.Mesh(new THREE.TorusGeometry(R + 0.04, 0.07, 8, 48), new THREE.MeshBasicMaterial({ color: col(c) })); r.rotation.x = Math.PI / 2; r.position.y = y; g.add(r); neon.push(r);
    }
    const base = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.2, R + 0.3, 0.35, 32), std("#1e1a2e", { roughness: 0.4 })); base.position.y = bottom - 0.12;
    g.add(base, wIn, wTop, glass);
    return { group: g, floorY: bottom + 0.15, waterY: WY, glass, neon, size: [3.6, 3.6], surf: { r: R - 0.05 },
      inside: (p, m) => Math.hypot(p.x, p.z) < R - m && p.y < WY - 0.15 && p.y > bottom + 0.35 + m * 0.3,
      spots: (k) => Array.from({ length: k }, (_, i) => { const a = i / k * Math.PI * 2 + 0.4; return [Math.cos(a) * 1.3, Math.sin(a) * 1.3]; }),
      floor: { r: R - 0.15 }, fit: 12, half: [R + 0.3, H / 2 + 0.3, R] };
  }
  const SHAPES = {
    bowl: bowlShape,
    galleon: () => boxShape(5.6, 3.4, 2.6, "#8a5a34", (g, b) => {
      const stand = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.6, 0.35, b.d + 0.5), std("#6a4428")); stand.position.y = b.bottom - 0.18; g.add(stand);
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.45), std("#2a2a30", { side: THREE.DoubleSide })); flag.position.set(b.w / 2 - 0.4, b.top + 0.85, -b.d / 2); g.add(flag);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.2, 5), std("#6a4428")); mast.position.set(b.w / 2 - 0.05, b.top + 0.6, -b.d / 2); g.add(mast);
    }),
    zen: () => boxShape(5, 3, 2.4, "#c8b070", (g, b) => {
      const stalks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.06, 0.06, 1, 6), std("#a8c060"), 6);
      for (let i = 0; i < 6; i++) stalks.setMatrixAt(i, m4.compose(v3.set(-b.w / 2 - 0.3 - (i % 2) * 0.18, b.bottom + 1.1 + (i % 3) * 0.3, -0.6 + i * 0.2), q.identity(), s3.set(1, 2.2 + (i % 3) * 0.6, 1)));
      g.add(stalks);
    }),
    panorama:()=>boxShape(12,4.25,2.65,"#24655f",(g,b)=>{
      for(const y of [b.bottom-.11,b.top+.04]){
        const rail=new THREE.Mesh(new THREE.BoxGeometry(12.32,.14,2.95),std("#dda953"));
        rail.position.y=y;g.add(rail);
      }
    }),
    abyss: cylShape
  };
  const gravelGeo = new THREE.IcosahedronGeometry(0.12, 0);
  const GRAVEL = { panorama:["#e2b781","#aa906d","#ffdc95","#a1d4c4","#ffe6bf"], bowl: ["#f2b6c6", "#a9d8e8", "#f6e3a1", "#bfe3b0", "#fff4e8"], galleon: ["#e0c890", "#d8b878", "#f0dca8", "#c8a868", "#fff0c8"], zen: ["#e8e4d8", "#d8d4c8", "#c8c4b8", "#f4f0e4", "#a8a49a"], abyss: ["#3a3456", "#2a2440", "#5a4a8a", "#8fe0ff", "#ff6aa8"] };
  const tankFish = [];
  const FLAKES = 40, flakePos = new Float32Array(FLAKES * 3), flakeVel = new Float32Array(FLAKES);
  for (let i = 0; i < FLAKES; i++) flakePos[i * 3 + 1] = -99;
  const flakeGeo = new THREE.BufferGeometry(); flakeGeo.setAttribute("position", new THREE.BufferAttribute(flakePos, 3));
  const flakes = new THREE.Points(flakeGeo, new THREE.PointsMaterial({ color: col("#e59a4a"), size: 0.09 })); flakes.frustumCulled = false;
  let harmony = false;

  /* Decorations: code-built stand-ins, about 1 unit across, sitting on y 0. */
  function decoModel(id) {
    const model=art.model(id); if(model)return model;
    const d = BB.DECO_BY_ID[id], c = d.colour, g = new THREE.Group(), M = std(c);
    const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat || M); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); g.add(m); return m; };
    const glowMat = new THREE.MeshStandardMaterial({ color: col(c), emissive: col(c), emissiveIntensity: 0.6, roughness: 0.2 });
    switch (d.kind) {
      case "pads": for (let i = 0; i < 3; i++) add(new THREE.CircleGeometry(0.32, 14, 0.3, 5.8), std(c, { side: THREE.DoubleSide }), (i - 1) * 0.35, 0.6 + i * 0.25, (i % 2) * 0.2, -Math.PI / 2); add(new THREE.CylinderGeometry(0.02, 0.02, 1.2, 4), std("#4f7d3a"), 0, 0.5, 0); break;
      case "reeds": for (let i = 0; i < 5; i++) add(new THREE.CylinderGeometry(0.04, 0.05, 1.3 + i * 0.12, 5), M, (i - 2) * 0.13, 0.65, (i % 2) * 0.1, 0, 0, (i - 2) * 0.08); if (id === "cattails") for (let i = 0; i < 3; i++) add(new THREE.CapsuleGeometry(0.06, 0.22, 3, 6), std("#8a5a34"), (i - 1) * 0.26, 1.35, 0); break;
      case "arch": add(new THREE.TorusGeometry(0.55, 0.09, 8, 18, Math.PI), M, 0, 0.05, 0).scale.set(1, 0.9, 2.2); add(new THREE.BoxGeometry(1.2, 0.06, 0.4), M, 0, 0.5, 0); break;
      case "log": add(new THREE.CylinderGeometry(0.22, 0.26, 1.2, 10), M, 0, 0.22, 0, 0, 0, Math.PI / 2); add(new THREE.SphereGeometry(0.18, 8, 6), std("#5f8f4b"), 0.1, 0.4, 0); break;
      case "lamp": add(new THREE.CylinderGeometry(0.05, 0.07, 1, 6), std(id === "stonelantern" ? "#9a988c" : "#5a4a3a"), 0, 0.5, 0); add(new THREE.SphereGeometry(0.16, 10, 8), new THREE.MeshBasicMaterial({ color: col(c) }), 0, 1.08, 0); if (id === "stonelantern") add(new THREE.ConeGeometry(0.28, 0.22, 4), std("#9a988c"), 0, 1.3, 0, 0, Math.PI / 4); break;
      case "kelp": for (let i = 0; i < 4; i++) add(new THREE.PlaneGeometry(0.18, 1.4 + i * 0.2), std(c, { side: THREE.DoubleSide }), (i - 1.5) * 0.15, 0.7 + i * 0.1, 0, 0, i * 0.7); break;
      case "pile": for (let i = 0; i < 7; i++) add(new THREE.IcosahedronGeometry(0.13 + (i % 3) * 0.04, 0), std(c, { flatShading: true, roughness: id === "seaglass" ? 0.15 : 0.7 }), Math.cos(i * 2.4) * 0.3 * (i % 2 + 0.5), 0.1 + (i > 4 ? 0.15 : 0), Math.sin(i * 2.4) * 0.25); break;
      case "rock": add(new THREE.DodecahedronGeometry(0.45, 0), std(id === "starfish" ? "#8d9a8f" : c, { flatShading: true }), 0, 0.3, 0); if (id === "starfish") for (let k = 0; k < 5; k++) add(new THREE.ConeGeometry(0.06, 0.22, 4), M, Math.cos(k * 1.256) * 0.11, 0.72, 0.25 + Math.sin(k * 1.256) * 0.11, Math.PI / 2, 0, k * 1.256 - Math.PI / 2); break;
      case "boulder": {
        const moss = std("#7f9f4e", { roughness: 1 });
        for (const [x, y, z, w, h, t] of [[-0.08, 0.3, 0, 0.5, 0.36, 0.38], [0.36, 0.17, 0.12, 0.25, 0.2, 0.22], [-0.45, 0.11, 0.18, 0.17, 0.13, 0.16]]) {
          const stone = add(new THREE.IcosahedronGeometry(1, 2), t === 0.22 ? std("#a79c84") : M, x, y, z); stone.scale.set(w, h, t);
          add(new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, 1.05), moss, x, y + 0.012, z).scale.set(w * 1.03, h * 1.03, t * 1.03);
        }
        for (let i = 0; i < 7; i++) add(new THREE.SphereGeometry(0.06, 7, 5), std(["#d8b48c", "#8fa1a0", "#c98d6a"][i % 3]), -0.6 + i * 0.2, 0.03, 0.33 + (i % 2) * 0.07).scale.set(1.2, 0.6, 1);
        break;
      }
      case "coralarch": {
        // Weathered limestone, thicker at the feet, with coral on its shoulders.
        const rock = std("#c3a48e"), arc = [];
        for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI; arc.push(new THREE.Vector3(Math.cos(a) * 0.56, Math.sin(a) * 0.74, 0)); }
        const stone = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(arc), 36, 1, 14), sp = stone.attributes.position, sn = stone.attributes.normal;
        for (let i = 0; i < sp.count; i++) {
          const nx = sn.getX(i), ny = sn.getY(i), nz = sn.getZ(i), cx = sp.getX(i) - nx, cy = sp.getY(i) - ny, foot = 1 - Math.min(1, cy / 0.74);
          const w = 0.165 + 0.1 * foot * foot + 0.022 * Math.sin(cx * 13 + nz * 2) + 0.014 * Math.sin(cy * 19 + nx * 3);
          sp.setXYZ(i, cx + nx * w, cy + ny * w, nz * w * 1.05);
        }
        stone.computeVertexNormals();
        add(stone, rock, 0, 0.06, 0);
        for (const [x, y, z, r] of [[-0.6, 0.04, 0.12, 0.2], [0.62, 0.03, 0.14, 0.22], [0.4, 0.0, 0.24, 0.11], [-0.36, 0.0, 0.22, 0.1]]) add(new THREE.SphereGeometry(r, 14, 9), std("#d3b8a2"), x, y, z).scale.set(1.15, 0.72, 0.9);
        const tones = [M, std("#f4b860"), std("#a98bd6"), std("#f3a9a0")];
        for (const [a, n, t, z] of [[0.35, 4, 0, 0.16], [0.95, 5, 1, 0.08], [1.5, 5, 0, -0.04], [2.05, 4, 2, 0.1], [2.75, 5, 3, 0.17]]) {
          const x = Math.cos(a) * 0.62, y = 0.12 + Math.sin(a) * 0.86;
          for (let k = 0; k < n; k++) {
            const lean = (k - (n - 1) / 2) * 0.32, tall = 0.2 + 0.05 * (k % 2);
            add(new THREE.CylinderGeometry(0.022, 0.04, tall, 6), tones[t], x + Math.sin(lean) * tall * 0.5, y + Math.cos(lean) * tall * 0.5, z, 0, 0, -lean);
            add(new THREE.SphereGeometry(0.035, 7, 5), tones[t], x + Math.sin(lean) * tall, y + Math.cos(lean) * tall, z);
          }
        }
        break;
      }
      case "castle": add(new THREE.BoxGeometry(0.8, 0.5, 0.6), M, 0, 0.25, 0); for (const x of [-0.35, 0.35]) { add(new THREE.CylinderGeometry(0.14, 0.16, 0.85, 8), M, x, 0.42, 0); add(new THREE.ConeGeometry(0.18, 0.25, 8), std("#e5683f"), x, 0.97, 0); } break;
      case "chest": add(new THREE.BoxGeometry(0.8, 0.45, 0.5), M, 0, 0.23, 0); add(new THREE.CylinderGeometry(0.25, 0.25, 0.8, 10, 1, false, 0, Math.PI), M, 0, 0.45, 0, 0, 0, Math.PI / 2); add(new THREE.SphereGeometry(0.08, 8, 6), std("#f2c94a", { metalness: 0.8, roughness: 0.3 }), 0, 0.5, 0.26); break;
      case "anchor": add(new THREE.CylinderGeometry(0.05, 0.05, 1, 6), M, 0, 0.55, 0); add(new THREE.TorusGeometry(0.38, 0.05, 6, 14, Math.PI), M, 0, 0.42, 0, 0, 0, Math.PI); add(new THREE.TorusGeometry(0.1, 0.03, 6, 10), M, 0, 1.12, 0); break;
      case "wheel": add(new THREE.TorusGeometry(0.42, 0.05, 6, 18), M, 0, 0.55, 0); for (let k = 0; k < 4; k++) add(new THREE.BoxGeometry(1.0, 0.05, 0.05), M, 0, 0.55, 0, 0, 0, k * Math.PI / 4); break;
      case "column": if (id === "cannon") { add(new THREE.CylinderGeometry(0.16, 0.22, 0.9, 10), M, 0, 0.3, 0, 0, 0, 1.2); for (const z of [-0.2, 0.2]) add(new THREE.CylinderGeometry(0.17, 0.17, 0.06, 10), std("#6a4428"), -0.1, 0.17, z, Math.PI / 2); } else { add(new THREE.CylinderGeometry(0.2, 0.24, 1.2, 10), M, 0, 0.6, 0); add(new THREE.BoxGeometry(0.55, 0.12, 0.55), M, 0, 1.25, 0); } break;
      case "branch": add(new THREE.CylinderGeometry(0.05, 0.09, 1.1, 6), std("#6a4a3a"), 0, 0.55, 0, 0, 0, 0.3); for (let i = 0; i < 6; i++) add(new THREE.IcosahedronGeometry(0.17, 0), std(c, { flatShading: true }), -0.2 + Math.cos(i) * 0.25, 0.95 + Math.sin(i * 2) * 0.12, Math.sin(i) * 0.2); break;
      case "boat": add(new THREE.ConeGeometry(0.3, 0.9, 3), M, 0, 0.3, 0, 0, 0, Math.PI / 2).scale.set(1, 1, 0.4); add(new THREE.ConeGeometry(0.2, 0.45, 3), M, 0, 0.55, 0); break;
      case "kettle": add(new THREE.SphereGeometry(0.32, 12, 10), M, 0, 0.32, 0); add(new THREE.CylinderGeometry(0.04, 0.07, 0.35, 6), M, 0.35, 0.42, 0, 0, 0, -0.9); add(new THREE.TorusGeometry(0.2, 0.03, 6, 12, Math.PI), std("#3a3a3a"), 0, 0.62, 0); break;
      case "pagoda": for (let i = 0; i < 3; i++) { add(new THREE.BoxGeometry(0.5 - i * 0.12, 0.25, 0.5 - i * 0.12), std("#f4e8d0"), 0, 0.15 + i * 0.38, 0); add(new THREE.ConeGeometry(0.48 - i * 0.1, 0.18, 4), M, 0, 0.36 + i * 0.38, 0, 0, Math.PI / 4); } break;
      case "coral": for (let i = 0; i < 6; i++) add(new THREE.CylinderGeometry(0.04, 0.08, 0.5 + (i % 3) * 0.25, 6), glowMat, (i - 2.5) * 0.12, 0.35, (i % 2) * 0.12, 0, 0, (i - 2.5) * 0.18); break;
      case "crystal": for (let i = 0; i < 5; i++) add(new THREE.OctahedronGeometry(0.2 + (i % 2) * 0.1, 0), glowMat, (i - 2) * 0.18, 0.3 + (i % 2) * 0.15, (i % 3 - 1) * 0.12, 0, 0, (i - 2) * 0.25).scale.set(0.7, 1.6, 0.7); break;
      case "statue": add(new THREE.BoxGeometry(0.6, 0.3, 0.5), std("#6a7a8a"), 0, 0.15, 0); add(new THREE.CapsuleGeometry(0.2, 0.45, 4, 8), M, 0, 0.7, 0); add(new THREE.SphereGeometry(0.17, 10, 8), M, 0, 1.15, 0); break;
      default: add(new THREE.BoxGeometry(0.5, 0.5, 0.5), M, 0, 0.25, 0);
    }
    return g;
  }

  const solids=[];
  let steeringIn=0;
  const foodTaken=new Uint8Array(FLAKES);
  function arrange(decoList){
    solids.length=0;steeringIn=0;
    shape.decorations.clear();
    const spots = shape.spots(shape.capacity);
    const sets = {};
    (decoList || []).forEach((did, i) => {
      if (!did || !BB.DECO_BY_ID[did] || !spots[i]) return;
      const m = decoModel(did); m.position.set(spots[i][0], shape.floorY, spots[i][1]); m.rotation.y = ((i * 1.3) % 1) - 0.5;
      // Local bounds include the prop's rotation, before parenting it.
      if(!["lilypads","cattails","kelptuft","blossombranch","raked"].includes(did)){
        const box=new THREE.Box3().setFromObject(m);
        if(!box.isEmpty())solids.push(box);
      }
      shape.decorations.add(m);
      const set = BB.DECO_BY_ID[did].set; sets[set] = (sets[set] || 0) + 1;
    });
    harmony = Object.values(sets).some((n) => n >= 3);
  }
  // Fixed shells are bounded by the tank catalogue. Keep live fish and
  // save-specific arrangements out of the cache.
  const shells=new Map();
  const rooms=aquarium(low);
  let tankId="",large=false,pan=0,closeUp=false,picked=null,camX=0;
  const visibleOrder=[];
  function navigate(value,zoom=true){
    closeUp=tankId==="panorama" || zoom;
    pan=closeUp?THREE.MathUtils.clamp(value,-1,1):0;
    tankYaw=0;picked=null;
    return pan;
  }
  function panLimit(){
    if(!closeUp)return 0;
    return tankId==="panorama"?3.55:1.38;
  }
  function locate(uid){
    const found=tankFish.find(f=>f.uid===uid);
    if(!found)return pan;
    navigate(0);
    pan=THREE.MathUtils.clamp(found.pos.x/panLimit(),-1,1);
    picked=found;found.spin=1;found.gesture="hello";
    return pan;
  }
  function setTank(id, fishList, decoList, evening=false, furniture={},expanded=false) {
    prepareGlass=false;
    if(id!==tankId){tankId=id;navigate(0,false);}
    large=expanded;
    picked=null;visibleOrder.length=0;
    // Food belongs to this tank. Never lure the next tank into the previous meal.
    for(let i=0;i<FLAKES;i++)flakePos[i*3+1]=-99;
    if(shape){
      for(const f of tankFish)shape.group.remove(f.m);
      shape.decorations.clear();
    }
    tankG.clear(); tankFish.length=0;
    shape=shells.get(id);
    if(!shape){
      shape = SHAPES[id]();
      shape.procedural=shape.group.children.slice();
      const shell=id==="panorama"?null:art.model(id);
      if(shell){
        shape.group.remove(shape.glass);
        for(const obj of [...shape.group.children]){
          if(obj.material===waterTopMat || obj.isInstancedMesh && obj.count===12)shape.group.remove(obj);
        }
        shape.glass=shell.getObjectByName("Glass");
        shape.glass.material=glassMat;
        shell.getObjectByName("WaterTop").material=waterTopMat;
        shape.group.add(shell);
      }
      const cols = GRAVEL[id].map(col), N = low?90:240;
      const gravel = new THREE.InstancedMesh(gravelGeo, std("#ffffff", { flatShading: true }), N);
      for (let i = 0; i < N; i++) {
        const a = rand() * Math.PI * 2, r = Math.sqrt(rand());
        if (shape.floor.r) v3.set(Math.cos(a) * r * shape.floor.r, shape.floorY - 0.05 + rand() * 0.14, Math.sin(a) * r * shape.floor.r);
        else v3.set((rand() - 0.5) * shape.floor.w, shape.floorY - 0.05 + rand() * 0.14, (rand() - 0.5) * shape.floor.d);
        gravel.setMatrixAt(i, m4.compose(v3, q.setFromEuler(e.set(rand() * 3, rand() * 3, 0)), s3.setScalar(0.7 + rand() * 0.7)));
        gravel.setColorAt(i, cols[i % 5]);
      }
      shape.gravel=gravel;
      shape.group.add(gravel);
      shape.capacity=BB.TANK_BY_ID[id].spots;
      shape.decorations=new THREE.Group();
      shape.group.add(shape.decorations);
      shells.set(id,shape);
    }
    tankG.add(shape.group);
    shape.group.add(flakes,ringGroup);
    ringGroup.position.y = shape.waterY + 0.02;
    for (const r of rings) { r.life = 0; r.m.visible = false; }
    waterInMat.color.set(id === "abyss" ? "#2a2a6a" : id === "zen" ? "#a8d8c8" : "#6cc3c0");
    room.background.set(id === "abyss" ? "#2a2440" : "#f3dcb8");
    wallMat.color.set(id === "abyss" ? "#3a3456" : "#efd6b0");
    arrange(decoList);
    (fishList || []).forEach((f, i) => {
      const sp = BB.BY_ID[f.sp];
      if (!sp) return;
      const swim=art.swim(f.sp);
      const personality=BB.PERSONALITIES[f.pers];
      const style=f.sp+":"+personality.id;
      if(!fishMat[style])fishMat[style]=swimMaterial({
        ...swim,rate:(swim?.rate??6)*personality.speed,
        pause:swim?.pausePers?.[personality.id]??(personality.id==="sleepy"?.86:swim?.pause),
        amp:personality.id==="shy"?.067:swim?.amp,glow:sp.look.glow?.27:0
      });
      const m = new THREE.Mesh(geoFor(f.sp,f.finish??f.rare, true),fishMat[style]);
      const len = Math.min(1.35, 0.7 + sp.len * 0.32) * BB.SIZES[f.size].scale * (id==="bowl"?(large?.78:1):id==="panorama"?.82:.9);
      m.scale.setScalar(len);
      const lanes=Math.min(id==="panorama"?12:5,fishList.length);
      const pos=new THREE.Vector3(
        ((i%lanes+.5)/lanes-.5)*shape.size[0]*.84,
        shape.floorY+.82+(i*2%5)/5*(shape.waterY-shape.floorY-1.21),
        (((i*7)%13)/12-.5)*shape.size[1]*.58
      );
      if (!shape.inside(pos, 0.3)) pos.set(0, shape.floorY + 1.2, 0);
      const pers = BB.PERSONALITIES[f.pers];
      tankFish.push({ ...swimmer(f.uid??i,len), uid:f.uid, m, blinkDelay:3.1+rand()*4.8, pos, vel: new THREE.Vector3(0.3, 0, 0), target: pos.clone(), speed: 0.35 * pers.speed + 0.15, pers, len, t: rand() * 4, loop: 2 + rand() * 6, spin: 0 });
      shape.group.add(m);
      visibleOrder.push(tankFish.at(-1));
    });
    rooms.setup({id,room,shape,old:[wall,win,winFrames,desk,scenery],sun:rsun,water:waterInMat,top:waterTopMat},evening,furniture);
    return { harmony };
  }
  // Every fish darts from the tap. Returns whether the glass was hit and
  // which fish (index) was under the finger, or -1.
  // Project the same placement coordinates used to arrange decorations.
  const anchor3=new THREE.Vector3();
  function placement(slot,count){
    const [x,z]=shape.spots(count)[slot];
    anchor3.set(x,shape.floorY+.18,z).applyMatrix4(shape.group.matrixWorld).project(tankCam);
    return [50+anchor3.x*50,50-anchor3.y*50];
  }
  function tankTap(ndcX, ndcY) {
    const ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2(ndcX, ndcY), tankCam);
    let hitFish = -1, best = 1e9;
    tankFish.forEach((f,i)=>{
      if(!f.m.visible)return;
      const centre=f.m.getWorldPosition(v3);
      const along=ray.ray.direction.dot(centre.sub(ray.ray.origin));
      const miss=centre.lengthSq()-along*along;
      const radius=Math.max(.34,f.len*.46);
      if(along>0 && miss<radius*radius && along<best){best=along;hitFish=i;}
    });
    const hit = ray.intersectObject(shape.glass)[0];
    const p = hit ? hit.point.clone().sub(shape.group.position) : new THREE.Vector3(0, 0, 3);
    for (const f of tankFish) {
      const away = f.pos.clone().sub(p); away.y *= 0.3;
      f.vel.add(away.normalize().multiplyScalar(f.pers.id === "curious" ? -0.8 : 2.4));
      f.t = 0;
    }
    if(hitFish>=0){
      const fish=tankFish[hitFish];
      fish.spin=1;fish.gesture="hello";
      for(let i=0;i<3;i++){
        const ring=rings[ringNext++%rings.length];
        ring.life=1-i*.12;ring.m.visible=true;
        ring.m.position.set(fish.pos.x+.15*i,0,fish.pos.z);
      }
    }
    return { glass: !!hit, fish: hitFish };
  }
  /* Surface ripples: drag on the water top. Rings spread and fade, and the
   * fish rise to look (curious ones first). */
  const rings = [], ringGroup = new THREE.Group();
  for (let i = 0; i < 10; i++) {
    const m = new THREE.Mesh(new THREE.RingGeometry(.84, 1, low?20:40,3), new THREE.MeshBasicMaterial({ color: col("#ffffff"), transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
    const positions=m.geometry.attributes.position;
    for(let j=0;j<positions.count;j++){
      const r=Math.hypot(positions.getX(j),positions.getY(j));
      positions.setZ(j,.052*Math.sin((r-.84)*Math.PI/.16));
    }
    m.rotation.x = -Math.PI / 2; m.visible = false; ringGroup.add(m); rings.push({ m, life: 0 });
  }
  let ringNext = 0;
  // The water top is seen almost edge-on, so the hit test uses a band around
  // the waterline on a vertical plane through the tank, facing the camera.
  const surfPlane = new THREE.Plane(), surfHit = new THREE.Vector3(), surfN = new THREE.Vector3();
  function ripple(ndcX, ndcY) {
    const ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2(ndcX, ndcY), tankCam);
    surfN.set(tankCam.position.x-camX, 0, tankCam.position.z).normalize();
    surfPlane.setFromNormalAndCoplanarPoint(surfN, v3.set(0, 0, 0));
    if (!ray.ray.intersectPlane(surfPlane, surfHit)) return false;
    const wy = shape.group.position.y + shape.waterY, s = shape.surf, half = s.r || s.w / 2;
    if (Math.abs(surfHit.y - wy) > 0.32 || Math.hypot(surfHit.x, surfHit.z) > half) return false;
    const x = surfHit.x, z = surfHit.z;
    const k = s.r ? Math.min(1, (s.r - 0.15) / Math.max(0.01, Math.hypot(x, z))) : 1;
    const px = s.r ? x * k : THREE.MathUtils.clamp(x, -s.w / 2 + 0.15, s.w / 2 - 0.15), pz = s.r ? z * k : THREE.MathUtils.clamp(z, -s.d / 2 + 0.15, s.d / 2 - 0.15);
    const r = rings[ringNext++ % rings.length];
    r.life = 1; r.m.visible = true; r.m.position.set(px, 0, pz);
    for (const f of tankFish) {
      if (!f.m.visible)continue;
      if (f.pers.id !== "curious" && f.pers.id !== "showoff" && Math.random() < 0.35) continue;
      f.target.set(px + (Math.random() - 0.5) * 0.6, shape.waterY - 0.45 - Math.random() * 0.3, pz + (Math.random() - 0.5) * 0.4);
      if (!shape.inside(f.target, 0.3)) f.target.set(px * 0.6, shape.waterY - 0.6, pz * 0.6);
      f.t = 3; f.peek=1.25;
    }
    return true;
  }
  function feed() {
    for (let i = 0; i < 10; i++) {
      const k = (Math.random() * FLAKES) | 0;
      flakePos[k * 3] = camX+(Math.random() - 0.5) * 1.4; flakePos[k * 3 + 1] = shape.waterY - 0.02; flakePos[k * 3 + 2] = (Math.random() - 0.5) * 1.2; flakeVel[k] = 0.12 + Math.random() * 0.1;
    }
  }
  const tankCam = new THREE.PerspectiveCamera(36, 1, 0.3, 100);
  let tankYaw = 0, relax = false;

  /* ---------------- frame ---------------- */
  const camTarget = new THREE.Vector3(1.5, 0.5, 0), camLook = new THREE.Vector3(1.5, 0.5, 0);
  let w = 1, h = 1, viewW = 10;
  function resize() {
    w = canvas.clientWidth || innerWidth; h = canvas.clientHeight || innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; tankCam.aspect = w / h;
    camera.updateProjectionMatrix(); tankCam.updateProjectionMatrix();
  }
  function camDistance() {
    const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    viewW = Math.min(13, Math.max(9.6, 13 * camera.aspect));
    return Math.max(viewW / camera.aspect / 2 / t, 13 / 2 / t);
  }
  function pxPerMetre() { return w / viewW; }

  let shake=0,gratitude=0,hero=0,dip=0;
  function sample(name,t){
    const keys=window.LilyhookArt?.gestures?.[name];
    if(!keys || calm || !(t>0 && t<1))return 0;
    const i=Math.floor(t*32);
    return THREE.MathUtils.lerp(keys[i],keys[i+1],t*32-i);
  }
  function blink(m,phase){
    const weights=m.morphTargetInfluences;
    if(weights)weights[0]=calm?0:Math.max(0,1-Math.abs(phase-.09)/.09);
  }
  const hookScreen = new THREE.Vector3(), tmpCol = new THREE.Color();
  function renderPond(view, dt) {
    tankStats=null;
    swimTime.value += dt; waterU.uTime.value += dt;
    const g = view.g;

    surfaceMat.uniforms.clock.value=calm?0:swimTime.value;
    // Spread decoding across dock frames before the first hook drop.
    if(view.mode==="dock" && warmIndex<water.species.length){
      geoFor(water.species[warmIndex++],false);
    }
    else if(view.mode==="dock")prepareProgram();
    castGroup.visible = !!g;
    school.visible = !g && !!dock;
    if(dock){
      dock.userData.weights.lerp(dock.userData.target,calm?1:1-Math.exp(-dt*7));
      const host=dock.getObjectByName("host-"+water.id);
      if(host){
        const weights=host.morphTargetInfluences;
        weights[0]=calm?0:.5-.5*Math.cos(swimTime.value*2.62);
        weights[1]=sample("thank",1-gratitude);
      }
      const kelp=dock.getObjectByName("KelpTall");
      if(kelp)kelp.position.x=calm?0:.17*Math.sin(swimTime.value*.83);
    }
    let ty, tx;
    if (view.mode === "dock" || !g || view.entry<.55/.9) { ty = 1.2; tx = 2.2; }
    else {
      const d = view.hookD;
      ty = -d + (g.phase === "drop" ? -2.6 : g.phase === "reel" ? 2.0 : 0);
      ty = Math.min(ty, 1.2);
      tx = THREE.MathUtils.clamp(view.hookX * 0.55, -(BB.HALF + 1 - viewW / 2), BB.HALF + 1 - viewW / 2);
    }
    hero=Math.max(0,hero-dt*1.48);
    gratitude=Math.max(0,gratitude-dt*.91);
    dip=Math.max(0,dip-dt*2.7);
    const D = camDistance()*(1-.058*sample("push",1-hero));
    const k = 1 - Math.exp(-dt * (view.mode === "dock" ? 2.5 : 6));
    camTarget.lerp(v3.set(tx, ty, 0), dt ? k : 1);
    const sx = shake > 0 ? (Math.random() - 0.5) * shake : 0; shake = Math.max(0, shake - dt * 1.5);
    camera.position.set(camTarget.x + sx, camTarget.y + 2.2, D);
    camLook.set(camTarget.x, camTarget.y - 0.2, 0);
    camera.lookAt(camLook);
    camera.updateMatrixWorld();
    if(school.visible)for(const m of school.children){
      const f=m.userData.f;
      const a=calm?0:swimTime.value*.68+f.wob;
      m.position.set(f.x+.36*Math.sin(a),-f.d+.085*Math.sin(a*1.6),0);
      const bank=swimLane(m,f,swimTime.value,camera,1,calm);
      m.rotation.set(0,(f.dir>0?0:Math.PI)+bank,calm?0:.075*Math.cos(a));
    }
    const live=reef.update(view.classic?null:environment,camera,swimTime.value,currentWeather,calm);
    const visitor=shores(water,g,swimTime.value,calm,live);
    view.visitorVisible=false;
    if(visitor){
      v3.copy(visitor.position).project(camera);
      view.visitorVisible=Math.abs(v3.x)<.96 && Math.abs(v3.y)<.92 && Math.abs(v3.z)<1;
    }
    weeds.visible=!live;
    back.visible=!live;
    {
      ruins.visible=!live&&!dock&&water.id==="deep";
      for(const mesh of dock?.children||[])if(["KelpTall","Bank_L","Bank_R","Floor","Ruins","DeepGlow"].includes(mesh.name))mesh.visible=!live;
      floor.visible=rocks.visible=!live&&!dock;
    }
    const depthK = THREE.MathUtils.clamp(-camTarget.y / SLICE, 0, 1);
    hemi.intensity = baseLight.hemi * (1 - 0.44 * depthK); sun.intensity = baseLight.sun * (1 - depthK * 0.85);
    const bx=view.bobberX,by=view.bobberY-.22*sample("dip",1-dip);
    const bend=sample("cast",view.flight)*(view.stroke?.flex??1);
    const rod=dock?.getObjectByName("Rod");
    if(dock?.userData.shore)dock.userData.shore.update(calm?0:swimTime.value,calm?0:bend,rodPoint);
    else rodPoint.set(ROD_TIP.x+.33*bend,ROD_TIP.y-.51*bend,ROD_TIP.z);
    if(rod?.morphTargetInfluences)rod.morphTargetInfluences[0]=bend;
    bobber.rotation.z=calm?0:Math.sin(swimTime.value*2)*.085+bend*.31;
    bobber.position.set(bx, by + Math.sin(swimTime.value * 2.4) * 0.05, 0.2);
    const lp = lineGeo.attributes.position.array;
    for(let i=0;i<=8;i++){
      const t=i/8;
      lp[i*3]=THREE.MathUtils.lerp(rodPoint.x,bx,t);
      lp[i*3+1]=THREE.MathUtils.lerp(rodPoint.y,bobber.position.y,t)+bend*1.05*Math.sin(t*Math.PI);
      lp[i*3+2]=THREE.MathUtils.lerp(rodPoint.z,.2,t);
    }
    lp[27]=view.hookX;lp[28]=view.hookY;lp[29]=.15;
    lineGeo.attributes.position.needsUpdate = true;
    let ends=0;
    leaders.visible=false;
    hook.visible = !!g || school.visible;
    hook.position.set(view.hookX, view.hookY, 0.15);
    hook.rotation.z = Math.sin(swimTime.value * 3) * 0.12;
    halo.scale.setScalar(dark && g ? Math.max(1, g.vision * 0.6) : 1);
    lantern.position.set(view.hookX, view.hookY + 0.3, 2.2);

    if (g) {
      const lo = -camTarget.y - 12, hi = -camTarget.y + 12;
      let inView=0;
      for (const group of batches.values()) group.count = 0;
      for (const m of fishMeshes) {
        const f = m.userData.f, fd = view.lerpD(f), fx = view.lerpX(f);
        // Three skips only literal false. An unset entered flag used to draw
        // reserve meshes at (0, 0, 0), stacked under the bobber.
        m.visible = (f.arrival==null || !!f.entered) && fd > lo && fd < hi;
        if (!m.visible) continue;
        inView++;
        // A power-dependent lane adjustment must finish before the first
        // collision step. No unplaced instance may flash at world origin.
        const from=view.entry<1 && dockFish.get(f.id);
        if(!f.caught && m.userData.caughtAt!=null){
          m.userData.releasePos=m.position.clone();
          m.userData.release=m.quaternion.clone();
        }
        m.position.set(fx,-fd,0);
        const away=THREE.MathUtils.smoothstep(Math.hypot(fx-view.hookX,fd-view.hookD),f.len*.6+.35,f.len*.6+1.9);
        const bank=swimLane(m,f,swimTime.value,camera,away,calm);
        if(g.tactic?.id===f.id && g.tactic.mask && !f.caught){
          const t=g.tactic.mask;
          m.position.z+=( -.79-m.position.z)*t;
          m.position.x+=(fx-m.position.x)*t;
          m.position.y+=(-fd-.045*f.len-m.position.y)*t;
        }
        if (f.caught) {
          if (m.material !== matFor(f.sp, true)) m.material = matFor(f.sp, true);
          if(m.userData.caughtAt==null){
            m.userData.caughtAt=swimTime.value;
            m.userData.bite=m.quaternion.clone();
            m.userData.trail=null;
            m.userData.fan=null;
            m.geometry=geoFor(f.sp,f.finish??f.rare,true);
            m.updateMorphTargets();
          }
          const elapsed=swimTime.value-m.userData.caughtAt;
          haul(m,f,Math.max(0,g.caught.indexOf(f)),g.caught.length,view.hookX,elapsed,dt,calm);
          if(ends+1<links.count){
            // End just inside the head. The body hides the last segment.
            v3.set(.35,0,0).multiplyScalar(m.scale.x).applyQuaternion(m.quaternion).add(m.position);
            links.setXYZ(ends++,view.hookX,view.hookY-.05,.15);
            links.setXYZ(ends++,v3.x,v3.y,v3.z);
          }
          blink(m,elapsed%4.9);
        } else {
          if (m.material !== matFor(f.sp, false)) { m.material = matFor(f.sp, false); m.rotation.z = 0; }
          if(m.userData.caughtAt!=null){
            m.userData.caughtAt=null;
            m.userData.escape=swimTime.value;
            m.userData.heading=null;
            m.rotation.x=0;
            m.geometry=geoFor(f.sp,f.finish??f.rare);
            m.updateMorphTargets();
          }
          const glance=(g.t-f.glance)/.66;
          const want=(f.dir>0?0:Math.PI)+bank+(glance<1?.25*Math.sin(glance*Math.PI):0);
          // Quaternion blends can wrap Euler yaw past 90 degrees. Retain the
          // actual swimming heading independently of the transition pose.
          const heading=m.userData.heading??want;
          m.rotation.x=0;
          m.rotation.y=m.userData.heading=heading+(want-heading)*(1-Math.exp(-dt*8));
          m.rotation.z = calm?0:Math.sin(f.wob) * 0.06;
          const escape=(swimTime.value-(m.userData.escape??-1))/.36;
          if(escape<1){
            m.rotation.y=want;
            const blend=1-THREE.MathUtils.smoothstep(escape,0,1);
            m.quaternion.slerp(m.userData.release,blend);
            m.position.lerp(m.userData.releasePos,blend);
          }
          if(!calm && escape<1){
            m.rotation.z+=f.dir*.43*Math.sin(escape*Math.PI);
            m.position.x+=f.dir*.28*Math.sin(escape*Math.PI);
          }
          if(from){
            const blend=1-THREE.MathUtils.smoothstep(view.entry,0,1);
            m.position.lerp(from.position,blend);
            m.scale.lerp(from.scale,blend);
            m.quaternion.slerp(from.quaternion,blend);
          }
          const group = batches.get(m.geometry);
          if (group) {
            m.updateMatrix();
            group.setMatrixAt(group.count++,m.matrix);
            m.visible = false;
          }
        }
      }
      if(ends){
        links.needsUpdate=true;
        leaders.geometry.setDrawRange(0,ends);
        leaders.visible=true;
      }
      for (const [geo,group] of batches) {
        group.geometry=(economy || inView>26) && group.count>1 ? schoolLod(geo) : geo;
        group.visible = group.count > 0;
        if(group.count)group.instanceMatrix.needsUpdate = true;
      }
      eelMat.emissive.multiplyScalar(Math.exp(-dt*8));
      for (const o of hazardMeshes) {
        const z = o.userData.z;
        if(z.passing){
          const t=g.t-g.run.at;
          o.visible=t>=0 && t<2.5;
          if(!o.visible)continue;
          z.d=g.run.depth;z.x=z.dir*(t*6.4-8);
        }
        if(z.kind==="log"){
          o.position.x=z.x;
          continue;
        }
        if (z.kind === "turtle") {
          o.position.set(z.x, -z.d + Math.sin(swimTime.value * 1.3 + z.d) * 0.15, -0.1);
          o.rotation.y = z.dir > 0 ? 0 : Math.PI;
          o.userData.fl.forEach((f, i) => { f.rotation.y = Math.sin(swimTime.value * 4 + i * 1.6) * 0.5; });
          const morph=o.children[0].morphTargetInfluences;
          if(morph){
            morph[0]=calm?0:.5+.5*Math.sin(swimTime.value*4);
            morph[1]=THREE.MathUtils.smoothstep(z.hitT,.95,1.4);
          }else o.scale.setScalar(z.hitT > 1.2 ? 1.15 : 1);
        } else if (z.kind === "puffer") {
          o.position.set(z.x, -z.d + Math.sin(swimTime.value * 1.7 + z.d) * 0.2, -0.05);
          o.rotation.y = z.dir > 0 ? 0 : Math.PI;
          const morph=o.children[0].morphTargetInfluences;
          v3.copy(o.position).project(camera);
          z.onScreen=Math.abs(v3.x)<.96 && Math.abs(v3.y)<.92 && Math.abs(v3.z)<1;
          const swell=calm?Number(z.hitT>0):THREE.MathUtils.smoothstep(1.5-z.hitT,0,.16)*THREE.MathUtils.smoothstep(z.hitT,0,.93);
          if(morph)morph[0]=swell;
          else o.scale.setScalar(1+.6*swell);
        } else if (z.kind === "eel") {
          if(o.children[0].material===eelMat && z.hitT>1.45 && !calm)
            eelMat.emissive.setRGB(.09,.55,.49);
          o.position.set(z.x, -z.d + Math.sin(swimTime.value * 2 + z.d) * 0.1, z.passing?-1.1:0.05);
          o.rotation.y = z.dir > 0 ? 0 : Math.PI;
        }
      }
      if(g.find){
        const f=pickup(g.find.id);
        f.visible=!g.find.got;
        f.rotation.z=(g.find.id==="bottle"?.46:-.15)+(calm?0:.065*Math.sin(g.t*1.8));
      }
      if(g.scatter){
        const crumbs=pickup("crumbs");
        crumbs.visible=g.phase==="reel" && g.fish.some(f=>f.curious && f.entered && !f.caught);
        crumbs.position.set(g.scatter.x,-g.scatter.d-(calm?0:.25*Math.sin(g.t*2)),.2);
      }
      for (const o of bubbleMeshes) {
        const b = o.userData.b;
        if (b.got && o.visible) { o.visible = false; burst(o.position.x, o.position.y, 10, 1.6, 1); }
        o.position.y = -b.d + Math.sin(swimTime.value * 2 + b.x) * 0.12;
      }
      if (relicMesh) {
        relicMesh.rotation.y += dt * 1.4;
        if (g.relic.got) relicMesh.position.set(view.hookX + 0.3, view.hookY - 0.5, 0.4);
      }
    }
    // Snow drifts and wraps around the camera window; rain falls on the surface.
    const sp = snowGeo.attributes.position.array;
    for (let i = 0; i < SNOW; i++) {
      sp[i * 3 + 1] -= dt * 0.15; sp[i * 3] += Math.sin(swimTime.value * 0.5 + i) * dt * 0.05;
      const rel = sp[i * 3 + 1] - camTarget.y;
      if (rel < -16) sp[i * 3 + 1] += 30; else if (rel > 14) sp[i * 3 + 1] -= 30;
      if (sp[i * 3 + 1] > -0.2) sp[i * 3 + 1] -= 30;
    }
    snowGeo.attributes.position.needsUpdate = true;
    if (rain.visible) {
      const rp = rainGeo.attributes.position.array;
      for (let i = 0; i < RAIN; i++) { rp[i * 3 + 1] -= dt * 14; if (rp[i * 3 + 1] < 0) { rp[i * 3 + 1] += 14; if (i % 9 === 0 && camTarget.y > -6) burst(rp[i * 3], 0.05, 1, 0.6, 0.5); } }
      rainGeo.attributes.position.needsUpdate = true;
    }
    for (let k2 = 0; k2 < BURST; k2++) {
      if (burstLife[k2] <= 0) continue;
      burstLife[k2] -= dt;
      burstPos[k2 * 3] += burstVel[k2 * 3] * dt; burstPos[k2 * 3 + 1] += burstVel[k2 * 3 + 1] * dt;
      burstVel[k2 * 3] *= 0.95; burstVel[k2 * 3 + 1] *= 0.95;
      if (burstLife[k2] <= 0) burstPos[k2 * 3 + 1] = 999;
    }
    burstGeo.attributes.position.needsUpdate = true;
    // Underwater fog follows the water; the deep and the night close in.
    const under = camTarget.y < -2;
    pond.fog.color.copy(under ? fogCol : skyU.uA.value).lerp(tmpCol.copy(deepCol), under ? depthK * 0.7 : 0);
    pond.fog.near = under ? (dark ? 14 : 24) : 60; pond.fog.far = under ? (dark ? 40 : 60) - depthK * 18 : 220;
    if (under && !dark && waterU.uLily.value) {
      pond.fog.near = art.water.palette.near;
      pond.fog.far = art.water.palette.far - depthK * 18;
    }
    // Darkness veil around the lantern.
    const darkness = dark && g && view.mode !== "dock" ? THREE.MathUtils.clamp(((view.hookD || 0) - 1.5) / 3, 0, 1) : 0;
    darkU.uDark.value += (darkness - darkU.uDark.value) * (dt ? Math.min(1, dt * 4) : 1);
    veil.visible = darkU.uDark.value > 0.01;
    const dk = darkU.uDark.value;
    lantern.intensity = dk * 26; lantern.distance = g ? g.vision * 2.6 + 3 : 10;
    for (const m of glowMats) m.userData.u.uGlow.value = 0.28 + dk * 0.38;
    if (dk > 0.01) { hemi.intensity = Math.max(hemi.intensity, 0.35 + 0.3 * dk); pond.fog.near = 30; pond.fog.far = 80; }
    if (veil.visible && g) {
      hookScreen.set(view.hookX, view.hookY, 0.15).project(camera);
      const pr = renderer.getPixelRatio();
      darkU.uHook.value.set((hookScreen.x * 0.5 + 0.5) * w * pr, (hookScreen.y * 0.5 + 0.5) * h * pr);
      darkU.uR.value = g.vision * pxPerMetre() * pr;
    }
    // Some Android drivers defer uploads until the first draw even after
    // compileAsync resolves. Only prime during an idle pier frame. Scissor
    // the throwaway pass before the regular full-frame dock paint.
    if(prepareGlass && !compiling && view.mode==="dock" && !preheat.length){
      prepareGlass=false;
      const old=renderer.getScissor(new THREE.Vector4());
      const enabled=renderer.getScissorTest();
      try{
        renderer.setScissor(0,0,2,2);
        renderer.setScissorTest(true);
        renderTank(0,true);
      }finally{
        renderer.setRenderTarget(null);
        renderer.setScissor(old);
        renderer.setScissorTest(enabled);
        tankStats=null;
      }
    }
    renderer.render(pond, camera);
  }

  // Focus on the fish. Blur only the outer desk and room at display resolution.
  const focusTarget=new THREE.WebGLRenderTarget(1,1,{samples:low?0:2,type:renderer.extensions.has("EXT_color_buffer_float")?THREE.HalfFloatType:THREE.UnsignedByteType});
  const focusScene=new THREE.Scene(), focusCam=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
  const focusMat=new THREE.ShaderMaterial({
    uniforms:{frameTex:{value:focusTarget.texture},pixel:{value:new THREE.Vector2()},dim:{value:1}},
    vertexShader:"varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}",
    fragmentShader:`varying vec2 v;uniform sampler2D frameTex;uniform vec2 pixel;uniform float dim;
      void main(){
        vec2 d=pixel*smoothstep(.225,.5,abs(v.y-.5))*3.;
        vec3 c=texture2D(frameTex,v).rgb*4.;
        c+=texture2D(frameTex,v+d).rgb+texture2D(frameTex,v-d).rgb;
        d.y=-d.y;
        c+=texture2D(frameTex,v+d).rgb+texture2D(frameTex,v-d).rgb;
        gl_FragColor=vec4(c*dim*.125,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  focusScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2,2),focusMat));
  // Reuse the focus texture instead of re-rendering the entire tank for transmission.
  const glassScene=new THREE.Scene();
  const lens=new THREE.Mesh(new THREE.BufferGeometry(),new THREE.ShaderMaterial({
    uniforms:focusMat.uniforms,
    side:THREE.FrontSide,
    vertexShader:`varying vec3 n;varying vec3 view;
      void main(){
        n=normalMatrix*normal;
        vec4 p=modelViewMatrix*vec4(position,1.);
        view=-p.xyz;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`varying vec3 n;varying vec3 view;
      uniform sampler2D frameTex; uniform vec2 pixel;uniform float dim;
      void main(){
        vec3 N=normalize(n);
        float edge=pow(1.-abs(dot(N,normalize(view))),2.6);
        vec2 uv=gl_FragCoord.xy*pixel;
        vec3 base=texture2D(frameTex,uv-(N.xy+normalize(view).xy)*(.004+.011*edge)).rgb;
        gl_FragColor=vec4((base+vec3(.56,.93,1.)*(edge*.55+.012))*dim,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  lens.matrixAutoUpdate=false;
  glassScene.add(lens);
  let tankStats=null;
  function renderTank(dt,priming=false) {
    swimTime.value += dt; waterU.uTime.value += dt;
    const t = swimTime.value;
    if (relax && !calm && !closeUp) tankYaw = Math.sin(t * 0.08) * 0.35;
    // Fit the whole tank: height in landscape, width in portrait.
    const tv = Math.tan(THREE.MathUtils.degToRad(tankCam.fov / 2));
    const sideways=tankCam.aspect>1;
    camX=pan*(sideways?(tankId==="panorama"?1.12:.26):panLimit());
    const span=tankId==="panorama"?5.65:3.35;
    const fit = closeUp && !sideways?Math.max((shape.half[1]+.58)/tv,span/(2*tv*tankCam.aspect))+shape.half[2]:
      sideways && closeUp ? Math.max(10.1, (shape.half[1]+.4)/tv+shape.half[2]) :
      (large ? .99 : 1)*Math.max(shape.fit, (shape.half[0] + 0.45) / (tv * tankCam.aspect) + shape.half[2], (shape.half[1] + 1.1) / tv + shape.half[2]);
    // Sit a little above the waterline so the surface (and its ripples) reads.
    const camY = closeUp&&sideways?1.35:Math.max(2.2, shape.group.position.y + shape.waterY + fit*.155);
    tankCam.position.set(camX+Math.sin(tankYaw) * fit, camY, Math.cos(tankYaw) * fit);
    tankCam.lookAt(camX, -0.2, 0);
    rooms.frame(tankCam);
    if (shape.neon) shape.neon.forEach((r, i) => r.material.color.setHSL((t * 0.05 + i * 0.5) % 1, 1, 0.55));
    for (let i = 0; i < FLAKES; i++) { if (flakePos[i * 3 + 1] > -50) { flakePos[i * 3 + 1] -= flakeVel[i] * dt; if (flakePos[i * 3 + 1] < shape.floorY + 0.1) flakePos[i * 3 + 1] = -99; } }
    flakeGeo.attributes.position.needsUpdate = true;
    for (const r of rings) {
      if (r.life <= 0) continue;
      r.life = Math.max(0, r.life - dt * 0.8);
      const a = 1 - r.life; r.m.scale.setScalar(0.15 + a * 0.95); r.m.material.opacity = Math.min(1, r.life * 1.3);
      if (r.life <= 0) r.m.visible = false;
    }
    const [sw, sd] = shape.size;
    if(tankId==="panorama"){
      // Keep save order stable. Select the closest residents for this window.
      visibleOrder.sort((a,b)=>a===picked?-1:b===picked?1:Math.abs(a.pos.x-camX)-Math.abs(b.pos.x-camX));
      for(let i=0;i<visibleOrder.length;i++){
        const f=visibleOrder[i];
        f.m.visible=i<15 && Math.abs(f.pos.x-camX)<fit*tv*tankCam.aspect+f.len;
      }
      for(const part of shape.decorations.children)part.visible=Math.abs(part.position.x-camX)<fit*tv*tankCam.aspect+1;
    }
    steeringIn-=dt;
    if(steeringIn<=0){
      steer(tankFish,shape,solids);
      steeringIn=1/(low?10:15);
    }
    foodTaken.fill(0);
    for (const f of tankFish) {
      if(!f.m.visible){
        // No morph, feeding or neighbour work for distant residents.
        f.pos.x=THREE.MathUtils.clamp(f.pos.x+.11*dt*Math.sin(t+f.blinkDelay),-5.3,5.3);
        continue;
      }
      f.t -= dt;
      let food = -1, best = 9;
      for (let i = 0; i < FLAKES; i++) { if (foodTaken[i] || flakePos[i * 3 + 1] < -50) continue; const d = Math.hypot(flakePos[i * 3] - f.pos.x, flakePos[i * 3 + 1] - f.pos.y, flakePos[i * 3 + 2] - f.pos.z); if (d < best) { best = d; food = i; } }
      if (food >= 0) {
        foodTaken[food]=1;f.t=0;
        f.target.set(flakePos[food * 3], flakePos[food * 3 + 1], flakePos[food * 3 + 2]);
        if(best<.22){
          flakePos[food*3+1]=-99;
          f.spin=1;f.gesture="feed";
        }
      } else if (f.t <= 0 || f.pos.distanceTo(f.target) < 0.2) {
        let tries = 0;
        do { f.target.set((Math.random() - 0.5) * sw, shape.floorY + 0.6 + Math.random() * (shape.waterY - shape.floorY - 0.8), (Math.random() - 0.5) * sd); } while (!shape.inside(f.target, 0.6) && ++tries < 30);
        if (tries >= 30) f.target.set(0, (shape.floorY + shape.waterY) / 2, 0);
        const goal=v3.copy(f.target);
        switch(f.pers.id){
          case "sleepy":goal.y=shape.floorY+.66;break;
          case "showoff":goal.z=sd*.28;break;
          case "zoomies":goal.x=(f.pos.x<0?1:-1)*sw*.34;break;
          case "shy":case "grumpy":goal.z=-sd*.26;goal.y=shape.floorY+.71;break;
        }
        if(shape.inside(goal,.45))f.target.copy(goal);
        f.t = (f.pers.id === "sleepy" ? 5 : 2) + Math.random() * 3;
      }
      const speed=f.speed*(food>=0?2.2:1)*(f.pers.id==="zoomies"?1.6:1);
      advance(f,shape,dt,speed,v3);
      f.m.position.copy(f.pos);
      const yaw = Math.atan2(-f.vel.z, f.vel.x);
      f.m.rotation.y += (((yaw - f.m.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * (1-Math.exp(-dt*4.2/Math.max(.8,f.len)));
      // Harmony: happy fish do a loop now and then; a tapped fish does one now.
      if(calm)f.spin=0;
      f.loop -= dt;
      if (!calm && harmony && f.loop <= 0 && f.spin <= 0) { f.spin = 1; f.gesture="harmony"; f.loop = 6 + Math.random() * 6; }
      const morph=f.m.morphTargetInfluences;
      blink(f.m,(t+f.blinkDelay)%f.blinkDelay);
      if(morph)morph[1]=0;
      f.peek=Math.max(0,(f.peek||0)-dt);
      if(f.spin>0 && !calm){
        f.spin=Math.max(0,f.spin-dt*(f.gesture==="feed"?2.6:1.1));
        const curve=window.LilyhookArt?.gestures?.[f.gesture];
        if(curve){
          const phase=(1-f.spin)*32, i=Math.min(31,Math.floor(phase));
          const sample=k=>THREE.MathUtils.lerp(curve[i][k],curve[i+1][k],phase-i);
          v3.copy(f.pos);v3.x+=sample(0);v3.y+=sample(1);
          if(shape.inside(v3,.22))f.m.position.copy(v3);
          f.m.rotation.z=sample(2);
          if(morph)morph[1]=sample(3);
        }
      }
      else f.m.rotation.z = THREE.MathUtils.clamp(f.vel.y*.6+(calm?0:f.peek*.27),-.5,.5);
    }
    if(economy){
      tankStats=null;
      rsun.intensity=relax?1:2.2;
      renderer.render(room,tankCam);return;
    }
    // Refraction samples normalised UVs. Bound its source independently of the
    // output viewport to avoid a multisampled full-resolution copy on tall phones.
    const scale=Math.min(1,Math.sqrt(1152000/(canvas.width*canvas.height)));
    focusTarget.setSize(Math.round(canvas.width*scale),Math.round(canvas.height*scale));
    if(priming){
      focusTarget.scissor.set(0,0,2,2);
      focusTarget.scissorTest=true;
    }
    focusMat.uniforms.pixel.value.set(1/canvas.width,1/canvas.height);
    focusMat.uniforms.dim.value=relax?.68:1;
    shape.glass.visible=false;
    renderer.setRenderTarget(focusTarget);
    renderer.render(room,tankCam);
    if(priming)focusTarget.scissorTest=false;
    tankStats={calls:renderer.info.render.calls+1,tris:renderer.info.render.triangles+2};
    renderer.setRenderTarget(null);
    renderer.render(focusScene,focusCam);
    shape.glass.visible=true;
    lens.geometry=shape.glass.geometry;
    lens.matrix.copy(shape.glass.matrixWorld);
    lens.matrixWorldNeedsUpdate=true;
    renderer.autoClear=false;
    renderer.clearDepth();
    renderer.render(glassScene,tankCam);
    renderer.autoClear=true;
    tankStats.calls+=renderer.info.render.calls;
    tankStats.tris+=renderer.info.render.triangles;
  }

  /* Thumbnails for cards and the Guide, rendered once per species on one
   * shared offscreen renderer (one WebGL context, not one per fish). */
  const thumbs = new Map();
  let thumbR = null, thumbScene = null, thumbCam = null, thumbMat = null;
  function thumb(sp, rare, angle, target) {
    const k = speciesKey(sp, rare);
    if(!target && window.LilyhookDecor?.[k])return window.LilyhookDecor[k];
    if(!target && window.LilyhookIcons?.[k])return window.LilyhookIcons[k];
    if (!target && thumbs.has(k)) return thumbs.get(k);
    if (!thumbR) {
      const c = document.createElement("canvas"); c.width = 256; c.height = 176;
      thumbR = new THREE.WebGLRenderer({ canvas: c, alpha: true, antialias: true, preserveDrawingBuffer: true });
      thumbR.outputColorSpace = THREE.SRGBColorSpace; thumbR.toneMapping = THREE.ACESFilmicToneMapping;
      thumbScene = new THREE.Scene(); thumbScene.add(new THREE.HemisphereLight(col("#fff4dc"), col("#5a8a8a"), 1.6));
      const dl = new THREE.DirectionalLight(col("#ffffff"), 2); dl.position.set(2, 3, 4); thumbScene.add(dl);
      thumbMat = swimMaterial({ amp: 0 });
      thumbCam = new THREE.PerspectiveCamera(30, 220 / 150, 0.1, 10); thumbCam.position.set(0, 0.05, 2.1); thumbCam.lookAt(-0.04, 0, 0);
    }
    const portrait=sp.startsWith("host-");
    const prop=BB.DECO_BY_ID[sp];
    const m = prop?decoModel(sp):portrait ? art.model(sp) : new THREE.Mesh(geoFor(sp, rare), thumbMat);
    if(!m)return "data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=";
    if(thumbR.domElement.width!==(portrait?512:256))thumbR.setSize(portrait?512:256,portrait?512:176,false);
    thumbCam.aspect=portrait?1:256/176;
    thumbCam.updateProjectionMatrix();
    if(portrait)m.scale.setScalar(.76);
    if(sp==="sunfish")m.scale.setScalar(.82);
    if(prop){
      const box=new THREE.Box3().setFromObject(m);
      const size=box.getSize(new THREE.Vector3());
      const fit=1/Math.max(size.x*.75,size.y,size.z*.75);
      m.scale.setScalar(fit);
      m.position.copy(box.getCenter(new THREE.Vector3())).multiplyScalar(-fit);
    }
    m.rotation.y = angle ?? (portrait?-.12:-.35); thumbScene.add(m);
    thumbR.render(thumbScene, thumbCam);
    if(target) {
      const ctx=target.getContext("2d");
      ctx.clearRect(0,0,256,176);
      ctx.drawImage(thumbR.domElement,0,0);
    } else {
      if(thumbs.size>=32)thumbs.delete(thumbs.keys().next().value);
      thumbs.set(k,thumbR.domElement.toDataURL("image/png"));
    }
    thumbScene.remove(m);
    return thumbs.get(k);
  }
  // A photo of what is on screen now (render and read in the same task).
  function photo(view, isTank) {
    if (isTank) renderTank(0); else renderPond(view, 0);
    return canvas.toDataURL("image/png");
  }

  setWater("lily", "clear");

  return {
    navigate,locate,get pan(){return pan;},get zoomed(){return closeUp;},
    get visibleResidents(){return tankFish.filter(f=>f.m.visible).length;},
    renderer, resize, pxPerMetre, previewSchool, setCast, setWater, setBobber, setTank, primeTank(id,evening){
      rooms.prime(id,evening).ready.then(map=>{
        if(map && !renderer.getRenderTarget())renderer.initTexture(map);
      });
      if(!shape && !renderer.getRenderTarget()){
        // The temporary fish is never inserted into a save or displayed.
        // An actual open always clears the temporary mesh first.
        const warmFish=android?[{sp:"minnow",size:0,pers:0,finish:0}]:[];
        setTank(id,warmFish,[],evening);
        prepareGlass=android && renderer.extensions.has("KHR_parallel_shader_compile");
        // Prepare the real room material variants against the correct target.
        const prev=renderer.getRenderTarget();
        try{
          if(!economy)renderer.setRenderTarget(focusTarget);
          if(renderer.extensions.has("KHR_parallel_shader_compile"))renderer.compileAsync(room,tankCam).catch(()=>{});
        }finally{renderer.setRenderTarget(prev);}
      }
    }, setLighting:rooms.light, furnish:rooms.decorate, arrange, burst, thumb, feed, placement, tankTap, ripple, photo,
    dip(){dip=1;},
    thanks(){gratitude=1;},
    settle(z,g){
      if(calm || low)return;
      for(let i=0;i<8;i++){
        const a=i*Math.PI/4;
        burst(z.x+.66*Math.cos(a),-z.d+.66*Math.sin(a),1,.18,.6);
      }
      const neighbour=g.fish.find(f=>!f.caught && !f.runner && f.arrival==null && Math.hypot(f.x-z.x,f.d-z.d)<3);
      if(neighbour)neighbour.glance=g.t;
    },
    celebrate(x,y){hero=1;burst(x,y,28,3.7,1.5);},
    standard(){this.setQuality("standard");},
    setQuality(tier){
      economy=tier==="low";
      if(economy)focusTarget.setSize(1,1);
      rsun.intensity=2.2;
      renderer.setPixelRatio(Math.min(economy?1:tier==="standard"?1.5:2,window.devicePixelRatio||1));
      resize();
    },
    shake(v) { if (!calm) shake = Math.max(shake, v); },
    setCalm(v) { finishMotion.value=v?0:1;calm = !!v; if (calm) shake = 0; },
    setRelax(v) { relax = v; },
    yaw(d) { if (!relax) tankYaw = THREE.MathUtils.clamp(tankYaw + d, -0.6, 0.6); },
    renderPond, renderTank, ROD_TIP,
    get harmony() { return harmony; },
    stats() { return tankStats || { calls: renderer.info.render.calls, tris: renderer.info.render.triangles }; }
  };
}
