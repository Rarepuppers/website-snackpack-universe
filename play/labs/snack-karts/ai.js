import { angleDelta, clamp } from './track.js';

const profiles = {
  casual: { throttle: 0.94, aim: 6.3, drift: 0.55, grip: 0.85 },
  good: { throttle: 0.96, aim: 6.3, drift: 0.49, grip: 0.88 },
  expert: { throttle: 1, aim: 6.5, drift: 0.31, grip: 1 },
};

const PASS_CLEARANCE = 1.2;
const PASS_HOLD_TICKS = 48;
const SLIPPERY = new Set(['milk', 'oil', 'ice', 'water']);

function nearbyTraffic(track, kart, field) {
  const traffic = [];
  for (const other of field) {
    if (other === kart || other.finish !== null || Math.abs(other.y + (other.lift??0) - (kart.y + (kart.lift??0))) > 0.65) continue;
    const ahead = track.distanceBetween(other.s, kart.s);
    if (ahead < -4 || ahead > 12) continue;
    traffic.push({ ahead, offset: other.offset, speed: other.speed });
  }
  return traffic;
}

function laneClear(traffic, kart, line) {
  return traffic.every(other => {
    const predicted = other.ahead + (other.speed - kart.speed) * 0.28;
    if (Math.abs(other.ahead) < 1.2 && (other.offset - kart.offset) * (other.offset - line) < 0) return false;
    return Math.min(other.ahead, predicted) > 6 || Math.max(other.ahead, predicted) < -2.2 ||
      Math.abs(other.offset - line) >= PASS_CLEARANCE;
  });
}

function passingLane(track, kart, traffic, blocker, preferred, limit) {
  let bestLine = null;
  let bestCost = Infinity;
  const firstSide = track.mirror ? -1 : 1;
  for (const direction of [firstSide, -firstSide]) {
    const line = blocker.offset + direction * 1.45;
    if (Math.abs(line) > limit || !laneClear(traffic, kart, line)) continue;
    if ([3, 7].some(distance => SLIPPERY.has(track.surfaceAt(kart.s + distance, line)))) continue;
    const hazard = track.hazards.some(mark =>
      Math.abs(track.distanceBetween(mark.s, kart.s + 5)) < 4 + mark.span / 2 &&
      mark.type !== 'toast' && Math.abs(line - mark.offset) < 1.1);
    if (hazard) continue;
    const cost = Math.abs(line - kart.offset) + 0.55 * Math.abs(line - preferred);
    if (cost < bestCost) {
      bestLine = line;
      bestCost = cost;
    }
  }
  return bestLine;
}

function trafficLine(track, kart, tick, field, preferred, entryAngle) {
  const traffic = nearbyTraffic(track, kart, field);
  const limit = track.curbStart - 0.36;
  const alignment = Math.abs(angleDelta(entryAngle, kart.heading));
  const recovering = Math.abs(kart.offset) > track.curbEnd || kart.wallSide || alignment > 0.9;
  if (recovering) {
    kart.passLine = null;
    // Rejoin near the edge of the driving lane, then work back to the racing line.
    const line = clamp(kart.offset * 0.44, -limit, limit);
    const room = laneClear(traffic, kart, line);
    return { line: room || alignment > 0.9 ? line : clamp(kart.offset * 0.86, -track.curbEnd, track.curbEnd),
      recovering: true, speedLimit: alignment > 0.9 ? 9 : room ? 15 : 10 };
  }

  const blocker = traffic.reduce((nearest, other) => {
    const closes = kart.speed - other.speed;
    if (other.ahead < 0.35 || other.ahead > Math.min(9, 3.5 + Math.max(0, closes) * 0.8) ||
        Math.abs(other.offset - kart.offset) > 1.05 || (closes < 0.65 && other.ahead > 2.1)) return nearest;
    return !nearest || other.ahead < nearest.ahead ? other : nearest;
  }, null);

  if (kart.passLine !== null && (tick >= kart.passUntil || !laneClear(traffic, kart, kart.passLine))) {
    kart.passLine = null;
  }
  if (blocker && kart.passLine === null && kart.spin === 0 && kart.speed > 5) {
    kart.passLine = passingLane(track, kart, traffic, blocker, preferred, limit);
    kart.passUntil = tick + PASS_HOLD_TICKS;
  }
  const closingIn = blocker && blocker.ahead < 2.35 && Math.abs(blocker.offset - kart.offset) < 0.80;
  const speedLimit = blocker && (kart.passLine === null || closingIn)
    ? Math.max(3.5, blocker.speed + Math.max(0, blocker.ahead - 1.55) * 1.6) : undefined;
  return { line: kart.passLine ?? preferred, recovering: false, speedLimit };
}

export function botInput(track, kart, tick, skill = kart.skill, field, cornerBraking = 0.27) {
  const profile = profiles[skill];
  const pace = kart.solo ? 1 : 1 + Math.sin(kart.variation) * 0.047;
  const aimVariation = kart.solo ? 0 : Math.cos(kart.variation) * 0.28;
  const lookAhead = profile.aim + kart.speed * 0.29 + aimVariation;
  const s = kart.s;
  const entryAngle = track.at(s + 2).angle;
  const bend = angleDelta(track.at(s + 20).angle, entryAngle);
  const tightness = Math.abs(bend);
  // Make a single decision on approach. Keep the selected line through the merge.
  const lane=track.pilot?.lane;
  if(lane && field && !kart.solo && !kart.forceMain) {
    const start=lane.start*track.length, end=lane.end*track.length;
    if(s>start-12 && s<start && kart.forkLap!==kart.lap) {
      const side=Math.sign(track.laneOffset(start));
      const blocked=field.some(other=>other!==kart && other.finish===null &&
        Math.abs(other.progress-kart.progress)<3.6 && other.offset*side>kart.offset*side);
      const reward=lane.boost ? kart.boost<=0 : !kart.item;
      kart.forkLap=kart.lap;
      kart.takeFork=reward && !blocked && kart.offset*side>-.7 &&
        Math.abs(angleDelta(entryAngle,kart.heading))<.6;
    }
    if(kart.takeFork && kart.forkLap===kart.lap && s>start-12 && s<end){
      const targetS=s+Math.max(4.3,kart.speed*.39);
      const point=track.at(targetS,targetS<end?track.laneOffset(targetS):0);
      const angle=Math.atan2(point.x-kart.x,point.z-kart.z);
      return {steer:clamp(angleDelta(angle,kart.heading)*2.7,-1,1),drift:false,
        throttle:profile.throttle*pace,fire:false};
    }
  }
  const upcoming = track.hazards.find(mark => {
    const distance = track.distanceBetween(mark.s, s);
    return distance > -0.7 && distance < 9 && mark.type !== 'toast';
  });
  const racingLine = upcoming ? (upcoming.offset >= 0 ? -1.75 : 1.75) : clamp(bend * 1.28, -1.5, 1.5);
  const startingLine = kart.lane * Math.max(0.14, 1 - tick / 300);
  const variation = 0.26 * Math.sin(tick / 95 + kart.variation);
  const preferred = racingLine + startingLine + variation;
  const traffic = field ? trafficLine(track, kart, tick, field, preferred, entryAngle) : null;
  const aim = traffic?.recovering ? 5.5 : field && kart.passLine !== null ? 7.1 : lookAhead;
  const target = track.at(s + Math.min(lookAhead, aim), traffic?.line ?? preferred);
  const desired = Math.atan2(target.x - kart.x, target.z - kart.z);
  const error = angleDelta(desired, kart.heading);
  const steer = clamp(error * 2.45, -1, 1);
  const drift = !traffic?.recovering && tightness > profile.drift && Math.abs(error) > 0.075 && Math.abs(kart.offset) < track.width * 0.34;
  return {
    steer,
    drift,
    speedLimit: traffic?.speedLimit,
    fire: !!kart.item && (kart.item !== 'peel' || Math.abs(error) < 0.43),
    throttle: profile.throttle * pace * clamp(1 - cornerBraking * tightness / profile.grip, 0.54, 1),
  };
}
