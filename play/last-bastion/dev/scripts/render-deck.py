"""Blender 4.5 background render. Run with --factory-startup --background --python."""
import bpy
from pathlib import Path

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 12
scene.render.resolution_x = scene.render.resolution_y = 768
scene.render.resolution_percentage = 100
scene.world = bpy.data.worlds.new("Ambient")
scene.world.color = (.13, .18, .25)

def surface(name, rgb):
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*rgb, 1)
    m.roughness = .74
    return m

steel = [surface("Gunmetal", (.038+i, .059+i, .083+i)) for i in (0, .004, .008)]
joint = surface("Joint", (.014,.022,.035))
trim = surface("Alloy", (.072,.093,.116))

def slab(x, y, w, h, z, material, bevel=.024):
    bpy.ops.mesh.primitive_cube_add(location=(x, y, z-.06))
    obj = bpy.context.object
    obj.dimensions = (w, h, .12)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.data.materials.append(material)
    mod = obj.modifiers.new("Edge", "BEVEL")
    mod.width = bevel
    mod.segments = 3

slab(0, 0, 10, 10, -.05, joint)
for row in range(4):
    for col in range(2):
        x, y = col*4-2, row*2-3
        slab(x, y, 3.97, 1.97, 0, steel[(col+row)%3])
        for side in (-1, 1):
            for dy in (-.85, .85):
                slab(x+side*1.81, y+dy, .12, .052, .004, joint, .012)
        if row == 1:
            slab(x, y+.62, 3.97, .09, .005, trim, .006)
            for i in range(8):
                slab(x-1.55+i*.09, y+.44, .04, .15, .006, joint, .005)

bpy.ops.object.light_add(type="SUN", rotation=(.6, -.45, .2))
bpy.context.object.data.energy = 1.12
bpy.ops.object.camera_add(location=(0,0,10))
scene.camera = bpy.context.object
scene.camera.data.type = "ORTHO"
scene.camera.data.ortho_scale = 8
scene.render.filepath = str(Path(__file__).resolve().parents[1] / "src/game/assets/hangar-deck.png")
bpy.ops.render.render(write_still=True)
