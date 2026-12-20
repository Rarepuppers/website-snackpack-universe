// Decorative trim lives outside the pickable groups. Share one instance buffer
// across all rooms, including source/destination changes during dispatch.
import * as THREE from './vendor/three.module.min.js';

// A shallow bevel catches the same warm light as the food. Reuse this
// geometry for every rail, jar, clasp and pastry across board changes.
function roundedBlock() {
  const geometry = new THREE.BoxGeometry(1,1,1,3,3,3);
  const {position,normal} = geometry.attributes;
  const point = new THREE.Vector3();
  const inner = new THREE.Vector3();
  for (let i=0;i<position.count;i++) {
    point.fromBufferAttribute(position,i);
    inner.copy(point).clampScalar(-.36,.36);
    const direction = point.sub(inner).normalize();
    normal.setXYZ(i,direction.x,direction.y,direction.z);
    inner.addScaledVector(direction,.14);
    position.setXYZ(i,inner.x,inner.y,inner.z);
  }
  return geometry;
}

export function tabletop() {
  const cube = roundedBlock();
  const detail = new THREE.InstancedMesh(cube,new THREE.MeshStandardMaterial({roughness:.84}),64);
  const transform = new THREE.Matrix4();
  const tint = new THREE.Color();
  detail.frustumCulled = false;
  function block(x,z,w,d,y,h,color) {
    transform.makeScale(w,h,d).setPosition(x,y+h/2,z);
    detail.setMatrixAt(detail.count,transform);
    detail.setColorAt(detail.count++,tint.set(color));
  }
  return (level,compact)=>{
    detail.count = 0;
    const {collection,id,world,container} = level;
    const [w,d] = container.size;
    const brass='#e7ac55',cream='#ffebb9',wood='#884930',mint='#7aafa7',ink='#415e62';
    const cafe = collection==='cafe';
    const alternate = id.charCodeAt(id.length-1)%2;
    const centre = w/2;
    if (!container.clipped && collection!=='away' && collection!=='big') {
      if (world===2 && !cafe) {
        block(centre,d+.09,w,.08,.31,.1,'#8abfc6');
        block(centre,d+.22,1.4,.21,.19,.14,ink);
        block(centre,d+.24,1.28,.17,.31,.05,'#d2edef');
      } else if (world===3) {
        for (const x of [.12,w-.12]) {
          block(x,d+.09,.34,.1,0,.41,ink);
          block(x,d+.15,.1,.04,.2,.09,brass);
        }
      } else {
        block(centre,d+.09,w,.07,.35,.06,cafe?'#bd5c46':'#406650');
        block(centre,d+.15,.56,.12,.09,.32,wood);
        block(centre,d+.22,.42,.06,.15,.2,brass);
      }
    }
    if (!compact && collection!=='big' && id!=='learn-12') {
      const x = alternate ? .75 : w-.75;
      const z = cafe || collection==='away' ? -1.48 : -1.82;
      if (collection==='away') {
        // A folded striped blanket or varnished station bench.
        const bench = id==='away-05' || id==='away-01';
        for(let i=0;i<4;i++) block(x,z+i*.25,3,.235,0,.18,bench?wood:i%2?mint:cream);
        for(const end of [-1,1]) block(x+end*1.23,z+.375,.09,1,.18,.022,bench?brass:ink);
      } else if (cafe || world===1) {
        // A little wooden pastry board and three scored golden loaves.
        block(x,z,2.44,1.12,0,.09,wood);
        block(x,z,2.31,1,.09,.03,cream);
        for(const offset of [-.72,0,.72]) {
          block(x+offset,z,.58,.81,.12,.09,'#ab653c');
          block(x+offset,z,.55,.78,.19,.14,'#de995b');
          for(const line of [-.17,.12]) block(x+offset,z+line,.34,.055,.33,.015,'#ffd893');
        }
      } else if (world===2) {
        block(x,z,2.53,.89,0,.14,ink);
        for(const [i,color] of [mint,'#bf735b',brass].entries()) {
          const jar=x+(i-1)*.78;
          block(jar,z,.58,.6,.14,.47,color);
          block(jar,z,.64,.64,.61,.09,cream);
          block(jar,z+.31,.36,.035,.25,.21,cream);
        }
      }
    }
    detail.instanceMatrix.needsUpdate = true;
    if (detail.instanceColor) detail.instanceColor.needsUpdate = true;
    return detail;
  };
}
