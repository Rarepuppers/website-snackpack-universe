// Only exposed cells qualify. The pond tint and the calendar are cosmetic.
export const neighbours=[
  ["shrimp","Seed shrimp","Silt wakes","Pour Pond mud, then tap Water on that mud.","Two little shells coast over the silt, pause and turn back."],
  ["spring","Springtails","Dew trampoline","Leave moss above water and choose Rainy Night.","Three pale jumpers use a bead of dew as a trampoline."],
  ["pod","Slate isopod","Little raincoat","Set leaf litter, an acorn shelter or hollow bark on a dry bank beside water or in rain.","A little grazer rolls up beneath its shelter."]
];
export function patches(g,p,h,flake){
  // Resolve a live flake against its own pool. Keep a fallback colony for
  // the inspection view when the flake has no neighbours.
  const basin=flake&&p.basin(flake.x,flake.z);
  let shrimp;
  for(const q of p.cells){
    if(g.topMaterialAt(q.x,q.z)!=="mud")continue;
    shrimp??=q;
    if(!basin||p.basin(q.x,q.z)===basin){shrimp=q;break;}
  }
  const pod=["litter","barktube","acorn"].flatMap(h.of).find(r=>
    r.p==null&&!p.at(r.x,r.z)&&(h.facts.rain||p.bank(r.x,r.z)));
  let spring;
  if(h.facts.rain && h.facts.moss){
    const litter=h.of("litter").filter(r=>r.p==null&&!p.at(r.x,r.z));
    for(let i=0;i<g.cols.length;i++){
      if(p.level[i]||g.cols[i].at(-1)?.m!=="moss")continue;
      const x=(i%p.n+.5)*p.dx-g.radius,z=(Math.floor(i/p.n)+.5)*p.dx-g.radius;
      spring??={x,z};
      if(!litter.length)break;
      if(litter.some(r=>(r.x-x)**2+(r.z-z)**2<.65**2)){spring={x,z};break;}
    }
  }
  return {shrimp,pod,spring};
}

// The two original adults remain visible. Each observed pond can host a
// single brood. Time spent without wet mud never counts towards hatching.
const hour=3600000;
export const broodNames=["Eggs in the silt","Hatchlings","Young swimmers","Grown seed shrimp"];
export function broodAge(b,now){
  return b.elapsed+(b.since==null?0:Math.max(0,now-b.since));
}
export function broodStage(b,now){
  if(!b)return -1;
  const age=broodAge(b,now)/hour;
  return age>=12?3:age>=6?2:age>=2?1:0;
}
export function syncBrood(b,wet,now){
  if(!b)return;
  if(wet && b.since==null)b.since=now;
  if(!wet && b.since!=null){b.elapsed=broodAge(b,now);b.since=null;}
}
export function broodNext(b,now){
  const next=[2,6,12][broodStage(b,now)];
  return next && b.since!=null ? now+next*hour-broodAge(b,now) : Infinity;
}

// Original field plates. Group transforms are optional. Static drawings show
// the same markings and behaviour on reduced motion and in the archive.
export function plate(key,motion,molt=false,trail=false,water=0,brood=-1){
  const underwater=key==="shrimp",leaf=key==="spring";
  const sky=underwater?["#346d7b","#516d45","#925427"][water]:leaf?"#425d2e":"#553829";
  const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join("");
  const shell=`<g stroke="#482d23" stroke-width="1.9" stroke-linecap="round">
    <path d="M-13 7q-10 17-22 14m27-11q-7 17-17 17m25-14q0 11-10 13m-5-20q-20-19-30-14" fill="none"/>
    <path d="M-25 6C-37-18 7-24 24-8S17 18 1 14Q-20 17-25 6Z" fill="url(#gold)"/>
    <path d="M-20 8Q5 0 22 6M-12-9Q0-16 12-10" fill="none" stroke="#fff4b5"/>
    <circle cx="-18" cy="-3" r="3"/><circle cx="-19" cy="-4" r="1" fill="white" stroke="none"/></g>`;
  const jumper=`<g stroke="#45362e" stroke-linecap="round" stroke-width="1.6">
    <path d="M-9 0l-17-11m18 11l-12-15M-7 1l-5 10M0 2v10M7 2l7 8m-5-6 14 3m-14-3 14-3" fill="none"/>
    ${repeat(5,i=>`<ellipse cx="${14-7*i}" cy="${i===0?1:0}" rx="${i===4?8:6}" ry="${i===0?4:7}" fill="${i===4?"#624632":"#fff5d4"}"/>`)}
    <circle cx="-16" cy="-2" r="2" fill="white" stroke="none"/></g>`;
  const louse=`<g stroke="#202c34" stroke-width="2.2" stroke-linecap="round">
    <path d="M-32 0l-14-12-12 4m25 9-21-4-7 8" fill="none"/>
    ${repeat(8,i=>`<g transform="translate(${i*9-31} ${Math.pow(i-3.5,2)*.65-7})">
      <path d="M-1 8l-4 10-5 2" fill="none"/><path d="M-10 9Q-12-17 3-12L9 9Z" fill="url(#slate)"/>
      <circle cy="-7" r="1.8" fill="#efd698" stroke="none"/></g>`)}
    <circle cx="-37" cy="1" r="2" fill="#fff"/></g>`;
  return `<svg viewBox="0 0 320 184" class="loupe ${motion?"moving":""}" role="img" aria-label="${neighbours.find(n=>n[0]===key)[1]} field sketch">
    <defs>
    <linearGradient id="gold" x2="0" y2="1"><stop stop-color="#fff6bb"/><stop offset="1" stop-color="#d68542"/></linearGradient>
    <linearGradient id="slate" x2=".3" y2="1"><stop stop-color="#b5d0ce"/><stop offset="1" stop-color="#384656"/></linearGradient>
    <radialGradient id="lens"><stop stop-color="#fff8a9" stop-opacity=".32"/><stop offset="1" stop-color="#161b2c" stop-opacity=".4"/></radialGradient>
    </defs>
    <rect width="320" height="184" fill="${sky}"/><rect width="320" height="184" fill="url(#lens)"/>
    ${repeat(38,i=>`<circle cx="${i*43%320}" cy="${i*77%183}" r="${i%4+1}" fill="#fff7cc" opacity=".24"/>`)}
    <path d="M0 142Q111 86 320 145V184H0" fill="${leaf?"#6e922e":"#543c31"}"/>
    ${repeat(60,i=>`<ellipse cx="${(i*71)%320}" cy="${137+i*19%48}" rx="${4+i%7}" ry="${3+i%5}" fill="${leaf?"#bbd054":"#c59660"}" opacity=".${i%6+1}"/>`)}
    ${underwater&&brood===3?'<g transform="translate(136 155) rotate(15) scale(.66)" fill="none" stroke="#ffefce" stroke-width="2" opacity=".72"><path d="M-26 5Q-19-21 10-14L4-2L16-10Q31 0 22 9Q0 21-26 5ZM-6 12L-14 21M2 14L-3 22M10 13L8 21"/></g>':""}
    ${underwater && brood>=0 ? repeat(3,i=>brood===0?
      `<circle cx="${134+14*i}" cy="${149-i%2*7}" r="6" fill="#f5dd91" stroke="#865236" stroke-width="2"/>`:
      `<g transform="translate(${60+81*i} ${123-i%2*38}) scale(${[0,.25,.44,.66][brood]})"><g class="coast">${shell}</g></g>`):""}
    ${underwater?'<g transform="translate(102 64)"><g class="coast">'+shell+'</g></g><g transform="translate(211 114) scale(-.8 .8)"><g class="coast">'+shell+'</g></g>':
      leaf?'<circle cx="159" cy="116" r="26" fill="#c4f4ec88" stroke="#ecffe9"/><ellipse cx="151" cy="103" rx="7" ry="4" fill="white"/>'+repeat(3,i=>`<g transform="translate(${72+86*i} ${i===1?77:112})"><g class="leap" style="animation-delay:${i*.34}s">${jumper}</g></g>`):
      '<path d="M0 40Q98-17 320 35L320 81Q200 27 0 88" fill="#bc7746" stroke="#613421" stroke-width="8"/><path d="M34 123Q148 85 280 130" fill="none" stroke="#35221a" stroke-width="18" stroke-linecap="round"/>'+
      (trail?"":'<g transform="translate(154 100)"><g class="roll">'+louse+'</g></g>'+(molt?'<g opacity=".48" transform="translate(235 135) scale(.6)">'+louse+'</g>':""))}
  </svg>`;
}

// Up to nine tiny silhouettes share a single draw. The inspection plates above
// remain readable even on devices where these marks are only a few pixels.
export function colony(T,scene){
  const batch=new T.InstancedMesh(new T.SphereGeometry(1,8,5),new T.MeshStandardMaterial({roughness:.52}),10);
  batch.frustumCulled=false;batch.raycast=()=>{};batch.visible=false;scene.add(batch);
  const mat=new T.Matrix4(),ink=new T.Color();
  let spots={};
  return {
    settle(g,p,h,env){spots=env||patches(g,p,h);},
    draw(g,p,t,hidden,trail,brood=-1,cleanup){
      batch.visible=false;
      if(hidden)return;
      batch.count=0;
      const mark=(x,y,z,w,h,d,color)=>{
        mat.makeScale(w,h,d).setPosition(x,y,z);
        batch.setColorAt(batch.count,ink.set(color));batch.setMatrixAt(batch.count++,mat);
      };
      if(spots.shrimp)for(let i=0;i<(brood>0?5:2);i++){
        const a=t*(i<2?1.6:2.1)+i*(i<2?3.14:2.09),x=spots.shrimp.x+Math.cos(a)*.042,z=spots.shrimp.z+Math.sin(a)*.023;
        const ok=p.at(x,z)&&g.topMaterialAt(x,z)==="mud"&&p.basin(x,z)===p.basin(spots.shrimp.x,spots.shrimp.z);
        const food=cleanup?.swimmers&&cleanup.flake;
        const dx=food&&food.x+.044*Math.cos(a),dz=food&&food.z+.044*Math.sin(a);
        const q=food&&p.basin(dx,dz)===p.basin(food.x,food.z)?{x:dx,z:dz}:ok?{x,z}:spots.shrimp;
        const size=i<2?1:brood===1?.36:brood===2?.62:.9;
        mark(q.x,p.at(q.x,q.z)-.003,q.z,.018*size,.012*size,.011*size,i?"#efab63":"#ffe396");
      }
      if(spots.spring)for(let i=0;i<3;i++){
        const s=spots.spring,x=s.x+.037*(i-1),z=s.z+.027*i;
        if(g.topMaterialAt(x,z)==="moss"&&!p.at(x,z))mark(x,g.heightAt(x,z)+.015+.055*Math.max(0,Math.sin(t*4+i*2))**6,z,.016,.008,.009,"#fff7c7");
      }
      if(spots.pod&&!trail){
        const {x,z}=spots.pod;
        mark(x+.036*Math.sin(t),g.heightAt(x,z)+.052,z+.04,.039,.023,.026,"#718e9c");
        if(cleanup?.family!=null){
          const size=cleanup.family<21600000?.46:cleanup.family<43200000?.7:.95;
          mark(x+.033*Math.cos(t),g.heightAt(x,z)+.05,z-.045,.039*size,.023*size,.026*size,size<.5?"#efe6cc":"#98a9b2");
        }
      }
      if(batch.count){
        batch.instanceMatrix.needsUpdate=true;batch.instanceColor.needsUpdate=true;batch.visible=true;
      }
    }
  };
}
