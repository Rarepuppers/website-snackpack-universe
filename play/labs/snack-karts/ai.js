import { angleDelta, clamp } from './track.js';

const profiles = {
  casual: { throttle: 0.83, aim: 5.6, drift: 0.69, grip: 0.78 },
  good: { throttle: 0.92, aim: 6.3, drift: 0.49, grip: 0.88 },
  expert: { throttle: 1, aim: 6.5, drift: 0.31, grip: 1 },
};

export function botInput(track, kart, tick, skill = kart.skill) {
  const profile = profiles[skill];
  const lookAhead = profile.aim + kart.speed * 0.29;
  const s = kart.s;
  const bend = angleDelta(track.at(s + 20).angle, track.at(s + 2).angle);
  const tightness = Math.abs(bend);
  const racingLine = clamp(bend * 1.28, -1.5, 1.5);
  const startingLine = kart.lane * Math.max(0.14, 1 - tick / 300);
  const variation = 0.26 * Math.sin(tick / 95 + kart.variation);
  const target = track.at(s + lookAhead, racingLine + startingLine + variation);
  const desired = Math.atan2(target.x - kart.x, target.z - kart.z);
  const error = angleDelta(desired, kart.heading);
  const steer = clamp(error * 2.45, -1, 1);
  const drift = tightness > profile.drift && Math.abs(error) > 0.075 && Math.abs(kart.offset) < track.width * 0.34;
  return {
    steer,
    drift,
    throttle: profile.throttle * clamp(1 - 0.27 * tightness / profile.grip, 0.54, 1),
  };
}
