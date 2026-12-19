"""Blender 4.5, run from dev. Use -- compact for the eight-pose low-effects sheet."""
from pathlib import Path
exec(Path('scripts/render-vanguard.py').read_text().split("if 'brood'")[0])
s.cycles.samples=4
# Fixed row groups keep encounter downloads independent. Use the original
# 8-frame strip on smaller GPUs and author long motion cycles for full detail.
groups=[('colonies',0,12),('foundry-life',12,28),('siege',28,38),('brood',38,54)]
compact='compact' in sys.argv
for group,start,end in ([('contacts',0,54)] if compact else groups):
  count=64 if group=='siege' else 32
  columns=20 if count==64 else 16
  frame_size=128 if count==64 else 96
  if compact:count,columns,frame_size=8,24,128
  rows=(end-start)*count//columns
  for i in range(start,end):
    mech=i in [3,9,10,11,12,13,14,15,16,32,36,49,52]
    human=i in [2,3,8,12,52]
    static=i in [6,9,14,16,17,26]
    boss=28<=i<=37
    glow=[ice,fire,pink,toxin,green][i%5]
    if i in [19,40,43,48]:glow=toxin
    if i in [20,52,53]:glow=fire
    body=([blue,plate,rim,grey][i%4] if mech else [shell,flesh,bone,plate,blue][i%5])
    trim=gold if boss or i==27 else rim if mech else bone
    for f in range(count):
        slot=(i-start)*count+f
        origin=Vector(((slot%columns-(columns-1)/2)*12,((rows-1)/2-slot//columns)*12,0))
        if compact:
            orientation=Euler((.23,0,0)).to_matrix()
            step=sin(f*pi/2) if f<4 else 0
            load=[0,0,0,0,.45,1,0,0][f]
            fall=max(0,f-5)*.5
        else:
            boundaries=[8,20,28,36,42,48,64] if boss else [4,12,16,20,23,26,32]
            mode=next(n for n,last in enumerate(boundaries) if f<last)
            first=boundaries[mode-1] if mode else 0
            t=(f-first)/(boundaries[mode]-first)
            arc=sin(t*pi)
            stride=sin(t*2*pi)
            step=stride if mode==1 else .16*stride
            load=[.1*stride,0,t,1-t,-.22*arc,-.32*arc,0][mode]
            fall=t if mode==6 else 0
            lean=(.18*stride if i in [15,49] else .055*step)+fall*.6
            orientation=Euler((.23+load*.26+fall*.7,lean,.08*step+fall*.55)).to_matrix()
            origin.y+=.22*step+load*.49-(arc*.9 if mode==3 else 0)
            if mode==5:origin.y+=.69*arc
            if mode==6:
                for j in range(6):
                    a=j*pi/3
                    part(4.6*t*cos(a),4.6*t*sin(a),.7,.62,.69,.62,trim if j%2 else glow,a+t)
            if i in [39,51] and mode in [2,3]:
                orientation=orientation@Euler((0,0,load*1.25)).to_matrix()
            if i in [31,35,47]:
                for j in range(6):
                    a=j*pi/3+load
                    part(3.52*cos(a),3.52*sin(a),.4,.7+load*.42,1.75,.7,glow,a,n=6)
            if i in [16,32,36,48,49]:
                for k in [-1,1]:
                    x=k*(2.58+load*.6)
                    rod((x,1,1),(x,-3.3-load,1.64),1.13,plate,1)
                    rod((x,-2,1.49),(x,-3.12-load,1.62),1.26,trim,1)
                    part(x,-2.5-load,2.39,.59,.47,.22,glow)
            if i in [11,33,46,50]:
                for k in [-1,1]:
                    for j in range(3):
                        part(k*(3.4+.53*load),j*1.68-1.5,2.4,1.54,2.6,1,trim,k*(.26+j*.26+load),n=6)
            if i in [30,42,44,45]:
                for k in [-1,1]:
                    rod((k*1.35,-1.1,1.5),(k*3.56,-3.2,1.9),.97,body)
                    rod((k*3.56,-3.2,1.9),(k*1.3,-4.8,1.2),1.24,trim,.04)
            if i in [34,37,41]:
                for k in [-1,1]:
                    part(k*2.4,-1.3,2.18,2.2,3.3,1.6,plate,k*.34,n=6)
                    rod((k*2.61,-2.12,2.58),(k*1.64,-4.86,1.7),1.45,bone,.05)
        size=(1.65 if boss or i in [4,41,43,46] else 1.16+.09*(i%3))*(1-.38*fall)
        for k in [-1,1]:
            if not static:
                legs=2 if human else 3 if i==38 else 2+i%3
                for j in range(legs):
                    y=(j-(legs-1)/2)*1.55
                    stride=k*(-1)**j*step
                    reach=(2.35 if human else 4.3)+fall*.5-load*.72
                    joint=(k*reach*.75,y+stride*.45,1.6-fall)
                    rod((0,y*.48,1),joint,1.24,body)
                    rod(joint,(k*reach,y+stride*.93-.46,0),.97,trim,.68 if mech or human else .07)
            if i in [0,1,4,7,22,23,28,29,30,34,37,38,41,42,44,45,51]:
                rod((k*1.5,-1.1,1),(k*(.87+load+i%3*.37),-4.44,1.2),1.42,trim,.06)
            if mech or i in [46,50]:
                part(k*2.24,0,1.65,1.8,4.7,1.45,body,k*load*.45,n=6)
                part(k*2.24,-.4,2.45,.48,2.82,.38,glow,k*load*.45)
            if boss or i in [24,25,50]:
                for j in range(2+i%3):
                    rod((k*1.6,j-1,1.28),(k*(4-j*.38),j*1.12+.6,2.4),1.14,trim,.04)
        for j in range(3 if human else 5):
            y=j*1.27-2.21+load*.56
            w=size*(2.45-.34*abs(j-(i%3+1)))
            part(0,y,1-fall,w,2.35,1.9,body,n=6 if mech else 10,taper=.68)
            part(0,y,2-fall,.52+load*.38,.73,.32,glow,n=8)
        if i in [5,6,17,18,19,20,26,29,35,40,43,47,48,53]:
            for j in range(3+i%4):
                a=j*2*pi/(3+i%4)
                part(1.54*cos(a),1.32+1.42*sin(a),1.92,1.55+load,1.8+load,1.35,glow,n=9,taper=.58)
        if human or i in [16,48]:
            rod((1,-.3,2),(1,-4.89 if i==52 else -3.8,2),.87,dark)
            part(1,-3.4,2.5,.31,.84,.23,glow)
        if static or boss:
            part(0,0,2.2,3.4,3.4,.7,trim,n=6+i%4)
            part(0,0,2.68,2+load,2+load,.44,glow,n=6)
        for k in [-1,1]:part(k*.61,-2.68,1.85-fall,.93,.7,.58,glow,n=8)
  render('ascendancy-'+group,columns*frame_size,rows*frame_size,max(columns,rows)*12)
