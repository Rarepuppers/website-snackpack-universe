// Each pair is an enamel stripe and a contrasting saddle, matched to the
// species. Reuse the sculpt, both Blender palettes, low index and eye morphs.
import * as T from "./vendor/three.module.min.js";
const enamel={
  minnow:"148cbc f28067",perch:"235746 f5a733",carp:"cb592b 087475",
  bream:"5c4b95 ed8750",koi:"a92737 078891",loach:"0c656a eb9d46",
  pike:"294979 dc7439",goldie:"cb413a 0c799c",catfish:"d2e564 2c5781",
  sprat:"117696 f98973",wrasse:"dc4463 1c657e",damsel:"ffe176 964384",
  snapper:"921f56 10a09b",moonwrasse:"fdb97b 6251ad",pipefish:"f2853c 087884",
  mackerel:"113776 d65857",sunfish:"165a99 fc8651",kelpbeard:"e7c259 325e84",
  blossom:"b82754 23898a",lanterngold:"b02c52 24498f",inkloach:"faad53 793298",
  teacarp:"16776f d85e36",ghostkoi:"5442ab e45378",betta:"fbc35e 9a2f68",
  tetra:"dd354e 296296",gourami:"6c417b ce6d38",sculpin:"f49a38 438987",
  hatchet:"009cac ed696e",lanternfish:"ffb96b 6b45a8",smelt:"225aa6 c74974",
  grouper:"f2b957 2c8a94",eelpout:"f69261 294f9e",dragonfish:"63ffe0 e64573",
  angler:"ffca62 854fa8",comet:"048bbc c94974",grandglow:"98ffed 6557c2"
};
const tint=hex=>new T.Color("#"+hex);
export function finishMesh(g,colors,id,tier){
  const [stripe,saddle]=enamel[id].split(" ").map(tint);
  const base=colors[tier===2||tier===3?1:0].clone();
  const p=g.attributes.position,coat=new Float32Array(p.count*4);
  const ice=tint("92e6ff");
  const gold=tint("ffb941"),violet=tint("541886"),navy=tint("121943");
  const edging=[stripe,stripe,gold,saddle,gold,violet][tier];
  const c=new T.Color();
  // Body rings come first in build.py. Fins use translucent vertex alpha.
  const rings=Math.abs(p.getX(14)+.42-.92/18)<.001?19:23;
  const pos=p.clone();
  for(let i=0;i<p.count;i++){
    const body=i<rings*14,fin=base.getW(i)<.5;
    if(!body&&!fin)continue;
    const u=Math.floor(i/14)/(rings-1),y=Math.sin((i%14)*Math.PI/7);
    c.fromBufferAttribute(base,i);
    if(body){
      c.multiplyScalar(1.12-.22*Math.max(0,y));
      if(tier===1&&u<.77&&Math.abs(y)<.12)c.copy(stripe);
      if(tier===3&&u<.65)c.lerp(saddle,.65);
      if(tier===4)c.lerp(gold,.45);
      if(tier===5)c.lerp(navy,.89).lerp(violet,.44*Math.max(0,y));
      coat.set([u,y,tier+1,1],4*i);
    }else{
      const x=p.getX(i);
      const tip=Math.min(1,Math.max(0,(-x-.39)*5+Math.abs(p.getY(i))*.9));
      pos.setY(i,p.getY(i)*(1+tip*(tier===4?.22:.12)));
      c.lerp(edging,tip*(tier===0?.24:.84));
      if(tier===5)c.lerp(ice,tip**4*.84);
      coat.set([x,0,tier+1,0],4*i);
    }
    base.setXYZ(i,c.r,c.g,c.b);
  }
  g.setAttribute("position",pos);
  g.setAttribute("color",base);
  g.setAttribute("coat",new T.BufferAttribute(coat,4));
  return g;
}
