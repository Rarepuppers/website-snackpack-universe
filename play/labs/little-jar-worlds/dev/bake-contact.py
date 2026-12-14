"""Run blender -b --python-exit-code 1 -P dev/bake-contact.py in the labs game.
One ambient visibility byte per vertex in the original mesh order.
"""
import base64
import json
import math
from pathlib import Path
import struct
from mathutils import Vector
from mathutils.bvhtree import BVHTree

root = Path(__file__).resolve().parent.parent
samples = 80
rays = []
for i in range(samples):
    a, r = i * 2.39996323, math.sqrt((i + .5) / samples)
    rays.append(Vector((r * math.cos(a), r * math.sin(a), math.sqrt(1 - r*r))))

def bake(parts):
    verts, faces, offsets = [], [], []
    for name, n, packet in parts:
        if name.startswith('glow'):
            continue
        start = len(verts)
        offsets.append((name, start, n))
        raw = base64.b64decode(packet)
        for k in range(n):
            verts.append(Vector(struct.unpack_from('<hhh', raw, k * 9)) / 10000.)
        for tri in struct.iter_unpack('<HHH', raw[n * 9:]):
            faces.append(tuple(start + j for j in tri))
    tree = BVHTree.FromPolygons(verts, faces, all_triangles=True)
    normals = [Vector((0,0,0)) for _ in verts]
    for a,b,c in faces:
        normal = (verts[b]-verts[a]).cross(verts[c]-verts[a])
        for index in (a,b,c):
            normals[index] += normal
    values = bytearray()
    for point, normal in zip(verts,normals):
        if normal.length < 1e-10:
            values.append(255)
            continue
        normal.normalize()
        basis = normal.to_track_quat('Z','Y')
        origin = point + normal * .00065
        covered = 0
        for ray in rays:
            _,_,hit,d = tree.ray_cast(origin,basis @ ray,.103)
            if hit is not None:
                covered += (1-d/.103)**2
        values.append(round(255*(1-covered/samples)))
    return {name:base64.b64encode(values[i:i+n]).decode() for name,i,n in offsets}

shades = {}
for file in ['woodland-mesh.js','homes-mesh.js']:
    models = json.loads((root/file).read_text().split(' = ',1)[1].strip().rstrip(';'))
    for name,model in models.items():
        shades[name] = {}
        # Never bake the next growth stage into the current one.
        for stage in range(1,model['stages']+1):
            parts = [p for p in model['parts'] if model['stages']==1 or p[0].endswith('_'+str(stage))]
            shades[name].update(bake(parts))
packet = json.dumps(shades,separators=(',',':'))
(root/'contact-mesh.js').write_text('// Generated with dev/bake-contact.py\nexport const visibility = '+packet+';\n')
print(len(shades), 'models,',len(packet),'bytes')
