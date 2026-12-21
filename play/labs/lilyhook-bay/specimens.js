// Live, vertex-painted specimen meshes. Local x points towards the mouth.
// Each specimen is one indexed geometry, including both sides of the fins.
import * as T from './vendor/three.module.min.js'
export const ids=['marigold','starsnapper','lanternfin','oarfish']
const palettes=[
  ['f6a126 fff3cd c54b19 ffd76b','ffc333 fff7d0 b84118 008987','9988ee fff1ff 49398b ff9abe','217e84 f0ffdf 124359 ef823b'],
  ['275694 bdeafb 0b254c fbc35d','315ca3 c8fcf4 152665 f78148','2ac6b7 e2fff2 064366 ffc63e','e96342 ffe0ac 77224f ffa353'],
  ['ffad79 fff0be 922446 f6614b','ff9262 fff3cf 7f244a 32cfc1','43cabc e4fffa 213472 9681ef','dc4874 ffdfa7 5e1647 feb843'],
  ['aecbd7 f3f8ff 3e5584 ff483a','a5d9df f7fbef 186786 f66830','9778e7 f2eaff 381976 38d9d5','237599 caf6e4 183563 fd6983']
]
export const profiles=[
  {rate:2.4,amp:.044,waveLength:1.32,tailBoost:2.6,finFlutter:.013},
  {rate:4.9,amp:.038,waveLength:.82,tailBoost:2,finFlutter:.01},
  {rate:2.9,amp:.049,waveLength:1.21,tailBoost:2.9,finFlutter:.03},
  {rate:2.3,amp:.071,waveLength:.73,tailBoost:1.45,finFlutter:.02}
]
const pi=Math.PI,sin=Math.sin,cos=Math.cos,clamp=x=>Math.max(0,Math.min(1,x))
const rgb=s=>new T.Color('#'+s), mix=(a,b,t)=>a.clone().lerp(b,clamp(t))
const ink=rgb('121931'),cream=rgb('fff7d3'),gold=rgb('ffd05e'),pearl=rgb('ffffff')
export function specimen(id,tier,low,animate){
  const i=ids.indexOf(id)
  if(i<0 || !Number.isInteger(tier)||tier<0||tier>5)throw Error("Invalid specimen")
  const koi=i===0,star=i===1,lady=i===2,ribbon=i===3
  const palette=tier===4?['f38a21 fff3bc 9d3417 ffe386','275369 ffeaba 102e4c ffd360','cc493c ffe6a2 6a153f ffc359','d49236 fff6ce 7c3542 ffd354'][i]:
    tier===5?['352d84 e1c8ff 171746 e88bff','135298 95f5ff 161748 31ffe1','6b2889 f3c8ff 241153 ff65ae','242476 9ff4ff 120f45 77ecff'][i]:palettes[i][tier]
  const [body,belly,deep,accent]=palette.split(' ').map(rgb)
  const trim=tier===4?gold:tier===5?rgb('7effef'):accent
  const eyes=[],pos=[],norm=[],colour=[],mask=[],index=[]
  function grid(nx,ny,sample){
    const start=pos.length/3
    for(let a=0;a<=nx;a++)for(let b=0;b<=ny;b++){
      const [p,n,c,thin=0,light=0]=sample(a/nx,b/ny)
      pos.push(...p);norm.push(...n);colour.push(c.r,c.g,c.b,1-thin);mask.push(light*c.r,light*c.g,light*c.b)
      if(a&&b){const k=start+a*(ny+1)+b;index.push(k-ny-2,k-1,k,k-ny-2,k,k-ny-1)}
    }
  }
  const tail=[-.24,-.29,-.18,-.421][i],end=.49
  const center=u=>ribbon?.028*sin(u*6-.23):.016*sin(pi*u)
  const height=u=>[.196,.179,.149,.064][i]*Math.pow(Math.max(.0001,sin(pi*Math.pow(clamp(u),ribbon?2.5:1.42))),ribbon?.26:.58)+(ribbon?.012:.027)*(1-u)
  const x=u=>tail+(end-tail)*u
  const width=u=>height(u)*[.68,.55,.61,.62][i]
  function surface(u,y,side,offset=.002){
    return [x(u),center(u)+height(u)*y,side*(width(u)*Math.sqrt(Math.max(0,1-y*y))+offset)]
  }
  function paint(u,y,side){
    const dorsal=clamp((y-.12)*.92)
    let c=mix(belly,body,(y+.68)*1.56)
    c=mix(c,deep,dorsal*.72)
    const band=Math.sin(u*21+side*.33+y*.92)
    if(koi&&u<.8&&y>-.54&&band+.35*cos(7*y-u*9)>.39)c=mix(c,tier===5?accent:tier===4?gold:cream,.9)
    if(star&&u<.78&&y>-.3&&band>.42)c=mix(c,deep,.65)
    if(lady&&u<.8&&y>-.54&&cos(u*15+y*3)>.22)c=mix(c,tier===2?deep:accent,.72)
    if(ribbon&&y>-.35&&y<.02)c=mix(c,deep,.72)
    if(tier===1&&Math.abs(y)<.23&&u<.81)c=trim
    if(tier===2&&u<.73&&Math.abs(y+.29)<.11)c=cream
    if(tier===3&&u>.32+.1*y&&u<.56+.1*y&&y>-.28)c=deep
    if(tier===4&&u<.77&&y>-.6){
      const row=Math.round(y*3)
      const v=(u*10+(row%2)*.5)%1
      if(Math.abs(y*3-row-.30*cos(v*pi*2))<.19)c=mix(c,gold,.85)
    }
    if(tier===5)c=mix(c,deep,.33)
    return c
  }
  grid(low?24:36,low?12:18,(u,v)=>{
    const a=v*2*pi,y=sin(a),z=cos(a)
    const slope=(height(u-.001)-height(u+.001))/(.002*(end-tail))
    return [[x(u),center(u)+y*height(u),z*width(u)],new T.Vector3(slope,y,z*1.35).normalize().toArray(),paint(u,y,Math.sign(z))]
  })
  // Folded fins with rays radiating from their roots.
  function sail(side,shape,rays,color,edge){
    grid(rays*(low?1:2),low?2:4,(u,v)=>{
      const p=shape(u,v)
      const ray=cos(u*rays*2*pi)
      p[2]+=side*v*(.006*ray+.009*sin(pi*u))
      const base=mix(deep,color,.28+.64*v+.10*ray)
      const c=v>.92?edge:v>.79?mix(color,edge,.36):base
      return [p,[0,.22*ray,side],c,.15+.52*v,tier===5&&v>.9?.6:0]
    })
  }
  const fork=[.205,.155,.20,.076][i]
  for(const sign of [-1,1]){
    sail(1,(u,v)=>[tail+.025-v*(tail+.49-(star?.093:.06)*(1-u)+.018*sin(pi*u)),center(0)+sign*(.028*u+v*(fork*(.2+.77*u)-.014*sin(pi*u*2))),0],6,accent,tier===0?belly:trim)
  }
  sail(1,(u,v)=>{
    const t=.035+u*.77
    const spike=star?.091*Math.pow(Math.abs(sin(pi*u*7)),2):.014*sin(13*pi*u)
    const peak=ribbon?.04+(tier===4?.205:.13)*Math.pow(u,10):(.07+(tier===4?.104:.04))*sin(pi*u)
    return [x(t)-v*(lady?.28:ribbon?.08:.052),center(t)+height(t)*.83+v*(peak+spike+(lady?.063:0)),0]
  },star?14:18,tier===1?trim:accent,tier>=4?trim:lady?deep:accent)
  function ball(p,r,c,light=0){
    grid(low?6:8,low?3:4,(a,b)=>{
      const f=(b-.5)*pi,n=[cos(f)*cos(a*2*pi),sin(f),cos(f)*sin(a*2*pi)]
      return [p.map((k,j)=>k+r[j]*n[j]),n,c,0,light]
    })
  }
  function stroke(points,r,c,light=0){
    grid(points.length-1,4,(a,b)=>{
      const p=points[Math.round(a*(points.length-1))],h=b*2*pi
      return [[p[0],p[1]+r*cos(h),p[2]+r*sin(h)],[0,cos(h),sin(h)],c,0,light]
    })
  }
  for(const side of [-1,1]){
    const dot=(u,y,r,c,light=0,lift=.005)=>ball(surface(u,y,side,lift),[r,r,.006],c,light)
    // Painted rosettes follow the flank, even on the narrow ribbon body.
    const rosette=(u,y,r,points,color,light=0)=>{
      const [cx,cy,cz]=surface(u,y,side,.012)
      grid(points*2,1,(v,k)=>{
        const a=v*2*pi+pi*.5,f=k*r*(Math.round(v*points*2)%2?.43:1)
        return [[cx+f*cos(a),cy+f*sin(a),cz],[0,0,side],color,0,light]
      })
    }
    if(star)rosette(.49,.15,.069,5,cream,.34)
    if(tier===3){
      const u=star?.23:.44
      dot(u,.19,ribbon?.039:.064,gold,.1,.014)
      dot(u,.19,ribbon?.027:.048,ink,0,.022)
      dot(u,.19,ribbon?.012:.021,accent,.18,.03)
    }
    if(tier===5){
      const marks=[[.095,.18],[.2,-.15],[.32,.39],[.46,.01],[.58,.48],[.68,.13]]
      stroke(marks.map(([u,y])=>surface(u,y,side,.01)),.0035,trim,.5)
      marks.forEach(([u,y],j)=>rosette(u,y,j%2?.016:.031,4,pearl,1))
    }else{
      for(let j=0;j<6;j++)dot(.14+j*.094,-.23+.07*sin(j*2),ribbon?.008:.011,cream,.2)
    }
    const eyeU=ribbon?.914:.846,eyeY=.145,er=ribbon?.031:.046
    const p=surface(eyeU,eyeY,side,.002)
    const orb=(dx,dy,dz,r,c,light=0)=>ball([p[0]+dx*er,p[1]+dy*er,p[2]+side*dz*er],[er*r,er*r,er*r*.66],c,light)
    const start=pos.length;
    orb(0,0,0,1.12,deep)
    orb(.03,0,.21,.99,cream)
    orb(.13,.06,.55,.81,ink)
    orb(.35,.36,1.06,.24,pearl,.7)
    orb(-.12,-.16,1.09,.095,rgb('8cdef4'),.4)
    eyes.push([start,pos.length,p[1]])
    if(!ribbon)dot(.799,-.277,.019,rgb('ff9981'),.12)
    stroke(Array.from({length:9},(_,j)=>surface(.916+j*.0104,-.16-.13*sin(j*pi/8),side,.004)),.005,ink)
    if(koi)stroke(Array.from({length:15},(_,j)=>[.479-.104*j/14,-.03-.154*sin(j*pi/23),side*(.053+.082*j/14)]),.009,deep,.19)
    const base=surface(ribbon?.84:.71,-.26,side)
    sail(side,(u,v)=>[base[0]-v*(ribbon?.105:.136+lady*.073)*(.78+.27*sin(u*pi)),base[1]-v*(.112*u+.03)+.018*sin(pi*u),base[2]+side*v*.045],5,tier===0?belly:accent,tier>=4?trim:cream)
    if(lady||ribbon)stroke(Array.from({length:20},(_,j)=>[base[0]-j*.021,base[1]-.04-.12*sin(j*.153),side*(.039+.01*sin(j*.51))]),.006,accent,.28)
  }
  const g=new T.BufferGeometry()
  for(const [name,values,n] of [['position',pos,3],['normal',norm,3],['color',colour,4],['lightMask',mask,3]])g.setAttribute(name,new T.Float32BufferAttribute(values,n))
  g.setIndex(index)
  g.computeBoundingBox()
  const bounds=g.boundingBox
  const length=bounds.max.x-bounds.min.x
  g.translate(-(bounds.max.x+bounds.min.x)/2,0,0)
  g.scale(1/length,1/length,1/length)
  const attr=g.attributes.position
  const coat=new Float32Array(attr.count*4)
  for(let j=0;j<attr.count;j++)coat.set([attr.getX(j),0,tier+1,0],4*j)
  g.setAttribute("coat",new T.BufferAttribute(coat,4))
  if(animate){
    const blink=new Float32Array(pos.length),kick=new Float32Array(pos.length)
    for(const [start,end,y] of eyes)for(let k=start+1;k<end;k+=3)blink[k]=.9*(y/length-attr.array[k])
    for(let k=0;k<attr.count;k++)kick[3*k+2]=.25*Math.min(0,attr.getX(k))**2
    g.morphTargetsRelative=true
    g.morphAttributes.position=[blink,kick].map(a=>new T.BufferAttribute(a,3))
  }
  g.computeBoundingSphere()
  return g
}
