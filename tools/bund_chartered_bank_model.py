"""Bund 18's classical limestone frontage, bank roof and recessed side elevations."""
import math

from bund_palace_hotel_model import Elevation, pediment, photo, photo_face, roof_ring, sash


def side(mesh,f,m,main=False):
    w=f.length
    f.face(mesh,m["shell"],0,w,-.10,28.10)
    for lo,hi,projection in [(0,.42,.16),(4.95,5.19,.24),(5.26,5.64,.34),
                             (20.65,20.91,.21),(21.03,21.4,.32),(26.64,26.88,.24),
                             (27.13,27.42,.35),(27.52,27.73,.46),(27.76,28.12,.26)]:
        f.trim(mesh,m["stone"],0,w,lo,hi,-.015,projection)
    for y in (.97,1.64,2.31,2.98,3.65,4.32,6.08):
        f.trim(mesh,m["mortar"],0,w,y,y+.035,-.01,.05)
    bays=max(1,round(w/4.7))
    for i in range(bays):
        mid=(i+.5)*w/bays
        half=min(w/bays*.32,1.07)
        for low,high in ((.87,3.96),(6.35,9.25),(11.25,14.25),(16.18,19.39),(22.01,25.74)):
            sash(mesh,f,m,mid-half,mid+half,low,high)
    for i in range(0,bays+1,2):
        x=i*w/bays
        f.trim(mesh,m["stone"],max(0,x-.26),min(w,x+.26),5.66,20.65,.01,.14)
    if main:
        count=max(1,int(w/.54))
        for k in range(count):
            mid=(k+.5)*w/count
            f.trim(mesh,m["stone"],mid-.12,mid+.12,26.95,27.13,.12,.39)


def build(mesh,site):
    ring=site["buildings"][0]["ring"]
    m={k:mesh.material(label,c,metal,rough) for k,label,c,metal,rough in [
        ("shell","Limestone ashlar","#b6ad9c",0,.88),("stone","Carved limestone margins","#c2b8a4",0,.80),
        ("mortar","Ashlar bed joints","#8f897c",0,.91),("glass","Historic steel window glazing","#535b59",.20,.34),
        ("frame","Sash stone reveals","#a59c8d",0,.88),("sash","Painted window steel","#423e37",.18,.56),
        ("roof","Setback terrace and coping","#9b9587",0,.85),("lead","Capped standing-seam roof","#747974",.26,.68),
        ("bronze","Weathered bronze flagstaff","#736745",.32,.64)]}
    mat=photo(mesh,"18")
    front=Elevation(ring[2],ring[3]); w=front.length
    xs=[0,.04,.068,.085,.163,.176,.195,.237,.257,.269,.29,.37,.382,.405,.423,.443,
        .461,.49,.538,.549,.566,.585,.605,.631,.697,.72,.733,.751,.776,.807,.823,.87,.913,.929,.953,1]
    ys=[0,.026,.124,.176,.188,.204,.214,.229,.247,.268,.283,.298,.438,.456,.504,.54,.593,
        .641,.658,.676,.689,.707,.731,.75,.766,.779,.798,.882,.897,.912,.927,.943,.96,.984,1]
    def carved(u,v):
        if .69<v<.75: return .29
        if .251<u<.736 and .213<v<.68:
            on_column=(.39<u<.442 or .555<u<.61)
            return .34 if on_column and v>.565 else -.17
        if v>.925: return .10 + .27*math.sin((v-.925)/.075*math.pi)
        if any(abs(v-y)<.006 for y in (.196,.76,.913)): return .20
        if (.068<u<.173 or .826<u<.926) and .29<v<.655: return .13
        return 0
    for i,a in enumerate(ring):
        f=Elevation(a,ring[(i+1)%len(ring)])
        if i!=2: side(mesh,f,m,i==1 or i==3)
        else: photo_face(mesh,front,mat,28.1,xs,ys,carved)
    mesh.cap(m["roof"],ring,28.10)
    # The two balconies, their ironwork, the central entrance and the paired
    # shafts are retained in the separate, surveyed bund-podium GLB.
    for mid in (.12*w,.881*w):
        pediment(mesh,front,m["stone"],mid,14.93,1.76,.57,.05,.36)
    for y,h,d in [(20.78,.17,.30),(21.03,.21,.40),(26.85,.18,.30),(27.28,.18,.39),
                  (27.65,.23,.54),(27.95,.16,.35)]:
        front.trim(mesh,m["stone"],-.20,w+.20,y,y+h,.025,d)
    for q in range(64):
        mid=w*(q+.5)/64
        front.trim(mesh,m["stone"],mid-.085,mid+.085,26.91,27.10,.17,.40)
    # Broad photograph-visible set-back roof pavilion. Its tympanum, lower
    # cornice and return slopes form a full roof volume over the rear, not a cutout.
    a,b=w*.211,w*.789
    front.trim(mesh,m["shell"],a,b,28.10,31.09,-16.32,-3.65)
    for y,depth in ((28.19,-3.50),(30.54,-3.39),(30.78,-3.24)):
        front.trim(mesh,m["stone"],a-.23,b+.23,y,y+.12,-16.5,depth)
    # Three groups of small attic windows under the pediment.
    for group in (w*.34,w*.5,w*.66):
        for off in (-.91,0,.91):
            mid=group+off
            front.face(mesh,m["glass"],mid-.30,mid+.30,28.34,29.31,-3.625)
            front.trim(mesh,m["sash"],mid-.3,mid+.3,28.96,29.00,-3.61,-3.57)
    ml=w/2; half=(b-a)/2+.40; y=31.05; rise=1.39
    for d in (-3.33,-16.52):
        mesh.triangle(m["shell"],front.point(ml-half,y,d),front.point(ml+half,y,d),front.point(ml,y+rise,d))
        pediment(mesh,front,m["stone"],ml,y+.05,half,rise,d-.1,d+.11)
    for sign in (-1,1):
        mesh.quad(m["lead"],front.point(ml+sign*half,y+.16,-3.33),front.point(ml,y+rise+.16,-3.33),
                  front.point(ml,y+rise+.16,-16.52),front.point(ml+sign*half,y+.16,-16.52))
        for j in range(1,10):
            d=-3.36-j*1.31
            mesh.quad(m["lead"],front.point(ml+sign*half,y+.185,d),front.point(ml,y+rise+.185,d),
                      front.point(ml,y+rise+.185,d-.048),front.point(ml+sign*half,y+.185,d-.048))
    x,z=front.point(ml,0,-9.7)[::2]
    roof_ring(mesh,m["bronze"],x,z,[(32.30,.11),(32.68,.11),(32.71,.075),(38.48,.038)],8)
