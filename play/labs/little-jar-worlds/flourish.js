// Interpolate the live plant once per stage change. Saved geometry stays at
// its true stage, including if a player leaves during an animation.
const reeds=new Set(["reed","rush","papyrus","bamboo","horsetail","cattail","sedge","vine","bellvine"]);
const pads=new Set(["lily_pad","lotus","waterbloom","duckweed"]);
const rosettes=new Set(["aloe","agave","rosette","succulent","rockrose","prickly","barrel","lithops","yucca","cactus"]);
export function unfurl(obj,type,from,now){
  const body=obj.children[0];
  const axis=reeds.has(type)?"rise":pads.has(type)?"float":rosettes.has(type)?"open":"leaf";
  obj.userData.flourish={axis,from,start:now,turn:body.rotation.y};
}
export function flowerFrame(obj,now,still){
  const a=obj.userData.flourish;
  if(!a)return;
  const body=obj.children[0];
  const u=still?1:Math.min(1,Math.max(0,(now-a.start)/1.25));
  const curve=u*u*(3-2*u),wave=Math.sin(u*Math.PI);
  body.rotation.y=a.turn;
  if(u===1){body.scale.setScalar(1);delete obj.userData.flourish;return;}
  const size=a.from===0?.56:.89,spread=size+(1-size)*curve;
  if(a.axis==="rise")body.scale.set(1+.08*wave,spread,1+.08*wave);
  else if(a.axis==="float"){
    body.scale.set(spread,.86+.14*curve,spread);
    body.rotation.y+=.24*wave;
  }else if(a.axis==="open"){
    body.scale.set(spread,1+.15*wave,spread);
    body.rotation.y-=.18*wave;
  }else{
    body.scale.set(spread+.06*wave,spread+.13*wave,spread+.06*wave);
    body.rotation.y+=.11*wave;
  }
}
// The same spray batch is reused across all waterfalls and jar changes.
export function spray(T,scene){
  const drops=new T.InstancedMesh(new T.SphereGeometry(1,5,4),new T.MeshStandardMaterial({color:"#d9fcff",roughness:.25}),96);
  drops.raycast=()=>{};drops.frustumCulled=false;drops.count=0;scene.add(drops);
  const m=new T.Matrix4();
  return (entries,props,time,hide)=>{
    drops.count=0;drops.visible=false;
    if(hide)return;
    for(const r of entries){
      const obj=props.get(r.id)?.obj;if(!obj)continue;
      obj.updateWorldMatrix(true,false);
      for(let i=0;i<12&&drops.count<96;i++){
        const u=(time*(1.21+.15*(i%3))+i*.357)%1;
        const x=.03*Math.sin(i*21.1),z=.051+.071*u;
        if(i<8)m.makeScale(.004,.009+.015*u,.005).setPosition(x,.322-.28*u*u,z);
        else m.makeScale(.007,.007,.007).setPosition(x*2.1,.03+.23*u*(1-u),.109+.049*u);
        drops.setMatrixAt(drops.count++,m.premultiply(obj.matrixWorld));
      }
    }
    if(drops.count){drops.visible=true;drops.instanceMatrix.needsUpdate=true}
  };
}
