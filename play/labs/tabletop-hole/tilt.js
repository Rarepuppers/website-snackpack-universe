// Turns gravity readings into a stick: x right, y down, 1 at full speed.
// Full speed at about 14 degrees. Keep the quiet zone near two degrees.
export const TILT = { range: 2.4, response: .28, deadZone: .16, timeout: 350, steady: 250, still: .5 };
const G = 9.80665;

// right and down are gravity along the screen. out is gravity out of its face,
// about -9.8 lying flat. Older apps don't send out.
export function createTilt() {
  let rest = null, settling = null, last = -Infinity, way = null, manual = false, provisionalUntil = -Infinity;
  const stick = { x: 0, y: 0 };
  const tilt = {
    stick,
    get centred() { return rest !== null; },
    live(now) { return now - last <= TILT.timeout; },
    // Keep only the neutral grip across menus, retries and pauses. The last
    // direction and any incomplete calibration belong to the previous run.
    suspend() {
      stick.x = stick.y = 0;
      settling = null;
      last = provisionalUntil = -Infinity;
    },
    recentre() { tilt.suspend(); manual = true; rest = null; },
    read(now, right, down, orientation, out) {
      if (way !== orientation) {
        tilt.recentre();
        manual = false;
        way = orientation;
      }
      if (!tilt.live(now)) {
        settling = null;
        stick.x = stick.y = 0;
      }
      const wait = Math.min(now - last, 100);
      last = now;
      const sample = [right, down, Number.isFinite(out) ? out : null];
      if (!rest) { settle(now, sample); return; }
      // A stable sideways grip is valid. If the phone returns to level just
      // after Start, the first lean was steering. Discard that offset once,
      // without chasing subsequent turns or overriding a manual recenter.
      if (now <= provisionalUntil &&
          (Math.abs(right) <= TILT.range * TILT.deadZone || right * rest[0] < 0)) {
        rest[0] = 0;
        provisionalUntil = -Infinity;
      }
      let dx = right - rest[0], dy = down - rest[1];
      if (sample[2] !== null && rest[2] !== null) {
        // Lean is the same turn of the wrist however upright the phone rests. Gravity
        // along the screen alone barely changes near upright, which made up hard to reach.
        let lean = Math.atan2(down, -out) - Math.atan2(rest[1], -rest[2]);
        lean = Math.atan2(Math.sin(lean), Math.cos(lean));
        dy = Math.sin(Math.max(-Math.PI / 2, Math.min(Math.PI / 2, lean))) * Math.min(G, Math.hypot(down, out));
      }
      if (Math.hypot(dx, dy) <= TILT.range * TILT.deadZone) { stick.x = stick.y = 0; return; }
      const response = 1 - (1 - TILT.response) ** (wait / 33);
      stick.x += (dx / TILT.range - stick.x) * response;
      stick.y += (dy / TILT.range - stick.y) * response;
    },
  };
  // Rest where the phone holds still, so the tap on Start doesn't count.
  function settle(now, sample) {
    settling ??= { since: now, n: 0, mean: sample };
    const off = Math.hypot(...sample.map((v, i) => (v ?? 0) - (settling.mean[i] ?? 0)));
    if (off > TILT.still) Object.assign(settling, { since: now, n: 0, mean: sample });
    settling.n++;
    settling.mean = settling.mean.map((v, i) => v === null || sample[i] === null ? null : v + (sample[i] - v) / settling.n);
    if (now - settling.since >= TILT.steady) {
      rest = settling.mean;
      provisionalUntil = manual ? -Infinity : now + 2000;
      settling = null;
    }
  }
  return tilt;
}
