"""Register Jiuzi Park's Paper Kite House using the architects' plan, section
and photographs. Local s runs from the park to the river, t across the fold."""
import json
import math
import subprocess
from pathlib import Path
from build_pudong_residences import ResidentialMesh
from build_shared_landmarks import register_surveyed_buildings

assets=Path('dist/assets')
name='九子公园 · 纸鸢屋'
origin=[-3494,-1865]
model=ResidentialMesh(dict(id='south-suzhou-jiuzi-kite',origin=origin,name=name,district='南苏州路'))
stone=model.material('清水混凝土','#aaa99f',rough=.83)
soffit=model.material('折板底面','#aaa99e',rough=.85)
paving=model.material('驿站浅石地面','#aaa49b',rough=.91)
wood=model.material('室内木饰','#84775e',rough=.8)
steel=model.material('栏杆与窗框','#797b78',metal=.52,rough=.41)
window=model.material('活动室幕墙','#a6b5b3',metal=.14,rough=.22)
model.materials[steel].pop('extras',None)
model.materials[window]['alphaMode']='BLEND'
model.materials[window]['pbrMetallicRoughness']['baseColorFactor'][3]=.39
model.materials[paving]['extras']={'walkSurface':'stone'}
model.materials[stone]['extras']={'walkSurface':'stone'}

def point(s,t,y):
    return (-3500.06+.461*s+.8874*t,y,-1855.65-.8874*s+.461*t)

def face(mat,*vertices):
    model.quad(mat,*(point(*v) for v in vertices))

def slab(mat,outline,thick):
    low=[(s,t,y-thick) for s,t,y in outline]
    face(mat,*reversed(outline))
    face(soffit,*low)
    for i in range(4):
        j=(i+1)%4
        face(mat,outline[i],outline[j],low[j],low[i])

def rect(mat,s,t,ss,tt,low,high):
    ring=[point(a,b,0) for a,b in [(s,t),(ss,t),(ss,tt),(s,tt)]]
    model.prism(mat,[(x,z) for x,_,z in ring],low,high)

def rod(a,b,r):
    a=point(*a);b=point(*b)
    v=[y-x for x,y in zip(a,b)]
    u=[-v[2],0,v[0]] if abs(v[0])+abs(v[2])>.0001 else [1,0,0]
    u=[x/math.hypot(*u) for x in u]
    w=[v[1]*u[2]-v[2]*u[1],v[2]*u[0]-v[0]*u[2],v[0]*u[1]-v[1]*u[0]]
    w=[x/math.hypot(*w) for x in w]
    def rim(p,i):
        ang=i*math.pi/3
        return tuple(h+r*(k*math.cos(ang)+l*math.sin(ang)) for h,k,l in zip(p,u,w))
    for i in range(6):model.quad(steel,rim(a,i),rim(a,i+1),rim(b,i+1),rim(b,i))

def roof(s,t):return 3.58+.065*s- .105*(4.4-abs(t))
def cut(t):return 9.6+.54*t
# The diagonal stair interrupts the two folded roof plates. The long,
# riverward overhang starts at the glazed wall several metres inside the fascia.
for t,tt in [(-4.4,0),(0,4.4)]:
    for sa,sb in [(lambda v:0,cut),(lambda v:cut(v)+1.48,lambda v:25.5)]:
        v=[(sa(t),t),(sb(t),t),(sb(tt),tt),(sa(tt),tt)]
        slab(stone,[(s,x,roof(s,x)) for s,x in v],.21)
rect(paving,-.25,-3.65,18.5,3.7,.13,.46)
rect(stone,.48,-3.35,6.45,3.05,.46,3.18)
rect(wood,6.5,-2.9,9.0,.4,.46,3.53)
def facade(a,b,bays):
    for i in range(bays):
        def q(f):
            return (a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f)
        s,t=q(i/bays);ss,tt=q((i+1)/bays)
        face(window,(s,t,.49),(ss,tt,.49),(ss,tt,roof(ss,tt)-.24),(s,t,roof(s,t)-.24))
        rod((s,t,.47),(s,t,roof(s,t)-.20),.041)
    rod((*b,.47),(*b,roof(*b)-.20),.041)
facade((6.5,-3.32),(18.45,-3.32),6)
facade((18.45,-3.32),(18.45,3.06),4)
facade((18.45,3.06),(6.50,3.06),6)
# Solid folding support and its narrow oblique slot frame the stair flight.
for u in [0,1.48]:
    slab(stone,[(cut(3.75)+u,3.75,.40),(cut(3.75)+u+.24,3.75,.40),
        (cut(-3.72)+u+.24,-3.72,roof(cut(-3.72),-3.72)),(cut(-3.72)+u,-3.72,roof(cut(-3.72),-3.72))],.19)
def stairs(s0,t0,s1,t1,ys,ye,w,n):
    dx,dt=s1-s0,t1-t0;length=math.hypot(dx,dt)
    px,pz=-dt*w/(2*length),dx*w/(2*length)
    def corner(i,side,y):
        return (s0+dx*i/n+px*side,t0+dt*i/n+pz*side,y)
    for i in range(n):
        lower=ys+(ye-ys)*i/n;y=ys+(ye-ys)*(i+1)/n
        face(paving,corner(i,-1,y),corner(i,1,y),corner(i+1,1,y),corner(i+1,-1,y))
        face(stone,corner(i,-1,lower),corner(i,1,lower),corner(i,1,y),corner(i,-1,y))
    for side in [-1,1]:
        for i in list(range(0,n,4))+[n]:
            y=ys+(ye-ys)*i/n
            rod(corner(i,side,y),corner(i,side,y+.94),.029)
        rod(corner(0,side,ys+.94),corner(n,side,ye+.94),.038)
stairs(cut(5.2)+.74,5.2,cut(-3.3)+.74,-3.3,.19,3.70,1.34,22)
stairs(23.9,4.1,23.9,-2.2,.20,4.45,1.64,25)
for s in [12.6,16.2]:
    rect(wood,s,-.85,s+1.05,.55,1.12,1.19)
    rect(steel,s+.43,-.2,s+.56,-.07,.46,1.12)
    for t in [-1.15,.64]:rect(wood,s+.10,t,s+.90,t+.25,.81,.89)

root=assets/'shanghai/huangpu'
file=root/'south-suzhou-jiuzi-kite.glb'
model.write(file)
subprocess.run(['node',str(Path(__file__).with_name('compress_circuit_models.mjs')),str(file)],check=True)
catalog=assets/'city-world/landmarks/catalog.json'
doc=json.loads(catalog.read_bytes());identity='south-suzhou-jiuzi-kite'
wall=[point(s,t,0) for s,t in [(.48,-3.35),(18.45,-3.35),(18.45,3.06),(.48,3.06)]]
outline=[[round(x,2),round(z,2)] for x,_,z in wall]
source=dict(id=identity,name=name,origin=origin,replaceIds=[859091079],
            buildings=[dict(id='w859091079',height=4.4,ring=outline)],walls=[[.45,3.45,outline,[]]],
            arrival=dict(way=173802967,street='新桥路',point=[-3304,-1814]),radius=800,
            navigationDistrict='黄浦 · 南苏州路',credit='assets/shanghai/south-suzhou-sources.html#jiuzi',
            notes='屋顶按原作设计工作室平剖面及正射影像重建。坡度、板厚、玻璃和室内家具为估读。西侧南苏州路为步行与骑行通道，驾车导航停在相邻新桥路。')
file.with_suffix('.json').write_text(json.dumps(source,ensure_ascii=False,indent=2)+'\n')
doc['entries']=register_surveyed_buildings(assets,doc['entries'],json.loads((assets/'shanghai/districts.json').read_bytes())['buildings'],{identity})
catalog.write_text(json.dumps(doc,ensure_ascii=False,separators=(',',':'))+'\n')
