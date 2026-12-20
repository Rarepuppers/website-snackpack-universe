// Small moving harbour toys. They never participate in picking or path tracing.
import * as THREE from './vendor/three.module.min.js';
import { mergeGeometries } from './vendor/utils/BufferGeometryUtils.js';

function paint(g, hex) {
  const c = new THREE.Color(hex);
  const colors = new Float32Array(g.attributes.position.count*3);
  for (let i=0; i<colors.length; i+=3) c.toArray(colors,i);
  g.setAttribute('color',new THREE.BufferAttribute(colors,3));
  g.deleteAttribute('uv');
  return g.index ? g.toNonIndexed() : g;
}
const white = '#fff7e4', blue = '#214563', red = '#e53526';
function buoy() {
  const parts = [
    paint(new THREE.CylinderGeometry(.113,.145,.14,12),red),
    paint(new THREE.CylinderGeometry(.082,.113,.09,12).translate(0,.115,0),white),
    paint(new THREE.CylinderGeometry(.03,.082,.09,12).translate(0,.205,0),red),
    paint(new THREE.TorusGeometry(.037,.011,5,10).translate(0,.279,0),blue)
  ];
  return mergeGeometries(parts);
}
function gull() {
  return mergeGeometries([
    paint(new THREE.SphereGeometry(1,9,6).scale(.125,.051,.062),white),
    paint(new THREE.SphereGeometry(.053,8,5).translate(.085,.037,0),white),
    paint(new THREE.ConeGeometry(.025,.094,6).rotateZ(-Math.PI/2).translate(.15,.037,0),'#ffad1c'),
    paint(new THREE.BoxGeometry(.1,.014,.1).translate(-.128,.012,0),blue)
  ]);
}
function wing() {
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position',new THREE.Float32BufferAttribute([
    -.07,0,0, .05,0,0, .044,.063,.145, -.04,.053,.17, -.112,.045,.289
  ],3));
  shape.setIndex([0,1,2,0,2,3,3,2,4]);
  shape.computeVertexNormals();
  const g = paint(shape,white);
  const tip = new THREE.Color(blue);
  g.attributes.color.setXYZ(8,tip.r,tip.g,tip.b);
  return g;
}

// One vertex-coloured mesh, including the rolled cork net and waterline.
// Keep the mooring offshore, clear of the station and the touchable grid.
function skiff() {
  const parts = [];
  const box = (x,y,z,w,h,d,color) =>
    parts.push(paint(new THREE.BoxGeometry(w,h,d).translate(x,y,z),color));
  const hull = (top,bottom,h,y,color) => parts.push(paint(
    new THREE.CylinderGeometry(top,bottom,h,10).scale(1,1,.46).translate(0,y,0),color));
  hull(.54,.42,.15,.04,blue);
  hull(.55,.54,.046,.138,white);
  hull(.56,.55,.032,.177,red);
  hull(.49,.49,.01,.195,'#cb8440');
  box(.13,.32,0,.32,.25,.32,white);
  box(.13,.37,0,.327,.099,.328,'#13627b');
  box(.13,.46,0,.40,.055,.39,red);
  box(.04,.54,0,.066,.13,.066,blue);
  box(.04,.616,0,.082,.03,.082,white);
  box(.365,.37,0,.025,.36,.025,blue);
  box(.30,.525,0,.13,.076,.022,'#ffb21c');
  for(let i=0;i<5;i++)parts.push(paint(
    new THREE.TorusGeometry(.079,.023,5,10).translate(-.22,.28,(i-2)*.049),
    i%2 ? '#ebaf56' : '#1b877d'));
  for(const z of [-.245,.245])parts.push(paint(
    new THREE.TorusGeometry(.055,.018,5,10).translate(-.07,.145,z),blue));
  return mergeGeometries(parts);
}

export function harbourToys() {
  const group = new THREE.Group();
  const material = new THREE.MeshStandardMaterial({ vertexColors:true, side:THREE.DoubleSide, roughness:.68 });
  const float = new THREE.Mesh(buoy(),material);
  const bird = new THREE.Mesh(gull(),material);
  const boat = new THREE.Mesh(skiff(),material);
  group.add(float,bird,boat);
  const left = new THREE.Mesh(wing(),material), right = left.clone();
  right.scale.z = -1;
  bird.add(left,right);
  group.visible = false;
  return {
    group,
    update(t, level, mooring) {
      const mid = (level.w-1)/2;
      float.position.set(mid + (level.w%2 ? -1.65 : -.9), -.124+.026*Math.sin(t*2), level.h+.87);
      boat.position.set(mid + (level.w%2 ? .71 : 1.18), -.143+.016*Math.sin(t*1.6),level.h+.91);
      boat.rotation.set(.034*Math.cos(t*1.6),.54,.02*Math.sin(t*1.6));
      mooring.set(boat.position.x,boat.position.z,float.position.x,float.position.z);
      float.rotation.z = .11*Math.sin(t*1.7);
      // Glide offshore, with short bursts of flapping at each turn.
      const phase = t*.46 + level.w;
      bird.position.set(mid+1.8*Math.sin(phase),.87+.08*Math.cos(t*1.6),level.h+.54+.55*Math.cos(phase));
      bird.rotation.y = Math.atan2(.55*Math.sin(phase),1.8*Math.cos(phase));
      bird.rotation.z = .075*Math.cos(phase);
      const beat = .51*Math.sin(t*8)*Math.pow(Math.sin(phase),4);
      left.rotation.x = beat-.11;
      right.rotation.x = -left.rotation.x;
    }
  };
}
