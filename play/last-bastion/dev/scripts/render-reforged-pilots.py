# Run with Blender from dev. Preserve the Vanguard rigs and their original render.
from pathlib import Path
base=Path('scripts/render-vanguard.py').read_text()
exec(base.split("if 'brood'")[0])
rig=base[base.index('for row,(suit'):base.index("render('vanguard-suits'")]
rig=rig.replace('range(8):','range(12):').replace('frame-3.5','frame-5.5')
rig=rig.replace('    for k in [-1,1]:','''    active=frame>=8
    deploy=sin((frame-7)*pi/5) if active else 0
    if active:
        sway=0
        orientation=Euler((.26+deploy*.19,0,0)).to_matrix()
    for k in [-1,1]:
        # Hinged backpack fins and exhaust.
        wing=k*(1.47+deploy*.76)
        rod((k*.95,1.21,3.64),(wing,2.73,4.12+deploy),.78,suit)
        part(wing,2.55,4.46+deploy,.88,1.04,.32,mark,k*.31,n=6)
        part(wing,2.54,4.67+deploy,.48,.73,.15,visor,k*.31,n=6)
        if active:rod((wing,2.91,4.15),(wing,3.12+deploy*1.41,4.1),.54,visor,.01)
        if row==0:
            for q in range(3):part(k*2.79,-.87+q*.42,4.58,.42,.32,.63,gold,n=6)
        if row==1:rod((k*.91,.48,5.52),(k*1.54,2.15,6.28),.3,visor)
        if row==2:
            for j in range(2):part(k*3.09,.94-j*1.26,4.85,.85,1.14,.36,mark,n=6)
        if row==3:
            for w,h in [(1.22,.32),(.32,1.22)]:part(k*1.94,0,5.15+lift,w,h,.13,flesh)
        if row==4:part(k*2.38,2.71,5.4,.57,.57,.57,visor,n=8)
''')
exec(rig)
render('reforged-suits',3072,1280,120)
