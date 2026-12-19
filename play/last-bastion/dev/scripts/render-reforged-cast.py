"""Blender 4.5, run from dev. Reforged. Use -- sample for initial production review."""
from pathlib import Path
exec(Path('scripts/render-vanguard.py').read_text().split("if 'brood'")[0])
s.cycles.samples=4
sample="sample" in sys.argv
ruby=material('Visor','ff2840',4)
clay=material('Chitin','913432')
jade=material('Iridescent','368e88')
brass=material('Oxide','d58b47')
carapace=material('Midnight','20253d')
def shell3(x,y,z,w,h,d,m):
    part(x,y,z,w,h,d,m,n=10,taper=.42)
    part(x,y,z-d*.24,w*.94,h*.94,d*.57,m,n=10,taper=1.07)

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
    if sample and i not in {0,38,41,40,52,53,49,29}:continue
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
        # Each limb has two rigid segments and a hinged claw.
        size=(1.56 if boss or i in [4,41,43,46] else 1.08+.09*(i%3))*(1-.38*fall)
        strike=arc if not compact and mode==3 else 0
        if i in [0,38,29,41]:body=[jade,clay,shell,plate][[0,38,29,41].index(i)]
        if i==52:glow=ruby
        if i in [49,15]:body=grey
        for k in [-1,1]:
            if not static and i not in [15,49]:
                legs=2 if human else 3 if i in [0,38,41,29] else 2+i%3
                for j in range(legs):
                    y=(j-(legs-1)/2)*1.58
                    stride=k*(-1)**j*step
                    reach=(2.25 if human else 4.42)+fall*.5-load*.64
                    joint=(k*reach*.74,y*1.27+stride*.6,1.53-fall)
                    tip=(k*reach,y*1.68+stride*.81-.6,.15)
                    rod((0,y*.48,1),joint,1.05,body)
                    rod(joint,tip,.83,trim,.23 if not human else .75)
                    shell3(*joint,.91,.96,.75,plate if mech else body)
                    rod(tip,(tip[0]-k*.22,tip[1]-.79,.24),.42,bone,.03)
            if i in [15,49]:
                part(k*3.18,.34,1.22,3.55,3.55,1.34,body,n=12)
                part(k*3.18,.34,2,2.76,2.76,.28,black,n=12)
                for j in range(3):
                    a=j*2*pi/3+t*pi
                    rod((k*3.18,.34,2.21),(k*3.18+cos(a)*1.29,.34+sin(a)*1.29,2.24),.45,rim,.41)
                part(k*3.18,.34,2.38,.87,.87,.4,glow,n=8)
            if i in [0,1,4,7,22,23,28,29,30,34,37,38,41,42,44,45,51]:
                claw=(k*(2.03+load*.8),-2.88-strike*.79,1.59)
                rod((k*.89,-1.3,1),claw,1.37,body,.84)
                rod(claw,(k*(.52+load),-4.26-strike,1.42),.89,trim,.02)
            if mech or human or i in [46,50]:
                part(k*1.83,-.57,1.9,1.97,2.6,1.65,body,k*load*.45,n=6,taper=.71)
                part(k*1.83,-.81,2.82,.47,1.58,.3,glow,k*load*.45)
            if boss or i in [24,25,50,41]:
                for j in range(2+i%3):
                    rod((k*1.6,j-1,1.28),(k*(4-j*.38),j*1.12+.6,2.4),1.14,trim,.04)
        if human:
            part(0,0,1.18,3.1,4,1.65,plate,n=6)
            shell3(0,-1.22,2.51,2.35,2.61,1.85,body)
            part(0,-2.18,3.02,1.83,.58,.44,black,n=6)
            part(.08,-2.23,3.31,1.45,.22,.3,glow)
            for j in range(3):part(0,.37+j*.56,2.11,2.21-j*.24,.44,.52,rim)
            rod((1.61,.48,2.82),(1.61,-4.69+strike*.54,2.82),.81,dark)
            part(1.61,-2.09,3.35,.65,1.73,.37,brass)
            if i==52:part(1.61,-3.05,3.48,.54,.49,.27,ruby)
            continue
        for j in range(4):
            y=j*1.39-1.8+load*.54
            w=size*(2.44-.31*abs(j-(i%3+1)))
            shell3(0,y,1.34-fall,w,2.68,2.18,body)
            for k in [-1,1]:
                part(k*w*.28,y,2.41-fall,w*.58,1.14,.64,carapace if j%2 else body,k*.31,n=6,taper=.69)
            part(0,y,2.75-fall,.42+load*.24,.83,.33,glow,n=6)
        if i in [5,6,17,18,19,20,26,29,35,40,43,47,48,53]:
            for j in range(3+i%4):
                a=j*2*pi/(3+i%4)
                x,y=1.66*cos(a),1.55+1.42*sin(a)
                shell3(x,y,2.22,1.65+load,1.8+load,1.48,flesh)
                shell3(x,y,2.97,1.05+load,1.2+load,1.03,glow)
        if static or boss:
            for j in range(5+i%5):
                a=j*2*pi/(5+i%5)+load*.37
                part(1.94*cos(a),1.94*sin(a),2.76,1.37,1.02,.76,trim,a,n=6,taper=.48)
            shell3(0,0,2.81,2.42,2.62,1.68,carapace)
            part(0,0,3.71,1.52+load,1.52+load,.43,glow,n=6)
        for k in [-1,1]:
            for j in range(1+i%3):
                part(k*(.53+j*.47),-2.58+j*.23,2.45-fall,.58,.95,.57,glow,k*.31,n=8)
  render('reforged-'+group,columns*frame_size,rows*frame_size,max(columns,rows)*12)
