// Same cell distances and six-cell margin as render.js, sampled at texel centres.
const fs = require('node:fs');
const TT = require('../engine.js');
for (const def of require('../levels.js').filter(l => ['hh-8','hh-12'].includes(l.id))) {
  const L = TT.parseLevel(def);
  const w = (L.w+12)*24, h = (L.h+12)*24;
  const data = Buffer.alloc(w*h);
  for (let i=0; i<data.length; i++) {
    const x = (i%w+.5)/24-6.5, z = (Math.floor(i/w)+.5)/24-6.5;
    let distance = 4;
    L.cells.forEach((c,j) => {
      if (c.t === 'water' || c.t === 'void') return;
      distance = Math.min(distance, Math.hypot(Math.max(0,Math.abs(x-j%L.w)-.47),
        Math.max(0,Math.abs(z-Math.floor(j/L.w))-.47)));
    });
    data[i] = Math.round(distance*255/4);
  }
  fs.writeFileSync('assets/'+L.id+'.r8', data);
}
