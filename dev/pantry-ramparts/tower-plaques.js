import * as T from './vendor/three.module.min.js';
import { distance } from './paths.js';
import { towerDisplay, towerMarkers } from './tower-display.js';

const cellWidth=128,cellHeight=64,columns=4,rows=Object.keys(towerMarkers).length;
const width=.70,height=.37,tilt=-.70;
const tiers=[1,2,3,4];

function makeAtlas() {
  const canvas=document.createElement('canvas');
  canvas.width=cellWidth*columns;
  canvas.height=cellHeight*rows;
  const ctx=canvas.getContext('2d');
  const indices=new Map();
  for (const [row,[key,{glyph,face}]] of Object.entries(towerMarkers).entries()) {
    indices.set(key,row);
    for (const tier of tiers) {
      const x=(tier-1)*cellWidth,y=row*cellHeight;
      ctx.fillStyle=key==='frost'?'#b7c9c9':'#ac774d';
      ctx.fillRect(x,y,cellWidth,cellHeight);
      ctx.fillStyle='#513721';
      ctx.fillRect(x+3,y+3,cellWidth-6,cellHeight-6);
      ctx.fillStyle=face;
      ctx.fillRect(x+7,y+7,cellWidth-14,cellHeight-14);
      ctx.fillStyle='#fff0ca';
      ctx.textAlign='center';
      ctx.textBaseline='middle';
      ctx.font='bold 39px system-ui,sans-serif';
      ctx.fillText(glyph,x+43,y+33);
      ctx.font='bold 32px system-ui,sans-serif';
      ctx.fillText(String(tier),x+92,y+34);
    }
  }
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;
  texture.generateMipmaps=false;
  texture.minFilter=T.LinearFilter;
  return {texture,indices};
}

function anchorsFor(game) {
  const ground=Object.values(game.paths).filter(path=>!path.flying);
  const offsets=[[-.32,.29],[.32,.29],[0,.43]];
  const anchors=new Map();
  for (const plot of game.battle.plots) {
    for (const [dx,dz] of offsets) {
      const point={x:plot.x+dx,z:plot.z+dz};
      const corners=[{...point,x:point.x-width/2},{...point,x:point.x+width/2}];
      if (corners.some(corner=>ground.some(path=>path.nearest(corner).gap<.23))) continue;
      if (game.battle.plots.some(other=>other!==plot && distance(point,other)<.55)) continue;
      if ([...anchors.values()].some(anchor=>distance(point,anchor)<.64)) continue;
      anchors.set(plot.id,point);
      break;
    }
  }
  return anchors;
}

export function createTowerPlaques(scene,game) {
  const anchors=anchorsFor(game);
  const {texture,indices}=makeAtlas();
  const bodyGeometry=new T.BoxGeometry(width,height,.075);
  const bodyMaterial=new T.MeshStandardMaterial({color:0x92633f,roughness:.88});
  const frames=new T.InstancedMesh(bodyGeometry,bodyMaterial,anchors.size);
  frames.count=0;
  frames.frustumCulled=false;
  const faceMaterial=new T.MeshBasicMaterial({map:texture,toneMapped:false});
  const faces=new T.Mesh(new T.BufferGeometry(),faceMaterial);
  faces.frustumCulled=false;
  const group=new T.Group();
  group.add(frames,faces);
  scene.add(group);
  const pose=new T.Object3D(),vertex=new T.Vector3();
  const corners=[[-1,-1],[1,-1],[1,1],[-1,1]];
  let signature='';

  function draw(towers,visible) {
    group.visible=visible;
    if (!visible) return;
    const next=towers.map(({plotId,tower,tier,branch})=>`${plotId}:${tower}:${tier}:${branch}`).join('|');
    if (next===signature) return;
    signature=next;
    const positions=[],uvs=[],triangles=[];
    frames.count=0;
    for (const tower of towers) {
      const anchor=anchors.get(tower.plotId);
      if (!anchor) continue;
      const {key}=towerDisplay(tower);
      const row=indices.get(key);
      const tier=Math.max(1,Math.min(4,tower.tier));
      pose.position.set(anchor.x,.26,anchor.z);
      pose.rotation.x=tilt;
      pose.updateMatrix();
      frames.setMatrixAt(frames.count,pose.matrix);
      for (const [x,y] of corners) {
        vertex.set(x*width/2,y*height/2,.04).applyMatrix4(pose.matrix);
        positions.push(vertex.x,vertex.y,vertex.z);
        uvs.push((tier-1+(x+1)/2)/columns,1-(row+(1-y)/2)/rows);
      }
      const start=frames.count++*4;
      triangles.push(start,start+1,start+2,start,start+2,start+3);
    }
    frames.instanceMatrix.needsUpdate=true;
    faces.geometry.dispose();
    faces.geometry=new T.BufferGeometry();
    faces.geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    faces.geometry.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
    faces.geometry.setIndex(triangles);
  }

  function dispose() {
    faces.geometry.dispose();
    frames.dispose();
    bodyGeometry.dispose();
    bodyMaterial.dispose();
    faceMaterial.dispose();
    texture.dispose();
  }

  return {anchors,draw,dispose};
}
