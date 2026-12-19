// Test decoded meshes in world space, including side faces of both wheel channels.
import { place } from '../kit.js';

export function checkSockets(shapes) {
  const { DX, DY, HSTEP, PIECES, opp } = window.TT;
  let sockets = 0, maxError = 0;
  for (const [name,shape] of shapes) for (let r=0; r<4; r++) {
    const mesh = place(shape,r,2,HSTEP,3);
    const pos = mesh.attributes.position;
    const ends = name === 'Station' ? [[r,0]] : name === 'Dock' ? [[opp(r),0]]
      : name === 'C' ? [[r,0],[(r+1)%4]] : [[r,name==='R' ? 1 : 0],[opp(r),0]];
    for (const [edge,step=0] of ends) {
      if (PIECES[name]) {
        const rots = PIECES[name].rots;
        const [a,h,b,k] = rots[r%rots.length];
        if (!(edge === a && step === h || edge === b && step === k)) throw Error('Wrong socket '+name+r);
      }
      for (const lateral of [-.21,-.13,-.123,-.087,-.08,.08,.087,.123,.13,.21]) {
        const x = 2 + DX[edge]*.5 - DY[edge]*lateral;
        const z = 3 + DY[edge]*.5 + DX[edge]*lateral;
        const y = HSTEP*(1+step) + ([.123,.087].includes(Math.abs(lateral)) ? .006 : .012);
        let nearest = Infinity;
        for (let i=0; i<pos.count; i++) {
          // A weighted end-cap normal on the top creates a false seam even
          // when all the positions match. Require an upward riding surface.
          if (mesh.attributes.normal.getY(i) < .995) continue;
          nearest = Math.min(nearest, Math.hypot(pos.getX(i)-x,pos.getY(i)-y,pos.getZ(i)-z));
        }
        if (!(nearest < .000001)) throw Error(name+' rotation '+r+' edge '+edge+' mismatch '+nearest);
        maxError = Math.max(maxError,nearest);
      }
      sockets++;
    }
    mesh.dispose();
  }
  return { models: shapes.size, rotations: shapes.size*4, sockets, maxError };
}
