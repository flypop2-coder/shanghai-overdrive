"""Capitol Theatre, curved street frontage facing the south end of Zhapu Bridge.

Built by build_pudong_residences.py --only rockbund-capitol. Reference photographs
and the distinction between observed and estimated dimensions are in the site JSON.
"""
from base64 import b64decode
from bisect import bisect_right
from io import BytesIO
from math import dist
from zlib import decompress

from PIL import Image, ImageDraw
from shapely.geometry import Polygon

from suzhou_rowing_club_model import Frame


def inscription():
    # Ink shapes on the lintel above the third register of windows.
    letters = 'eNqt0kFKxDAUBuA/PGhdxNblWxT1CAVBshDHe7iJeIHCrETUDHOJWXiYDC68gu4iXqBLF9L4krYM41JsFykf+R8vrwH+/VEuLwybVwv6TsR7NMy0iB4gZxsq9kh5y6RjdJlaKwRvzW+ytiU9B59iL9TZjngkFUdqbdjRGDTWU6scxRjDVItvPJ3F+JLI5CakvqNllM8GuJgJ1B4cIdFlPlAtgTU3aQvwuIhhosZUwDlwPwYLDdJdmem6tVczBXKJ3nd0uF15LIG3XbBYOYdbqE0un6lKB/pwaoPcVq6VaOtpM/4DLfQg81I+KI55EonuhGTimKjRap1+WokOXBQpaCaqYcASSVOd6FhePnlOFCYyso/pS4S8JkrUo/SshjQcV0eScXwGqJ7rV+m1QjlkkiYtD6of7w3NF4gDTv9+/X4APwKNAA=='
    image=Image.new('RGB',(152,38),(196,180,150))
    image.paste((54,48,42),(0,0,152,38),Image.frombytes('1',image.size,decompress(b64decode(letters))))
    return png(image)


def png(image):
    data=BytesIO()
    image.save(data,'PNG',optimize=True)
    return data.getvalue()


def relief():
    image=Image.new('RGB',(120,96),(196,181,154))
    d=ImageDraw.Draw(image)
    for x in (0,40,80):
        d.rectangle((x+2,4,x+37,92),outline=(174,159,132),width=2)
    # Alternating fan, chevron and pendant ornaments visible in the street photos.
    for x in range(4,37,5):
        d.line((20,74,x,24),fill=(162,147,121),width=2)
        d.line((21,75,x+1,23),fill=(218,205,178),width=1)
    for y in (28,38,48):
        d.line((47,y,60,y+18,73,y),fill=(159,145,122),width=2)
        d.line((48,y+2,60,y+21,72,y+2),fill=(220,207,179),width=1)
    d.polygon([(89,27),(98,34),(100,22),(103,34),(112,27),(107,49),(100,69),(93,49)],fill=(169,153,129))
    d.line((100,26,100,65),fill=(220,205,181),width=2)
    return png(image)


def build(m, site):
    ring=site['buildings'][0]['ring']
    front=ring[:9]
    station=[0]
    for a,b in zip(front,front[1:]):
        station.append(station[-1]+dist(a,b))

    def frame(s):
        i=max(0,min(len(front)-2,bisect_right(station,s)-1))
        a,b=front[i:i+2]
        t=((b[0]-a[0])/dist(a,b),(b[1]-a[1])/dist(a,b))
        at=(a[0]+t[0]*(s-station[i]),a[1]+t[1]*(s-station[i]))
        return Frame(m,at,t,(-t[1],t[0]))

    stone=m.material('Warm buff artificial stone','#bbac8f',rough=.92)
    cap=m.material('Pale projecting cornice','#d0c1a6',rough=.89)
    reveal=m.material('Window and portal reveals','#716b62',rough=.85)
    metal=m.material('Patinated bronze steel sash','#3e3b35',metal=.20,rough=.46)
    panes=[m.material('Recessed office pane '+str(i),c,metal=.12,rough=.35)
           for i,c in enumerate(('#777e83','#747879','#90918c','#626c74'))]
    marquee=m.material('Entrance canopy and iron balcony','#393d40',metal=.24,rough=.65)
    rose=m.material('Entrance doors','#553637',metal=.06)
    sign=m.material('Lintel lettering · 光陸大樓',texture=inscription())
    ornaments=m.material('Cast stone spandrel relief',texture=relief())
    roof=m.material('Roof and lifted coping','#80776d',rough=.95)
    m.prism(stone,ring,.06,28.32)
    m.cap(roof,ring,28.33)

    # Each façade bay follows the direction of its own segment along the fan.
    for i in range(len(front)-1):
        f=frame(station[i]+.0001)
        width=station[i+1]-station[i]
        for lo,hi,projection in [(0,.35,.10),(10.68,11.21,.20),(11.21,11.46,.40),
                                 (27.76,28.11,.27),(28.11,28.38,.42)]:
            f.box(cap,0,width,-.04,projection,lo,hi)

    # Sash grouping read from the corner elevation. The three-wide central bay
    # carries the entrance, iron balcony, inscription and tower on one axis.
    bays=[2,2,1,3,1,2,2,1,2,2,1,2,2,1,2,2,1]
    pitch=(station[-1]-.65)/(sum(bays)*1.0+len(bays)*.43)
    cur=.325
    for n,count in enumerate(bays):
        width=pitch*count
        x=cur+width/2
        f=frame(x)
        cur+=width+pitch*.43
        for floor,(low,high) in enumerate([(4.35,6.15),(7.36,10.01),(11.71,14.17),
                  (15.00,17.38),(18.28,20.67),(21.54,23.91),(24.82,27.24)]):
            # Projecting surround, deep lower sill, recessed panes and individual
            # steel transoms remain visible as the viewer turns along the corner.
            f.wall(reveal,-width/2,width/2,low,high,.083)
            for j in range(count):
                left=-width/2+pitch*j+.06;right=left+pitch-.12
                f.wall(panes[(3*n+floor//3+j)%4],left,right,low+.06,high-.08,.099)
                f.wall(metal,left,right,high-.66,high-.605,.134)
                if pitch>1.15:
                    mid=(left+right)/2
                    f.wall(metal,mid-.024,mid+.024,low+.06,high-.63,.134)
                if floor>=2 and floor<6:
                    b=(floor-2)%3
                    f.quad(ornaments,(left,high+.05,.092),(left,high+.77,.092),
                           (right,high+.77,.092),(right,high+.05,.092),
                           uv=[(b/3,1),(b/3,0),((b+1)/3,0),((b+1)/3,1)])
            f.box(cap,-width/2-.055,width/2+.055,.07,.22,low-.075,low)
        if n==3:
            entrance=f
            f.wall(reveal,-width/2-.30,width/2+.30,.11,3.50,.04)
            for j in range(3):
                left=-width/2+j*pitch
                f.wall(rose,left+.04,left+pitch-.04,.14,3.29,.09)
            f.box(marquee,-width/2-.43,width/2+.43,-.10,1.53,3.40,3.64)
            for x1 in [-width*.47,width*.47]:
                f.rod(marquee,(x1,3.63,1.44),(x1,5.53,.10),.045)
            f.quad(sign,(-2.15,10.53,.25),(-2.15,11.18,.25),(2.15,11.18,.25),(2.15,10.53,.25),
                   uv=[(0,1),(0,0),(1,0),(1,1)])
            f.box(marquee,-width/2-.20,width/2+.20,-.04,.90,24.60,24.83)
            f.rod(marquee,(-width/2-.20,25.75,.85),(width/2+.20,25.75,.85),.06)
            for j in range(11):
                u=(width+.32)*(j/10-.5)
                f.rod(marquee,(u,24.81,.85),(u,25.75,.85),.04)
        else:
            f.wall(reveal,-width*.47,width*.47,.32,3.43,.06)
            f.wall(rose if n%3 else panes[3],-width*.47+.10,width*.47-.10,.36,3.33,.086)

    # The restored tower has a wide windowed drum, a narrow slit lantern
    # and a sculpted stepped tip. Its front sits immediately behind the parapet.
    f=entrance
    def roof_box(s,w,d,v,lo,hi):
        f.box(stone,s-w/2,s+w/2,v-d,v,lo,hi)
    roof_box(0,5.35,4.05,-.55,28.32,31.63)
    for u in (-1.52,0,1.52):
        f.wall(panes[3],u-.46,u+.46,28.63,31.12,-.54)
        for j in range(7):
            f.wall(cap,u-.45,u+.45,28.73+j*.31,28.79+j*.31,-.51)
    roof_box(0,3.06,2.80,-1.13,31.63,33.46)
    roof_box(0,2.15,1.95,-1.42,33.46,37.74)
    for u in (-.34,.34):
        f.wall(reveal,u-.14,u+.14,34.64,36.96,-1.40)
    rim=[f.xz(u,v) for u,v in [(-.55,-3.10),(.55,-3.10),(.55,-1.66),(-.55,-1.66)]]
    crown=[f.xz(u,v) for u,v in [(-.18,-2.74),(.18,-2.74),(.18,-2.04),(-.18,-2.04)]]
    m.walls(stone,rim,37.74,38.96,crown)
    m.cap(cap,crown,38.96)
    # Service house visible behind the southern parapet, inset from the street.
    service=Polygon(ring).buffer(-2.2).intersection(Polygon([(-1245,-2130),(-1206,-2130),(-1206,-2119),(-1245,-2119)]))
    service_ring=list(service.exterior.coords)[:-1]
    m.prism(stone,service_ring,28.32,30.31)
    m.cap(roof,service_ring,30.33)
    f=frame(station[-1]-12)
    f.box(stone,-1.60,1.60,-8.7,-6.2,28.32,32.24)
    neighbouring_office(m,site['buildings'][1]['ring'])


def neighbouring_office(m, ring):
    """ARQ's No. 1 building shares the theatre cornice and a glazed reveal.

    The continuous pale-stone ribbon wraps toward Yuanmingyuan Road, with
    a recessed upper level on the courtyard roof and deep narrow window bays.
    """
    porcelain=m.material('Pale honed stone on No. 1 building','#d1cfc6',rough=.85)
    roof=m.material('Roof court','#98938c',rough=.94)
    shadow=m.material('Deep slot windows','#394448',metal=.12,rough=.39)
    sash=m.material('Dark anodised framing','#505254',metal=.23)
    facing=m.material('Brushed return panels','#9c9e99',rough=.65)
    m.prism(porcelain,ring,.06,27.88)
    m.cap(roof,ring,27.91)
    def facade(a,b):
        w=dist(a,b)
        t=((b[0]-a[0])/w,(b[1]-a[1])/w)
        return Frame(m,a,t,(t[1],-t[0])),w
    # The first, western edge abuts the historic theatre. Do not stack a
    # second set of windows along their hidden party wall.
    street=list(reversed(ring[4:]+[ring[0]]))
    for i,(a,b) in enumerate(zip(street,street[1:])):
        f,w=facade(a,b)
        count=max(1,round(w/2.10)); pitch=w/count
        for j in range(count):
            u=(j+.5)*pitch
            # The new wing has a dark vertical recessed joint next to old stone.
            if i==0 and u<1.8:
                f.wall(shadow,0,min(1.7,w),.25,27.87,.03)
                continue
            for level,low in enumerate([.35,4.52,7.81,11.14,14.54,17.88,21.25,24.56]):
                h=3.55 if level==0 else 2.42
                half=pitch*(.40 if level==0 else .31)
                f.wall(facing,u-half-.045,u+half+.045,low-.03,low+h+.055,.029)
                f.wall(shadow,u-half,u+half,low,low+h,.048)
                f.wall(sash,u-half,u+half,low+h*.72,low+h*.72+.043,.068)
                if level==0:
                    f.wall(sash,u-.035,u+.035,low,low+h,.068)
        f.box(porcelain,0,w,-.07,.09,27.74,27.94)
    setback=Polygon(ring).buffer(-2.3,join_style='mitre')
    upper=list(setback.exterior.coords)[:-1]
    m.prism(facing,upper,27.89,29.62)
    m.cap(roof,upper,29.64)
