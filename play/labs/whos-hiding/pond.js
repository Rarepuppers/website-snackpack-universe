// Optional scenery only. Never add a spoon to the required targets or gag ledger.
export const POND_EVENT = 'bakery-hills:lost-spoon';
export const SPOON_ID = 4999;

export function createPond(saved) {
  let stage = ['revealed','returned'].includes(saved) ? saved : 'ready';
  let changed = -Infinity;
  return {
    get stage() { return stage; },
    get changed() { return changed; },
    tap(key, now) {
      if (now - changed < 450) return false;
      if (key === 'gag:duckpond' && stage === 'ready') stage = 'revealed';
      else if (key === POND_EVENT && stage === 'revealed') stage = 'returned';
      else return false;
      changed = now;
      return true;
    },
  };
}

// Each part shares its instance matrix with its outline and the ID pass.
export function posePond(parts, event, place, matrix, now, motion, scale) {
  const [,x,z] = place.gags.find(g=>g.id==='duckpond').prop;
  const [,pieX,pieZ] = place.gags.find(g=>g.id==='pie').prop;
  const {stage,changed} = event;
  const active = stage==='revealed', done = stage==='returned';
  const phase = motion ? now/1000 : 0;
  const t = motion ? Math.min(1,(now-changed)/450) : 1;
  const paddle = done ? 1 : active ? t*t*(3-2*t) : 0;
  function put(part, ...args) {
    part.setMatrixAt(0,matrix(...args));
    part.instanceMatrix.needsUpdate = true;
  }
  put(parts.pool,x,0,z);
  put(parts.duck,x-.145+.29*paddle,.755+.012*Math.sin(phase*4),z-.06+.12*paddle,
    -.38-.45*paddle+.075*Math.sin(phase*3));
  put(parts.ripple,x,.677,z,0,scale>=48 ? 1+.24*Math.sin(phase*3) : .86);
  // Keep the spoon readable against the edge of the pool and the pie stand.
  const sx = done ? pieX+.36 : x+.58, sz = done ? pieZ+.16 : z+.19;
  const y = done ? .65 : .67;
  put(parts.spoon,sx,y,sz,0,stage==='ready' ? 0 : 1+.16*Math.sin(t*Math.PI));
  put(parts.glint,sx+.165,y+.35,sz,0,active ? .82+.28*Math.sin(phase*5) : 0);
}
