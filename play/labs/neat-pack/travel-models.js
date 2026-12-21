import * as THREE from './vendor/three.module.min.js';

// Local mesh masters, built once per prop. The same object is cloned for the
// tray portrait, the held preview and the final placement.
export function travelModel(id) {
  const model = new THREE.Group();
  const navy='#254456', cream='#fff2cd', gold='#f0ad47', leather='#965136',
    coral='#d96349', sea='#319a94', ink='#162c40';
  function add(geometry,color,x,y,z) {
    const mesh = new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({color,roughness:.68}));
    mesh.position.set(x,y,z);
    model.add(mesh);
    return mesh;
  }
  function slab(x,z,w,d,y,h,color,r=.08) {
    const a=w/2-r,b=d/2-r;
    const outline = new THREE.Shape();
    outline.moveTo(-a,-b-r);
    outline.lineTo(a,-b-r);
    outline.quadraticCurveTo(a+r,-b-r,a+r,-b);
    outline.lineTo(a+r,b);
    outline.quadraticCurveTo(a+r,b+r,a,b+r);
    outline.lineTo(-a,b+r);
    outline.quadraticCurveTo(-a-r,b+r,-a-r,b);
    outline.lineTo(-a-r,-b);
    outline.quadraticCurveTo(-a-r,-b-r,-a,-b-r);
    const bevel=Math.min(.025,h*.24,r*.4);
    const geo=new THREE.ExtrudeGeometry(outline,{depth:h-2*bevel,bevelSize:bevel,
      bevelThickness:bevel,bevelSegments:2,curveSegments:4});
    geo.rotateX(-Math.PI/2);
    return add(geo,color,x,y+bevel,z);
  }
  function button(x,z,y,r,h,color) {
    return add(new THREE.CylinderGeometry(r,r,h,24),color,x,y+h/2,z);
  }
  function cushion(x,z,y,w,d,h,color) {
    add(new THREE.SphereGeometry(1,20,12),color,x,y,z).scale.set(w/2,h/2,d/2);
  }
  switch(id) {
    case 'cup':
      button(.45,.5,0,.39,.075,cream);
      add(new THREE.CylinderGeometry(.33,.26,.48,32),sea,.45,.315,.5);
      button(.45,.5,.095,.275,.036,gold);
      button(.45,.5,.51,.336,.026,gold);
      button(.45,.5,.555,.34,.055,cream);
      button(.45,.5,.61,.29,.012,leather);
      button(.45,.5,.622,.258,.006,'#c57c42');
      for(const sign of [-1,1]) {
        const foam=add(new THREE.SphereGeometry(1,14,8),cream,.45+sign*.06,.629,.5);
        foam.scale.set(.084,.009,.163);
        foam.rotation.y=sign*.54;
      }
      add(new THREE.TorusGeometry(.135,.045,8,18),sea,.795,.34,.5);
      break;
    case 'tart':
      add(new THREE.CylinderGeometry(.43,.37,.27,36),'#bf6226',.5,.135,.5);
      for(let j=0;j<18;j++) {
        const angle=Math.PI*j/9;
        add(new THREE.CylinderGeometry(.074,.044,.25,8),gold,
          .5+.4*Math.cos(angle),.15,.5+.4*Math.sin(angle));
      }
      button(.5,.5,.27,.39,.07,cream);
      for(let i=0;i<7;i++) cushion(.5+.24*Math.cos(i*2*Math.PI/7),.5+.24*Math.sin(i*2*Math.PI/7),.37,.21,.21,.17,coral);
      cushion(.5,.5,.4,.28,.28,.23,'#763557');
      cushion(.59,.4,.49,.23,.12,.05,'#648d38');
      cushion(.42,.38,.48,.12,.19,.05,'#95b946');
      for(let i=0;i<7;i++) cushion(.48+.24*Math.cos(i*2*Math.PI/7),.47+.24*Math.sin(i*2*Math.PI/7),.448,.056,.042,.025,'#ffd8ac');
      break;
    case 'server':
      slab(.5,.73,.56,1.28,0,.25,leather,.2);
      button(.5,.35,.25,.095,.02,gold);
      slab(.5,1.12,.32,.65,.08,.1,gold);
      slab(1,1.5,1.85,.87,0,.16,'#91b6bf',.17);
      for (const x of [.72,1,1.28]) slab(x,1.5,.08,.54,.16,.015,cream,.03);
      break;
    case 'pillow':
      slab(1.5,1.5,2.74,.85,0,.67,sea,.36);
      for (const x of [.5,2.5]) {
        slab(x,.89,.83,1.58,0,.68,sea,.39);
        cushion(x,.95,.5,.87,1.69,.68,sea);
        slab(x,.33,.66,.10,.69,.07,cream,.04);
      }
      cushion(1.5,1.5,.48,2.68,.9,.73,sea);
      break;
    case 'camera':
      slab(.5,.5,.86,.72,0,.52,ink);
      slab(.5,.5,.88,.69,.48,.10,'#99b9bd');
      button(.52,.53,.58,.29,.10,navy);
      button(.52,.53,.68,.225,.06,cream);
      button(.52,.53,.74,.18,.05,ink);
      button(.46,.46,.79,.055,.02,'#89e2df');
      button(.20,.26,.58,.062,.05,coral);
      break;
    case 'wallet':
      slab(1,.5,1.85,.85,0,.36,leather);
      slab(.96,.48,1.73,.75,.35,.08,'#c77540');
      slab(1.59,.5,.56,.26,.43,.06,leather);
      button(1.44,.5,.49,.066,.05,gold);
      break;
    case 'scarf':
      slab(1.5,.5,2.84,.8,0,.43,coral,.2);
      for(const x of [.4,.61,2.39,2.6]) slab(x,.5,.11,.79,.42,.04,cream,.04);
      for(const x of [.08,2.92]) for(let z=.2;z<.9;z+=.12) slab(x,z,.10,.06,.16,.1,gold,.02);
      break;
    case 'shoes':
      for(const [x,z] of [[2,.5],[1,1.5]]) {
        slab(x,z,1.83,.84,0,.2,cream,.37);
        slab(x,z,1.74,.77,.18,.43,coral,.34);
        cushion(x-.46,z,.6,.62,.56,.14,navy);
        for(const off of [-.06,.12,.30]) slab(x+off,z,.07,.53,.6,.05,cream,.03);
      }
      break;
    case 'towel':
      for(let i=0;i<3;i++) slab(1,1,1.85,1.82,.3*i,.28,[sea,cream,'#7acdc0'][i],.16);
      for(const z of [.37,.53]) slab(1,z,1.74,.08,.87,.035,cream,.03);
      break;
    case 'tag':
      slab(.5,.5,.73,.88,0,.16,gold,.13);
      slab(.5,.58,.57,.47,.16,.04,cream);
      button(.5,.21,.16,.09,.04,leather);
      for(const z of [.53,.65]) slab(.5,z,.36,.036,.2,.025,navy,.016);
      break;
    case 'flask':
      button(.5,.5,0,.41,1.56,sea);
      button(.5,.5,1.5,.42,.12,cream);
      button(.5,.5,1.62,.34,.3,navy);
      button(.5,.5,1.92,.23,.04,gold);
      break;
    case 'case':
      slab(1,.5,1.86,.85,0,.97,navy,.16);
      slab(.5,.5,.86,.84,.93,.89,navy,.15);
      slab(.5,.5,.84,.12,1.82,.06,gold,.05);
      slab(1.5,.5,.66,.12,.97,.045,leather,.04);
      break;
    case 'book':
      slab(1,.5,1.87,.88,0,.48,coral);
      slab(1.04,.5,1.77,.89,.08,.31,cream);
      slab(1,.5,.84,.4,.48,.03,gold);
      break;
    case 'headphones':
      slab(1.5,.5,2.57,.41,.1,.28,navy,.18);
      slab(.5,1,.41,1.26,.1,.28,navy);
      for(const [x,z] of [[.5,1.5],[2.5,.5]]) {
        button(x,z,.02,.43,.54,ink);
        button(x,z,.56,.37,.14,gold);
        button(x,z,.7,.21,.05,cream);
      }
      break;
    case 'pouch':
      slab(1,.5,1.85,.82,0,.73,'#97649b',.23);
      slab(1,.5,1.65,.07,.73,.04,cream,.03);
      slab(1.61,.57,.15,.29,.77,.04,gold,.06);
      break;
    default: throw new Error('Missing travel model '+id);
  }
  // Bake the static assembly once so the details cost one draw per item.
  if(['cup','tart','server'].includes(id)) {
    const positions=[],normals=[],colors=[];
    for(const mesh of model.children) {
      mesh.updateMatrix();
      const geo=mesh.geometry.index?mesh.geometry.toNonIndexed():mesh.geometry;
      geo.applyMatrix4(mesh.matrix);
      positions.push(...geo.attributes.position.array);
      normals.push(...geo.attributes.normal.array);
      const {r,g,b}=mesh.material.color;
      for(let i=0;i<geo.attributes.position.count;i++) colors.push(r,g,b);
    }
    const result=new THREE.BufferGeometry();
    for(const [key,array] of Object.entries({position:positions,normal:normals,color:colors}))
      result.setAttribute(key,new THREE.Float32BufferAttribute(array,3));
    model.clear();
    model.add(new THREE.Mesh(result,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.68})));
  }
  return model;
}
