import {frogs,waterPiece,look} from "./pond-life.js";

export function furniture(B,defs,{part,cyl,sph,ring}){
  frogs.forEach(([,id,name],i)=>{
    if(!id)return;
    defs[id]={name,tags:waterPiece(i)?["float"]:[],radius:.19,sound:i===3?"ceramic":"leaf"};
    B[id]=list=>{
      const oval=(x,y,z,sx,sy,sz,c,rz=0)=>part(list,sph(1,10,7),c,{x,y,z,sx,sy,sz,rz});
      const reed="#578740",lime="#aace5b",gold="#ffbe43",wood="#915634";
      if(i===1){
        oval(0,.036,0,.17,.05,.135,wood);
        for(let k=0;k<10;k++){
          const a=k*.628;
          oval(.134*Math.cos(a),.067,.1*Math.sin(a),.058,.045+.012*(k%3),.05,k%2?lime:reed);
        }
        oval(0,.07,0,.115,.022,.086,"#d8e785");
        for(const x of [-.13,.13])oval(x,.15,-.04,.022,.065,.015,lime,-x*4);
      }else if(i===3){
        part(list,cyl(.155,.098,.066), "#586aab",{y:.033});
        part(list,ring(.154,.01,6,24),gold,{y:.067,rx:1.57});
        oval(0,.069,0,.145,.01,.145,"#97e3e0");
        for(let k=-4;k<=4;k++)oval(.045-.098*Math.cos(k*.34),.167+.098*Math.sin(k*.34),-.1,.046-.008*Math.abs(k),.03,.022,"#ffeda5");
      }else{
        for(const d of [-1,1]){
          oval(d*.148,.145,0,.017,.162,.018,reed,d*.14);
          oval(d*.125,.086,.026,.035,.105,.024,lime,d*.51);
          if(i===2){
            oval(d*.122,.33,0,.024,.062,.022,wood);
            oval(d*.093,.194,0,.006,.09,.006,gold);
          }else{
            oval(d*.069,.301,0,.097,.018,.019,reed,d*.36);
            part(list,cyl(.026,.056,.075),d===1?gold:"#fc8152",{x:d*.077,y:.26,z:.026});
            oval(d*.077,.213,.026,.016,.021,.016,gold);
          }
        }
        if(i===2){
          oval(0,.279,0,.144,.012,.012,wood);
          oval(0,.111,0,.128,.018,.066,lime);
        }
      }
    };
  });
}

// Fixed pool of actors. Only the selected adult is attached to the visible scene.
export function pondActors(T,scene,propFor){
  const sphere=new T.SphereGeometry(1,10,7),materials=new Map(),models=[];
  const dot=(g,c,x,y,z,w,h,d)=>{
    if(!materials.has(c))materials.set(c,new T.MeshStandardMaterial({color:c,roughness:.68}));
    const o=new T.Mesh(sphere,materials.get(c));o.scale.set(w,h,d);o.position.set(x,y,z);g.add(o);return o;
  };
  const cream="#ffebae",ink="#312635";
  function adult(i){
    const g=new T.Group(),c=frogs[i][3];
    const w=i===2?.066:i===1?.1:.084;
    dot(g,c,0,.062,0,w,.073,.074);
    dot(g,cream,0,.046,.041,w*.81,.047,.041);
    dot(g,c,0,.113,.02,w*1.09,.063,.073);
    for(const d of [-1,1]){
      dot(g,c,d*w*.85,.035,-.018,.042,.039,.05);
      dot(g,c,d*w*.61,.16,.04,.039,.042,.039);
      dot(g,i===4?"#633442":cream,d*w*.61,.16,.064,.034,.035,.023);
      dot(g,ink,d*w*.61,.16,.078,.026,.028,.014);
      dot(g,"#fff",d*w*.61-.007,.172,.092,.008,.008,.005);
      dot(g,i===4?"#ffcd40":"#ffa081",d*w*.79,.108,.079,.015,.009,.007);
      dot(g,ink,d*.009,.106,.093,.011,.0025,.003).rotation.z=d*.3;
      for(let k=0;k<3;k++)dot(g,c,d*(.04+k*.017),.014,.066-k*.009,i===3?.015:.011,.009,i===2?.043:.022);
      if(i===1){
        dot(g,"#a6c844",d*.09,.09,-.025,.028,.05,.026).rotation.z=-d*.6;
        for(let k=0;k<3;k++)dot(g,cream,d*(.039+.012*k),.121+.007*(k%2),.084-.007*k,.005,.005,.006);
      }
      if(i===2)dot(g,cream,d*.049,.14,-.011,.009,.012,.067).rotation.x=-.32;
      if(i===3)for(let k=-2;k<=2;k++)dot(g,cream,d*(.082-.008*Math.cos(k*.8)),.076+k*.008,.038,.006,.006,.006);
    }
    g.userData.throat=dot(g,cream,0,.065,.069,.044,.026,.021);
    g.userData.tongue=dot(g,"#e67179",0,.1,.1,.008,.007,.01);
    scene.add(g);return g;
  }
  const effects=new T.Group();scene.add(effects);
  const fleck=dot(effects,"#f5c549",0,0,0,.022,.009,.018);
  const scrap=dot(effects,"#bd7833",0,0,0,.043,.012,.018);
  const snack=dot(effects,"#9ccc45",0,0,0,.025,.009,.023);
  let current,until=0,meal=0;
  return {
    get subject(){return current?.visible?current:null;},
    hit:ray=>current?.visible&&ray.intersectObject(current,true).length,
    munch(k){meal=k;until=performance.now()+2200;},
    draw(j,e,p,ground,t,hidden,young,stage,quiet){
      if(current&&current!==young)current.visible=false;
      current=null;effects.visible=!hidden&&!quiet;
      fleck.visible=scrap.visible=snack.visible=false;
      if(hidden||!e)return;
      const q=j.cleanup;
      if(q?.flake){
        const {x,z}=q.flake;
        fleck.visible=true;fleck.position.set(x+.035*Math.sin(t),p.at(x,z)+.016,z+.03);
      }
      if(e.litter&&(q?.crumb||q?.leaf)){
        const {x,z}=e.litter;scrap.visible=true;scrap.position.set(x+.075,ground.heightAt(x,z)+.045,z);
        scrap.scale.x=q.crumb?.014:.043;
      }
      if(!e.host)return;
      const eating=t&&performance.now()<until;
      if(stage>=0&&stage<3){
        current=young;
        if(eating&&young){
          snack.visible=true;snack.material.color.set(meal?"#ffce67":"#9ccc45");
          snack.position.copy(young.position);snack.position.y+=.022;snack.position.x+=.045+.016*Math.sin(t*11);
        }
        return;
      }
      const i=j.invited??look(j.nests?.pondFrog);
      if(stage!==3&&j.invited==null)return;
      const g=current=models[i]??=adult(i);
      const spot=e.spots[i],r=spot||e.host;
      const u=(1+Math.sin(t*2))/2;
      const y=p.at(r.x,r.z)||ground.heightAt(r.x,r.z);
      g.visible=true;
      g.position.set(r.x,y+(spot?[0,.078,.127,.081,.006][i]:.014),r.z);
      g.rotation.set(0,.4*Math.sin(t),0);
      g.scale.setScalar(.79);
      const pad=!spot&&r.t==="lily_pad"&&propFor?.(r.id);
      if(pad){
        // Position in pad space so the frog follows rotation, size, growth and bobbing.
        // The notch faces +Z and the flower is on +X. Hop along the solid left half.
        const size=pad.scale.z, step=i===0&&t?Math.cos(t*3):0;
        const hop=i===0&&t?Math.max(0,Math.sin(t*3)):0;
        const radius=Math.min(size,pad.scale.x);
        g.scale.setScalar(.69*radius);
        g.position.set(-.045,.0175,.018*step-.008);
        g.position.applyQuaternion(pad.children[0].quaternion).multiply(pad.scale)
          .applyQuaternion(pad.quaternion).add(pad.position);
        g.position.y+=hop*.058*size;
        g.rotation.y=pad.rotation.y-.85+.14*Math.sin(t);
      }else if(i===0&&t){g.position.y+=.058*Math.max(0,Math.sin(t*3));g.position.x+=.045*Math.cos(t*3);}
      if(i===1)g.scale.y=g.scale.x*(.52+.28*u)/.79;
      if(i===2){g.rotation.z=.31*Math.sin(t*2);g.rotation.y+=.85;}
      if(i===3){g.rotation.x=.32*u;if(t&&u>.995&&!g.userData.tap)p.ripple(r.x,r.z);g.userData.tap=u>.995;}
      if(i===4)g.userData.throat.scale.set(.045+u*.019,.023+u*.021,.025+u*.022);
      g.userData.tongue.visible=!!eating;
      if(eating){const v=.09*Math.abs(Math.sin(t*6));g.userData.tongue.scale.z=v;g.userData.tongue.position.z=.095+v;}
    }
  };
}
