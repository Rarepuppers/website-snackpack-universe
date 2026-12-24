// Side-spot fish. art-pipeline/fish/side-spots/build.py sculpts and paints them
// in Blender. Each vertex holds one colour per finish; the shared swim shader
// adds the scales, stars and gold on top.
import * as T from './vendor/three.module.min.js'
const pack=()=>globalThis.LilyhookSideFish||{}
const read=(s,Type)=>new Type(Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer)
const cache={}
export const residentSwim=id=>pack()[id]?.swim
// Fins, eyes and the length of the body thin out on low quality. Rings stay
// whole, so painted markings never sink into the flank.
function indices(grids,low){
  const out=[]
  for(const [start,nx,cols,loop,kind,flip] of grids){
    const every=low&&nx%2===0&&(kind===0||kind===2)?2:1
    const end=loop?cols:cols-1
    for(let i=0;i<nx;i+=every)for(let j=0;j<end;j++){
      const a=start+i*cols+j,b=start+i*cols+(j+1)%cols,c=a+every*cols,d=b+every*cols
      if(flip)out.push(a,b,c,b,d,c);else out.push(a,c,b,b,c,d)
    }
  }
  return out
}
export function resident(id,tier=0,low=false,animate=false){
  const f=pack()[id]
  if(!f)return null
  if(!Number.isInteger(tier)||tier<0||tier>5)throw Error('Invalid finish')
  const d=cache[id]||={p:read(f.p,Int16Array),n:read(f.n,Int8Array),a:read(f.a,Uint8Array),l:read(f.l,Uint8Array),uv:read(f.uv,Int8Array)}
  const n=d.a.length,rgb=read(f.c[tier],Uint8Array),c=new T.Color()
  const pos=new Float32Array(n*3),colour=new Float32Array(n*4),mask=new Float32Array(n*3),coat=new Float32Array(n*4)
  for(let k=0;k<n*3;k++)pos[k]=d.p[k]*.8/32000
  for(let k=0;k<n;k++){
    c.setRGB(rgb[k*3]/255,rgb[k*3+1]/255,rgb[k*3+2]/255,T.SRGBColorSpace)
    colour.set([c.r,c.g,c.b,d.a[k]/255],k*4)
    const light=d.l[k]/255
    mask.set([light*c.r,light*c.g,light*c.b],k*3)
    const u=d.uv[k*2]/127,y=d.uv[k*2+1]/127,skin=u||y
    coat.set([skin?u:pos[k*3],y,tier+1,skin&&(tier||f.s)?1:0],k*4)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(pos,3))
  g.setAttribute('normal',new T.BufferAttribute(d.n,3,true))
  g.setAttribute('color',new T.BufferAttribute(colour,4))
  g.setAttribute('lightMask',new T.BufferAttribute(mask,3))
  g.setAttribute('coat',new T.BufferAttribute(coat,4))
  g.setIndex(indices(f.g,low))
  if(animate){
    const blink=new Float32Array(n*3),kick=new Float32Array(n*3)
    for(const [from,to,y] of f.e)for(let k=from;k<to;k++)blink[k*3+1]=.9*(y-pos[k*3+1])
    for(let k=0;k<n;k++)kick[k*3+2]=.25*Math.min(0,pos[k*3])**2
    g.morphTargetsRelative=true
    g.morphAttributes.position=[blink,kick].map(a=>new T.BufferAttribute(a,3))
  }
  g.computeBoundingSphere()
  return g
}
