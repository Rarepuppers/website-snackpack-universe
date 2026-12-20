// Small moving harbour toys. They never participate in picking or path tracing.
import * as THREE from './vendor/three.module.min.js';
import { mergeGeometries } from './vendor/utils/BufferGeometryUtils.js';

function paint(g, hex) {
  const c = new THREE.Color(hex);
  const colors = new Float32Array(g.attributes.position.count*3);
  for (let i=0; i<colors.length; i+=3) c.toArray(colors,i);
  g.setAttribute('color',new THREE.BufferAttribute(colors,3));
  g.deleteAttribute('uv');
  return g.index ? g.toNonIndexed() : g;
}
const white = '#fff7e4', blue = '#214563', red = '#e53526';
function buoy() {
  const parts = [
    paint(new THREE.CylinderGeometry(.113,.145,.14,12),red),
    paint(new THREE.CylinderGeometry(.082,.113,.09,12).translate(0,.115,0),white),
    paint(new THREE.CylinderGeometry(.03,.082,.09,12).translate(0,.205,0),red),
    paint(new THREE.TorusGeometry(.037,.011,5,10).translate(0,.279,0),blue)
  ];
  return mergeGeometries(parts);
}
function gull() {
  return mergeGeometries([
    paint(new THREE.SphereGeometry(1,9,6).scale(.125,.051,.062),white),
    paint(new THREE.SphereGeometry(.053,8,5).translate(.085,.037,0),white),
    paint(new THREE.ConeGeometry(.025,.094,6).rotateZ(-Math.PI/2).translate(.15,.037,0),'#ffad1c'),
    paint(new THREE.BoxGeometry(.1,.014,.1).translate(-.128,.012,0),blue)
  ]);
}
function wing() {
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position',new THREE.Float32BufferAttribute([
    -.07,0,0, .05,0,0, .044,.063,.145, -.04,.053,.17, -.112,.045,.289
  ],3));
  shape.setIndex([0,1,2,0,2,3,3,2,4]);
  shape.computeVertexNormals();
  const g = paint(shape,white);
  const tip = new THREE.Color(blue);
  g.attributes.color.setXYZ(8,tip.r,tip.g,tip.b);
  return g;
}

// One vertex-coloured mesh, including the rolled cork net and waterline.
// Keep the mooring offshore, clear of the station and the touchable grid.
function skiff() {
  const parts = [];
  const box = (x,y,z,w,h,d,color) =>
    parts.push(paint(new THREE.BoxGeometry(w,h,d).translate(x,y,z),color));
  const hull = (top,bottom,h,y,color) => parts.push(paint(
    new THREE.CylinderGeometry(top,bottom,h,10).scale(1,1,.46).translate(0,y,0),color));
  hull(.54,.42,.15,.04,blue);
  hull(.55,.54,.046,.138,white);
  hull(.56,.55,.032,.177,red);
  hull(.49,.49,.01,.195,'#cb8440');
  box(.13,.32,0,.32,.25,.32,white);
  box(.13,.37,0,.327,.099,.328,'#13627b');
  box(.13,.46,0,.40,.055,.39,red);
  box(.04,.54,0,.066,.13,.066,blue);
  box(.04,.616,0,.082,.03,.082,white);
  box(.365,.37,0,.025,.36,.025,blue);
  box(.30,.525,0,.13,.076,.022,'#ffb21c');
  for(let i=0;i<5;i++)parts.push(paint(
    new THREE.TorusGeometry(.079,.023,5,10).translate(-.22,.28,(i-2)*.049),
    i%2 ? '#ebaf56' : '#1b877d'));
  for(const z of [-.245,.245])parts.push(paint(
    new THREE.TorusGeometry(.055,.018,5,10).translate(-.07,.145,z),blue));
  return mergeGeometries(parts);
}

// A visit uses board time only. A separate visual phase never touches the solver.
export function visits(random = Math.random) {
  let time = -6 - random()*4;
  return (dt, active) => {
    if (!active) return -1;
    time += dt;
    if (time >= 4) time = -25 - random()*18;
    return time < 0 ? -1 : time/4;
  };
}

// Project a world-space footprint with a margin for the tray and screen edge.
const screen = new THREE.Vector3();
export function offshore(view, position, radius) {
  screen.copy(position).project(view.camera);
  const margin = radius * view.camera.projectionMatrix.elements[5] /
    Math.max(1, view.camera.position.distanceTo(position));
  return Math.abs(screen.x) + margin*view.viewH/view.viewW < 1 &&
    screen.y - margin > -1 + 2*view.insetBottom/view.viewH &&
    screen.y + margin < 1 - 2*view.insetTop/view.viewH;
}

function landing() {
  const iron='#28445c', sand='#f4bf70', part=[];
  const oval=(x,y,z,a,b,c,color)=>part.push(paint(
    new THREE.SphereGeometry(1,14,7).scale(a,b,c).translate(x,y,z),color));
  oval(0,-.046,0,.77,.168,.46,sand);
  oval(-.13,.006,-.03,.53,.133,.35,'#ffdb91');
  for(const side of [-1,1]){
    oval(.45*side,.09,-.08,.145,.085,.115,'#be8659');
    oval(.52*side,.09,.05,.08,.056,.065,'#fff0ba');
  }
  // Stock, ring, shank and swept flukes lean back into the sand.
  const anchor=mergeGeometries([
    paint(new THREE.TorusGeometry(.082,.026,6,14).translate(0,.61,0),'#f5a237'),
    paint(new THREE.BoxGeometry(.072,.48,.075).translate(0,.31,0),iron),
    paint(new THREE.BoxGeometry(.41,.066,.075).translate(0,.44,0),iron),
    paint(new THREE.TorusGeometry(.252,.045,7,16,Math.PI).rotateZ(Math.PI).translate(0,.32,0),iron),
    ...[-1,1].map(s=>paint(new THREE.ConeGeometry(.092,.164,4).rotateZ(.29*s).translate(.247*s,.307,0),iron))
  ]);
  part.push(anchor.rotateX(-.46).rotateZ(-.28).translate(-.135,.118,.06));
  return mergeGeometries(part);
}

function crab() {
  const shell='#e44e27',parts=[];
  const dot=(x,y,z,a,b,c,color)=>parts.push(paint(
    new THREE.SphereGeometry(1,8,5).scale(a,b,c).translate(x,y,z),color));
  dot(0,.07,0,.126,.077,.096,shell);
  for(const s of [-1,1]){
    dot(s*.166,.115,.058,.061,.063,.051,'#ff6928');
    dot(s*.052,.15,.042,.035,.042,.035,white);
    dot(s*.052,.165,.063,.019,.023,.019,blue);
    for(let i=-1;i<=1;i++)parts.push(paint(
      new THREE.BoxGeometry(.101,.028,.029).rotateZ(-s*.45).translate(s*.119,.047,i*.06),shell));
  }
  return mergeGeometries(parts);
}

export function harbourToys() {
  const group = new THREE.Group();
  const material = new THREE.MeshStandardMaterial({ vertexColors:true, side:THREE.DoubleSide, roughness:.68 });
  const float = new THREE.Mesh(buoy(),material);
  const bird = new THREE.Mesh(gull(),material);
  const boat = new THREE.Mesh(skiff(),material);
  const sand = new THREE.Mesh(landing(),material), visitor = new THREE.Mesh(crab(),material);
  group.add(float,bird,boat,sand,visitor);
  let visit, anchored, flight, direction, clock;

  const left = new THREE.Mesh(wing(),material), right = left.clone();
  right.scale.z = -1;
  bird.add(left,right);
  group.visible = false;
  return {
    group,
    enter(level) {
      const stop = Number(level.id.split('-')[1]);
      anchored = [2,4,5,8,11,12].includes(stop);
      visit = visits();
      clock = 0;
      direction = Math.random() < .5 ? -1 : 1;
      flight = stop > 1 && Math.random() < .78;
    },
    update(t, view, mooring, dt, active) {
      const level = view.L;
      const mid = (level.w-1)/2;
      float.position.set(mid + (level.w%2 ? -1.65 : -.9), -.124+.026*Math.sin(t*2), level.h+.41);
      boat.position.set(mid + (level.w%2 ? .58 : .87), -.143+.016*Math.sin(t*1.6),level.h+.018);
      boat.rotation.set(.034*Math.cos(t*1.6),.54,.02*Math.sin(t*1.6));
      sand.position.set(mid+.83,-.16,level.h+.47);
      sand.rotation.y=.23;
      sand.visible = anchored && offshore(view,sand.position,.72);
      boat.visible = !anchored;
      mooring.set(boat.visible ? boat.position.x : 99,boat.position.z,float.position.x,float.position.z);
      view.water.material.uniforms.uShoal.value.set(sand.visible ? sand.position.x : 99,sand.position.z,.83,.51);
      const progress = visit(dt,active && anchored && sand.visible);
      visitor.visible = progress >= 0;
      if(visitor.visible){
        const x = .23 - progress*.92;
        const y = .109 + .016*Math.sin(progress*61) - .43*Math.pow(progress,9);
        visitor.position.set(sand.position.x+x,sand.position.y+y,sand.position.z+.25+.16*progress);
        visitor.rotation.z=.085*Math.sin(progress*44);
        visitor.scale.setScalar(1.17*Math.min(1,progress*10));
      }
      float.rotation.z = .11*Math.sin(t*1.7);
      // Glide offshore, with short bursts of flapping at each turn.
      if(active)clock+=dt;
      const phase = (clock*.38 + level.w) % (Math.PI*4);
      bird.visible = active && flight && phase < Math.PI*2 && !anchored;
      if(!bird.visible)return;
      const radius = level.w*.49;
      bird.position.set(mid+direction*radius*Math.sin(phase),.84+.09*Math.cos(phase),level.h+1.38+.48*Math.cos(phase));
      bird.rotation.y = Math.atan2(.48*Math.sin(phase),direction*radius*Math.cos(phase));
      bird.rotation.z = .105*Math.cos(phase);
      bird.scale.setScalar(Math.min(1,phase*3,(Math.PI*2-phase)*3));
      bird.visible = offshore(view,bird.position,.33);
      const beat = .51*Math.sin(clock*8)*Math.pow(Math.sin(phase),4);
      left.rotation.x = beat-.11;
      right.rotation.x = -left.rotation.x;
    }
  };
}
