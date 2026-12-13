"""Blender --background --python dev/make-farm-shops.py -- <master directory>.
Procedural masters. Blender -Y faces the camera. Each GLB is batched in assets.js.
"""
import bpy, math, sys
from pathlib import Path

out = Path(__file__).resolve().parents[1] / "assets/models/props"
masters = Path(sys.argv[sys.argv.index("--") + 1])
masters.mkdir(parents=True, exist_ok=True)
cream, dark, amber, berry = "FFF0BC", "54332D", "F6A537", "CF4932"

def finish(hexcolor, bevel=0):
    obj = bpy.context.object
    mat = bpy.data.materials.get(hexcolor)
    if not mat:
        mat = bpy.data.materials.new(hexcolor)
        mat.use_nodes = True
        mat.node_tree.nodes.get("Principled BSDF").inputs["Base Color"].default_value = [pow(v / 255, 2.2) for v in bytes.fromhex(hexcolor)] + [1]
    obj.data.materials.append(mat)
    if bevel:
        mod = obj.modifiers.new("Edge light", "BEVEL")
        mod.width, mod.segments = bevel, 1
    return obj

def box(x,y,z,w,d,h,color,tilt=0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x,y,z))
    obj = bpy.context.object
    obj.dimensions = w,d,h
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    obj.rotation_euler.x = tilt
    return finish(color, .035)

def oval(x,y,z,w,d,h,color):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2,location=(x,y,z))
    obj = finish(color)
    obj.scale = w,d,h
    return obj

for kind,paint in [("oven","B94431"),("coop","34796D"),("creamery","327895")]:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    box(0,0,1,5,2.8,3.8,paint)
    box(0,-1.43,1.69,4.35,.14,1.86,dark)
    box(0,-1.62,.78,4.9,.68,.22,amber)
    for i in (-1,1):
        box(2.3*i,-1.5,1.55,.18,.24,3.12,cream)
        box(0, .95*i,3.35,5.65,2.27,.24,dark,-.5*i)
    for i in range(-5,6):
        x=i*.49
        color=cream if i%2 else amber
        box(x,-1.94,2.57,.5,1.31,.12,color,.34)
        box(x,-2.54,2.24,.5,.12,.31,color)
    for i in range(-3,4):
        x=i*.56
        if kind=="creamery":
            box(x,-1.64,1.15,.48,.42,.54,amber)
            oval(x,-1.86,1.18,.1,.025,.1,"BD6B29")
        elif kind=="oven":
            oval(x,-1.65,1.19,.22,.22,.49,amber).rotation_euler.y=.33
        else:
            oval(x,-1.7,1.14,.21,.2,.29,cream)
    if kind=="oven":
        for i in (1.56,2.16):
            box(i,0,4,.48,.5,2.25,berry)
            box(i,0,5.12,.64,.68,.25,cream)
        oval(0,-1.5,3.96,1.34,.43,.57,amber)
        for i in (-.54,0,.54):
            oval(i,-1.89,4.1,.08,.05,.27,cream).rotation_euler.y=.44
    elif kind=="coop":
        oval(0,-1.51,4,.87,.44,.79,cream)
        for i in (-.34,0,.34):
            oval(i,-1.52,4.73,.22,.21,.31,berry)
        for i in (-.32,.32):
            oval(i,-1.94,4.09,.096,.08,.12,dark)
        oval(0,-1.99,3.86,.23,.2,.13,amber)
    else:
        bpy.ops.mesh.primitive_cylinder_add(vertices=18,radius=1.03,depth=.4,location=(0,-1.62,4),rotation=(math.pi/2,0,0))
        finish(amber,.05)
        for x,z,r in [(-.45,4,.23),(.24,4.5,.16),(.33,3.68,.26)]:
            oval(x,-1.83,z,r,.05,r,"BC6626")
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(masters/(kind+".blend")))
    bpy.ops.export_scene.gltf(filepath=str(out/("shop_"+kind+".glb")),export_apply=True,export_format="GLB")
