import * as T from "./vendor/three.module.min.js";
import {friends} from "./friends-mesh.js";
const cache=new Map();
const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.78});
export function companion(name){
  if(!friends[name])return;
  const group=new T.Group();
  group.userData.wings=[];
  for(const [part,x,y,z] of [["body",0,0,0],["head",0,119,21],["left",-66,100,0],["right",66,100,0]]){
    const key=name+part;
    if(!cache.has(key)){
      const points=[],indices=[],colors=[];
      for(const [joint,color,vertices,faces] of friends[name]){
        if(joint!==part)continue;
        const base=points.length/3,c=new T.Color("#"+color);
        for(const i of faces)indices.push(base+i);
        for(let i=0;i<vertices.length;i+=3){
          points.push((vertices[i]-x)/1000,(vertices[i+1]-y)/1000,(vertices[i+2]-z)/1000);
          colors.push(c.r,c.g,c.b);
        }
      }
      const geo=new T.BufferGeometry();
      geo.setIndex(indices);
      geo.setAttribute("position",new T.Float32BufferAttribute(points,3));
      geo.setAttribute("color",new T.Float32BufferAttribute(colors,3));
      geo.computeVertexNormals();
      cache.set(key,geo);
    }
    const mesh=new T.Mesh(cache.get(key),material);
    mesh.position.set(x/1000,y/1000,z/1000);
    group.add(mesh);
    if(part==="head")group.userData.head=mesh;
    if(part==="left"||part==="right")group.userData.wings.push(mesh);
  }
  return group;
}
