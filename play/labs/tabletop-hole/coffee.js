// The final orbit becomes a swirl of cream on Mabel's breakfast table.
import * as T from "./vendor/three.module.min.js";

export function coffeeReturn(renderer) {
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(36,1,.025,80);
  const porcelain=0x117e80, gold=0xffbc53, milk=0xffefd4;
  const materials=new Map(), geometries=new Set();
  function mesh(geo,color,x,y,z,parent=scene) {
    geometries.add(geo);
    if(!materials.has(color)) materials.set(color,new T.MeshStandardMaterial({
      color,roughness:color===porcelain ? .24:.55,metalness:color===gold ? .33:0}));
    const m=new T.Mesh(geo,materials.get(color));
    m.position.set(x,y,z); parent.add(m); return m;
  }
  const disc=(r,h,c,x,y,z)=>mesh(new T.CylinderGeometry(r,r,h,80),c,x,y,z);
  function hoop(r,w,c,x,y,z) {
    const m=mesh(new T.TorusGeometry(r,w,10,96),c,x,y,z);
    m.rotation.x=Math.PI/2; return m;
  }
  const lamp=new T.DirectionalLight(0xffe6c4,2.4);
  lamp.position.set(-4,8,3);
  scene.add(lamp,new T.HemisphereLight(0xfff6ea,0xe49b72,1.9));
  scene.background=new T.Color(0x57253b);
  // Preserve the checked tablecloth from the opening.
  // Woven gingham on a single surface. A warm pool of light frames the cup.
  const cloth=document.createElement("canvas");
  cloth.width=1536;cloth.height=1024;
  const ctx=cloth.getContext("2d");
  ctx.translate(768,512);
  for(let x=-10;x<=10;x++)for(let y=-7;y<=7;y++){
    ctx.fillStyle=["#fbd9af","#e79072","#bf443a"][Math.abs(x%2)+Math.abs(y%2)];
    ctx.fillRect(x*80-40,y*80-40,80,80);
  }
  for(let n=-768;n<768;n+=4){
    ctx.fillStyle=n%12?"#ffeecd22":"#93362820";
    ctx.fillRect(n,-512,1,1024);ctx.fillRect(-768,n,1536,1);
  }
  const shade=ctx.createRadialGradient(0,0,195,0,0,620);
  shade.addColorStop(0,"#6f1a2500");shade.addColorStop(1,"#6f1a2588");
  ctx.fillStyle=shade;ctx.fillRect(-768,-512,1536,1024);
  function shadow(x,z,r) {
    const g=ctx.createRadialGradient(x,z,r*.58,x,z,r);
    g.addColorStop(0,"#5b251bcc");g.addColorStop(1,"#5b251b00");
    ctx.fillStyle=g;ctx.fillRect(x-r,z-r,2*r,2*r);
  }
  shadow(13,-5,268);
  const cookies=[[-2.73,.43],[-2.18,1.69],[2.35,-1.68]];
  for(const [x,z] of cookies)shadow(x*100+6,z*100-2,85);
  const weave=new T.CanvasTexture(cloth); weave.colorSpace=T.SRGBColorSpace;
  const linen=mesh(new T.PlaneGeometry(15.36,10.24),0xffffff,0,-.01,0);
  linen.material.map=weave;linen.rotation.x=-Math.PI/2;
  disc(2.24,.06,0xb66144,.08,.018,.08);
  disc(2.17,.12,porcelain,0,.11,0);
  disc(2.06,.045,milk,0,.18,0);
  hoop(1.93,.022,gold,0,.21,0);
  hoop(1.43,.025,0xe2b18b,0,.21,0);
  const pearl=new T.SphereGeometry(.045,8,6);
  for(let n=0;n<36;n++){
    const a=n*Math.PI/18;
    mesh(pearl,n%3?gold:porcelain,1.76*Math.cos(a),.212,1.76*Math.sin(a)).scale.set(n%3?.64:1.46,.42,1);
  }
  const profile=[[.02,.23],[.76,.23],[.83,.29],[.94,.48],[1.09,.86],[1.16,1.23],[1.16,1.34],[1.11,1.38],[1.06,1.34],[1.02,1.12],[.01,1.1]];
  mesh(new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(x,y)),96),porcelain,0,0,0);
  hoop(1.115,.044,gold,0,1.36,0);
  hoop(1.09,.026,gold,0,.9,0);
  const handle=hoop(.45,.103,porcelain,1.34,.91,0);
  handle.rotation.x=1.01;
  disc(1.07,.025,0x431e17,0,1.27,0);
  hoop(1.022,.038,0xc17739,0,1.286,0);
  const swirl=new T.Group(); scene.add(swirl);
  for(let arm=0;arm<3;arm++) {
    const points=[];
    for(let j=0;j<72;j++){
      const t=j/71,a=t*5+arm*2*Math.PI/3;
      points.push(new T.Vector3((.09+t*.84)*Math.cos(a),1.275,(.09+t*.84)*Math.sin(a)));
    }
    mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points),80,.045,8,false),arm===1?0xeaaa5f:milk,0,0,0,swirl);
  }
  const bead=new T.SphereGeometry(1,10,7);
  for(let i=0;i<54;i++){
    const a=i*2.4,r=.69+.29*Math.sin(i*4.21);
    mesh(bead,i%3?0xf9ca87:milk,r*Math.cos(a),1.293,r*Math.sin(a),swirl)
      .scale.setScalar(.011+.019*(i%5)/5);
  }
  // Cookies, chocolate chips and a teaspoon give the last pull-back its scale.
  for(const [x,z] of cookies){
    disc(.68,.13,0xba612a,x,.074,z);
    mesh(bead,0xf2aa52,x,.137,z).scale.set(.69,.102,.69);
    hoop(.58,.04,0xe4923c,x,.174,z);
    for(let n=0;n<21;n++){
      const a=n*2.4,r=.21+.34*(.5+.5*Math.cos(n*13));
      mesh(bead,n%2?0xffce70:0xd28033,x+r*Math.cos(a),.212,z+r*Math.sin(a)).scale.set(.028,.021,.036);
    }
    for(let n=0;n<10;n++){
      const d=.16+.37*(n%3)/2;
      mesh(bead,0x582724,x+Math.cos(n*2.4)*d,.234,z+Math.sin(n*2.4)*d).scale.set(.087,.045,.073);
    }
  }
  mesh(bead,gold,2.52,.08,.34).scale.set(.26,.075,.39);
  mesh(new T.CapsuleGeometry(.062,1.86,5,10),gold,2.52,.08,1.52).rotation.x=Math.PI/2;
  let seconds=0;
  return {
    get settled() { return seconds>=3.95; },
    draw(dt,reduce) {
      seconds+=dt;
      const t=reduce?1:Math.max(0,Math.min(1,(seconds-.35)/3.6)),ease=t*t*(3-2*t);
      camera.aspect=renderer.domElement.width/renderer.domElement.height;
      camera.updateProjectionMatrix();
      camera.position.set(0,1.62+6.85*ease,.04+4.8*ease);
      camera.lookAt(0,1.29-.73*ease,0);
      swirl.rotation.y=reduce?0:4.3*(1-Math.exp(-seconds*.94));
      renderer.render(scene,camera);
      return seconds>=(reduce?1.8:5.4);
    },
    dispose() {
      weave.dispose();
      for(const g of geometries) g.dispose();
      for(const m of materials.values()) m.dispose();
    }
  };
}
