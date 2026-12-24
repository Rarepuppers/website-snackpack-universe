/* Code-built fish for phase 0: a parametric body lofted along a spine, a tail
 * and fins from a small shape library, toy eyes, and a painted pattern in
 * vertex colours. The swim is a wave in the vertex shader (no bones), so every
 * fish of a species shares one geometry and one material. This is the same
 * recipe the Blender generator will follow in phase 1 (PLAN 6.1).
 * Geometry is built at length 1 with the head toward +x; meshes scale by the
 * fish's length. */
import * as THREE from "./vendor/three.module.min.js";

const TAILS = {
  fork: [[-0.04, 0.05], [-0.2, 0.2], [-0.3, 0.27], [-0.2, 0.04], [-0.17, 0], [-0.2, -0.04], [-0.3, -0.25], [-0.2, -0.18], [-0.04, -0.05]],
  round: [[-0.03, 0.06], [-0.13, 0.15], [-0.22, 0.12], [-0.26, 0], [-0.22, -0.12], [-0.13, -0.15], [-0.03, -0.06]],
  veil: [[-0.04, 0.06], [-0.18, 0.24], [-0.36, 0.26], [-0.5, 0.12], [-0.44, 0.0], [-0.52, -0.14], [-0.38, -0.28], [-0.18, -0.26], [-0.04, -0.06]]
};

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

function palette(look, rare) {
  const c = (h) => new THREE.Color(h);
  const p = { body: c(look.body), belly: c(look.belly), accent: c(look.accent) };
  if (rare) {
    // Rare colour: a shifted, brighter palette. Cheap to make, fun to find.
    for (const k of ["body", "accent"]) {
      const hsl = {}; p[k].getHSL(hsl);
      p[k].setHSL((hsl.h + 0.52) % 1, Math.min(1, hsl.s * 1.1 + 0.25), Math.min(0.72, hsl.l * 0.9 + 0.12));
    }
    p.belly.lerp(c("#fff4fb"), 0.5);
  }
  return p;
}

function paint(look, p, x, yn, zs, out) {
  out.copy(p.belly).lerp(p.body, smooth(-0.55, 0.15, yn));
  const s = look.seed || 0;
  let a = 0;
  switch (look.pattern) {
    case "clown": {
      const stripe=Math.min(Math.abs(x+.28),Math.abs(x+.03+.055*Math.cos(yn*4)),Math.abs(x-.21+.028*yn));
      if(stripe<.045)out.set("#fff9df");
      else if(stripe<.077)a=.95;
      break;
    }
    case "tang":
      if(yn>.69 || Math.hypot((x-.035)*.78,(yn-.33+.55*x)*.9)<.22 ||
         Math.hypot(x+.115,(yn+.05)*.24)<.102)a=1;
      if(x<-.28 && Math.abs(yn)<(-x-.28)*6)out.set("#ffce22");
      break;
    case "butterfly":
      if(Math.abs(x-.24-.055*yn)<.057 || Math.hypot(x+.18,(yn-.25)*.25)<.075)a=1;
      else if(Math.sin((x+.09*yn)*46)>.45)out.lerp(p.belly,.55);
      break;
    case "stickleback": a=yn>.04 && Math.sin(x*50+yn*2)>.2?.75:0;break;
    case "dace": a=Math.abs(yn+.1)<.2?.92:0;break;
    case "goby": a=yn>-.5 && Math.sin(x*34+yn)>.15?.86:0;break;
    case "sockeye": a=x>.24-.035*yn || (yn>.4 && Math.sin(x*76+zs)>.7)?.94:0;break;
    case "trout":
      if(Math.abs(yn+.02)<.17 && x<.34)out.set("#e88a78");
      a=yn>-.12 && Math.sin(x*62)*Math.sin(yn*9+zs*5)>.5 ? .9 : 0;break;
    case "grayling":
      if(Math.abs(yn+.32)<.07)out.set("#d9b45c");
      a=x>.02 && x<.3 && yn>-.1 && Math.sin(x*70)*Math.sin(yn*8)>.62 ? .95 : yn>.55?.3:0;break;
    case "sturgeon":
      if(yn<-.35)out.copy(p.belly);
      a=x<.34 && (Math.abs(yn-.08)<.13 || yn>.86) && Math.sin(x*58)>.1 ? 1 : 0;break;
    case "hawkfish": a=x<.36 && (Math.abs(Math.sin(x*21))<.36 || Math.abs(Math.abs(yn)-.31)<.06 || Math.abs(yn-.81)<.06) ? 1 : 0;break;
    case "parrotfish":
      if(Math.sin(x*48+Math.sin(yn*9))*Math.sin(yn*9)>.5)out.multiplyScalar(.82);
      a=x>.2 && Math.abs(Math.sin(yn*4.4+x*5))<.2 || Math.abs(yn+.62)<.1 ? 1 : 0;
      if(x>.45)out.set("#fff2cf"),a=0;
      break;
    case "bass":
      a=x<.3 && Math.abs(yn-.05)<.23 ? .8+.15*Math.cos(x*90) : 0;
      if(yn>.15)out.multiplyScalar(.86+.14*Math.cos(56*x+yn*3));
      break;
    case "stripe": a = Math.abs(yn - 0.05) < 0.14 && x < 0.36 ? 0.85 : 0; break;
    case "bars": a = yn > -0.35 && Math.sin(x * 36 + 1) > 0.45 && x < 0.3 && x > -0.38 ? 0.8 : 0; break;
    case "scales": out.multiplyScalar(Math.sin(x * 70) * Math.sin(yn * 11 + zs * 3) > 0.35 ? 0.86 : 1); break;
    case "spot": a = Math.hypot(x - 0.16, (yn - 0.35) * 0.5) < 0.07 ? 1 : 0; break;
    case "patches": {
      const n = Math.sin(x * 10 + s) * Math.sin(yn * 3.6 + zs * 1.7 + s * 2) + 0.55 * Math.sin(x * 23 + zs * 4 + s);
      a = (n > 0.32 && x < 0.44 && yn > -0.5) || (x > 0.33 && yn > 0.3 && zs > -0.2) ? 1 : 0; break;
    }
    case "spots": a = Math.sin(x * 85 + s) * Math.sin(yn * 26 + zs * 19) > 0.78 && yn > -0.4 ? 0.9 : 0; break;
    case "moss": a = yn > 0.3 && Math.sin(x * 30) * Math.sin(zs * 9 + x * 13) > -0.2 ? 0.7 : 0; break;
  }
  if (a) out.lerp(p.accent, a);
  if (x > 0.38) out.lerp(p.belly, 0.08); // a lighter face reads as a cheek
}

class Builder {
  constructor() { this.pos = []; this.nor = []; this.col = []; }
  tri(a, b, c, na, nb, nc, ca, cb, cc) {
    this.pos.push(...a, ...b, ...c); this.nor.push(...na, ...nb, ...nc);
    this.col.push(ca.r, ca.g, ca.b, cb.r, cb.g, cb.b, cc.r, cc.g, cc.b);
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.col, 3));
    g.computeBoundingSphere();
    return g;
  }
}

export function buildFishGeometry(look, rare) {
  const p = palette(look, rare), B = new Builder();
  const depth = look.depth, N = look.resident?44:22, M = look.resident?20:14, x0 = -0.42, x1 = 0.5;
  const ring = [];
  const col = new THREE.Color();
  for (let i = 0; i <= N; i++) {
    const u = i / N, x = x0 + (x1 - x0) * u;
    // Blunt nose, deep shoulders, slim tail stem.
    const h = Math.max(0.03, depth * Math.pow(Math.sin(Math.PI * Math.pow(u, look.resident?.92:.72)), look.resident?.55:.85) * (!look.resident && u > 0.92 ? 1 - (u - 0.92) * 4 : 1));
    const cy = -0.06 * depth * Math.sin(Math.PI * u);
    const w = h * 0.56;
    const r = [];
    for (let j = 0; j < M; j++) {
      const a = (j / M) * Math.PI * 2, yn = Math.sin(a), zs = Math.cos(a);
      const P = [x, cy + yn * h * 0.5, zs * w * 0.5];
      const n = new THREE.Vector3(0, yn / Math.max(0.01, h), zs / Math.max(0.01, w)).normalize();
      paint(look, p, x, yn, zs, col);
      r.push({ P, n: [n.x, n.y, n.z], c: col.clone() });
    }
    ring.push(r);
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) {
    const a = ring[i][j], b = ring[i + 1][j], c = ring[i + 1][(j + 1) % M], d = ring[i][(j + 1) % M];
    B.tri(a.P, b.P, c.P, a.n, b.n, c.n, a.c, b.c, c.c);
    B.tri(a.P, c.P, d.P, a.n, c.n, d.n, a.c, c.c, d.c);
  }
  // Nose cap.
  const tip = [x1 + 0.005, ring[N][0].P[1], 0], tipC = ring[N][0].c;
  for (let j = 0; j < M; j++) { const a = ring[N][j], b = ring[N][(j + 1) % M]; B.tri(a.P, tip, b.P, a.n, [1, 0, 0], b.n, a.c, tipC, b.c); }

  const fin = (pts, ox, oy, sx, sy, colour, z = 0) => {
    const n = [0, 0, 1], root = [ox, oy, z];
    const cr = colour.clone().lerp(p.body, 0.4);
    for (let k = 0; k < pts.length - 1; k++) {
      const A = [ox + pts[k][0] * sx, oy + pts[k][1] * sy, z], Bp = [ox + pts[k + 1][0] * sx, oy + pts[k + 1][1] * sy, z];
      B.tri(root, A, Bp, n, n, n, cr, colour, colour);
    }
  };
  const finCol = p.accent.clone().lerp(p.body, look.pattern === "patches" ? 0.6 : 0.25).lerp(new THREE.Color("#ffffff"), 0.12);
  const ts = depth / 0.34;
  if(look.resident){
    // Separate rays in the caudal fin, with a darker edge at the outer arc.
    const tail=look.pattern==="tang"?new THREE.Color("#ffce22"):p.body.clone().lerp(p.accent,.35);
    const fork=look.tail==="fork",fan=look.tail==="veil";
    const height=fan?.176:fork?.19:.142;
    const arc=(v)=>{
      const y=Math.sin(v*1.25);
      const x=(fan?.37:.26)*(fork?.48+.52*Math.abs(y):Math.cos(v*.91));
      return [-x,height*y];
    };
    const inset=a=>a.map(x=>x*.86);
    for(let j=-10;j<10;j++){
      const l=arc(j/10),r=arc((j+1)/10);
      fin([l,r],x0+.035,0,1,1,p.accent);
      const colour=tail.clone().lerp(p.belly,j%3===0?.23:.06);
      for(const sign of [-1,1])fin([inset(l),inset(r)],x0+.035,0,1,1,colour,sign*.004);
    }
  }else fin(TAILS[look.tail] || TAILS.fork, x0 + 0.02, 0, 1, ts, finCol);
  if(look.pattern==="stickleback")for(let i=0;i<3;i++)fin([[0,0],[-.034,.115],[.046,0]],.012+i*.072,.115,1,1,p.accent);
  // A long muzzle, and the bony ridge along a sturgeon's back.
  const muzzle=(length,lift)=>{
    const from=.42,r=depth*.235,end=look.pattern==="hawkfish"?.014:.02,tint=q=>p.belly.clone().lerp(p.body,smooth(-.5,.3,Math.sin(q))),red=look.pattern==="hawkfish"?.55:0;
    for(let j=0;j<12;j++){
      const [a,b]=[j,j+1].map(k=>k/12*Math.PI*2);
      const P=(q,x,s,y)=>[x,y+Math.sin(q)*s,Math.cos(q)*s*.7],n=q=>[.2,Math.sin(q),Math.cos(q)];
      const c0=tint(a),c1=c0.clone().lerp(p.accent,red);
      const A=P(a,from,r,-.01),B1=P(b,from,r,-.01),C=P(b,from+length,end,lift),D=P(a,from+length,end,lift);
      B.tri(A,D,C,n(a),n(a),n(b),c0,c1,c1);B.tri(A,C,B1,n(a),n(b),n(b),c0,c1,c0);
      B.tri(D,[from+length+.01,lift,0],C,n(a),[1,0,0],n(b),c1,c1,c1);
    }
  };
  if(look.pattern==="hawkfish")muzzle(.17,.004);
  if(look.pattern==="sturgeon"){
    muzzle(.15,-.018);
    for(let i=0;i<9;i++)fin([[-.03,-.01],[-.012,.034],[.03,-.01]],-.3+i*.072,.08,1,1,p.accent);
    for(const z of [-.022,.022])for(const x of [.5,.53])B.tri([x,-.02,z],[x-.012,-.085,z*1.5],[x-.014,-.02,z],[0,0,1],[0,0,1],[0,0,1],p.belly,p.belly,p.belly);
  }
  // Dorsal fin follows the back.
  const top = (x) => { const u = (x - x0) / (x1 - x0); return -0.06 * depth * Math.sin(Math.PI * u) + 0.5 * depth * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.72)), 0.85); };
  const sail=look.pattern==="grayling",rear=look.pattern==="sturgeon";
  const dx0 = sail||look.tail === "veil" ? -0.2 : rear?-.3:-0.1, dx1 = sail?.24:rear?-.14:0.2, dh = sail?.2:look.pattern==="stickleback"?.025:0.11 * ts + 0.03;
  const dors = [];
  for (let k = 0; k <= 6; k++) { const x = dx0 + (dx1 - dx0) * (k / 6); dors.push([x, top(x) - 0.01]); }
  for (let k = 6; k >= 0; k--) { const x = dx0 + (dx1 - dx0) * (k / 6); dors.push([x - 0.06, top(x) + dh * Math.sin(Math.PI * Math.pow(k / 6, 0.7))]); }
  const n = [0, 0, 1];
  for (let k = 0; k < 6; k++) {
    const a = dors[k], b = dors[k + 1], c = dors[12 - k - 1], d = dors[12 - k];
    B.tri([a[0], a[1], 0], [b[0], b[1], 0], [c[0], c[1], 0], n, n, n, p.body, p.body, finCol);
    B.tri([a[0], a[1], 0], [c[0], c[1], 0], [d[0], d[1], 0], n, n, n, p.body, finCol, finCol);
  }
  // Belly fin and side fins.
  fin([[0.0, 0], [-0.05, -0.1], [-0.13, -0.08], [-0.1, 0]], 0.06, -0.42 * depth, 1, ts, finCol);
  for (const side of [1, -1]) fin([[0, 0.02], [-0.12, -0.03], [-0.13, -0.09], [0, -0.03]], 0.26, -0.08 * depth, 1, ts, finCol, side * depth * 0.2);

  // Toy eyes: a dark ball with a white catchlight.
  const eyeR = Math.min(0.07, 0.025 + depth * 0.09), ex = 0.36, ey = 0.12 * depth;
  const ball = (cx, cy, cz, r, c) => {
    const S = 8, R = 6;
    const v = (i, j) => { const th = (i / S) * Math.PI * 2, ph = (j / R) * Math.PI; return [Math.sin(ph) * Math.cos(th), Math.cos(ph), Math.sin(ph) * Math.sin(th)]; };
    for (let i = 0; i < S; i++) for (let j = 0; j < R; j++) {
      const a = v(i, j), b = v(i + 1, j), c2 = v(i + 1, j + 1), d = v(i, j + 1);
      const P = (q) => [cx + q[0] * r, cy + q[1] * r, cz + q[2] * r];
      B.tri(P(a), P(c2), P(b), a, c2, b, c, c, c); B.tri(P(a), P(d), P(c2), a, d, c2, c, c, c);
    }
  };
  const halfW = (x) => { const u = (x - x0) / (x1 - x0); return 0.28 * depth * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.72)), 0.85); };
  for (const side of [1, -1]) {
    const z = side * (halfW(ex) * 0.82);
    if(look.resident)ball(ex,ey,z,eyeR*1.13,p.belly);
    ball(ex, ey, z+(look.resident?side*.017:0), eyeR, new THREE.Color("#1d2326"));
    ball(ex + eyeR * 0.35, ey + eyeR * 0.4, z + side * (eyeR * 0.75+(look.resident?.017:0)), eyeR * 0.32, new THREE.Color("#ffffff"));
  }
  if (look.whiskers) {
    for (const side of [1, -1]) {
      const z = side * 0.03, c = p.accent.clone().lerp(new THREE.Color("#222"), 0.4);
      B.tri([0.48, -0.02, z], [0.62, -0.12, z * 3], [0.48, -0.04, z], n, n, n, c, c, c);
      B.tri([0.46, -0.06, z], [0.56, -0.2, z * 3], [0.46, -0.08, z], n, n, n, c, c, c);
    }
  }
  return B.geometry();
}

/* Shared swim shader. uTime is shared; rate and amplitude are per species;
 * each fish gets its own phase from where it is in the world. */
export const finishMotion={value:1};
export const swimTime = { value: 0 };

export function swimMaterial(o = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0, side: THREE.DoubleSide });
  m.forceSinglePass=true;
  const u = { uTime: swimTime, uRate: { value: o.rate || 6 }, uAmp: { value: o.amp ?? 0.06 }, uRim: { value: new THREE.Color(o.rim || "#cfefff") }, uGlow: { value: o.glow || 0 } };
  u.uWave={value:new THREE.Vector4(6.28318/(o.waveLength||.9),o.tailBoost||2.2,o.headYaw??.012,o.finFlutter??.015)};
  u.uFinishMotion=o.amp===0?{value:0}:finishMotion;
  u.uPause={value:o.pause||0};
  m.userData.u = u;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = "attribute vec4 coat; varying float vRear; varying vec4 vCoat; varying vec3 vSheen; uniform float uFinishMotion; attribute vec3 lightMask; varying vec3 vLightMask; uniform vec4 uWave; uniform float uTime, uRate, uAmp, uPause;\n" + sh.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
      vLightMask = lightMask;
      vCoat=coat;
      vSheen=vec3(0.);
      if(coat.z>3.5){
        // A narrow reflected band, offset by swimmer position. Never touch
        // the background, hook or silhouette. Still portraits use a soft tint.
        float phase=position.x*4.8-uTime*1.12+modelMatrix[3].x*.57;
        float sweep=pow(max(0.,cos(phase)),8.)*uFinishMotion;
        vec3 hue=coat.z<4.5?vec3(1.,.76,.28):coat.z<5.5?vec3(1.,.24,.026):vec3(.64,.19,1.);
        vSheen=hue*(.032+sweep*(coat.z<4.5?.22:.38));
      }
      float tw = clamp(0.42 - position.x, 0.0, 1.0);
      float ph = modelMatrix[3].x * 0.9 + modelMatrix[3].y * 1.7;
      #ifdef USE_INSTANCING
        ph += instanceMatrix[3].x * .9 + instanceMatrix[3].y * 1.7;
      #endif
      float depthZ=modelMatrix[3].z;
      #ifdef USE_INSTANCING
        depthZ+=instanceMatrix[3].z;
      #endif
      vRear=smoothstep(.04,1.15,-depthZ);
      float beat=uTime*uRate+ph;
      float glide=1.-min(.85,uPause)*smoothstep(.3,.95,sin(beat*.3));
      float wv = sin(position.x * uWave.x - uTime * uRate + ph)*glide;
      #ifdef USE_COLOR_ALPHA
        transformed.y += (1.-color.a)*uWave.w*sin(beat*1.4)*step(.001,uAmp);
      #endif
      transformed.z += wv * uAmp * (0.25 + uWave.y * tw * tw);
      transformed.z += sin(uTime * uRate * 0.5 + ph) * step(.001,uAmp) * uWave.z * position.x;`);
    sh.fragmentShader = "varying float vRear; varying vec4 vCoat; varying vec3 vSheen; varying vec3 vLightMask; uniform vec3 uRim; uniform float uGlow;\n" + sh.fragmentShader.replace("#include <opaque_fragment>", `
      float fr = pow(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), 2.6);
      #ifdef USE_COLOR_ALPHA
        float thin = 1.0-vColor.a;
        if(vCoat.w>.5 && vCoat.x<.766){
          vec2 uv=vCoat.xy;
          float tier=vCoat.z-1.;
          vec2 cell=vec2(uv.x*9.,uv.y*3.);
          cell.x+=.5*mod(floor(cell.y),2.);
          vec2 tile=fract(cell)-.5;
          float scale=1.-smoothstep(.03,.16,abs(tile.y+.8*tile.x*tile.x-.24));
          vec3 milk=vec3(1.,.91,.57);
          if(tier<2.5){
            outgoingLight+=vec3(.076,.062,.048)*scale;
            if(tier>.5 && tier<1.5 && abs(uv.y)<.19)outgoingLight*=.31;
            if(tier>.5 && abs(uv.y+(tier<1.5?.235:.38))<.075)outgoingLight=mix(outgoingLight,milk,.85);
            if(tier>1.5 && length(vec2(tile.x,(uv.y-.32)*2.))<.16)outgoingLight=milk;
          }else if(tier<3.5){
            float d=length(vec2((uv.x-.36)*3.4,uv.y-.18));
            if(d<.42)outgoingLight=d<.12||d>.3?milk:vec3(.018,.021,.06);
          }else if(tier<4.5){
            outgoingLight=mix(outgoingLight*.78,vec3(1.5,.69,.055),.96*scale);
          }else{
            vec2 star=abs(vec2(fract(uv.x*7.)-.5,(uv.y-.34*sin(floor(uv.x*7.)*2.4))*1.3));
            float ray=min(star.x+star.y*.24,star.y+star.x*.24);
            outgoingLight+=vec3(.65,.92,1.)*(1.-smoothstep(.04,.11,ray));
          }
        }
        outgoingLight+=vSheen*(.62+.7*fr);
        diffuseColor.a = 1.0;
        outgoingLight += diffuseColor.rgb*(.26+thin*.44) + vLightMask*(.48+uGlow);
        outgoingLight += vec3(1.,.73,.36)*thin*(.08+.26*fr) + uRim*fr*.24;
      #else
        outgoingLight += uRim * fr * 0.55;
      #endif
      outgoingLight += diffuseColor.rgb * uGlow;
      // Filter distant bodies through a little blue water, preserving marks.
      outgoingLight=mix(outgoingLight,outgoingLight*vec3(.72,.86,.94)+vec3(.016,.047,.063),vRear);
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => "bb-swim";
  return m;
}
