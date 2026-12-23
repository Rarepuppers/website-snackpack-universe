// Authored opening scenes share a two-tap rule. Only the first tap earns a secret.
export const DETAIL_ID = 4999;
export const scenes = {
  pond: {
    id:'bakery-hills:lost-spoon', place:'bakery-hills', gag:'duckpond', parts:'pondParts', pose:posePond,
    details:['spoon'], completed:'returned', tones:[390,590,1120,1680],
    clue:'What’s shining by the pond?', kidClue:'Something shiny!',
    short:'Spoon returned!', result:'Spoon returned! Granny Crumb can serve her pie.',
    again:'The spoon is back beside the pie!', picture:'pie',
  },
  jetty: {
    id:'honey-harbour:dropped-chip', place:'honey-harbour', gag:'gull', parts:'jettyParts', pose:poseJetty,
    details:['bucket','chip'], completed:'shared', tones:[940,710,510,820],
    clue:'Where did the chip land?', kidClue:'Find the chip!',
    short:'Snack shared!', result:'A chip for two! The little gull got a bite.',
    again:'Two happy gulls!', picture:'gull',
  },
};

export function createDiscovery(scene,saved) {
  let stage = ['revealed',scene.completed].includes(saved) ? saved : 'ready';
  let changed = -Infinity;
  return {
    ...scene,
    get stage() { return stage; },
    get changed() { return changed; },
    tap(key, now) {
      if (now - changed < 450) return false;
      if (key === 'gag:'+scene.gag && stage === 'ready') stage = 'revealed';
      else if (key === scene.id && stage === 'revealed') stage = scene.completed;
      else return false;
      changed = now;
      return true;
    },
  };
}

// Each part shares its instance matrix with its outline and the ID pass.
function posePond(parts, event, place, put, now, motion, scale) {
  const [,x,z] = place.gags.find(g=>g.id==='duckpond').prop;
  const [,pieX,pieZ] = place.gags.find(g=>g.id==='pie').prop;
  const {stage,changed} = event;
  const active = stage==='revealed', done = stage==='returned';
  const phase = motion ? now/1000 : 0;
  const t = motion ? Math.min(1,(now-changed)/450) : 1;
  const paddle = done ? 1 : active ? t*t*(3-2*t) : 0;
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

// The chip follows a short arc into the pail. The second bird hops up to
// share it. Stable end poses also serve muted, reduced-motion and resume.
function poseJetty(parts,event,place,put,now,motion) {
  const [,x,z] = place.gags.find(g=>g.id===event.gag).prop;
  const t = motion ? Math.min(1,(now-event.changed)/450) : 1;
  const done = event.stage==='shared';
  const drop = done ? 1 : event.stage==='revealed' ? t : 0;
  const hop = done ? t : 0;
  const bob = motion ? .016*Math.sin(now/230) : 0;
  put(parts.gull,x,.015+bob+.11*Math.sin(drop*Math.PI),z,-.32);
  put(parts.bucket,x+.66,.02,z+.47);
  put(parts.friend,x+.19+.18*hop,.02+.39*hop+.35*Math.sin(hop*Math.PI),z+.81-.24*hop,
    .25,drop*.78);
  // The chip gets shorter as the smaller bird takes a bite.
  put(parts.chip,x+.382+.278*drop,.45+.09*drop+.38*Math.sin(drop*Math.PI)+.21*hop,
    z+.12+.35*drop,0,1-.48*hop);
}
