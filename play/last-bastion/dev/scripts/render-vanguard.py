"""Blender 4.5 background render. Run from dev. Keep original assets alongside the new sheets."""
import bpy, sys, random, math, pathlib
from mathutils import Vector, Euler
from math import sin, cos, pi
from collections import defaultdict
random.seed(34)
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene
s.render.engine='CYCLES'
s.cycles.samples=5
s.cycles.use_denoising=True
s.render.film_transparent=True
s.render.image_settings.file_format='WEBP'
s.render.image_settings.quality=95
s.render.image_settings.color_mode='RGBA'
s.world=bpy.data.worlds.new("Polar sky")
s.world.color=(.16,.23,.35)
s.view_settings.view_transform='AgX'
s.view_settings.look='AgX - Medium High Contrast'
bpy.ops.object.camera_add(location=(0,0,48))
s.camera=bpy.context.object
s.camera.data.type='ORTHO'
def sun(rot,color,energy):
    bpy.ops.object.light_add(type='SUN',rotation=rot)
    l=bpy.context.object.data;l.energy=energy;l.color=color;l.angle=.18
sun((.55,-.45,.2),(1,.86,.68),3.4)
sun((-.85,.65,-.6),(.24,.65,1),3)
mats=[]
def material(name,hex,light=0,metal=.55):
    m=bpy.data.materials.new(name);m.use_nodes=True
    p=m.node_tree.nodes['Principled BSDF'].inputs
    rgb=tuple((int(hex[i:i+2],16)/255)**2.2 for i in (0,2,4))+(1,)
    p['Base Color'].default_value=rgb;p['Metallic'].default_value=metal;p['Roughness'].default_value=.44
    p['Emission Color'].default_value=rgb;p['Emission Strength'].default_value=light
    mats.append(m);return len(mats)-1
dark=material('Gunmetal','182331')
blue=material('Battleship','416282')
rim=material('Pewter','93a9b8')
gold=material('Rescue','ed8c25')
ice=material('Reactor','36d9ff',3)
fire=material('Magma','ff501d',4)
toxin=material('Venom','91ff3f',3)
pink=material('Psionic','da44ff',3)
bone=material('Bone','e5ccb1')
flesh=material('Tendon','8e2449',0,.1)
black=material('Rubber','09121a',0,.05)
shell=material('Carapace','4b235c')
plate=material('Plate','324251')
grey=material('Cold steel','455368')
pale=material('Ivory','ece5c9')
green=material('Surgery','49efaa',2)
def reset():
    global batches
    batches=defaultdict(lambda:([],[]))
reset()
def part(x,y,z,w,h,d,m,rot=0,n=4,taper=1):
    verts,faces=batches[m];a=len(verts)
    mat=Euler((0,0,rot)).to_matrix() if isinstance(rot,(int,float)) else rot
    for side in [-1,1]:
        f=taper if side==1 else 1
        for i in range(n):
            angle=2*pi*i/n+pi/n
            q=1.414214 if n==4 else 1
            v=mat@Vector((w*cos(angle)*q*f/2,h*sin(angle)*q*f/2,side*d/2))+Vector((x,y,z))
            verts.append(tuple(origin+orientation@v))
    faces.extend([tuple(a+i for i in reversed(range(n))),tuple(a+n+i for i in range(n))])
    for i in range(n):
        j=(i+1)%n
        faces.append((a+i,a+j,a+n+j,a+n+i))
def rod(p,q,r,m,end=.68):
    v=Vector(q)-Vector(p)
    part(*((Vector(q)+Vector(p))/2),r,r,v.length,m,v.to_track_quat('Z','Y').to_matrix(),8,end)
def render(name,x,y,span):
    objs=[]
    for m,(verts,faces) in batches.items():
        mesh=bpy.data.meshes.new(str(m));mesh.from_pydata(verts,[],faces);mesh.update()
        obj=bpy.data.objects.new(str(m),mesh);s.collection.objects.link(obj);obj.data.materials.append(mats[m])
        bevel=obj.modifiers.new('Machined lip','BEVEL');bevel.width=.043;bevel.segments=2
        objs.append(obj)
    s.camera.data.ortho_scale=span
    s.render.resolution_x=x;s.render.resolution_y=y;s.render.resolution_percentage=100
    s.render.filepath=str(pathlib.Path('src/game/assets',name+'.webp').resolve())
    bpy.ops.render.render(write_still=True)
    for obj in objs:bpy.data.objects.remove(obj,do_unlink=True)
    reset()
if 'brood' in sys.argv:
    # Two alternating gaits in each direction of travel, four pairs per row.
    for species in range(16):
      body=[flesh,shell,plate,gold,shell,flesh,blue,green,blue,bone,flesh,grey,rim,shell,grey,gold][species]
      glow=[fire,pink,toxin,fire,pink,toxin,ice,toxin,ice,pink,fire,fire,ice,pink,fire,fire][species]
      for frame in range(4):
        origin=Vector(((species%2*4+frame-3.5)*10,(3.5-species//2)*10,0))
        orientation=Euler((.26,0,0)).to_matrix()
        span=1.48 if species in [3,5,8,10,12] else 1.08
        for k in [-1,1]:
          for j in range(2+species%3):
            stride=sin(frame*pi/2+j*pi+k*1.57)
            y=(j-(1+species%3)/2)*1.38
            joint=(k*(span+1+.32*stride),y,1.22)
            rod((k*.45,y*.4,1),joint,.92,body)
            rod(joint,(k*(span+2.43),y*1.25+stride*.62,-.2),.76,rim if species in [8,11,12,14] else bone,.06)
          if species in [0,3,4,6,7,13]:
            rod((k*1.16,-1.2,.7),(k*(.48+species%3*.48),-3.86,1.45),1.12,bone,.06)
          if species in [8,12,14,11]:
            part(k*2.14,0,1.46,1.22,4.57,1.29,body,n=8)
            part(k*2.14,-.6,2.22,.46,2.26,.26,glow)
        for j in range(4):
            y=j*1.24-1.8
            size=(1.2 if j==0 else span)*(2.2-.25*abs(j-1))
            part(0,y,1.25,size,2.5,1.45,body,n=10,taper=.7)
            part(0,y,2,.49,.65,.43,glow,n=8)
        if species in [2,5,9,10,15]:
            for k in [-1,0,1]:
                part(k*.99,1.68,.98+sin(frame*pi/2)*.2,1.52,2.26,2.2,glow,n=10,taper=.62)
        if species==14:rod((0,-1,1.58),(0,-4,1.58),.64,dark)
        for k in [-1,1]:part(k*.62,-2.54,1.7,.74,.72,.95,glow,n=8)
    render('vanguard-brood',2048,2048,80)
    sys.exit(0)

for row in range(4):
  for i in range(8):
    origin=Vector(((i-3.5)*10,(1.5-row)*10,0))
    orientation=Euler((.65,0,-.45 if not row else 0)).to_matrix()
    if not row:
        # Air carrier, sentry post, clinic, armoury, watchtower, beacon, refinery, citadel.
        light=[ice,ice,green,gold,fire,pink,toxin,fire][i]
        if i==0:
            part(0,0,1,5,2,1,blue,n=8,taper=.75)
            part(1,.1,1.6,2,1.6,.7,rim,n=8,taper=.55)
            part(1.4,0,1.88,1.1,1.26,.45,ice,n=8,taper=.7)
            for sign in [-1,1]:
                part(-.7,sign*1.6,.85,2.6,3,.36,rim,sign*.45,taper=.8)
                for a in [0,1]:
                    part(-1.2,sign*(1.8+a*.82),1,3,.74,.92,dark,taper=.8)
                    part(-2.8,sign*(1.8+a*.82),1,.4,.6,.65,ice)
        else:
            part(0,0,0,6.25,5.5,.5,dark,n=8)
            part(0,0,.28,5.85,5.1,.24,rim,n=8)
            part(0,0,.7,5.3,4.8,.85,blue,n=8,taper=.88)
            for k in [-1,1]:
                part(k*2.25,0,1,.68,4,1.1,dark)
                part(k*2.25,0,1.62,.44,3.15,.18,light)
                for j in range(5):part(k*1.72,-1.38+j*.68,1.25,.33,.32,.28,rim)
            if i==2:
                part(0,0,1.52,3.3,3.4,.88,pale,taper=.86)
                for w,h in [(2.5,.83),(.83,2.5)]:part(0,0,2,w,h,.14,green)
            elif i in [1,4,7]:
                part(0,0,1.7,3.1,3.2,1.4,grey,n=8,taper=.82)
                for k in [-1,1]:
                    part(k*.88,0,2.45,.92,2.5,1,blue)
                    part(k*.88,-1.78,2.5,.54,2.6,.54,rim)
                    part(k*.88,-3,2.5,.7,.58,.7,dark)
                    part(k*.88,-3.32,2.5,.42,.1,.42,light)
                    if i>1:part(k*1.85,1,1.85,.68,1,3.1,gold if i==4 else flesh)
                part(0,0,2.64,.54,1.55,.43,light)
                if i==7:
                    for k in [-1,0,1]:rod((k,0,2),(k*1.6,0,4.8),.8,fire,.1)
            else:
                for k in range(3 if i==6 else 1):
                    x=(k-1)*1.14 if i==6 else 0
                    d=1 if i==6 else 3
                    for j in range(6):part(x,0,1.4+j*.39,d,d,.4,light if j%2 else dark,n=10)
                    part(x,0,3.9,d,d,1,rim,n=8,taper=.2)
                    part(x,0,4.36,d*.46,d*.46,.3,light,n=8)
    else:
        phase=i*pi/4
        armour=[blue,shell,blue,flesh][row]
        glow=[ice,toxin,fire,pink][row]
        for k in [-1,1]:
            for j in range(row+1):
                y=1.55-j*3/row
                stride=sin(phase+j*pi+k*1.57)
                joint=(k*(2.4+.27*stride),y*1.55,1.45+.35*stride)
                tip=(k*(3.5+.3*stride),y*1.86+stride*.5,-.6)
                rod((k*.68,y*.63,.6),joint,1.08,armour)
                rod(joint,tip,.72,rim if row==2 else bone,.07)
                part(*joint,.76,.76,.6,glow,n=8,taper=.48)
            rod((k*.75,-1.7,.8),(k*1.55,-3.55,.3),.74,bone,.06)
            rod((k*.5,-2.2,.7),(k*.25,-3,.42),.4,flesh,.08)
        for j in range(5):
            w=3.6-abs(2-j)*.63
            y=-1.9+j*.98;z=.56+.12*cos(phase+j)
            part(0,y,z,w,1.84,1.45,armour,n=8,taper=.64)
            part(0,y,z+.74,.37,1,.23,glow,n=8)
            if row==3:rod((0,y,z+1),(0,y+.96,z+1.75),.69,bone,.05)
            if row==2:
                for k in [-1,1]:part(k*.69,y,z+.72,.46,.78,.34,gold)
        for k in [-1,1]:
            for j in range(3):part(k*(.35+j*.32),-2.52+j*.16,1.08,.38,.42,.37,glow,n=8)
if 'detail' not in sys.argv:render('vanguard-contacts',3072,1536,80)
else:reset()
orientation=Euler((0,0,0)).to_matrix()
for index in range(8):
    origin=Vector(((index%4-1.5)*16,(.5-index//4)*16,0))
    part(0,0,-.3,16.01,16.01,.46,black)
    for i in range(4):
      for j in range(4):
        x=i*4-6;y=j*4-6
        part(x,y,-.09,3.97,3.97,.22,dark)
        part(x,y,.04,3.9,3.9,.12,random.choice([plate]*5+[grey]))
        for k in [-1,1]:
          for l in [-1,1]:
            part(x+k*1.68,y+l*1.67,.103,.137,.137,.022,black,n=8)
            part(x+k*1.68,y+l*1.67,.12,.084,.084,.025,rim,n=6)
        for a in range(6):
            part(x+random.uniform(-1.4,1.4),y+random.uniform(-1.4,1.4),.102,random.uniform(.08,.7),.019,.006,grey,random.uniform(-1,1))
        if (i+j*2+index)%7==0:
            part(x,y,.11,2.25,.88,.05,dark)
            for a in range(11):part(x-1+a*.2,y,.16,.092,.7,.06,plate)
        if index in [2,3,7] and i==1:
            part(x+1.44,y,.12,.38,3.94,.025,gold if index!=7 else rim)
            if index==3:
                for a in range(6):part(x+1.44,y-1.65+a*.65,.14,.54,.26,.02,dark,-.55)
        if index in [4,5] and j==1:
            part(x,y,.14,3.98,1,.1,dark)
            for l in [-1,1]:part(x,y+l*.41,.18,3.96,.1,.12,grey)
            for a in range(14):part(x-1.85+a*.28,y,.26,.1,.67,.08,plate)
        if index==6 and (i+j)%4==0:
            part(x,y+1.5,.12,2,.32,.09,dark);part(x,y+1.5,.17,1.5,.09,.02,ice)
if 'detail' not in sys.argv:render('vanguard-deck',4096,2048,64)
else:reset()

# Combat rigs. Eight poses per stride, independently armoured shoulder and leg joints.
for row,(suit,mark,visor) in enumerate([(blue,gold,ice),(dark,rim,toxin),(flesh,gold,fire),(pale,flesh,green),(shell,bone,pink)]):
  for frame in range(8):
    origin=Vector(((frame-3.5)*10,(2-row)*10,0))
    orientation=Euler((.26,0,0)).to_matrix()
    size=[1,.84,1.13,.96,1][row]
    sway=sin(frame*pi/4);lift=abs(sway)*.2
    for k in [-1,1]:
        foot=(k*1.06*size,k*sway*1.58,.33+max(0,cos(frame*pi/4)*k)*.43)
        knee=(k*1.1*size,k*sway*.87-.53,1.52)
        rod((k*.74,0,2.26),knee,1.45,suit)
        rod(knee,foot,1.18,grey)
        part(*foot,1.23,1.84,.73,black,n=8,taper=.8)
        part(foot[0],foot[1]-.32,foot[2]+.35,1.1,.94,.48,suit,n=8)
        part(*knee,1.18,1.12,.84,mark,n=8,taper=.75)
        elbow=(k*2.26*size,.32-k*sway*.56,2.84)
        hand=(k*1.68*size,-1.36-k*sway*.56,3.1)
        rod((k*1.66,0,4.2),elbow,1.32,black)
        rod(elbow,hand,1.26,suit,.85)
        part(*hand,1.02,1.15,.85,black,n=8)
        for z,m,w in [(3.63,black,2),(4,suit,1.87),(4.4,mark,1.68),(4.55,suit,1.45)]:
            part(k*1.95*size,-.18*k*sway,z+lift,w*size,2.17,.57,m,n=8,taper=.86)
        for j in range(3):
            part(k*1.93*size,j*.35-.36-.18*k*sway,4.9+lift,1,.13,.08,visor if j==0 else rim)
        part(k*.8,1.24,3.54,1.16,1.54,1.77,grey,n=8)
        part(k*.8,1.65,4.46,.72,.58,.14,visor,n=8)
        if row==2:part(k*2.54,.53,4.28,.76,1.85,1.2,grey,n=8)
        if row==4:rod((k*2.09,.68,3.87),(k*2.38,2.71,5.4),.16,rim)
    part(0,.02,3.1,3.35,2.74,2.67,dark,n=8,taper=.92)
    part(0,-.48,4.12,3.12,2.24,1.22,suit,n=8,taper=.77)
    part(0,-.25,4.95,2.45,2.36,1.41,black,n=10,taper=.78)
    part(0,-.15,5.47,2.33,2.25,1.19,suit,n=10,taper=.72)
    part(0,-1.15,5.35,1.89,.96,.78,mark,n=8,taper=.74)
    part(0,-1.38,5.54,1.65,.56,.52,visor,n=8,taper=.75)
    part(0,0,6.1,.42,1.65,.1,mark)
    if row==3:part(0,0,6.13,1.41,.42,.12,mark)
    for k in [-1,1]:part(k*1.13,-.23,5.2,.4,1.06,.92,rim,n=8)
render('vanguard-suits',2048,1280,80)

# Wall bays and recessed machinery for the eight sector families.
for index in range(8):
  for kind in range(2):
    origin=Vector(((index-3.5)*8,(.5-kind)*8,0))
    orientation=Euler((0,0,0)).to_matrix()
    body,light=[(blue,ice),(grey,gold),(dark,fire),(pale,green),(rim,ice),(shell,toxin),(plate,pink),(flesh,fire)][index]
    part(0,0,-.1,8,7.95,.44,black)
    for k in [-1,1]:
        part(0,3.51*k,.3,8,.83,.8,body)
        part(0,3.25*k,.78,5,.13,.13,light)
        for j in [-1,1]:
            part(j*3.45,k*3.5,.78,.97,.73,.41,grey)
            part(j*3.45,k*3.5,1.03,.35,.35,.1,rim,n=6)
    if index==5:
        for j in range(10):
            x=random.uniform(-3,3);y=random.uniform(-2,2)
            part(x,y,.6,1.66,2.22,.95,flesh,n=9,taper=.46)
            part(x,y,1.09,.61,.93,.44,toxin,n=8,taper=.6)
    elif kind or index in [2,6]:
        for d,z,m in [(5.96,.26,body),(5.35,.56,black),(4.38,.7,grey),(3.6,.9,dark),(3.24,.97,light),(2.99,1.1,body),(1.4,1.26,rim)]:
            part(0,0,z,d,d,.22,m,n=16)
        for j in range(10):
            a=j*pi/5;part(2.09*cos(a),2.09*sin(a),1.4,1.06,.48,.18,plate,a+.52)
    else:
        for j in range(7):
            part(j-3,0,.4,.92,6,.65,body,n=8,taper=.82)
            for k in [-1,1]:part(j-3,k*2,.85,1,.38,.4,rim)
            part(j-3,0,.76,.13,2,.13,light if j%3==0 else dark)
render('vanguard-bays',3072,768,64)
