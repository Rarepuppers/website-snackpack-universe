import * as THREE from './vendor/three.module.min.js';

export function recolourBento(model, palette, kit = 'bento') {
  const remap = palette.vertexColors.remap;
  const choices = palette.vertexColors.containerSwatches[kit].map((id) => {
    const source = new THREE.Color(id);
    return { source, target:new THREE.Color(remap[id]), norm:source.r**2+source.g**2+source.b**2 };
  });
  model.traverse((mesh) => {
    if (!mesh.isMesh) return;
    mesh.geometry = mesh.geometry.clone();
    const colors = mesh.geometry.getAttribute('color');
    const result = new Float32Array(colors.count*colors.itemSize);
    for (let i=0; i<colors.count; i++) {
      const rgb = [colors.getX(i),colors.getY(i),colors.getZ(i)];
      let best, distance=Infinity, shade=1;
      for (const {source,target,norm} of choices) {
        const level = Math.max(.385,Math.min(1.006,(rgb[0]*source.r+rgb[1]*source.g+rgb[2]*source.b)/norm));
        const error=(rgb[0]-source.r*level)**2+(rgb[1]-source.g*level)**2+(rgb[2]-source.b*level)**2;
        if (error < distance) { best=target; distance=error; shade=level; }
      }
      const n=i*colors.itemSize;
      result.set(distance < .012 ? [best.r*shade,best.g*shade,best.b*shade] : rgb,n);
      if (colors.itemSize===4) result[n+3]=colors.getW(i);
    }
    mesh.geometry.setAttribute('color',new THREE.BufferAttribute(result,colors.itemSize));
  });
}
