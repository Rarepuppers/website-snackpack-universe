import { BAKERY_HILLS, PROP_DIMS } from '../data/bakery-hills.js';
import { makeHunt, cardFor } from '../crowd.js';
import { createView, FX } from '../render3d.js';
import { loadGeometryBank } from '../glb.js';

const get = id => document.getElementById(id);
const draft=structuredClone(BAKERY_HILLS);
const bank=await loadGeometryBank();
get('prop').replaceChildren(...Object.keys(PROP_DIMS).map(id=>new Option(id,id)));
const added=[];
let renderer, preview;
function render() {
  renderer?.dispose();
  try {
    const place=structuredClone(draft);
    const id=Number(get('hunt').value), seed=Number(get('seed').value);
    preview=makeHunt(place,id,seed,place.districts[id-1].count,added.length===0);
    renderer=createView(get('scene'),place,bank);
    renderer.bounds(preview.bounds);
    renderer.setCrowd(preview.figures);
    renderer.view.scale=renderer.minScale();
    renderer.clampView();
    renderer.render();
    get('status').value=`${preview.count} figures · ${draft.props.length} solid props · ${renderer.stats().triangles.toLocaleString()} triangles`;
    get('targets').replaceChildren(...[...preview.targets,preview.golden].map(id=>{
      const f=preview.figures[id];
      const row=document.createElement('tr');
      for(const content of [cardFor(f).name,`${f.x}, ${f.z}`,Math.round(preview.seen[id]*100)+'%',preview.scores[id].toFixed(2)]) {
        row.insertCell().textContent=content;
      }
      row.onclick=()=>{
        renderer.fx(id,FX.found);
        renderer.time(.35);
        renderer.render();
      };
      return row;
    }));
  } catch (error) {
    preview=null;
    get('targets').replaceChildren();
    get('status').value=error.message;
  }
}
get('preview').onclick=render;
get('hunt').onchange=render;
get('place').onclick=()=>{
  get('place').ariaPressed=String(get('place').ariaPressed!=='true');
};
get('scene').onclick=event=>{
  if (get('place').ariaPressed!=='true'||!renderer) return;
  const {x,z}=renderer.toWorld(event.offsetX,event.offsetY);
  const scale=Number(get('scale').value);
  if (!Number.isFinite(scale)||scale<.2||scale>3) return;
  const prop=[get('prop').value,+x.toFixed(3),+z.toFixed(3),Number(get('angle').value),scale];
  draft.props.push(prop);
  added.push(prop);
  render();
};
get('undo').onclick=()=>{
  if(!added.length) return;
  draft.props.pop();
  added.pop();
  render();
};
get('export').onclick=()=>{
  if(!preview)return;
  const result={place:draft,hunt:{id:preview.huntId,seed:preview.seed,rerolls:preview.rerolls,
    targets:[...preview.targets,preview.golden].map(id=>preview.figures[id])}};
  const url=URL.createObjectURL(new Blob([JSON.stringify(result,null,2)],{type:'application/json'}));
  const link=document.createElement('a');
  link.href=url;
  link.download='bakery-hills-draft.json';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(url),500);
};
window.addEventListener('resize',()=>{
  renderer?.resize();
  renderer?.render();
});
render();
