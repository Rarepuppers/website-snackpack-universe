import { createView } from '../render3d.js';
import { loadGeometryBank } from '../glb.js';

const bank=await loadGeometryBank();
const canvas=document.getElementById('scene');
const select=document.getElementById('mesh');
select.replaceChildren(...[...bank.keys()].sort().map(id=>new Option(id,id)));
const bounds={x0:-5,x1:5,z0:-4,z1:4};
let view;
function present() {
  view?.dispose();
  const key=select.value, model=bank.get(key);
  const scene={bounds,props:[],gags:[],paths:[]};
  view=createView(canvas,scene,bank);
  view.setGalleryMesh(key);
  view.view.scale = key.startsWith('prop/')?85:200;
  view.render();
  document.getElementById('stats').value=`${key} · ${model.index.count/3} triangles`;
}
select.onchange=present;
window.addEventListener('resize',()=>{view.resize();present();});
present();
