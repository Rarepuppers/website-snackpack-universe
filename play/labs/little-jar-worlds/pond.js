import * as THREE from "./vendor/three.module.min.js";
import { R, FLOOR } from "./ground.js";

// Basin level is absolute. Flood only connected low cells. A single gesture
// fills one basin; a second tap can raise it past a saddle into another.
export class Pond {
  constructor(ground) {
    this.ground = ground;
    this.n = Math.sqrt(ground.H.length);
    this.dx = 2 * R / this.n;
    this.level = new Float32Array(ground.H.length);
    this.cells = [];
    const geo = new THREE.PlaneGeometry(this.dx * 1.01, this.dx * 1.01).rotateX(-Math.PI/2);
    const mat = new THREE.MeshStandardMaterial({
      color: "#40b5c2", roughness: .15, transparent: true, opacity: .76,
      emissive: "#093f51", depthWrite: false,
    });
    const radius=R;
    mat.customProgramCacheKey=()=>"shore"+radius;
    const depths=new THREE.InstancedBufferAttribute(new Float32Array(this.level.length),1);
    geo.setAttribute("depthCue",depths);
    // Clip the outer cells to the glass and catch a soft rim highlight.
    mat.onBeforeCompile = shader => {
      shader.vertexShader = "attribute float depthCue; varying float waterDepth; varying vec2 surfaceXZ;\n" + shader.vertexShader.replace(
        "#include <begin_vertex>", "#include <begin_vertex>\nwaterDepth=depthCue; surfaceXZ = (instanceMatrix * vec4(position,1.)).xz;");
      shader.fragmentShader = "varying float waterDepth; varying vec2 surfaceXZ;\n" + shader.fragmentShader.replace(
        "#include <color_fragment>", `#include <color_fragment>
        float shallows=1.-smoothstep(.003,.067,waterDepth);
        diffuseColor.rgb=mix(diffuseColor.rgb*vec3(.64,.79,.94),mix(diffuseColor.rgb,vec3(.77,.86,.68),.27),shallows);
        diffuseColor.rgb+=vec3(.34,.32,.21)*(1.-smoothstep(.001,.012,waterDepth));
        float brokenGlint=.5+.5*sin(surfaceXZ.x*87.+sin(surfaceXZ.y*59.)*2.);
        diffuseColor.rgb+=vec3(.18,.28,.24)*brokenGlint*(1.-smoothstep(.005,.022,waterDepth));
        float shore = length(surfaceXZ);
        if (shore > ${radius}) discard;
        diffuseColor.rgb += vec3(.12,.27,.22)*smoothstep(.88,.94,shore*.94/${radius});`);
    };
    this.mesh = new THREE.InstancedMesh(geo, mat, this.level.length);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    this.rings = Array.from({length: 4}, () => {
      const ring = new THREE.Mesh(new THREE.RingGeometry(.93, 1, 40),
        new THREE.MeshBasicMaterial({color: "#d1ffff", transparent: true, depthWrite: false}));
      ring.rotation.x = -Math.PI/2;
      ring.renderOrder = 2;
      ring.visible = false;
      ground.group.add(ring);
      return ring;
    });
    ground.group.add(this.mesh);
    this.timer = 0;
  }
  tint(i){
    if(this.tintIndex===i)return;
    this.tintIndex=i;
    const m=this.mesh.material;
    m.color.set(["#40b5c2","#809443","#ce7028"][i]);
    m.emissive.set(["#093f51","#20350c","#652600"][i]);
  }
  clear() {
    this.labels=null; this.level.fill(0);
    this.cells = [];
    this.mesh.count = 0;
    for (const ring of this.rings) ring.visible = false;
  }
  at(x,z) { return this.level[this.ground.cell(x,z)] || 0; }
  bank(x,z) {
    return !this.at(x,z) && this.cells.some(p => (p.x-x)**2 + (p.z-z)**2 <= .22**2);
  }
  // A small pair of abutments. Even at maximum flood only the crossing
  // needs lowering. The enclosing edit is a single undoable event.
  crossing(x,z) {
    const g=this.ground;
    for(const side of [-1,1])for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++){
      const c=g.cell(x+side*.255+i*this.dx,z+j*this.dx);
      const h=Math.min(1.05,this.at(x,z)-FLOOR+.046)-g.H[c];
      if(h>0)g.add(c,"soil",h);
      this.level[c]=0;
    }
    g.dirty=true;
    this.refresh();
  }
  basin(x,z) {
    if(!this.at(x,z))return 0;
    if(!this.labels){
      const labels=this.labels=new Uint16Array(this.level.length), n=this.n;
      for(let i=0;i<labels.length;i++){
        if(!this.level[i]||labels[i])continue;
        const todo=[i];
        while(todo.length){
          const k=todo.pop();
          if(!this.level[k]||labels[k])continue;
          labels[k]=i+1;
          if(k%n)todo.push(k-1);
          if(k%n<n-1)todo.push(k+1);
          todo.push(k-n,k+n);
        }
      }
    }
    return this.labels[this.ground.cell(x,z)];
  }
  // Two characters per sampled column, including independent pond levels.
  miniature(){
    let cells="";
    for(let j=0;j<32;j++)for(let i=0;i<32;i++){
      const c=this.ground.cell((i-15.5)*R/16,(j-15.5)*R/16);
      cells+=this.level[c]?"w":({gravel:"g",charcoal:"h",duff:"d",volcanic:"v",peat:"e",compost:"t",mud:"u",clay:"c",soil:"s",sand:"a",pebbles:"p",moss:"m"}[this.ground.top(c)]||"b");
      cells+=String.fromCharCode(64+Math.round((this.level[c]||FLOOR+this.ground.H[c])*48));
    }
    return cells;
  }
  fill(x,z,drain) {
    const g = this.ground, start = g.cell(x,z), old = this.level[start];
    if (drain && !old) return;
    const level = drain ? 0 : Math.min(1.16, Math.max(old, FLOOR + g.H[start]) + .035);
    const stack = [start], seen = new Uint8Array(this.level.length);
    while (stack.length) {
      const c = stack.pop();
      if (seen[c] || !g.inside[c]) continue;
      seen[c] = 1;
      if (drain ? this.level[c] !== old : FLOOR + g.H[c] >= level || this.level[c] > level) continue;
      this.level[c] = level;
      const i = c % this.n;
      if (i) stack.push(c-1);
      if (i < this.n-1) stack.push(c+1);
      stack.push(c-this.n, c+this.n);
    }
    this.refresh();
  }
  refresh() {
    this.labels=null;
    const m = new THREE.Matrix4(), cells = [];
    for (let c = 0; c < this.level.length; c++) {
      const y = this.level[c];
      if (!y) continue;
      if (y <= FLOOR + this.ground.H[c]) { this.level[c] = 0; continue; }
      const x = (c % this.n + .5) * this.dx - R;
      const z = (Math.floor(c / this.n) + .5) * this.dx - R;
      this.mesh.geometry.attributes.depthCue.setX(cells.length,y-FLOOR-this.ground.H[c]);
      this.mesh.setMatrixAt(cells.length, m.makeTranslation(x,y,z));
      cells.push({x,y,z});
    }
    this.mesh.geometry.attributes.depthCue.needsUpdate=true;
    this.mesh.count = cells.length;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.cells = cells;
  }
  ripple(x,z) {
    const ring = this.rings.find(r => !r.visible);
    const y = this.at(x,z);
    if (!ring || !y) return;
    ring.position.set(x,y+.005,z);
    ring.scale.setScalar(.01);
    ring.visible = true;
  }
  animate(dt,rain) {
    if (rain && this.cells.length && (this.timer -= dt) <= 0) {
      this.timer = .32;
      const p = this.cells[Math.floor(Math.random()*this.cells.length)];
      this.ripple(p.x,p.z);
    }
    for (const ring of this.rings) if (ring.visible) {
      const r = ring.scale.x + dt*.18;
      ring.scale.setScalar(r);
      ring.material.opacity = Math.max(0, .8 - r*5);
      ring.visible = r < .16 && !!this.at(ring.position.x,ring.position.z);
    }
  }
}
