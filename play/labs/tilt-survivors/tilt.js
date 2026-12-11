// Device-space coordinates: right, up and out of the screen in portrait.
const RAD = Math.PI / 180;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const normalise = (x, y, z) => {
  const length = Math.hypot(x, y, z);
  return { x: x / length, y: y / length, z: z / length };
};
const zero = Object.freeze({ x: 0, y: 0 });

export const tiltPresets = Object.freeze({
  calm: { sensitivity: 0.75, dead: 3, centre: 0.22 },
  standard: { sensitivity: 1, dead: 2.4, centre: 0.26 },
  quick: { sensitivity: 1.25, dead: 2, centre: 0.38 }
});

// The tuning panel (?feel=1) overrides these. dead and centre use the preset when null.
export const tiltTuning = { fullAngle: 22, smoothing: 38, dead: null, centre: null };

// The browser rotates by beta, then gamma. This matches the iPhone app's Core Motion readings.
export function orientationGravity(beta, gamma) {
  const b = beta * RAD, g = gamma * RAD;
  return { x: Math.cos(b) * Math.sin(g), y: -Math.sin(b), z: Math.cos(b) * Math.cos(g) };
}

// Browsers send deviceorientation only when the angle changes, so a phone held
// still goes quiet. This keeps the last reading to send again until a new one arrives.
export class HeldReading {
  constructor() { this.clear(); }
  clear() { this.value = null; this.sentAt = -Infinity; }
  set(value, now) { this.value = value; this.sentAt = now; }
  repeat(now) {
    if (!this.value || now - this.sentAt < 32) return null;
    this.sentAt = now;
    return this.value;
  }
}

// The game is portrait only. Gravity pulling mostly across the screen means the phone is on its side.
export const heldSideways = ({ x, y }) => Math.abs(x) > 0.5 && Math.abs(x) > Math.abs(y) * 1.2;

export function tiltSettings(save) {
  const preset = tiltPresets[save.tiltPreset] || tiltPresets.standard;
  const sensitivity = Number.isFinite(save.sens) ? clamp(save.sens, 0.6, 1.6) : preset.sensitivity;
  const dead = Number.isFinite(save.tiltDead) ? clamp(save.tiltDead, 1.5, 5) : preset.dead;
  return { sensitivity, dead, centre: preset.centre, invert: save.invert === true };
}

export class TiltInput {
  constructor() {
    this.raw = null;
    this.filtered = null;
    this.neutral = null;
    this.samples = [];
    this.lastSample = -Infinity;
    this.engaged = false;
    this.needsCalibration = true;
    this.checkPose = false;
    this.awaySince = null;
  }

  sample(x, y, z, now) {
    const length = Math.hypot(x, y, z);
    if (!Number.isFinite(length) || length < 0.5 || length > 1.5) return;
    const raw = normalise(x, y, z);
    const gap = now - this.lastSample;
    if (gap <= 0) return;
    this.lastSample = now;
    this.raw = raw;
    const mix = 1 - Math.exp(-gap / tiltTuning.smoothing);
    const prev = this.filtered || raw;
    this.filtered = normalise(
      prev.x + (raw.x - prev.x) * mix, prev.y + (raw.y - prev.y) * mix, prev.z + (raw.z - prev.z) * mix
    );
    // Steering is at full tilt by 22 degrees, so staying past 50 means the phone was turned, not tilted.
    if (!this.neutral || dot(this.filtered, this.neutral) > Math.cos(50 * RAD)) this.awaySince = null;
    else this.awaySince ??= now;
    this.samples.push({ ...raw, now });
    while (this.samples[0].now < now - 460) this.samples.shift();
    const resumedPose = this.checkPose && this.neutral && this.stableNeutral(now);
    if (resumedPose) {
      this.checkPose = false;
      if (dot(this.neutral, resumedPose) < Math.cos(20 * RAD)) this.needsCalibration = true;
    }
  }

  resetSamples({ checkPose = false } = {}) {
    this.raw = this.filtered = null;
    this.samples.length = 0;
    this.lastSample = -Infinity;
    this.engaged = false;
    this.awaySince = null;
    this.checkPose ||= checkPose;
  }

  stableNeutral(now) {
    const first = this.samples[0];
    if (!first || this.lastSample - first.now < 240 || now - this.lastSample > 140 || this.samples.length < 5) return null;
    let x = 0, y = 0, z = 0;
    for (const v of this.samples) { x += v.x; y += v.y; z += v.z; }
    if (Math.hypot(x, y, z) < this.samples.length * 0.9) return null;
    const neutral = normalise(x, y, z);
    return this.samples.every((v) => dot(v, neutral) >= Math.cos(1.8 * RAD)) ? neutral : null;
  }

  calibrate(now) {
    const n = this.stableNeutral(now);
    // A phone resting on its side has no useful horizontal tilt axis.
    if (!n || Math.abs(n.x) > 0.96) return false;
    this.setNeutral(n);
    return true;
  }

  restore(saved, stable, dead) {
    if (!saved || !stable) return false;
    const { x, y, z } = saved;
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return false;
    if (Math.abs(Math.hypot(x, y, z) - 1) > 0.01) return false;
    const neutral = normalise(x, y, z);
    // A reused pose must start inside the dead zone even after a small wobble.
    if (Math.abs(neutral.x) > 0.96 || dot(neutral, stable) < Math.cos((dead - 0.35) * RAD)) return false;
    this.setNeutral(neutral);
    return true;
  }

  setNeutral(n) {
    this.neutral = n;
    this.east = normalise(1 - n.x * n.x, -n.x * n.y, -n.x * n.z);
    const e = this.east;
    this.north = { x: n.y * e.z - n.z * e.y, y: n.z * e.x - n.x * e.z, z: n.x * e.y - n.y * e.x };
    this.filtered = n;
    this.awaySince = null;
    this.engaged = false;
    this.needsCalibration = this.checkPose = false;
  }

  turnedAway(now) { return this.awaySince !== null && now - this.awaySince > 700; }

  read(now, { sensitivity, dead, centre, invert }) {
    if (!this.filtered || this.needsCalibration || this.checkPose || now - this.lastSample > 180) {
      this.engaged = false;
      return zero;
    }
    dead = tiltTuning.dead ?? dead; centre = tiltTuning.centre ?? centre;
    const x = dot(this.filtered, this.east);
    const y = dot(this.filtered, this.north);
    const length = Math.hypot(x, y);
    const degrees = Math.atan2(length, dot(this.filtered, this.neutral)) / RAD;
    this.engaged = degrees >= dead + (this.engaged ? -0.35 : 0.35);
    if (!this.engaged || length < 1e-6) return zero;
    const linear = clamp((degrees - (dead - 0.35)) / (tiltTuning.fullAngle / sensitivity - (dead - 0.35)), 0, 1);
    // Make small nudges deliberate while keeping the same full-tilt response.
    const response = linear * (centre + (1 - centre) * linear);
    return { x: x / length * response, y: y / length * response * (invert ? -1 : 1) };
  }
}
