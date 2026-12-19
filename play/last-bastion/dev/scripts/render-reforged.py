"""Blender 4.5 from dev. Run with -- sample, then without for all models.
Keep the Ascendancy geometry library and all previous rendered masters intact."""
from pathlib import Path
import sys
sample="sample" in sys.argv
roster={0,38,41,40,52,53,49,29}
selection={'marauder-ar','scattergun','bulwark-rotary-cannon','plasma-saber','cryo-lance','tesla-coil','grenade-tube','sentry-stake'}
exec(Path("scripts/render-ascendancy.py").read_text().split("for i,name in enumerate(ids):")[0])
copper=material('Anodised','bd5232')
jade=material('Ceramic','2b807b')
clay=material('Chitin','a34931')
pearl=material('Pearlescent','a9d5e4')
brass=material('Brass','c79a52')
moss=material('Olive','69703b')
ruby=material('Laser','ff2840',4)
def detail(i,name,e,f):
    global origin,orientation
    origin=Vector(((2*(i%6)+e-5.5)*12,(5.5-i//6)*12,0))
    orientation=Euler((.40,-.13,.5)).to_matrix()
    m=brass if e else [blue,moss,copper,grey,plate,jade][i%6]
    c=[ice,fire,toxin,pink,green][i%5]
    if i in range(31,36) or i in [23,27,57,65]:c=fire
    if i in range(36,44) or i in [25,61,63,66]:c=ice
    if i in range(44,53) or i in [28,62,67]:c=toxin
    r=[0,1,.62,.23][f]
    if name in ['tesla-coil','event-horizon','glacier-ward','ion-net','reactor-vent','hive-cloud','wisp-battery','spore-mine','shock-web','frostbite-array'] or i in [54,64,65]:
        arms=3+i%4
        for j in range(arms):
            a=2*pi*j/arms+f*pi/(2*arms)
            x,y=cos(a),sin(a)
            rod((x*1.3,y*1.3,2.3),(x*3.9,y*3.9,1.8),.48,m,.68)
            part(x*3.7,y*3.7,2.2,1.4,.96,1.11,brass if e else rim,a,n=6)
            part(x*3.78,y*3.78,2.96,.9,.42,.4,c,a,n=6)
            if r:rod((x*3.78,y*3.78,2.96),(x*4.4-y*r,y*4.4+x*r,3),.16,c,.1)
        return
    if 53<=i<=68:
        if i in [53,60,68,55,56,67]:
            for k in [-1,1]:
                rod((-1,k*.51,1),(5.13,k*.05,1),.46+r*.23,pink if i==60 else c,.06)
                if e:rod((-1.51,k*.91,1),(3.1,k*1.27,1),.42,brass,.04)
        for j in range(3+i%4):
            part(-4.65+j*.52,0,.61,.28,.9,.37,m,-.29)
        part(-1.4,0,1,1,1,.49,m,n=8)
        part(-1.4,0,1.35,.51,.51,.41,c,n=6)
        return
    if name=='sentry-stake' or name=='auxiliary-drone':
        for k in [-1,1]:
            rod((-1,k*1.1,1),(-2.93,k*3.6,1),.89,grey)
            part(-2.94,k*3.6,1.4,1.76,1.1,.59,m,k*.62,n=6)
            part(-2.94,k*3.6,1.8,.64,.38,.24,c,k*.62)
    if name in ['cryo-lance','polar-beam','glacier-drill','storm-coil-beam','railspike','fission-lance','emberlance','sunray','torchline','bile-lance']:
        for k in [-1,1]:
            rod((-.35,k*1.25,1.51),(4.8,k*(.85+r*.41),1.6),.86,m,.14)
            for j in range(3+i%3):
                part(.29+j*.65,k*1.08,1.94,.31,.98,.45,pearl if j%2 else c,k*.29)
        rod((.13,0,1.35),(5.25,0,1.44),.59+r*.23,c,.24)
    if name in ['bulwark-rotary-cannon','scattergun','marauder-ar','seeker-swarm','grenade-tube','bunker-buster','cryo-mortar','concussion-drum','caustic-shell','corrosive-lobber']:
        rotary=i==4
        for k in [-1,1] if e or i==2 else [0]:
            y=k*(1.27 if rotary else .91)
            for j in range(6 if rotary else 1):
                a=j*pi/3+f*pi/12
                u=y+(.87*cos(a) if rotary else 0)
                v=1.15+(.87*sin(a) if rotary else 0)
                w=.68 if rotary else 1.21 if i<5 else 1.83
                rod((.36,u,v),(4.9-.48*r,u,v),w,plate,1)
                rod((3.36-.48*r,u,v),(4.21-.48*r,u,v),w*1.2,m,1)
                rod((4.39-.48*r,u,v),(4.58-.48*r,u,v),w*1.06,c,1)
            if rotary:
                for x in [1.45,3.22]:rod((x,y,1.15),(x+.32,y,1.15),2.57,m,1)
    for j in range(4+i%3):
        part(-2.53+.47*j,1.42,1.05,.37,.41,.37,rim if j%2 else m)
    part(-1.48-r*.41,.19,1.84,3.12,1.53,.47,m,-.06,n=6)
    part(-1.54-r*.41,.19,2.19,2.31,.55,.22,black)
    for j in range(2+i%5):
        part(-2.34+j*.35-r*.41,.19,2.4,.19,.41,.18,c,.26)
    if i%3==1 or e:
        rod((-2.56,1.71,1.34),(.42,1.71,1.34),.71,black,1.52)
        rod((.39,1.71,1.34),(.59,1.71,1.34),1.11,c,1)
    if i in [1,4,23,24,29,46]:
        for j in range(7):
            a=j*.24+f*.08
            part(-1.85-1.75*sin(a),-1.26-1.75*(1-cos(a)),1.8,.41,.78,.42,brass,-a)
    if e:
        for k in [-1,1]:
            rod((-.45,k*1.33,1.57),(2.95,k*(2.26+r*.26),1.68),.93,gold,.18)
            part(-.53,k*1.38,2.13,1.23,.87,.31,c,k*.32,n=6)
    if f==1:
        for k in [-1,0,1]:rod((4.02,0,1.66),(5.32,k*.71,1.66),.51,fire if i<10 else c,.02)
if "contacts" not in sys.argv:
    for f in range(4):
        for i,name in enumerate(ids):
            if sample and name not in selection:continue
            for e in range(2):
                gun(i,name,e)
                detail(i,name,e,f)
        dim=3072 if not f else 1536
        s.cycles.samples=6 if not f else 3
        render("reforged-arms-"+str(f),dim,dim,144)
