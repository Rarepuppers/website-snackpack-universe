"""Blender 4.5, --background --factory-startup --python scripts/render-convoy.py.
Eight seamless deck modules. Preserve the original hangar-deck for legacy runs."""
import bpy
from pathlib import Path
from math import pi
from random import Random

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.samples = 8
scene.render.resolution_x, scene.render.resolution_y = 2048, 1024
scene.render.resolution_percentage = 100
scene.world = bpy.data.worlds.new("Cool ambient")
scene.world.color = (.12, .17, .23)
rng = Random(31)

def material(name, color):
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*color, 1)
    m.roughness = .72
    return m

deck = [material("Blue steel", (.035+i, .055+i, .08+i)) for i in (0,.004,.008)]
seal = material("Rubber", (.012,.018,.026))
edge = material("Brushed alloy", (.074,.105,.13))
paint = material("Faded ochre", (.18,.098,.024))
light = material("Runway", (.026,.18,.22))
scar = material("Oxide", (.036,.026,.019))

def plate(x,y,w,h,z,m,angle=0):
    bpy.ops.mesh.primitive_cube_add(location=(x,y,z-.04))
    obj=bpy.context.object
    obj.dimensions=(w,h,.08)
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    obj.rotation_euler.z=angle
    obj.data.materials.append(m)
    mod=obj.modifiers.new("edge","BEVEL")
    mod.width=min(.022,w/6,h/6)
    mod.segments=2

plate(0,0,34,18,-.055,seal)
for i in range(8):
    x,y=(i%4)*8-12,4-(i//4)*8
    for row in range(4):
        for col in range(2):
            a,b=x+4*col-2,y+row*2-3
            plate(a,b,3.96,1.965,0,deck[(col+row+i)%3])
            for side in (-1,1):
                plate(a+side*1.76,b+.79,.18,.067,.004,seal)
                plate(a+side*1.76,b-.79,.18,.067,.004,seal)
    if i in (1,3,6):
        for s in (-1,1):
            plate(x+s*2,y, .105,7.7,.005,edge)
            plate(x+s*2,y, .055,7.55,.009,paint)
        for j in range(6):
            plate(x-1.65+j*.18,y+.62,.085,.37,.008,paint,-.38)
    if i in (2,5):
        for s in (-1,1):
            plate(x+s*2,y+1,2.8,.65,.012,seal)
            for j in range(14):
                plate(x+s*2-1.27+j*.195,y+1,.105,.57,.03,edge,-.16)
            plate(x+s*2,y+.55,1.1,.063,.012,light)
    if i in (4,6,7):
        for j in range(24):
            plate(x+rng.uniform(-1.65,1.65),y+rng.uniform(-1.7,1.7),
                  rng.uniform(.15,1.35),rng.uniform(.018,.06),.008+rng.random()*.004,
                  rng.choice([scar,seal,edge]),.44+rng.random()*.19)
    if i==7:
        for s in (-1,1):
            plate(x+s*2,y-2,1.2,1.1,.016,edge,pi/4)
            plate(x+s*2,y-2,1, .9,.027,deck[0],pi/4)
bpy.ops.object.light_add(type="SUN", rotation=(.6,-.45,.2))
bpy.context.object.data.energy=1.12
bpy.ops.object.camera_add(location=(0,0,20))
scene.camera=bpy.context.object
scene.camera.data.type="ORTHO"
scene.camera.data.ortho_scale=32
scene.render.image_settings.file_format="WEBP"
scene.render.image_settings.quality=94
scene.render.filepath=str(Path(__file__).resolve().parents[1]/"src/game/assets/convoy-deck.webp")
bpy.ops.render.render(write_still=True)
