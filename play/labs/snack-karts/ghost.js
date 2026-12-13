import { angleDelta } from './track.js';

export const GHOST_HZ = 10;
export const GHOST_POSE_LIMIT = 850;

export function recordGhost(poses) {
  // Long runs use the same save budget. Keep tick zero and every other sample.
  const stride = poses.length > GHOST_POSE_LIMIT ? 2 : 1;
  return { revision: 2, framesPerSecond: GHOST_HZ / stride,
    poses: stride === 1 ? poses : poses.filter((_, index) => index % stride === 0) };
}

export function readGhostPose(ghost, seconds, out) {
  if (!ghost?.poses.length || seconds < 0) return false;
  const rate = ghost.framesPerSecond ?? GHOST_HZ;
  const index = seconds * rate;
  const last = ghost.poses.length - 1;
  const fade = Math.max(0, (index - last) / (rate * 0.3));
  if (fade >= 1) return false;
  const a = ghost.poses[Math.min(last, Math.floor(index))];
  const b = ghost.poses[Math.min(last, Math.floor(index) + 1)];
  // A reset can jump across the course. Hold the old pose until the next sample.
  const limit = 48 / rate + 0.25;
  const t = (b[0] - a[0]) ** 2 + (b[2] - a[2]) ** 2 <= limit ** 2
    ? index - Math.floor(index) : 0;
  out.x = a[0] + (b[0] - a[0]) * t;
  out.y = a[1] + (b[1] - a[1]) * t;
  out.z = a[2] + (b[2] - a[2]) * t;
  out.heading = a[3] + angleDelta(b[3], a[3]) * t;
  out.opacity = 0.26 * (1 - fade);
  return true;
}

// Derive a split without extending the save format. Ignore discontinuous recordings.
export function firstSplit(track,ghost) {
  const rate=ghost?.framesPerSecond ?? GHOST_HZ;
  if(!ghost?.poses?.length || ![5,10].includes(rate))return null;
  const goal=track.checkpoints[0];
  let index=track.at(-2).index,prev;
  for(const [i,[x,y,z]] of ghost.poses.entries()){
    const point=track.project(x,z,index);
    if(!Number.isFinite(point.s) || Math.abs(y-point.y)>.8 || point.error>100)return null;
    if(prev){
      const span=track.distanceBetween(point.s,prev.s);
      if(Math.abs(span)>48/rate+.25)return null;
      const ahead=track.distanceBetween(goal,prev.s);
      if(span>0 && ahead>0 && ahead<=span)return Math.round((i-1+ahead/span)*60/rate);
    }
    index=point.index;
    prev=point;
  }
  return null;
}
