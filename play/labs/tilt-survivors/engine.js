// Tilt Survivors engine: the whole game state on a flat 2D table.
// No DOM and no physics library, so it runs the same in the browser and in
// Node (dev/sim.js). Fixed 60 Hz step and a seeded random source: the same seed
// and the same inputs always give the same game.
//
// Units are metres-ish. x grows to the right, y grows up the screen.
// step(input) takes one of:
//   { kind: "steer", tx, ty }  drag: the player chases a target point
//   { kind: "tilt", x, y }     tilt: x and y in -1..1 accelerate the player
//   null                       no input (the player coasts)
(function (root) {
  "use strict";

  const DT = 1 / 60;
  const ARENA = { w: 9, h: 15 };

  // Tuning lives in one place so dev/sim.js can override it (BAL='{...}').
  const BALANCE = {
    rollSpeed0: 1.3, rollSpeedGrow: 0.004, rollSpeedMax: 3.1,
    rollGap0: 3.2, rollGapRamp: 0.01, rollGapMin: 0.85,
    clusterBase: 3, clusterGrow: 0.035, clusterMax: 9,
    maxAlive0: 14, maxAliveGrow: 0.45, maxAliveCap: 160,
    // A new level every 30 s. Each level unlocks the next threat (see LEVELS).
    levelEvery: 30,
    arrowFrom: 30, arrowGap0: 13, arrowGapMin: 7, arrowSpeed0: 5.2, arrowSpeedMax: 7.2,
    sprinkleFrom: 60, sprinkleGap: 15, sprinkleMax: 6,
    ringFrom: 90, ringGap: 32, ringSize0: 14, ringSizeMax: 22, ringRadius: 4.6, ringClose: 1.5, ringTime: 2.6,
    spawnTime: 0.75, arrowWarn: 1.1,
    trayFirst: 2, trayEvery: 5, trayCap0: 1, trayCapLate: 2, trayCapAt: 60,
    chainGap: 0.8, chainMin: 8, chainPoints: 3,
    grazeBand: 0.75, grazeRate: 0.55, grazeDecay: 0.3, grazePoints: 6,
    hitInvuln: 2.0, hitClear: 2.4, shieldInvuln: 1.5,
    safeSpawn: 3.4
  };

  // Phase 0 has one stand-in character. Phase 1 adds the canon six.
  const CHARACTERS = {
    corgi: { name: "Corgi-on-the-Cob", r: 0.36, maxSpeed: 6.2, accel: 26, grip: 1.5, steerAccel: 75 }
  };
  const DIFFICULTY = {
    cozy: { name: "Cozy", hearts: 3, shield: false, spawn: 0.85 },
    standard: { name: "Standard", hearts: 1, shield: true, spawn: 1 }
  };
  const CRUMBS = {
    roll: { name: "Rolling Crumb", r: 0.26, points: 10 },
    arrow: { name: "Crumble Arrow", r: 0.24, points: 15 },
    sprinkle: { name: "Dashing Sprinkle", r: 0.3, points: 40 }
  };
  const TRAYS = {
    chili: { name: "Spicy Chili Bomb" },
    soda: { name: "Soda Fountain" },
    vortex: { name: "Syrup Vortex" }
  };
  const TRAY_KINDS = Object.keys(TRAYS);
  // Weapon strength. Before 0.1 a Soda Fountain cleared the whole table (29
  // crumbs a use with 16 alive on average), so trays did almost all the work.
  const WEAPONS = {
    chili: { R: 2.8, embers: 6, emberSpeed: 7, emberLife: 1.3 },
    soda: { life: 3, len: 4.2, w: 0.26 },
    vortex: { life: 3.0, R: 4.5, core: 2.1 }
  };
  // What each level adds, shown as a banner. Speed and crowd keep rising too.
  const LEVELS = ["", "", "Crumble Arrows join", "Dashing Sprinkles join", "Crumb rings close in"];

  // mulberry32: small, fast and the same everywhere.
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const hyp = Math.hypot;

  function createGame(opts = {}) {
    const B = BALANCE;
    const seed = (opts.seed >>> 0) || 1;
    const rand = rng(seed);
    const ch = CHARACTERS[opts.character] || CHARACTERS.corgi;
    const diff = DIFFICULTY[opts.difficulty] || DIFFICULTY.standard;
    const W = ARENA.w, H = ARENA.h;
    let nextId = 1;
    const pool = [];        // dead crumb objects, reused so play makes no garbage

    const g = {
      seed, character: opts.character || "corgi", difficulty: opts.difficulty || "standard",
      status: "playing", time: 0, frame: 0,
      score: 0, kills: 0, traysUsed: 0, hits: 0, cause: null,
      hearts: diff.hearts, maxHearts: diff.hearts, shield: diff.shield, invuln: 1.2,
      graze: 0, mult: 1, bestMult: 1, grazing: false, grazeTime: 0,
      level: 1, chain: 0, chainT: 0, bestChain: 0,
      stats: { rollSpeed: 0, cap: 0, gap: 0 },
      // px/py on the player, crumbs and embers hold the previous step, so the
      // renderer can draw between steps on any screen rate.
      player: { x: W / 2, y: H * 0.4, px: W / 2, py: H * 0.4, vx: 0, vy: 0, hx: 0, hy: 1, r: ch.r, ax: 0, ay: 0 },
      crumbs: [], trays: [], embers: [], blasts: [], vortices: [], soda: null,
      events: [],
      step
    };

    const timers = { roll: 0.6, arrow: B.arrowFrom, sprinkle: B.sprinkleFrom, ring: B.ringFrom, tray: B.trayFirst };
    let lastTray = null, lastTray2 = null;

    // ── helpers ───────────────────────────────────────────────────
    function emit(type, data) { g.events.push(Object.assign({ type }, data)); }

    function makeCrumb(type, x, y) {
      const c = pool.pop() || {};
      c.id = nextId++; c.type = type; c.x = x; c.y = y; c.px = x; c.py = y; c.vx = 0; c.vy = 0;
      c.r = CRUMBS[type].r; c.state = "spawn"; c.t = 0; c.mode = ""; c.mt = 0;
      c.dx = 0; c.dy = 0; c.speedVar = 0.9 + rand() * 0.2; c.stuck = false;
      g.crumbs.push(c);
      return c;
    }

    function kill(c, scored, by) {
      if (c.state === "dead") return;
      c.state = "dead";
      if (scored) {
        const pts = CRUMBS[c.type].points * g.mult;
        g.score += pts; g.kills++;
        g.chain++; g.chainT = B.chainGap;
        emit("kill", { x: c.x, y: c.y, crumb: c.type, pts, by });
      } else {
        emit("poof", { x: c.x, y: c.y, crumb: c.type });
      }
    }

    function edgePoint(minDist) {
      const p = g.player;
      for (let i = 0; i < 16; i++) {
        const side = Math.floor(rand() * 4);
        const along = rand();
        const m = 0.55;
        const x = side === 0 ? m : side === 1 ? W - m : m + along * (W - 2 * m);
        const y = side === 2 ? m : side === 3 ? H - m : m + along * (H - 2 * m);
        if (hyp(x - p.x, y - p.y) >= minDist) return { x, y, side };
      }
      return null;
    }

    function liveCount() {
      let n = 0;
      for (const c of g.crumbs) if (c.state !== "dead" && c.type !== "arrow") n++;
      return n;
    }

    // ── spawning ──────────────────────────────────────────────────
    function spawnCluster() {
      const t = g.time;
      const n = Math.min(B.clusterMax, Math.floor(B.clusterBase + t * B.clusterGrow));
      const cap = Math.min(B.maxAliveCap, B.maxAlive0 + t * B.maxAliveGrow);
      if (liveCount() + n > cap) return;
      const at = edgePoint(B.safeSpawn);
      if (!at) return;
      for (let i = 0; i < n; i++) {
        const a = rand() * Math.PI * 2, d = Math.sqrt(rand()) * 0.95;
        makeCrumb("roll", clamp(at.x + Math.cos(a) * d, 0.3, W - 0.3), clamp(at.y + Math.sin(a) * d, 0.3, H - 0.3));
      }
    }

    function spawnArrows() {
      const p = g.player, t = g.time;
      const n = Math.min(9, 5 + Math.floor((t - B.arrowFrom) / 40) * 2);
      // Come from one of the two sides farthest from the player.
      const sides = [
        { side: 0, d: p.x }, { side: 1, d: W - p.x }, { side: 2, d: p.y }, { side: 3, d: H - p.y }
      ].sort((a, b) => b.d - a.d);
      const side = sides[rand() < 0.65 ? 0 : 1].side;
      const m = 0.6;
      let ax = side === 0 ? m : side === 1 ? W - m : clamp(p.x + (rand() - 0.5) * 3, 1.5, W - 1.5);
      let ay = side === 2 ? m : side === 3 ? H - m : clamp(p.y + (rand() - 0.5) * 3, 1.5, H - 1.5);
      let dx = p.x - ax, dy = p.y - ay;
      const len = hyp(dx, dy) || 1; dx /= len; dy /= len;
      const rows = Math.ceil((n - 1) / 2), gap = 0.55;
      const lead = { x: ax + dx * rows * gap, y: ay + dy * rows * gap };
      const speed = Math.min(B.arrowSpeedMax, B.arrowSpeed0 + t * 0.008);
      for (let i = 0; i < n; i++) {
        const k = Math.ceil(i / 2), s = i === 0 ? 0 : i % 2 ? 1 : -1;
        const c = makeCrumb("arrow", lead.x - dx * k * gap - dy * s * k * gap, lead.y - dy * k * gap + dx * s * k * gap);
        c.dx = dx; c.dy = dy; c.vx = dx * speed; c.vy = dy * speed;
      }
      emit("arrows", { x: lead.x, y: lead.y, dx, dy, n });
    }

    function spawnSprinkle() {
      let n = 0;
      for (const c of g.crumbs) if (c.type === "sprinkle" && c.state !== "dead") n++;
      const allowed = Math.min(B.sprinkleMax, 1 + Math.floor((g.time - B.sprinkleFrom) / 30));
      if (n >= allowed) return;
      const at = edgePoint(4);
      if (!at) return;
      const c = makeCrumb("sprinkle", at.x, at.y);
      c.mode = "wander"; c.mt = 1.5 + rand() * 1.5;
    }

    // A ring of crumbs around the player with one gap, closing in before the
    // crumbs go back to chasing. Points outside the table are left out.
    function spawnRing() {
      const p = g.player;
      const n = Math.min(B.ringSizeMax, B.ringSize0 + 2 * Math.floor((g.time - B.ringFrom) / B.ringGap));
      const gapAt = Math.floor(rand() * n), rr = B.ringRadius;
      for (let i = 0; i < n; i++) {
        if (i === gapAt || i === (gapAt + 1) % n || i === (gapAt + n - 1) % n) continue;
        const a = (i / n) * Math.PI * 2;
        const x = p.x + Math.cos(a) * rr, y = p.y + Math.sin(a) * rr;
        if (x < 0.4 || x > W - 0.4 || y < 0.4 || y > H - 0.4) continue;
        const c = makeCrumb("roll", x, y);
        c.mode = "ring"; c.mt = B.ringTime; c.cx = p.x; c.cy = p.y;
      }
      emit("ring", { x: p.x, y: p.y });
    }

    function spawnTray() {
      const p = g.player;
      const cap = g.time >= B.trayCapAt ? B.trayCapLate : B.trayCap0;
      if (g.trays.length >= cap) return;
      let kind;
      do { kind = TRAY_KINDS[Math.floor(rand() * TRAY_KINDS.length)]; } while (kind === lastTray && kind === lastTray2);
      lastTray2 = lastTray; lastTray = kind;
      for (let i = 0; i < 24; i++) {
        const x = 1.1 + rand() * (W - 2.2), y = 1.1 + rand() * (H - 2.2);
        if (hyp(x - p.x, y - p.y) < 2.6) continue;
        if (g.trays.some((tr) => hyp(tr.x - x, tr.y - y) < 2)) continue;
        g.trays.push({ id: nextId++, kind, x, y, t: 0 });
        emit("tray-spawn", { x, y, kind });
        return;
      }
    }

    // ── weapons ───────────────────────────────────────────────────
    function fire(tray) {
      const p = g.player;
      g.traysUsed++;
      emit("tray", { x: tray.x, y: tray.y, kind: tray.kind });
      if (tray.kind === "chili") {
        const C = WEAPONS.chili;
        g.blasts.push({ x: p.x, y: p.y, t: 0, life: 0.3, R: C.R, r: 0 });
        const off = rand() * Math.PI * 2;
        for (let i = 0; i < C.embers; i++) {
          const a = off + (i / C.embers) * Math.PI * 2;
          g.embers.push({ x: p.x, y: p.y, px: p.x, py: p.y, vx: Math.cos(a) * C.emberSpeed, vy: Math.sin(a) * C.emberSpeed, t: 0, life: C.emberLife, r: 0.22 });
        }
        emit("blast", { x: p.x, y: p.y, big: true });
      } else if (tray.kind === "soda") {
        g.soda = { t: 0, life: WEAPONS.soda.life, len: WEAPONS.soda.len, w: WEAPONS.soda.w };
        emit("soda", {});
      } else if (tray.kind === "vortex") {
        const V = WEAPONS.vortex;
        g.vortices.push({ x: tray.x, y: tray.y, t: 0, life: V.life, R: V.R, core: V.core });
        emit("vortex", { x: tray.x, y: tray.y });
      }
    }

    function hit(c) {
      if (g.shield) {
        g.shield = false; g.invuln = B.shieldInvuln;
        emit("shield", { x: g.player.x, y: g.player.y });
        clearAround(B.hitClear);
        return;
      }
      g.hearts--; g.hits++;
      g.graze = 0; g.mult = 1;
      emit("hit", { x: g.player.x, y: g.player.y, crumb: c.type, hearts: g.hearts });
      if (g.hearts <= 0) {
        g.status = "over"; g.cause = c.type;
        emit("over", { cause: c.type });
        return;
      }
      g.invuln = B.hitInvuln;
      clearAround(B.hitClear);
    }

    function clearAround(R) {
      const p = g.player;
      for (const c of g.crumbs) if (c.state !== "dead" && hyp(c.x - p.x, c.y - p.y) < R) kill(c, false);
    }

    // ── crumb grid for crowd separation ───────────────────────────
    const GW = Math.ceil(W), GH = Math.ceil(H);
    const grid = Array.from({ length: GW * GH }, () => []);
    function buildGrid() {
      for (const cell of grid) cell.length = 0;
      for (const c of g.crumbs) {
        if (c.state === "dead" || c.type === "arrow") continue;
        const gx = clamp(Math.floor(c.x), 0, GW - 1), gy = clamp(Math.floor(c.y), 0, GH - 1);
        grid[gy * GW + gx].push(c);
      }
    }
    function separate() {
      for (let gy = 0; gy < GH; gy++) for (let gx = 0; gx < GW; gx++) {
        const cell = grid[gy * GW + gx];
        for (const a of cell) {
          for (let oy = 0; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
            if (oy === 0 && ox < 0) continue;
            const nx = gx + ox, ny = gy + oy;
            if (nx < 0 || ny >= GH || nx >= GW) continue;
            const other = grid[ny * GW + nx];
            for (const b of other) {
              if (other === cell && b.id <= a.id) continue;
              const dx = b.x - a.x, dy = b.y - a.y, min = a.r + b.r + 0.04;
              const d2 = dx * dx + dy * dy;
              if (d2 >= min * min || d2 === 0) continue;
              const d = Math.sqrt(d2), push = (min - d) * 0.5;
              a.x -= (dx / d) * push; a.y -= (dy / d) * push;
              b.x += (dx / d) * push; b.y += (dy / d) * push;
            }
          }
        }
      }
    }

    // ── the step ──────────────────────────────────────────────────
    function step(input) {
      g.events.length = 0;
      if (g.status !== "playing") return g;
      const dt = DT, p = g.player;
      g.time += dt; g.frame++;
      if (g.invuln > 0) g.invuln = Math.max(0, g.invuln - dt);
      p.px = p.x; p.py = p.y;
      for (const c of g.crumbs) { c.px = c.x; c.py = c.y; }
      for (const e of g.embers) { e.px = e.x; e.py = e.y; }
      const level = 1 + Math.floor(g.time / B.levelEvery);
      if (level > g.level) { g.level = level; emit("level", { level, text: LEVELS[level] || "Crumbs speed up" }); }
      if (g.chainT > 0 && (g.chainT -= dt) <= 0) {
        if (g.chain >= B.chainMin) {
          const bonus = g.chain * B.chainPoints * g.mult;
          g.score += bonus;
          emit("chain", { n: g.chain, bonus });
        }
        if (g.chain > g.bestChain) g.bestChain = g.chain;
        g.chain = 0;
      }

      // Player movement.
      p.ax = 0; p.ay = 0;
      if (input && input.kind === "tilt") {
        p.ax = clamp(input.x, -1, 1) * ch.accel; p.ay = clamp(input.y, -1, 1) * ch.accel;
        p.vx += p.ax * dt; p.vy += p.ay * dt;
        const k = Math.exp(-ch.grip * dt); p.vx *= k; p.vy *= k;
      } else if (input && input.kind === "steer") {
        let wx = (clamp(input.tx, p.r, W - p.r) - p.x) * 11, wy = (clamp(input.ty, p.r, H - p.r) - p.y) * 11;
        const ws = hyp(wx, wy), cap = ch.maxSpeed * 1.15;
        if (ws > cap) { wx *= cap / ws; wy *= cap / ws; }
        let dvx = wx - p.vx, dvy = wy - p.vy;
        const dv = hyp(dvx, dvy), lim = ch.steerAccel * dt;
        if (dv > lim) { dvx *= lim / dv; dvy *= lim / dv; }
        p.vx += dvx; p.vy += dvy; p.ax = dvx / dt; p.ay = dvy / dt;
      } else {
        const k = Math.exp(-ch.grip * 2 * dt); p.vx *= k; p.vy *= k;
      }
      const sp = hyp(p.vx, p.vy), max = input && input.kind === "steer" ? ch.maxSpeed * 1.15 : ch.maxSpeed;
      if (sp > max) { p.vx *= max / sp; p.vy *= max / sp; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.x < p.r) { p.x = p.r; p.vx = -p.vx * 0.35; }
      if (p.x > W - p.r) { p.x = W - p.r; p.vx = -p.vx * 0.35; }
      if (p.y < p.r) { p.y = p.r; p.vy = -p.vy * 0.35; }
      if (p.y > H - p.r) { p.y = H - p.r; p.vy = -p.vy * 0.35; }
      if (sp > 0.4) {
        const k = Math.min(1, 12 * dt);
        p.hx += (p.vx / sp - p.hx) * k; p.hy += (p.vy / sp - p.hy) * k;
        const h = hyp(p.hx, p.hy) || 1; p.hx /= h; p.hy /= h;
      }

      // Spawning.
      const sm = DIFFICULTY[g.difficulty].spawn;
      if ((timers.roll -= dt) <= 0) {
        spawnCluster();
        timers.roll = Math.max(B.rollGapMin, B.rollGap0 - g.time * B.rollGapRamp) / sm;
      }
      if ((timers.arrow -= dt) <= 0) {
        spawnArrows();
        timers.arrow = Math.max(B.arrowGapMin, B.arrowGap0 - (g.time - B.arrowFrom) * 0.03) / sm;
      }
      if ((timers.sprinkle -= dt) <= 0) { spawnSprinkle(); timers.sprinkle = B.sprinkleGap / sm; }
      if ((timers.ring -= dt) <= 0) { spawnRing(); timers.ring = B.ringGap / sm; }
      if ((timers.tray -= dt) <= 0) { spawnTray(); timers.tray = B.trayEvery; }

      // Crumbs.
      const rollSpeed = Math.min(B.rollSpeedMax, B.rollSpeed0 + g.time * B.rollSpeedGrow);
      g.stats.rollSpeed = rollSpeed;
      g.stats.cap = Math.round(Math.min(B.maxAliveCap, B.maxAlive0 + g.time * B.maxAliveGrow));
      g.stats.gap = Math.max(B.rollGapMin, B.rollGap0 - g.time * B.rollGapRamp) / sm;
      for (const c of g.crumbs) {
        if (c.state === "dead") continue;
        c.t += dt;
        if (c.state === "spawn") {
          // A crumb never wakes up on top of the player: it waits until there is room.
          if (c.t >= (c.type === "arrow" ? B.arrowWarn : B.spawnTime) &&
              (c.type === "arrow" || hyp(c.x - p.x, c.y - p.y) > p.r + c.r + 0.9)) { c.state = "live"; c.t = 0; }
          if (c.type !== "arrow") continue;
          if (c.state === "spawn") continue;
        }
        if (c.type === "roll" && c.mode === "ring") {
          const dx = c.cx - c.x, dy = c.cy - c.y, d = hyp(dx, dy) || 1;
          c.vx = (dx / d) * B.ringClose; c.vy = (dy / d) * B.ringClose;
          if ((c.mt -= dt) <= 0 || d < 1.2) c.mode = "";
        } else if (c.type === "roll") {
          const dx = p.x - c.x, dy = p.y - c.y, d = hyp(dx, dy) || 1;
          const s = rollSpeed * c.speedVar, k = Math.min(1, 3 * dt);
          c.vx += ((dx / d) * s - c.vx) * k; c.vy += ((dy / d) * s - c.vy) * k;
        } else if (c.type === "sprinkle") {
          c.mt -= dt;
          if (c.mode === "wander") {
            const dx = p.x - c.x, dy = p.y - c.y, d = hyp(dx, dy) || 1;
            c.vx += ((dx / d) * 0.8 - c.vx) * Math.min(1, 2 * dt); c.vy += ((dy / d) * 0.8 - c.vy) * Math.min(1, 2 * dt);
            if (c.mt <= 0) { c.mode = "aim"; c.mt = 0.9; c.vx = 0; c.vy = 0; }
          } else if (c.mode === "aim") {
            // Tracks the player for the first half, then locks: the warning line is honest.
            if (c.mt > 0.42) {
              const dx = p.x - c.x, dy = p.y - c.y, d = hyp(dx, dy) || 1;
              c.dx = dx / d; c.dy = dy / d;
            }
            if (c.mt <= 0) { c.mode = "dash"; c.mt = 0.55; c.vx = c.dx * 9.5; c.vy = c.dy * 9.5; emit("dash", { x: c.x, y: c.y }); }
          } else if (c.mode === "dash") {
            if (c.mt <= 0) { c.mode = "wander"; c.mt = 2.4 + rand() * 1.4; c.vx *= 0.1; c.vy *= 0.1; }
          }
        }
        c.x += c.vx * dt; c.y += c.vy * dt;
        if (c.type === "arrow") {
          if (c.x < -1 || c.x > W + 1 || c.y < -1 || c.y > H + 1) { c.state = "dead"; }
        } else {
          c.x = clamp(c.x, c.r, W - c.r); c.y = clamp(c.y, c.r, H - c.r);
        }
      }
      buildGrid();
      separate();

      // Weapons.
      for (const v of g.vortices) {
        v.t += dt;
        for (const c of g.crumbs) {
          if (c.state === "dead") continue;
          const dx = v.x - c.x, dy = v.y - c.y, d = hyp(dx, dy);
          if (d > v.R) continue;
          if (d < 0.45) { c.x = v.x + dx * 0.5; c.y = v.y + dy * 0.5; c.vx = 0; c.vy = 0; continue; }
          const pull = (4.8 * (1 - d / v.R) + 1.6) * dt;
          c.x += (dx / d) * Math.min(pull, d); c.y += (dy / d) * Math.min(pull, d);
          if (c.type === "sprinkle" && c.mode === "dash") { c.mode = "wander"; c.mt = 1.5; }
        }
        if (v.t >= v.life) {
          for (const c of g.crumbs) if (c.state !== "dead" && hyp(c.x - v.x, c.y - v.y) < v.core) kill(c, true, "vortex");
          emit("implode", { x: v.x, y: v.y, big: true });
        }
      }
      g.vortices = g.vortices.filter((v) => v.t < v.life);

      for (const b of g.blasts) {
        b.t += dt;
        const e = Math.min(1, b.t / b.life);
        b.r = b.R * (1 - (1 - e) * (1 - e));
        for (const c of g.crumbs) if (c.state !== "dead" && hyp(c.x - b.x, c.y - b.y) < b.r + c.r) kill(c, true, "chili");
      }
      g.blasts = g.blasts.filter((b) => b.t < b.life);

      for (const e of g.embers) {
        e.t += dt; e.x += e.vx * dt; e.y += e.vy * dt;
        if (e.x < e.r) { e.x = e.r; e.vx = Math.abs(e.vx); }
        if (e.x > W - e.r) { e.x = W - e.r; e.vx = -Math.abs(e.vx); }
        if (e.y < e.r) { e.y = e.r; e.vy = Math.abs(e.vy); }
        if (e.y > H - e.r) { e.y = H - e.r; e.vy = -Math.abs(e.vy); }
        for (const c of g.crumbs) if (c.state !== "dead" && hyp(c.x - e.x, c.y - e.y) < e.r + c.r) kill(c, true, "chili");
      }
      g.embers = g.embers.filter((e) => e.t < e.life);

      if (g.soda) {
        const s = g.soda;
        s.t += dt;
        for (const c of g.crumbs) {
          if (c.state === "dead") continue;
          const rx = c.x - p.x, ry = c.y - p.y;
          const along = rx * p.hx + ry * p.hy, across = Math.abs(-rx * p.hy + ry * p.hx);
          if (Math.abs(along) < s.len && across < s.w + c.r) kill(c, true, "soda");
        }
        if (s.t >= s.life) { g.soda = null; emit("soda-end", {}); }
      }

      // Trays.
      for (let i = g.trays.length - 1; i >= 0; i--) {
        const tr = g.trays[i];
        tr.t += dt;
        if (hyp(tr.x - p.x, tr.y - p.y) < p.r + 0.5) { g.trays.splice(i, 1); fire(tr); }
      }

      // Hits and grazing.
      let grazers = 0;
      for (const c of g.crumbs) {
        if (c.state !== "live") continue;
        const d = hyp(c.x - p.x, c.y - p.y), touch = p.r + c.r * 0.85;
        if (d < touch) {
          if (g.invuln <= 0) { hit(c); if (g.status !== "playing") break; }
        } else if (d < p.r + c.r + B.grazeBand && g.invuln <= 0) grazers++;
      }
      g.grazing = grazers > 0;
      if (g.grazing) {
        g.graze = Math.min(4.999, g.graze + dt * B.grazeRate * Math.min(3, grazers));
        g.score += B.grazePoints * g.mult * dt;
        g.grazeTime += dt;
      } else {
        g.graze = Math.max(0, g.graze - dt * B.grazeDecay);
      }
      const mult = 1 + Math.floor(g.graze);
      if (mult > g.mult) emit("mult", { mult, x: p.x, y: p.y });
      g.mult = mult;
      if (mult > g.bestMult) g.bestMult = mult;

      // Drop the dead into the pool.
      let w = 0;
      for (let i = 0; i < g.crumbs.length; i++) {
        const c = g.crumbs[i];
        if (c.state === "dead") pool.push(c); else g.crumbs[w++] = c;
      }
      g.crumbs.length = w;
      return g;
    }

    return g;
  }

  // ── the test bot ────────────────────────────────────────────────
  // Tries 24 headings and picks the one whose path stays farthest from where
  // the crumbs will be (fast ones and dash lines count extra), away from walls,
  // with a pull toward the nearest tray. `skill` 0..1 shortens how far ahead it
  // looks and adds a little dither, so a lower skill plays more like a beginner.
  function botInput(g, skill = 1) {
    const p = g.player, W = ARENA.w, H = ARENA.h;
    const live = g.crumbs.filter((c) => c.state !== "dead" && hyp(c.x - p.x, c.y - p.y) < 6);
    let best = null, bd = 1e9;
    for (const tr of g.trays) { const d = hyp(tr.x - p.x, tr.y - p.y); if (d < bd) { bd = d; best = tr; } }
    const reach = 0.9 + 1.1 * skill;
    let pick = null, pickScore = -1e9;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2 + (g.frame % 7) * 0.01 * (1 - skill);
      const ux = Math.cos(a), uy = Math.sin(a);
      let score = 0;
      for (const s of [0.45, 1.1, reach]) {
        const x = p.x + ux * s, y = p.y + uy * s, t = s / 6;
        if (x < p.r || x > W - p.r || y < p.r || y > H - p.r) { score -= 40; continue; }
        let clear = 9;
        for (const c of live) {
          let cx = c.x + c.vx * t, cy = c.y + c.vy * t;
          if (c.type === "sprinkle" && c.mode === "aim") {
            const along = Math.max(0, (x - c.x) * c.dx + (y - c.y) * c.dy);
            cx = c.x + c.dx * Math.min(along, 6); cy = c.y + c.dy * Math.min(along, 6);
          }
          const d = hyp(x - cx, y - cy) - c.r - p.r - (c.type === "roll" ? 0 : 0.25);
          if (d < clear) clear = d;
        }
        score += Math.min(clear, 2.5) * (s === 0.45 ? 3 : 1.5);
        if (clear < 0.15) score -= 6;
        const edge = Math.min(x, W - x, y, H - y);
        if (edge < 1.6) score -= (1.6 - edge) * 2.5;
      }
      if (best && !g.soda) score += ((ux * (best.x - p.x) + uy * (best.y - p.y)) / bd) * 1.6;
      else score += ((ux * (W / 2 - p.x) + uy * (H / 2 - p.y)) / (hyp(W / 2 - p.x, H / 2 - p.y) + 1)) * 0.4;
      if (g.soda) score += (ux * -p.hy + uy * p.hx) * 0.8;
      const sp = hyp(p.vx, p.vy);
      if (sp > 0.5) score += ((ux * p.vx + uy * p.vy) / sp) * 1.2; // keep going: no dithering
      if (score > pickScore) { pickScore = score; pick = [ux, uy]; }
    }
    return { kind: "steer", tx: p.x + pick[0] * 2.2, ty: p.y + pick[1] * 2.2 };
  }

  const api = { DT, ARENA, BALANCE, WEAPONS, LEVELS, CHARACTERS, DIFFICULTY, CRUMBS, TRAYS, rng, createGame, botInput };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.TiltSurvivors = api;
})(typeof self !== "undefined" ? self : this);
