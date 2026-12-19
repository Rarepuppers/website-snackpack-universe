// Tiny Tracks engine: grid, pieces, path tracing and the deterministic run.
// Pure logic with no DOM, so the solver (dev/solve.cjs) and the page share it.
// Works as a classic browser script (window.TT) and as a CommonJS module.
(function (root) {
  'use strict';

  // Edges: 0 north (-y), 1 east (+x), 2 south (+y), 3 west (-x).
  var DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
  var MID = [[0, -0.5], [0.5, 0], [0, 0.5], [-0.5, 0]];
  function opp(e) { return (e + 2) & 3; }

  var HSTEP = 0.4;        // world height of one terrain level
  var DT = 1 / 60;        // fixed simulation step
  var SAMPLE = 0.02;      // path sample spacing (world units)
  var TAIL = 1.4;         // siding behind the station that the wagons start on

  var PHYS = {
    cruise: 1.5,          // engine's comfortable speed (cells per second)
    drive: 1.2,           // how hard the engine pulls back to cruise
    grav: 5.2,            // pull of gravity along a slope
    vmin: 0.35,           // a climbing engine never stalls below this
    gap: 0.44,            // spacing between engine and each wagon
    spillGap: 0.55,       // a wagon spills at most once per this distance
    derail: 17            // sideways force that tips the whole train
  };

  // Cargo limits: side = speed^2 x bend curvature, jolt = speed^2 x dip curvature.
  var CARGO = {
    apple: { name: 'apple basket', plural: 'apple baskets', side: 10.5, jolt: 99, colour: '#d8452f' },
    fish:  { name: 'fish crate', plural: 'fish crates', side: 8.2, jolt: 99, colour: '#5d8fb0' },
    pottery: { name:'clay pot', plural:'clay pots', side:10.5, jolt:10.8, colour:'#c35e37' },
    lantern: { name:'lantern', plural:'lanterns', side:6.3, jolt:99, colour:'#ffc547' },
    honey: { name: 'honey jar', plural: 'honey jars', side: 9.5, jolt: 13.5, colour: '#e8a32c' }
  };

  // Piece rotations as [edgeA, heightA, edgeB, heightB] relative to the cell.
  var PIECES = {
    S: { name: 'Straight', rots: [[0, 0, 2, 0], [1, 0, 3, 0]], on: 'land' },
    C: { name: 'Curve', rots: [[0, 0, 1, 0], [1, 0, 2, 0], [2, 0, 3, 0], [3, 0, 0, 0]], on: 'land' },
    R: { name: 'Ramp', rots: [[2, 0, 0, 1], [3, 0, 1, 1], [0, 0, 2, 1], [1, 0, 3, 1]], on: 'land' },
    B: { name: 'Bridge', rots: [[0, 0, 2, 0], [1, 0, 3, 0]], on: 'water' }
  };
  var ORDER = ['S', 'C', 'R', 'B'];

  // ---------------------------------------------------------------- levels
  // Map characters: 0-3 land at that height, ~ water, # rock, T tree, H house.
  function parseLevel(def) {
    var rows = def.map, h = rows.length, w = rows[0].length, cells = [];
    for (var y = 0; y < h; y++) {
      for (var x = 0; x < w; x++) {
        var ch = rows[y][x], c;
        if (ch >= '0' && ch <= '3') c = { t: 'land', h: +ch };
        else if (ch === '~') c = { t: 'water', h: 0 };
        else if (ch === '#') c = { t: 'rock', h: 1 };
        else if (ch === 'T') c = { t: 'tree', h: 0 };
        else if (ch === 'H') c = { t: 'house', h: 0 };
        else if (ch === 'h') c = { t: 'house', h: 1 };
        else if (ch === 't') c = { t: 'tree', h: 1 };
        else if (ch === ' ') c = { t: 'void', h: 0 };
        else throw new Error(def.id + ': bad map char ' + ch);
        cells.push(c);
      }
    }
    var L = {
      id: def.id, name: def.name, def: def, w: w, h: h, cells: cells,
      start: def.start, dock: def.dock, tray: def.tray || {},
      pickups: def.pickups || [], wagons: def.wagons || 2, per: def.per || 2,
      cargo: def.cargo || 'apple', need: def.need, par: def.par,
      locked: {}
    };
    L.total = L.wagons * L.per;
    if (L.need == null) L.need = Math.ceil(L.total / 2);
    (def.locked || []).forEach(function (p) { L.locked[p.x + ',' + p.y] = { p: p.p, r: p.r, locked: true }; });
    configure(L);
    return L;
  }
  function cell(L, x, y) {
    if (x < 0 || y < 0 || x >= L.w || y >= L.h) return null;
    return L.cells[y * L.w + x];
  }
  function key(x, y) { return x + ',' + y; }
  function isStart(L, x, y) { return L.start.x === x && L.start.y === y; }
  function isDock(L, x, y) { return L.dock.x === x && L.dock.y === y; }
  function pickupAt(L, x, y) {
    for (var i = 0; i < L.pickups.length; i++) if (L.pickups[i].x === x && L.pickups[i].y === y) return L.pickups[i];
    return null;
  }
  // Terrain stays intact for picking and baking. Rail sockets can be above
  // water or below a ridge. Reserved cells still count towards travel.
  function rail(c) { return c.deck == null ? c.h : c.deck; }
  function configure(L) {
    const d = L.def, ids = new Set(), plates = new Set(), gates = new Set();
    function check(ok, reason) { if (!ok) throw Error(d.id + ': ' + reason); }
    check(d.map.every(row=>row.length===L.w), 'ragged map');
    check(CARGO[L.cargo] && cell(L,L.start.x,L.start.y)?.t==='land' &&
      cell(L,L.dock.x,L.dock.y)?.t==='land', 'endpoints or cargo');
    function at(x,y) {
      const c = cell(L,x,y);
      check(c && Number.isInteger(x) && Number.isInteger(y) && !isStart(L,x,y) &&
        !isDock(L,x,y) && !pickupAt(L,x,y) && !L.locked[key(x,y)] &&
        !c.feature && c.deck == null, 'occupied socket '+key(x,y));
      return c;
    }
    function fixed(x,y,axis,feature,h) {
      const c = at(x,y);
      c.feature = feature;
      c.deck = h;
      L.locked[key(x,y)] = {p:'S', r:axis, locked:true};
    }
    const axisOK = a => a===0 || a===1;
    for (const span of d.spans || []) {
      const {x,y,axis,h,kind='bridge'} = span;
      const c = at(x,y);
      check(c.t==='water' && axisOK(axis) && Number.isInteger(h) && h>=0 && h<=3, 'span');
      check(['bridge','weathered','speed'].includes(kind),'bridge kind');
      c.deck=h;
      c.feature={kind,axis};
    }
    for (const {id,a,b,h} of d.tunnels || []) {
      check(id && !ids.has(id) && a && b, 'tunnel pair');
      ids.add(id);
      const dx=b.x-a.x, dy=b.y-a.y, length=Math.abs(dx)+Math.abs(dy);
      const dir=dx ? (dx>0?1:3) : (dy>0?2:0);
      check(!dx || !dy,'bent bore');
      check((length===2 || length===3) && a.out===opp(dir) && b.out===dir,'mouth direction');
      for(let i=0;i<=length;i++){
        const x=a.x+i*DX[dir], y=a.y+i*DY[dir], c=at(x,y);
        const mouth=i===0?a:i===length?b:null;
        check(c.t==='land' && (mouth ? c.h===h : (c.h-h)*HSTEP>=.7),'tunnel clearance');
        fixed(x,y,dir%2,{kind:mouth?'portal':'bore',id,out:mouth?.out},h);
      }
    }
    for (const f of d.fixtures || []) {
      const {kind,x,y,axis,id,dir}=f, c=at(x,y);
      check(c.t==='land','fixture ground');
      if (kind==='wind') {
        check(DX[dir]!=null && Number.isInteger(dir),'wind direction');
        c.feature=f;
      } else if (kind==='spring') {
        check(DX[dir]!=null && Number.isInteger(dir),'spring direction');
        const gx=x+DX[dir], gy=y+DY[dir];
        const landing=at(gx+DX[dir],gy+DY[dir]);
        check(at(gx,gy).t==='water' && landing.t==='land' && landing.h===c.h,'spring landing');
        fixed(x,y,dir%2,f,c.h);
        fixed(gx,gy,dir%2,{kind:'jump',dir},c.h);
        landing.feature={kind:'landing',axis:dir%2};
      } else {
        check(id && axisOK(axis) && (kind==='gate'||kind==='plate'),'switch');
        (kind==='gate'?gates:plates).add(id);
        fixed(x,y,axis,f,c.h);
      }
    }
    for(const id of gates) check(plates.has(id),'missing plate');
    for(const id of plates) check(gates.has(id),'missing gate');
    for(const {x,y,h,axis} of d.spans || []) {
      for(const dir of [axis,opp(axis)]) {
        const nx=x+DX[dir], ny=y+DY[dir], c=cell(L,nx,ny);
        check(c && rail(c)===h && (c.t==='land' || c.feature?.axis===axis),'span bank');
        const locked=L.locked[key(nx,ny)];
        if(locked || isStart(L,nx,ny) || isDock(L,nx,ny))
          check(endsAt(L,{},nx,ny).some(o=>o.e===opp(dir)&&o.h===h),'bank socket');
      }
    }
  }
  function allowed(c,p,r) {
    const f=c.feature;
    if (!f) return true;
    if (f.kind==='landing') return p==='S' && r===f.axis;
    if (c.t==='water' && f.kind!=='jump') return p==='B' && r===f.axis;
    return true;
  }
  function connect(c,pc,entry,height) {
    const rot=PIECES[pc.p]?.rots[pc.r];
    if (!rot || !allowed(c,pc.p,pc.r)) return null;
    if (['spring','jump'].includes(c.feature?.kind) && entry!==opp(c.feature.dir)) return null;
    const i=rot[0]===entry?0:rot[2]===entry?2:-1;
    if(i<0 || rail(c)+rot[i+1]!==height) return null;
    return {o:pc,other:rot[2-i],hOut:rail(c)+rot[3-i]};
  }
  function choices(L,x,y,entry,height,tray) {
    const c=cell(L,x,y), lk=L.locked[key(x,y)], fits=[];
    if (!c) return fits;
    if (lk) return [connect(c,lk,entry,height)].filter(Boolean);
    for(const p of ORDER) if(tray[p] && canPlace(L,x,y,p)) {
      for(let r=0;r<PIECES[p].rots.length;r++) {
        const fit=connect(c,{p,r},entry,height);
        if(fit) fits.push(fit);
      }
    }
    return fits;
  }

  // Can the player put piece p on this cell?
  function canPlace(L, x, y, p) {
    var c = cell(L, x, y);
    if (!c || isStart(L, x, y) || isDock(L, x, y) || L.locked[key(x, y)]) return false;
    if (L.def.region && p==='B' && !c.feature) return false;
    return PIECES[p]?.on === c.t && PIECES[p].rots.some((_,r)=>allowed(c,p,r));
  }

  // ------------------------------------------------------------ path trace
  // Follow the track from the station. Returns the ordered list of cells the
  // train crosses and how the line ends: 'dock', or a break with a reason.
  function tracePath(L, layout) {
    var s = L.start, sc = cell(L, s.x, s.y);
    var steps = [{ x: s.x, y: s.y, kind: 'start', exit: s.dir, hIn: sc.h, hOut: sc.h }];
    var x = s.x + DX[s.dir], y = s.y + DY[s.dir], entry = opp(s.dir), height = sc.h;
    var seen = {}; seen[key(s.x, s.y)] = 1;
    for (var guard = 0; guard < 400; guard++) {
      var c = cell(L, x, y);
      var brk = { x: x, y: y, entry: entry, height: height };
      if (!c || c.t === 'void') return { steps: steps, end: 'off', brk: brk };
      if (seen[key(x, y)]) return { steps: steps, end: 'loop', brk: brk };
      if (isDock(L, x, y)) {
        if (L.dock.from === entry && c.h === height) {
          steps.push({ x: x, y: y, kind: 'dock', entry: entry, hIn: height, hOut: height });
          return { steps: steps, end: 'dock' };
        }
        return { steps: steps, end: 'dockside', brk: brk };
      }
      var pc = L.locked[key(x, y)] || layout[key(x, y)];
      if(pc && !L.locked[key(x,y)] && !canPlace(L,x,y,pc.p))
        return {steps,end:c.feature?.kind==='landing'?'landing':'gap',brk};
      if (!pc) return { steps: steps, end: c.feature?.kind==='landing'?'landing':'gap', brk: brk };
      const fit=connect(c,pc,entry,height);
      if(!fit) {
        const rot=PIECES[pc.p]?.rots[pc.r];
        const faces=rot && (rot[0]===entry || rot[2]===entry);
        return {steps, end:c.feature?.kind==='landing'?'landing':c.feature?.kind==='jump'?'backwards':faces?'step':'wrongway', brk};
      }
      const {other,hOut}=fit, hIn=height;
      seen[key(x, y)] = 1;
      steps.push({ x: x, y: y, kind: 'piece', p: pc.p, r: pc.r, entry: entry, exit: other, hIn: hIn, hOut: hOut });
      x += DX[other]; y += DY[other]; entry = opp(other); height = hOut;
    }
    return { steps: steps, end: 'off' };
  }

  // Turn traced steps into evenly spaced samples (world x/z, height y,
  // heading, bend curvature, slope, dip curvature).
  function buildPath(L, trace) {
    var pts = [], actions = [];
    function push(px, pz, py) { pts.push({ x: px, z: pz, y: py }); }
    var st = trace.steps[0];
    var sx = st.x, sz = st.y, sy = cell(L, sx, sz).h * HSTEP;
    // Siding behind the station.
    var n = Math.round(TAIL / SAMPLE);
    for (var i = n; i > 0; i--) push(sx - DX[st.exit] * i * SAMPLE, sz - DY[st.exit] * i * SAMPLE, sy);
    var startIndex = pts.length;
    segLine(pts, sx, sz, sx + MID[st.exit][0], sz + MID[st.exit][1], sy, sy, false);
    for (var k = 1; k < trace.steps.length; k++) {
      var s = trace.steps[k], cx = s.x, cz = s.y;
      var a = MID[s.entry], y0 = s.hIn * HSTEP, y1 = s.hOut * HSTEP;
      if (s.kind === 'dock') { segLine(pts, cx + a[0], cz + a[1], cx, cz, y0, y0, true); continue; }
      var b = MID[s.exit];
      const feature=cell(L,cx,cz).feature, first=pts.length-1;
      if(feature) actions.push({...feature,x:cx,y:cz,s:(first-startIndex)*SAMPLE});

      if (((s.entry + 2) & 3) === s.exit) segLine(pts, cx + a[0], cz + a[1], cx + b[0], cz + b[1], y0, y1, true);
      else segArc(pts, cx, cz, a, b, y0, y1);
      if (feature) for(let n=first;n<pts.length;n++) {
        const pt=pts[n], u=(n-first)/(pts.length-1-first);
        if(feature.kind==='jump') {
          pt.y += 1.36*u*(1-u);
          pt.air=true;
          pt.touchdown = u===1;
        }
        if(feature.kind==='bore') pt.inside=true;
        if(feature.kind==='wind') pt.wind=feature.dir;
      }
    }
    if (trace.end !== 'dock') {
      // Track ends: the train rolls on past the last edge and over the side.
      var last = pts[pts.length - 1], prev = pts[pts.length - 2] || last;
      var dx = last.x - prev.x, dz = last.z - prev.z, d = Math.hypot(dx, dz) || 1;
      for (var j = 1; j <= Math.round(0.55 / SAMPLE); j++) push(last.x + dx / d * j * SAMPLE, last.z + dz / d * j * SAMPLE, last.y);
    }
    // Derived quantities.
    var out = [];
    for (var m = 0; m < pts.length; m++) {
      var p0 = pts[Math.max(0, m - 1)], p1 = pts[m], p2 = pts[Math.min(pts.length - 1, m + 1)];
      var hx = p2.x - p0.x, hz = p2.z - p0.z, hd = Math.hypot(hx, hz) || 1e-6;
      var h1 = Math.atan2(p1.z - p0.z, p1.x - p0.x), h2 = Math.atan2(p2.z - p1.z, p2.x - p1.x);
      var dh = h2 - h1; while (dh > Math.PI) dh -= 2 * Math.PI; while (dh < -Math.PI) dh += 2 * Math.PI;
      var segLen = Math.max(1e-6, hd / 2);
      var slope = (p2.y - p0.y) / hd;
      var dip = (p2.y - 2 * p1.y + p0.y) / (segLen * segLen);
      out.push({
        inside:!!p1.inside, wind:p1.wind, air:p1.air, x: p1.x, z: p1.z, y: p1.y, heading: Math.atan2(hz, hx),
        bend: m > 0 && m < pts.length - 1 ? dh / segLen : 0,
        slope: slope, dip: p1.touchdown ? 5.2 : p1.air ? 0 : m > 0 && m < pts.length - 1 ? dip : 0
      });
    }
    var endS = (out.length - 1 - startIndex) * SAMPLE;
    return { actions:actions, pts: out, s0: -startIndex * SAMPLE, startIndex: startIndex, endS: endS, end: trace.end };
  }
  function segLine(pts, x0, z0, x1, z1, y0, y1, skipFirst) {
    var len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(len / SAMPLE));
    for (var i = skipFirst ? 1 : 0; i <= n; i++) {
      var u = i / n, e = u * u * (3 - 2 * u);
      pts.push({ x: x0 + (x1 - x0) * u, z: z0 + (z1 - z0) * u, y: y0 + (y1 - y0) * e });
    }
  }
  function segArc(pts, cx, cz, a, b, y0, y1) {
    var ox = cx + a[0] + b[0], oz = cz + a[1] + b[1]; // corner between the two edges
    var t0 = Math.atan2(cz + a[1] - oz, cx + a[0] - ox), t1 = Math.atan2(cz + b[1] - oz, cx + b[0] - ox);
    var d = t1 - t0; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    var n = Math.max(2, Math.round(Math.abs(d) * 0.5 / SAMPLE));
    for (var i = 1; i <= n; i++) {
      var u = i / n, e = u * u * (3 - 2 * u), t = t0 + d * u;
      pts.push({ x: ox + Math.cos(t) * 0.5, z: oz + Math.sin(t) * 0.5, y: y0 + (y1 - y0) * e });
    }
  }
  function sampleAt(path, s) {
    var f = (s - path.s0) / SAMPLE, i = Math.floor(f);
    if (i < 0) return path.pts[0];
    if (i >= path.pts.length - 1) return path.pts[path.pts.length - 1];
    var a = path.pts[i], b = path.pts[i + 1], u = f - i;
    var dh = b.heading - a.heading; while (dh > Math.PI) dh -= 2 * Math.PI; while (dh < -Math.PI) dh += 2 * Math.PI;
    return {
      inside:a.inside, wind:a.wind, air:a.air,
      x: a.x + (b.x - a.x) * u, z: a.z + (b.z - a.z) * u, y: a.y + (b.y - a.y) * u,
      heading: a.heading + dh * u, bend: a.bend + (b.bend - a.bend) * u,
      slope: a.slope + (b.slope - a.slope) * u, dip: a.dip + (b.dip - a.dip) * u
    };
  }

  // Project a world-space gust onto the car’s lateral axis.
  function sideForce(p,v) {
    const wind=p.wind==null ? 0 : 4*(DY[p.wind]*Math.cos(p.heading)-DX[p.wind]*Math.sin(p.heading));
    return v*v*p.bend+wind;
  }
  // ------------------------------------------------------------------- run
  // Deterministic run. With opts.record it keeps every frame for playback.
  function simulate(L, layout, opts) {
    opts = opts || {};
    var trace = tracePath(L, layout), path = buildPath(L, trace);
    var cargo = CARGO[L.cargo];
    var loads = [], cool = [];
    for (var w = 0; w < L.wagons; w++) { loads.push(L.pickups.length ? 0 : L.per); cool.push(-99); }
    var picked = {}, events = [], frames = [];
    var s = 0, v = PHYS.cruise, t = 0, peakSide = 0, peakJolt = 0, result = null;
    // Pickup positions along the path.
    var pickS = [];
    if (L.pickups.length) {
      var acc = 0.5;
      for (var k = 1; k < trace.steps.length; k++) {
        var stp = trace.steps[k];
        var len = stp.kind === 'dock' ? 0.5 : ((stp.entry + 2) & 3) === stp.exit ? 1 : Math.PI / 4;
        var pu = pickupAt(L, stp.x, stp.y);
        if (pu) pickS.push({ s: acc + len / 2, pu: pu });
        acc += len;
      }
    }
    const opened=new Set();
    let action=0, usedPlank=false;
    function trigger(f) {
      if(f.kind==='plate') opened.add(f.id);
      if(f.kind==='gate' && !opened.has(f.id)) return 'gate';
      if(f.kind==='speed' && v<1.65) return 'slow';
      if(f.kind==='weathered') {
        if(usedPlank) return 'broken';
        usedPlank=true;
      }
      events.push({t,kind:f.kind,x:f.x,y:f.y,id:f.id});
    }
    for (var step = 0; step < 60 * 90; step++) {
      var e = sampleAt(path, s);
      // Preserve horizontal velocity over the fixed parabolic gap.
      var a = e.air ? 0 : PHYS.drive * (PHYS.cruise - v) - PHYS.grav * e.slope;
      v = Math.max(PHYS.vmin, v + a * DT);
      s += v * DT; t += DT;
      while(action<path.actions.length && s>=path.actions[action].s) {
        const reason=trigger(path.actions[action++]);
        if(reason) { result=fail(reason,sampleAt(path,s)); break; }
      }
      if(result) break;
      // Pickups fill empty wagons as the engine passes.
      for (var q = 0; q < pickS.length; q++) {
        if (!picked[q] && s >= pickS[q].s) {
          picked[q] = 1;
          for (var w2 = 0; w2 < L.wagons; w2++) if (loads[w2] === 0) loads[w2] = L.per;
          events.push({ t: t, kind: 'pickup', x: pickS[q].pu.x, y: pickS[q].pu.y });
        }
      }
      // Forces on the engine and each wagon.
      var engSide = Math.abs(sideForce(sampleAt(path,s),v));
      if (engSide > PHYS.derail) {
        result = fail('tipped', sampleAt(path, s)); break;
      }
      for (var wi = 0; wi < L.wagons; wi++) {
        var ws = s - (wi + 1) * PHYS.gap;
        if (ws < 0) continue;
        var wp = sampleAt(path, ws);
        var side = Math.abs(sideForce(wp,v)), jolt = v * v * Math.abs(wp.dip);
        if (side > peakSide) peakSide = side;
        if (jolt > peakJolt) peakJolt = jolt;
        var why = side > cargo.side ? 'side' : jolt > cargo.jolt ? 'jolt' : null;
        if (why && loads[wi] > 0 && ws - cool[wi] > PHYS.spillGap) {
          loads[wi]--; cool[wi] = ws;
          events.push({ t: t, kind: 'spill', why: why, wagon: wi, x: wp.x, z: wp.z, y: wp.y, heading: wp.heading, dir: Math.sign(sideForce(wp,v)) || 1 });
        }
      }
      if (opts.record) frames.push({ s: s, v: v, loads: loads.slice() });
      if (s >= path.endS) {
        if (trace.end === 'dock') {
          var delivered = loads.reduce(function (x, y) { return x + y; }, 0);
          result = { ok: true, delivered: delivered };
        } else result = fail(trace.end, sampleAt(path, path.endS));
        break;
      }
    }
    if (!result) result = fail('stuck', sampleAt(path, s));
    function fail(why, at) {
      var lost = loads.reduce(function (x, y) { return x + y; }, 0);
      events.push({ t: t, kind: 'derail', why: why, x: at.x, z: at.z, y: at.y, heading: at.heading, lost: lost });
      return { ok: false, delivered: 0, why: why, at: { x: at.x, z: at.z, y: at.y } };
    }
    var placed = 0;
    for (var kk in layout) if (layout[kk]) placed++;
    result.placed = placed;
    result.total = L.total;
    result.time = t;
    result.events = events;
    result.frames = frames;
    result.path = path;
    result.trace = trace;
    result.peakSide = peakSide;
    result.peakJolt = peakJolt;
    result.stars = stars(L, result);
    return result;
  }
  function stars(L, r) {
    var a = r.ok && r.delivered >= L.need;
    var b = a && r.delivered >= L.total;
    var c = b && L.par != null && r.placed <= L.par;   // par counts only with every crate home
    return { delivered: a, intact: b, par: c, count: (a ? 1 : 0) + (b ? 1 : 0) + (c ? 1 : 0) };
  }

  // Best rotation for a new piece: the one joining the most neighbouring ends.
  function endsAt(L, layout, x, y) {
    // Track ends on cell (x, y) as {edge, height} pointing out of that cell.
    var out = [];
    if (isStart(L, x, y)) out.push({ e: L.start.dir, h: cell(L, x, y).h });
    else if (isDock(L, x, y)) out.push({ e: L.dock.from, h: cell(L, x, y).h });
    else {
      var pc = L.locked[key(x, y)] || layout[key(x, y)];
      if (pc) {
        var r = PIECES[pc.p].rots[pc.r], c = cell(L, x, y);
        out.push({ e: r[0], h: rail(c) + r[1] }, { e: r[2], h: rail(c) + r[3] });
      }
    }
    return out;
  }
  function fitScore(L, layout, x, y, p, r) {
    var rot = PIECES[p].rots[r], c = cell(L, x, y), score = 0;
    [[rot[0], rot[1]], [rot[2], rot[3]]].forEach(function (end) {
      var nx = x + DX[end[0]], ny = y + DY[end[0]];
      endsAt(L, layout, nx, ny).forEach(function (o) {
        if (o.e === opp(end[0]) && o.h === rail(c) + end[1]) score += 2;
        else if (o.e === opp(end[0])) score += 0.5;
      });
    });
    return score;
  }
  function bestRotation(L, layout, x, y, p) {
    var best = 0, bs = -1;
    for (var r = 0; r < PIECES[p].rots.length; r++) {
      if (!allowed(cell(L,x,y),p,r)) continue;
      var sc = fitScore(L, layout, x, y, p, r);
      if (sc > bs) { bs = sc; best = r; }
    }
    return best;
  }


  // ---------------------------------------------------------------- solver
  // Every route from the station that the tray allows, each run for real.
  // Pieces off the route never matter, so walking routes covers every layout.
  function solve(L, opts) {
    opts = opts || {};
    var cap = opts.cap || 50000, found = [], tray = {}, layout = {}, seen = {};
    ORDER.forEach(function (p) { tray[p] = L.tray[p] || 0; });
    var s = L.start; seen[key(s.x, s.y)] = 1;
    var visits = 0, capped = false;
    function walk(x, y, entry, height) {
      if (capped || found.length >= cap || ++visits > (opts.visits ?? 4e6)) { capped=true; return; }
      var c = cell(L, x, y);
      if (!c || seen[key(x, y)]) return;
      if (isDock(L, x, y)) {
        if (L.dock.from === entry && c.h === height) {
          var copy = {}; for (var k in layout) copy[k] = layout[k];
          var r = simulate(L, copy);
          if (opts.inspect) opts.inspect(copy,r);
          found.push({ layout: copy, placed: r.placed, stars: r.stars, delivered: r.delivered, ok: r.ok });
        }
        return;
      }
      seen[key(x,y)]=1;
      for(const {o,other,hOut} of choices(L,x,y,entry,height,tray)) {
        if (!o.locked) { tray[o.p]--; layout[key(x, y)] = { p: o.p, r: o.r }; }
        walk(x + DX[other], y + DY[other], opp(other), hOut);
        if (!o.locked) { tray[o.p]++; delete layout[key(x, y)]; }
      }
      delete seen[key(x, y)];
    }
    walk(s.x + DX[s.dir], s.y + DY[s.dir], opp(s.dir), cell(L, s.x, s.y).h);
    if(capped) return {capped, visits, routes:found.length, best:null, par:null};
    var routes = found.length, deliver = found.filter(function (f) { return f.stars.delivered; });
    var full = found.filter(function (f) { return f.stars.intact; });
    function cheapest(list) { return list.reduce(function (b, f) { return !b || f.placed < b.placed ? f : b; }, null); }
    var bestFull = cheapest(full), bestAny = cheapest(deliver);
    return {
      routes: routes, delivering: deliver.length, intact: full.length,
      minDeliver: bestAny ? bestAny.placed : null,
      par: bestFull ? bestFull.placed : null,
      parCount: bestFull ? full.filter(function (f) { return f.placed === bestFull.placed; }).length : 0,
      best: bestFull ? bestFull.layout : bestAny ? bestAny.layout : null,
      capped, visits
    };
  }

  var API = {
    DX: DX, DY: DY, MID: MID, opp: opp, HSTEP: HSTEP, DT: DT, PHYS: PHYS, CARGO: CARGO,
    rail, allowed, choices, sideForce, endsAt, PIECES: PIECES, ORDER: ORDER, parseLevel: parseLevel, cell: cell, key: key,
    isStart: isStart, isDock: isDock, pickupAt: pickupAt, canPlace: canPlace,
    tracePath: tracePath, buildPath: buildPath, sampleAt: sampleAt, simulate: simulate,
    stars: stars, bestRotation: bestRotation, fitScore: fitScore, solve: solve
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.TT = API;
})(this);
