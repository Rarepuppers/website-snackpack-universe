import * as T from "./vendor/three.module.min.js";
import {mergeGeometries} from "./vendor/utils/BufferGeometryUtils.js";

// One mesh per working tool. Keep the labelled controls for close-up views.
export function workbench(scene) {
  const items=[], parts=[], cream="#fff0c9", brass="#d99635", ink="#342e40", pine="#28756b", red="#c35242";
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.64});
  function part(g,c,x,y,z,rx=0,rz=0){
    const color=new T.Color(c),rgb=new Float32Array(3*g.attributes.position.count);
    for(let i=0;i<rgb.length;i+=3)color.toArray(rgb,i);
    g.setAttribute("color",new T.BufferAttribute(rgb,3));
    parts.push(g.rotateX(rx).rotateZ(rz).translate(x,y,z));
  }
  const box=(x,y,z,w,h,d,c,a=0)=>part(new T.BoxGeometry(w,h,d),c,x,y,z,0,a);
  const disk=(x,y,z,r,h,c,a=0)=>part(new T.CylinderGeometry(r,r,h,24),c,x,y,z,a);
  function finish(id,x,z,angle){
    const object=new T.Mesh(mergeGeometries(parts),mat);
    object.position.set(x,.006,z);object.rotation.y=angle;
    object.userData.tool=id;
    scene.add(object);items.push(object);parts.length=0;
  }
  box(0,.145,0,.49,.29,.19,pine);
  box(0,.312,0,.21,.059,.16,ink);
  disk(-.161,.309,0,.037,.052,red);
  disk(0,.148,.117,.132,.069,brass,Math.PI/2);
  disk(0,.148,.162,.103,.045,ink,Math.PI/2);
  disk(-.035,.189,.186,.018,.008,cream,Math.PI/2);
  finish("photo",1.42,-.66,-.52);
  box(0,.063,0,.49,.094,.61,cream);
  for(const y of [.018,.122])box(0,y,0,.52,.023,.64,red);
  box(-.23,.068,0,.075,.12,.64,pine);
  box(.135,.14,0,.038,.012,.65,brass);
  disk(-.034,.138,0,.081,.013,cream);
  finish("journal",-1.41,.06,.53);
  disk(0,.163,0,.133,.302,"#7fb7ab");
  disk(0,.318,0,.104,.052,brass);
  disk(0,.382,0,.041,.101,pine);
  part(new T.TorusGeometry(.091,.014,8,20),brass,-.117,.368,0);
  box(.09,.413,0,.22,.06,.077,brass);
  disk(.172,.415,0,.029,.113,ink);
  finish("mist",1.32,.52,-.63);
  box(0,.075,0,.53,.15,.4,"#9d523a");
  disk(-.053,.166,0,.167,.032,ink);
  disk(-.053,.186,0,.055,.014,red);
  disk(.183,.186,-.11,.03,.07,brass);
  box(.166,.223,.001,.021,.022,.248,cream);
  finish("relax",-1.28,-.97,1);
  box(0,.144,0,.414,.282,.255,red);
  box(0,.295,0,.458,.042,.281,brass);
  box(0,.216,.13,.27,.041,.016,ink);
  box(0,.114,.145,.255,.129,.025,cream);
  disk(0,.126,.162,.032,.014,red,Math.PI/2);
  finish("order",-.94,1.18,1.14);
  return items;
}
