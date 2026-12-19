"""Run in Blender from dev. Reuse the Vanguard material library and camera."""
from pathlib import Path
import re
exec(Path("scripts/render-vanguard.py").read_text().split("if 'brood'")[0])
ids=re.findall(r'^  "([\w-]+)":',Path('src/game/content/Ascendancy.ts').read_text(),re.M)
assert len(ids)==72
s.cycles.samples=8
def gun(i,name,e):
    global origin,orientation
    origin=Vector(((2*(i%6)+e-5.5)*12,(5.5-i//6)*12,0))
    orientation=Euler((.45,-.12,.49)).to_matrix()
    c=[ice,fire,toxin,pink,green][i%5] if i<31 else fire if i<36 else ice if i<44 else toxin if i<53 else [pink,ice,fire,green][i%4]
    if name in ['plasma-saber','event-horizon','shock-baton','arc-saw']:c=pink
    if name in ['winter-axe','ice-pick','rime-cleaver','cryo-mortar']:c=ice
    if name in ['sun-wheel','fire-axe','grenade-tube','meteor-rack']:c=fire
    if name in ['venom-shiv','blight-scythe','caustic-shell']:c=toxin
    coat=gold if e else [blue,rim,grey,plate,bone][i//3%5]
    if 53<=i<=68:
        if name in ['combat-knife','machete','venom-shiv']:
            for j in range(5):part(-3.9+j*.57,0,.1,.48,1.04,.85,black if j%2 else coat,-.15)
            part(-1.35,0,0,.38,2.23,.88,coat)
            w=1.94 if name=='machete' else 1.28
            part(.64,.12,0,4.1,w,.53,coat,n=6)
            rod((-1,-.48,.25),(4.56,.14,.21),.64,c,.025)
            rod((1,.4,0),(4.56,.14,.21),1.14,rim,.04)
            for j in range(3+i%3):part(-.88+j*.55,.62,.25,.45,.64,.46,c if e else plate,.55)
            if e:rod((-1,-.78,0),(3.5,-1.15,.1),.56,c,.05)
            return
        if name in ['breaching-maul','shock-baton','ice-pick','blight-scythe','thunder-pike']:
            rod((-5,0,0),(3.25,0,0),.93,plate,.86)
            for j in range(5):part(-4.7+j*.64,0,0,.26,1,1,coat)
            if name=='breaching-maul':
                part(2.41,0,.4,3.2,4.58,1.86,coat,n=6)
                for k in [-1,1]:part(2.41,k*2.24,.55,3.45,1,2,grey)
            elif name in ['ice-pick','blight-scythe']:
                rod((2.68,1.86,0),(3.72,-2,0),1.24,coat,.8)
                rod((3.72,-2,0),(-1.68 if name=='blight-scythe' else 2.3,-3.92,0),1.05,c,.045)
            else:
                for k in [-1,1]:rod((1.33,k*.8,0),(5.18,k*(.69 if name=='shock-baton' else 0),0),.88,c,.15)
            for j in range(5 if e else 2):part(2.84-j*.42,0,1.45,.24,1.45,.38,c)
            return
        disc=i in [54,64,65]
        if disc:
            teeth={54:16,64:8,65:12}[i]
            for j in range(teeth):
                a=j*2*pi/teeth
                part(3.1*cos(a),3.1*sin(a),0,1.6,.92,.45,c if e else rim,a+.58)
            for radius,z,m in [(6,.2,plate),(5,.5,coat),(3,.8,black),(2,1,c)]:
                part(0,0,z,radius,radius,.42,m,n=12)
            return
        rod((-5,0,0),(-1,0,0),.8,black)
        for j in range(6):part(-4.8+j*.56,0,0,.19,1,1,coat)
        part(-1.5,0,0,.56,3,1,coat)
        axe=i in [57,59,61,62,66]
        rod((-1.4,0,0),(5,0,0),1.4,coat,.08 if not axe else .65)
        for k in [-1,1] if e or axe else [1]:
            rod((-1,k*.55,.3),(4.9,k*.06,.3),.49,c,.12)
            if axe:part(3,k*1.1,0,2.35,2,.95,rim,k*.42,n=6)
            if e:rod((-1.5,k*1.4,0),(1,k*1.85,0),.56,c,.05)
        return
    barrels={2:2,4:5,23:1,11:3,70:2,71:2}.get(i,1+i%3)
    if name in ['event-horizon','tesla-coil','glacier-ward','wisp-battery','reactor-vent','ion-net','spore-mine','shock-web','hive-cloud','frostbite-array']:
        nodes=3+i%5
        for j in range(nodes):
            a=j*2*pi/nodes
            x,y=3.26*cos(a),3.26*sin(a)
            rod((0,0,0),(x,y,0),1.35,plate,.72)
            part(x,y,.6,1.85,1.44,1.1,coat,a,n=6)
            part(x,y,1.31,1.18,.48,.56,c,a,n=8)
            if e:rod((x,y,.45),(x-y*.56,y+x*.56,.6),.82,gold,.045)
        for radius,z,m in [(5,.4,plate),(4.26,.86,coat),(3.48,1.12,dark),(2.56,1.36,c),(1.84,1.55,black if name=='event-horizon' else rim)]:
            part(0,0,z,radius,radius,.67,m,n=8 if i%2 else 16)
        if name=='tesla-coil':
            for j in range(5):part(0,.31*j,2+j*.48,2.74-.29*j,2.74-.29*j,.26,c if j%2 else coat,n=12)
        return
    if i==71:
        for k in [-1,1]:
            part(-1,k*2,0,4,2,1,coat,n=6)
            part(-1,k*2,.7,2,2,.45,c,n=12)
    elif i==70:
        for k in [-1,1]:rod((-1,0,0),(-4,k*3,0),1.1,rim)
        part(-1,0,0,4,4,1,plate,n=12)
    else:
        part(-3.6,.32,0,2.7,1.38,1,plate,-.08)
        part(-4.75,.1,0,.65,2,1,coat,-.15)
        part(-2,-1,0,.96,2.6,1,black,-.41)
        part(-.12,-1.2,0,1.24,2.1+i%3*.36,1.2,grey,.28,n=8 if i%2 else 4)
    for j in range(barrels):
        y=(j-(barrels-1)/2)*(.55 if barrels>3 else .78)+.35
        length=4.8-.35*(i%4)
        rod((0,y,0),(length,y,0),.68,dark,1)
        rod((length-.86,y,0),(length+.22,y,0),.81,coat,1)
        part(length-.11,y,.4,.18,.61,.16,c)
    part(-.65,.39,.34,4.8,2.24,1.2,dark,n=8)
    part(-.93,.54,1,3.4,1.64,.76,coat,n=8)
    part(-1,.54,1.4,2.25,.85,.15,black)
    for j in range(3+i%3):part(-1.78+j*.4,.54,1.56,.21,.59,.17,c,-.29)
    if name in ['grenade-tube','cryo-mortar','caustic-shell','bunker-buster','corrosive-lobber','concussion-drum']:
        rod((.6,.42,1.5),(4.75,.42,1.5),2.12,plate,1.25)
        for j in range(3+i%3):rod((2+j*.58,.42,1.5),(2.28+j*.58,.42,1.5),2.5,c if j==1 else coat,1)
    if name in ['bulwark-rotary-cannon','needle-storm','thunderhead','meteor-rack','seeker-swarm']:
        part(-1.17,-1.36,1.2,3.22,3.22,1.9,grey,n=12)
        for j in range(8):
            a=j*pi/4
            part(-1.17+cos(a),-1.36+sin(a),2.3,.41,.65,.29,coat if j%2 else c,a)
    if 31<=i<=52:
        rod((-4,1.66,.54),(-.28,1.66,.54),1.24,plate,1)
        for j in range(3+i%4):part(-3.56+j*.48,1.66,1.21,.27,.88,.39,c)
    if i%3==0:rod((-2,1.65,0),(.75,1.65,0),.84,rim,1.4)
    for j in range(2+i%4):part(.98+j*.42,.36,.69,.27,2.2 if e else 1.7,.6,coat if j%2==0 else plate,-.15)
    if e:
        for k in [-1,1]:
            rod((-.33,k*1.2+.35,.64),(3.89,k*1.89+.35,.64),.84,gold,.08)
            rod((.24,k*1.28+.35,1),(3.36,k*1.82+.35,1),.28,c,.1)
for i,name in enumerate(ids):
    for e in range(2):gun(i,name,e)
render('ascendancy-foundry',3072,3072,144)
