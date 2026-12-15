import * as THREE from "./vendor/three.module.min.js";
import { mergeGeometries } from "./vendor/utils/BufferGeometryUtils.js";

// All vessels share the same clear floor and neck attachment volume.
// Changing the display glass therefore preserves pours, replay and sockets.
export const shapes = ["Apothecary", "Cloche", "Lantern case", "Moon dome",
  "Round bulb", "Lightbulb", "Fishbowl", "Hexagon case", "Hanging drop", "Side bottle","Glass tank","Tall bottle"];
export const floorFor = shape => shape <= 3 ? shape : shape === 7 ? 1 : 0;
export function dress(stage, shape) {
  if (stage.shape === shape) return;
  // Only reframe when changing shells. Undo and replay retain the camera.
  if (shape>=4 || stage.shape>=4) {
    stage.orbit.dist=shape===9 ? 10.9 : shape>=4 ? 9.1 : 7.4;
    stage.orbit.target.set(shape===9 ? .17 : 0,1.05,0);
    if (shape===9) stage.orbit.az=.06;
  }
  stage.shape=shape;
  stage.plainGlass ||= stage.jarFront.geometry;
  stage.vessels ||= new Map();
  for (const v of stage.vessels.values()) v.trim.visible=false;
  const glass = geo=>{ stage.jarBack.geometry=stage.jarFront.geometry=geo; };
  if (!shape) return glass(stage.plainGlass);
  if (!stage.vessels.has(shape)) {
    const casework=shape===2, moon=shape===3;
    const sides=shape===10?4:casework?8:shape===7?6:96;
    const pts=[[0,.001],[.964,.001],[1,.04]];
    const trim=new THREE.Group(), sections=[];
    const brass=casework?"#b86744":moon?"#544071":"#ae7339";
    function band(y,r,h,top=r,color=brass) {
      const mesh=new THREE.Mesh(new THREE.CylinderGeometry(top,r,h,sides,1,y<.1 || shape===7 || shape===6 || shape===4),
        new THREE.MeshStandardMaterial({color,roughness:.56,metalness:.23}));
      mesh.position.y=y;
      trim.add(mesh);
    }
    if(shape!==10)band(.032,casework?1.093:1.025,.064);
    if(shape===10){
      // Square glass surrounds the same circular planting bed.
      pts.splice(0,pts.length,[1.46,.016],[1.46,2.36],[1.43,2.36],[1.43,2.31]);
      for(const s of [-1,1]){
        for(const y of [.043,2.33]){
          sections.push(new THREE.BoxGeometry(2.1,.067,.044).translate(0,y,s*1.018));
          sections.push(new THREE.BoxGeometry(.044,.067,2.1).translate(s*1.018,y,0));
        }
        for(const q of [-1,1])sections.push(new THREE.BoxGeometry(.033,2.29,.033).translate(s*1.018,1.19,q*1.018));
      }
    }else if(shape===11){
      pts.push([1.015,.082],[1.015,2.05],[.98,2.21],[.75,2.41],[.5,2.52],[.5,2.91],[.54,2.94],[.54,3],[.47,3],[.47,2.91]);
      band(2.958,.556,.039,.556,"#477671");
    }else if(shape===7) {
      // Circumradius 1.16 keeps a full unit clear across the flats.
      pts.push([1.16,.08],[1.16,2.15],[.68,2.39]);
      band(.056,1.18,.09);
      band(2.15,1.175,.045);
      band(2.39,.70,.04);
      for(let i=0;i<6;i++){
        const a=i*Math.PI/3;
        sections.push(new THREE.CylinderGeometry(.012,.014,2.1,6).translate(1.16*Math.sin(a),1.1,1.16*Math.cos(a)));
      }
    } else if(shape===9) {
      // Roll the shell onto its side. Keep the construction plane level.
      pts.splice(0,pts.length,[0,-1.12],[1.02,-1.12],[1.09,-1.08],[1.12,-.97],
        [1.12,.77],[1.10,.91],[1.02,1.02],[.88,1.1],[.48,1.16],[.44,1.21],[.44,1.47],[.47,1.49]);
      const cork=new THREE.Mesh(new THREE.CylinderGeometry(.41,.43,.24,32),
        new THREE.MeshStandardMaterial({color:"#b06f46",roughness:.93}));
      cork.rotation.z=-Math.PI/2; cork.position.set(1.48,1.10,0); trim.add(cork);
    } else if(shape>=4) {
      const drop=shape===8, bowl=shape===6;
      const shoulder=bowl?1.94:drop?1.72:1.95;
      for(let i=1;i<=32;i++){
        const u=i/32;
        pts.push([1+(drop?.16:.221)*Math.sin(Math.PI*u)*(drop?1.34-u:1),.04+(shoulder-.04)*u]);
      }
      if (bowl) {
        pts.push([.96,2.04],[.96,2.11],[1,2.135]);
        band(2.13,1.01,.03,1.01,"#649393");
      } else if (drop) {
        pts.push([.87,1.99],[.68,2.22],[.38,2.41],[.12,2.55],[0,2.6]);
        band(2.55,.145,.073,.085);
        const hoop=new THREE.Mesh(new THREE.TorusGeometry(.105,.023,8,24),new THREE.MeshStandardMaterial({color:"#cb8a45"}));
        hoop.position.y=2.68;trim.add(hoop);
      } else {
        pts.push([.91,2.08],[.76,2.21],[.54,2.32],[.42,2.35],[.42,2.43]);
        if(shape===5){
          band(2.43,.44,.23,.36,"#73635a");
          for(let i=0;i<3;i++)band(2.35+.077*i,.468-.029*i,.032,.458-.029*i,"#f0b253");
          band(2.58,.25,.084,.15,"#493530");
        } else band(2.43,.45,.056,.46);
      }
    } else if(casework) {
      pts.push([1.084,.075],[1.084,2.084],[.67,2.34],[.62,2.38]);
      for(let i=0;i<8;i++){
        const a=i*Math.PI/4;
        sections.push(new THREE.CylinderGeometry(.013,.017,2.08,8).translate(1.078*Math.sin(a),1.04,1.078*Math.cos(a)));
      }
      band(2.069,1.103,.061);
      band(2.194,1.097,.203,.71,"#43817c");
      band(2.314,.735,.055);
      trim.rotation.y=.35;
      band(2.393,.133,.11,.086);
      const bulbs=[];
      for (let i=0;i<16;i++) {
        const a=i*Math.PI/8;
        bulbs.push(new THREE.SphereGeometry(.034,8,6).translate(.95*Math.sin(a),2.021,.95*Math.cos(a)));
      }
      trim.add(new THREE.Mesh(mergeGeometries(bulbs),new THREE.MeshBasicMaterial({color:"#ffc964"})));
    } else {
      const h=moon?1.46:1.73;
      for(let i=1;i<=16;i++){
        const u=i/16;
        pts.push([1+(moon?.111:.012)*Math.sin(u*Math.PI),.04+(h-.04)*u]);
      }
      for(let i=1;i<=20;i++){
        const a=i*Math.PI/40;
        pts.push([Math.cos(a),h+(2.344-h)*Math.sin(a)]);
      }
      band(2.357,.11,.074,.076);
      const orb=new THREE.Mesh(new THREE.SphereGeometry(.093,20,12),new THREE.MeshStandardMaterial({color:moon?"#97e6d5":"#ffbd62"}));
      orb.position.y=2.45;
      trim.add(orb);
      if (moon) {
        const crescent=new THREE.Mesh(new THREE.TorusGeometry(.171,.024,10,32,Math.PI*1.44),
          new THREE.MeshStandardMaterial({color:"#fcd488",emissive:"#986441"}));
        crescent.rotation.z=.94; crescent.position.y=2.566;
        trim.add(crescent);
      }
    }
    if (sections.length) trim.add(new THREE.Mesh(mergeGeometries(sections),
      new THREE.MeshStandardMaterial({color:brass,roughness:.57})));
    const geo=new THREE.LatheGeometry(pts.map(p=>new THREE.Vector2(...p)),sides);
    if(shape===10)geo.rotateY(Math.PI/4);
    if(casework) geo.rotateY(.35);
    if(shape===9) geo.rotateZ(-Math.PI/2).translate(0,1.10,0);
    stage.scene.add(trim);
    stage.vessels.set(shape,{geo,trim});
  }
  const v=stage.vessels.get(shape);
  glass(v.geo); v.trim.visible=true;
}
