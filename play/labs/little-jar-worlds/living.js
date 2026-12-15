// Living glass is derived decoration. It never mutates ground, props or broods.
const hour=3600000;
export const names={moss:"Velvet moss",vine:"Trailing ivy",film:"Pond algae"};
export const stages=["First tuft","Spreading","Branching","Thriving"];
export const events=[
  ["Green ribbon","Follow a winding green trail under the waterline."],
  ["Bug parade","Springtails gather under the damp leaves."],
  ["Floating islands","Seed shrimp make paths between the little pods."],
  ["Vine arch","Two trails meet to make a tiny shelter."],
  ["Moss cushions","Dew collects on the soft edges of the moss."]
];
export const fresh=now=>({v:1,mode:0,view:0,last:now,time:0,patches:{},history:{},seen:{}});
export const level=p=>[2,6,12].filter(h=>p.age>=h*hour).length;
export const angle=i=>i*Math.PI/6;
export function surveyWall(g,pond,h,j,tiny,now){
  const sources={};
  let islands=false;
  // Prefer the same sector after editing. Only the exposed surface qualifies.
  for(const k of ["moss","film"]){
    const start=j.glass?.patches[k]?.i??(k==="film"?4:8);
    for(let n=0;n<12;n++){
      const i=(start+n)%12,a=angle(i),x=Math.sin(a)*g.radius*.94,z=Math.cos(a)*g.radius*.94;
      const water=pond.at(x,z),y=g.heightAt(x,z);
      if(k==="moss"?(!water&&g.topMaterialAt(x,z)==="moss"):water>y+.014){
        const basin=water&&pond.basin(x,z);
        const grazer=basin&&tiny.shrimp&&pond.basin(tiny.shrimp.x,tiny.shrimp.z)===basin;
        if(k==="film"){
          const fed=grazer&&j.shrimpBrood?.since!=null&&h.of("duckweed").some(r=>r.p==null&&pond.basin(r.x,r.z)===basin);
          const brood=j.shrimpBrood;
          islands=!!(fed&&brood.elapsed+Math.max(0,now-brood.since)>=12*hour);
        }
        sources[k]={i,y,water,helper:k==="film"?grazer?"Seed shrimp":null:tiny.spring?"Springtails":tiny.pod?"Isopods":null};
        break;
      }
    }
  }
  const vine=[...h.of("vine"),...h.of("ivy")].find(r=>r.p==null);
  if(vine&&h.of("branch").some(r=>r.p==null)){
    const i=(12+Math.round(Math.atan2(vine.x,vine.z)*6/Math.PI))%12;
    sources.vine={i,y:g.heightAt(Math.sin(angle(i))*g.radius*.94,Math.cos(angle(i))*g.radius*.94)};
  }
  return {sources,parade:!!(tiny.spring&&tiny.pod),islands};
}
export function settleGlass(s,env,now,quiet=false){
  const dt=Math.min(12*hour,Math.max(0,now-s.last));
  s.last=Math.max(now,s.last);
  if(!s.mode)return;
  s.time+=dt;
  for(const k of Object.keys(names)){
    const src=env.sources[k],old=s.patches[k];
    if(!src){if(old)old.active=false;continue;}
    const p=s.patches[k]??={age:0};
    const elapsed=p.active&&p.i===src.i&&!p.cleared?dt:0;
    p.i=src.i;p.y=src.y;p.water=src.water;p.active=true;
    p.age=Math.min(12*hour,p.age+elapsed);
    if(!p.cleared&&src.helper&&elapsed&&p.age>=2*hour&&!p.trail){
      p.trail=src.helper;
      if(s.seen[k])s.border=true;
    }
  }
  const mature=k=>{
    const p=s.patches[k];return p?.active&&!p.cleared&&level(p)>=2;
  };
  const ready=[mature("film"),env.parade&&!quiet&&s.patches.moss?.active&&!s.patches.moss.cleared,env.islands&&mature("film"),mature("vine"),mature("moss")];
  if(s.event&&(s.time>=s.event.end||!ready[s.event.id]))delete s.event;
  if(!s.event&&s.time>=(s.next||0)){
    // Select unseen events first, then the least recently seen. Otherwise
    // two common events alternate and permanently crowd out the others.
    let id=-1;
    for(let i=0;i<ready.length;i++){
      const due=s.history[i]??0;
      if(ready[i]&&due<=s.time&&(id<0||due<(s.history[id]??0)))id=i;
    }
    if(id>=0){
      s.event={id,end:s.time+6*hour};
      s.news=id;
      s.next=s.time+24*hour;s.history[id]=s.time+48*hour;
    }
  }
}
export function tend(s,k,action){
  const p=s.patches[k];
  if(!p||!p.active)return;
  if(action==="undo"){
    if(s.undo?.k===k){Object.assign(p,s.undo.p);delete s.undo;}
    return;
  }
  if(action==="look"){
    s.seen[k]=true;
    if(p.trail)s.border=true;
    return;
  }
  s.undo={k,p:{age:p.age,cleared:!!p.cleared,trail:p.trail||null}};
  if(s.seen[k]&&level(p)>0&&!p.cleared)s.border=true;
  p.cleared=action==="clear";
  p.age=action==="trim"?[0,0,2,6][level(p)]*hour:0;
  p.trail=null;
}
