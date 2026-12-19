"""Render from dev with Blender 4.5. Six independent articulated enemy rigs."""
from pathlib import Path
exec(Path("scripts/render-vanguard.py").read_text().split("if 'brood'")[0])
s.cycles.samples=6
for row in range(6):
  for f in range(8):
    origin=Vector(((f-3.5)*12,(2.5-row)*12,0))
    t=sin(f*pi/4)
    orientation=Euler((.32+t*.06,0,.08*t)).to_matrix()
    skin=[flesh,grey,blue,shell,plate,flesh][row]
    power=[fire,ice,pink,fire,gold,toxin][row]
    for k in [-1,1]:
      for i in range([3,2,1,4,2,4][row]):
        x=2.5+.45*cos(i*2)
        y=i*1.23-1.75
        joint=(x*k,y+.4*t*k,1.85)
        end=((x+1.44)*k,y-.74+t*(-1)**i*k,.32+.38*max(0,t*k*(-1)**i))
        rod((k*.83,y*.4,1.4),joint,.9,skin)
        rod(joint,end,.72,rim if row in [1,2,4] else bone,.12)
        part(*joint,1.12,1.17,.72,skin,n=6)
        part(*joint,.52,.64,.96,power,n=6)
      if row in [1,2]:
        x=k*1.94
        rod((x,1,2.5),(x,-3.86+.34*t,2.34),1.03,plate)
        part(x,-2.6+.34*t,2.95,.36,2.14,.23,power)
        part(x,1.6,2.82,1.5,2.12,.97,skin,n=6)
      else:
        a=(k*(1.86+t*.21),-2.69,1.67)
        rod((k*1.15,-.88,2),a,1.14,skin)
        rod(a,(k*(.6-.31*t),-4,2.04),.77,bone if row!=4 else gold,.06)
    for j in range(4):
      y=2.37-j*1.19
      part(0,y,1.84,3.33-j*.12,2.31,1.47,skin,n=9,taper=.57)
      part(0,y,2.66,2.1,.65,.32,rim if row in [1,2,4] else bone,n=6)
      part(0,y,2.88,1.52,.32,.19,power,n=6)
    if row in [3,5]:
      for i in range(7):
        a=i*2*pi/7
        x,y=2*cos(a),1.7+1.33*sin(a)
        part(x,y,2.44,1.92,2,1.55,skin,n=10,taper=.59)
        part(x,y,3.19,1.22+.33*t,1.28+.33*t,.61,power,n=9,taper=.46)
    if row==4:
      for j in range(5):
        part(0,2-j*.83,3,4.35,.97,.58,grey,n=6)
        part(0,2-j*.83,3.35,3.26,.14,.11,gold)
    part(0,-1.7,3,2.67,2.12,1.58,skin,n=8,taper=.64)
    for k in [-1,1]:
      part(k*.6,-2.49,3.45,.89,.56,.48,power,k*.31,n=6)
      if row==2:rod((k*.69,-1.18,3.51),(k*1.76,1.7,4.13),.52,gold,.09)
render('exodus-guardians',1536,1152,96)
