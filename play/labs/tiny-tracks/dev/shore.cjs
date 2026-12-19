// Run from the Tiny Tracks root. PNG's greyscale samples are the exact former
// R8 distance bytes. No gamma metadata, alpha, external tools or lossy codecs.
const fs = require('node:fs');
const { crc32, deflateSync } = require('node:zlib');
const TT = require('../engine.js');
const models = { kit: { model: 'assets/kit/harbour.glb', palette: 'assets/kit/palette.webp' } };

function uint(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
}
function chunk(tag, ...parts) {
  const bytes = Buffer.concat([Buffer.from(tag), ...parts]);
  return Buffer.concat([uint(bytes.length-4),bytes,uint(crc32(bytes))]);
}
function png(w,h,rows) {
  return Buffer.concat([
    Buffer.from('89504e470d0a1a0a','hex'),
    chunk('IHDR', uint(w), uint(h), Buffer.from([8,0,0,0,0])),
    chunk('IDAT', deflateSync(rows,{level:9})),
    chunk('IEND')
  ]);
}

for (const def of require('../levels.js')) {
  const L = TT.parseLevel(def);
  const w = (L.w+12)*24, h = (L.h+12)*24;
  const rows = Buffer.alloc((w+1)*h);
  const land = L.cells.flatMap((c,i) => ['water','void'].includes(c.t) ? [] : [[i%L.w,Math.floor(i/L.w),.47,.47]]);
  for (const [,x,row,width] of require('./harbour.json')[L.id] || []) {
    land.push([x,row,width/2-.025,.46]);
  }
  for (let j=0; j<h; j++) for (let i=0; i<w; i++) {
    const x = (i+.5)/24-6.5, z = (j+.5)/24-6.5;
    let sq = 16;
    for (const [cx,cz,rx,rz] of land) {
      const dx = Math.max(0,Math.abs(x-cx)-rx), dz = Math.max(0,Math.abs(z-cz)-rz);
      sq = Math.min(sq,dx*dx+dz*dz);
    }
    rows[j*(w+1)+1+i] = Math.round(Math.sqrt(sq)*255/4);
  }
  const path = 'assets/'+L.id;
  const shore = path+'-shore.png';
  fs.writeFileSync(shore,png(w,h,rows));
  models[L.id] = { island:path+'.glb', day:path+'-day.webp', gold:path+'-gold.webp', shore };
}
fs.writeFileSync('models.json', JSON.stringify(models,null,2)+'\n');
