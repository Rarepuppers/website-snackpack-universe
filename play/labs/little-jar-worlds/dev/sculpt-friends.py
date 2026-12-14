"""blender -b -t 2 --python dev/sculpt-friends.py. Export local, indexed, Y-up meshes."""
import bpy, bmesh, json, pathlib
from mathutils import Matrix, Euler
from math import sin, cos, pi
out={}
def oval(c,x,y,z,a,b,d,r=0,p=0,part='body',detail=12):
    mesh=bmesh.new()
    bmesh.ops.create_uvsphere(mesh,u_segments=detail,v_segments=detail//2+1,radius=1)
    bmesh.ops.triangulate(mesh,faces=list(mesh.faces))
    mesh.verts.index_update()
    m=Matrix.Translation((x,y,z))@Euler((p,0,r)).to_matrix().to_4x4()@Matrix.Diagonal((a,b,d,1))
    pts=[round(v) for vert in mesh.verts for v in m@vert.co]
    idx=[vert.index for f in mesh.faces for vert in f.verts]
    parts.append([part,c,pts,idx])
    mesh.free()
for name,coat,belly,accent in [('Ripple','41978b','ffe5b1','ffc04b'),('Saffron','dc8242','fff0bf','803726'),('Pico','253d54','fff6ca','ffa62e')]:
    parts=out[name]=[]
    bird=name=='Pico'
    fox=name=='Saffron'
    ink='241728'
    oval(coat,0,77,-12,75,78,76,detail=18)
    oval(belly,0,72,22,58,61,52)
    def face(*args):oval(*args,part='head')
    face(coat,0,151,19,97 if not bird else 84,75,76)
    for s in [-1,1]:
        oval(accent if bird else coat,44*s,15,22,31,16,42)
        oval('355d70' if bird else coat,69*s,73,-2,25,48,34,.21*s,-.35,'right' if s>0 else 'left')
        face(belly,28*s,136,67,48,42,31)
        face(ink,44*s,154,93,10,14,7)
        face('ffffff',42*s,159,100,4,5,3)
        face('f18b77',55*s,134,94,12,6,3)
        if fox:
            face(coat,65*s,214,0,36,72,27,-.38*s)
            face('ef9e8c',65*s,220,17,21,51,14,-.38*s)
        elif not bird:
            for j in range(3):
                face('ee7865',103*s,122+j*28,0,40,12,13,s*(j-1)*.45)
        else:
            face('49a798',s*22,218,-9,15,36,12,-.51*s)
    if bird:
        face(accent,0,131,124,31,26,58)
        face(ink,0,127,167,23,20,19)
        face('e46835',0,119,126,30,14,53)
    else:
        face(ink,0,133,100,11 if fox else 8,6,5)
        for j in range(3):face(accent,20*(j-1),201-abs(j-1)*4,72,5,8,3)
    oval(coat,34,53,-94,39,37,81,p=.26)
    oval(belly if fox else accent,65,79,-151,31,34,51,p=.58)
pathlib.Path(__file__).resolve().parents[1].joinpath('friends-mesh.js').write_text('// Blender source: dev/sculpt-friends.py\nexport const friends='+json.dumps(out,separators=(',',':'))+';\n')
