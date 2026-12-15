// Capture the nine Blender pieces with one light rig and the game's palette.
import fs from "node:fs";
import path from "node:path";

export async function gallery(page,out) {
  const png=await page.evaluate(async()=>{
    const T=await import("./vendor/three.module.min.js");
    const {buildProp,PROPS,setPropLight}=await import("./props.js");
    const {homes}=await import("./homes-mesh.js");
    const {residentModel}=await import("./sculpt.js");
    const cv=document.createElement("canvas");
    cv.width=900;cv.height=933;
    const ctx=cv.getContext("2d");
    const r=window.__ljw.stage.renderer;
    const prev=r.getRenderTarget();
    const target=new T.WebGLRenderTarget(250,210);
    target.texture.colorSpace=T.SRGBColorSpace;
    const sc=new T.Scene();
    const sun=new T.DirectionalLight("#fff2cd",2.4);
    sun.position.set(-3,6,4);
    sc.add(new T.HemisphereLight("#fff6e5","#bc8e79",1.8),sun);
    sc.background=new T.Color("#fffaf0");
    const buf=new Uint8Array(250*210*4),img=ctx.createImageData(250,210);
    ctx.textAlign="center";
    for(const [row,ids] of [["pip","armchair","lamp"],["crumbs","oven","coffee"],["luna","paper","geode"]].entries()){
      const y=row*311;
      ctx.fillStyle=["#365364","#a84a3c","#483961"][row];ctx.fillRect(0,y,900,311);
      ctx.font="bold 23px Georgia";ctx.fillStyle="#ffeed0";
      ctx.fillText(["Rainy Reading Nook","Mabel’s Bakery","Firefly Hollow"][row],450,y+33);
      for(const [col,id] of ids.entries()){
        const x=25+col*300,m=homes[id],model=residentModel(id)||buildProp(id);
        if(!m.pivots)setPropLight(model,true,false);
        const box=new T.Box3().setFromObject(model), c=box.getCenter(new T.Vector3());
        const span=box.getSize(new T.Vector3()),s=Math.max(span.x*.87,span.y,span.z)*.64;
        const cam=new T.OrthographicCamera(-s*25/21,s*25/21,s,-s,.01,10);
        cam.position.copy(c).add(new T.Vector3(.62,.63,2.25));cam.lookAt(c);
        sc.add(model);
        r.setRenderTarget(target);r.render(sc,cam);
        r.readRenderTargetPixels(target,0,0,250,210,buf);
        for(let j=0;j<210;j++)img.data.set(buf.subarray(j*1000,(j+1)*1000),(209-j)*1000);
        ctx.putImageData(img,x,y+49);
        ctx.font="bold 18px system-ui";
        ctx.fillText((PROPS[id]?.name || id[0].toUpperCase()+id.slice(1))+"  ·  "+m.triangles+" tris",x+125,y+289);
        sc.remove(model);
      }
    }
    r.setRenderTarget(prev);target.dispose();
    return cv.toDataURL().split(",")[1];
  });
  fs.writeFileSync(path.join(out,"homes.png"),Buffer.from(png,"base64"));
}
