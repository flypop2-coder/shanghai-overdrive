"""True Light and the Christian Literature Society, Hudec's joined publishing houses.

Both mapped footprints survive separately, including their shared light court.
The thin red/grey brick shafts and cut-back storeys are distinct on each street.
"""
from base64 import b64decode
from io import BytesIO
from math import hypot
from zlib import decompress

from PIL import Image, ImageDraw, ImageFont
from shapely.geometry import Polygon

from suzhou_rowing_club_model import Frame, masonry


def clipped_level(frame, footprint, width, low_u, high_u):
    strip = Polygon([frame.xz(low_u,-70),frame.xz(high_u,-70),frame.xz(high_u,1),frame.xz(low_u,1)])
    intersection=footprint.intersection(strip)
    return list(intersection.exterior.coords)[:-1]


def entrance_sign(east):
    # Rasterised lettering on the two surviving bilingual lintels. The tiny masks
    # keep the Chinese inscription buildable without an installed CJK font.
    inscription = "CHINA BAPTIST PUBLICATION BUILDING" if east else "CHRISTIAN LITERATURE SOCIETY BUILDING"
    glyphs = ['eNqNzzFKBDEUxvF/zJC1GFzLEQTnCNkdEIst5igZpxTUG2wqsZjL7J4gYGuxRxjY0iZgM4XwfOOCneArHj/eC18S+KMceBgJ2l3BHaSTL859UN83LEUKP6p7ibzU1idS2zctMtldJIWt6NabHSKfx4bZ+5oDRwHJrL06r+b5jUwczIfm6Pwd9cNKE7zavJo5/9cdpzNmOAut3nirtq54klHfY4ZLtyAMcBXVpY1dBZtnW1aVGfsvyBu3nGpy2GJjeb3ICbq3WFLUP/9+5F/1DcmXUC8=', 'eNqNz7FKA0EQBuB/b5a9C0iwCtsYkjfIkYB2d4+y51kIQmwtAreQJsUVFva+iRwI1nkBYSFY2RzYLhlnH0Bwqo+f4WcG+GMI0ECAW4n95GOBITlT++nVKL5dg5j1ixO37Mnc5V8BQ92ua+rOWkvuOg5knH5zzD8n2c9D/hlwxIlBpp1t7sVjmXpeOeKovqVnebiEFT+UnqrzNT+rg0r9Ze8oJDegKmIG1WeuHiSHtWT0I4esihVHk8P1MJtCai7INxZ6vhNbFdqI4mYqXmB0HYpg8CTno3n3hAyr9PcW/5pf/plNyw=='][0 if east else 1]
    cn = Image.frombytes("1",(96,26),decompress(b64decode(glyphs)))
    im = Image.new("RGB",(512,64),(196,187,166))
    d = ImageDraw.Draw(im)
    font = ImageFont.load_default(size=18)
    d.text((256,5),inscription,font=font,fill=(64,60,53),anchor="mt")
    im.paste((68,61,53),(208,33,304,59),cn)
    out=BytesIO()
    im.save(out,"PNG",optimize=True)
    return out.getvalue()


def display_case():
    """Paint a shallow, recessed display behind the shop glazing."""
    im=Image.new("RGB",(256,128),(131,127,108))
    d=ImageDraw.Draw(im)
    d.polygon([(0,0),(255,0),(211,23),(34,23)],fill=(102,99,86))
    d.polygon([(0,128),(255,128),(211,101),(34,101)],fill=(143,136,115))
    d.polygon([(0,0),(34,23),(34,101),(0,128)],fill=(96,101,92))
    d.polygon([(255,0),(211,23),(211,101),(255,128)],fill=(113,110,96))
    for j in range(3):
        x=43+70*j
        d.line((x,4,x+24,6),fill=(198,192,162),width=2)
        d.line((x+6,17,x+21,18),fill=(184,179,151))
    for j in range(4):
        x=43+j*39
        d.rectangle((x,29,x+33,90),fill=(148-j*3,139-j*3,114-j*2))
        d.rectangle((x+3,40,x+29,42),fill=(112,106,94))
        d.rectangle((x+3,63,x+29,65),fill=(106,101,90))
        for k in range(4):
            left=x+4+k*6
            d.rectangle((left,59-(k%3)*3,left+3,62),fill=(116+k*7,109+k*4,93+k*4))
    d.polygon([(53,94),(115,89),(158,97),(97,104)],fill=(164,151,125))
    d.polygon([(53,94),(97,104),(97,117),(53,107)],fill=(119,111,98))
    d.polygon([(97,104),(158,97),(158,109),(97,117)],fill=(127,120,101))
    out=BytesIO();im.save(out,"PNG",optimize=True);return out.getvalue()


def street_window(f, mats, x, y, w, h, idx, v=.067, display=False):
    glass=mats['panes'][idx % len(mats['panes'])]
    # Rolled steel transom, fine sash and an actual projecting stone sill.
    f.quad(mats['reveal'],(x-w/2-.05,y-.035,v),(x-w/2-.05,y+h+.06,v),
           (x+w/2+.05,y+h+.06,v),(x+w/2+.05,y-.035,v))
    f.quad(mats['shopfront'] if display else glass,(x-w/2,y,v+.012),(x-w/2,y+h,v+.012),
           (x+w/2,y+h,v+.012),(x+w/2,y,v+.012),uv=[(0,1),(0,0),(1,0),(1,1)] if display else None)
    f.box(mats['frame'],x-w/2,x+w/2,v+.019,v+.059,y+h*.74,y+h*.74+.054)
    f.box(mats['frame'],x-.026,x+.026,v+.018,v+.061,y,y+h)
    f.box(mats['sill'],x-w/2-.065,x+w/2+.065,v-.035,v+.10,y-.095,y-.027)


def blade(f, mats, x, w, y0, y1, projection=.40):
    """Triangular brick pilaster with two shaded cheeks and a faceted capstone."""
    a,b,c=(x-w/2,y0,.05),(x+w/2,y0,.05),(x,y0,projection)
    A,B,C=(x-w/2,y1,.05),(x+w/2,y1,.05),(x,y1,projection)
    for points in [(a,A,C,c),(c,C,B,b)]:
        f.quad(mats['rib'],*points,uv=[(0,0),(0,(y1-y0)/2.4),(.26,(y1-y0)/2.4),(.26,0)])
    f.tri(mats['cap'],A,B,(x,y1+.31,projection*.62))
    f.tri(mats['cap'],B,C,(x,y1+.31,projection*.62))
    f.tri(mats['cap'],C,A,(x,y1+.31,projection*.62))


def pointed_head(f, mat, x, y, rx, rise, z, thickness):
    # Two arcs with real pointed intersection (unlike a round semicircle).
    for sign in (-1,1):
        for j in range(8):
            def point(i, off):
                t = i/8
                return (x+sign*(rx*(1-t*t)+off*(1-.52*t)), y+rise*t+off*.42*t, z)
            f.quad(mat,point(j,0),point(j+1,0),point(j+1,thickness),point(j,thickness))


def shop(f, width, mats, east):
    f.wall(mats['stone'],-width/2,width/2,.04,3.82,.01)
    f.box(mats['sill'],-width/2-.07,width/2+.07,-.01,.26,.05,.25)
    f.box(mats['stone'],-width/2-.16,width/2+.16,-.05,.38,3.76,4.14)
    f.box(mats['sill'],-width/2-.18,width/2+.18,-.02,.41,4.125,4.22)
    bays=[(-.34,.205),(-.135,.153),(0,.080),(.135,.153),(.34,.205)]
    for i,(c,w) in enumerate(bays):
        x,w=c*width,w*width
        street_window(f,mats,x,.29,w,2.93,i,.124,display=i!=2)
        if i!=2:
            for dx in (-w/4,w/4):
                f.box(mats['frame'],x+dx-.026,x+dx+.026,.16,.22,.3,3.22)
        else:
            f.box(mats['metal'],x-.048,x+.048,.21,.25,1.29,1.99)
    # Faceted, projecting entrance stone, present in both restored street faces.
    f.box(mats['stone'],-2.01,2.01,.13,.54,3.44,3.97)
    sign=mats['signs'][0 if east else 1]
    f.quad(sign,(-1.98,3.45,.548),(-1.98,3.95,.548),(1.98,3.95,.548),(1.98,3.45,.548),
           uv=[(0,1),(0,0),(1,0),(1,1)])
    for x in (-1.61,1.61):
        f.box(mats['stone'],x-.20,x+.20,.09,.27,.25,3.46)
        f.rod(mats['sill'],(x-.21,3.48,.32),(x,3.79,.44),.14)


def facade(f, width, east, top, mats):
    shop(f,width,mats,east)
    n=12 if east else 10
    bay=(width-.62)/n
    def roof(u):
        prop=abs(u)/width
        if east:return top if prop<.166 else top-3.18 if prop<.338 else top-6.36
        return top if prop<.17 else top-.61 if prop<.37 else top-2.9
    def xs(i):return (i-(n-1)/2)*bay
    for i in range(n):
        x=xs(i)
        # The western arch covers the centre; its windows and slender columns are modelled below.
        if not east and abs(x)<.16*width:continue
        h=roof(x)
        y=4.72
        level=0
        while y+2.10 < h-.16:
            street_window(f,mats,x,y,bay*.74,2.08,(i*3+level*11)%7)
            # Dark terracotta spandrels set in rectangular panels.
            f.wall(mats['panel'],x-bay*.34,x+bay*.34,y+2.31,min(y+2.99,h-.18),.056)
            y+=3.18;level+=1
        if east and abs(x)<.166*width:
            pointed_head(f,mats['sill'],x,y-3.18+2.10,bay*.37,.33,.143,.093)
        # Inner intermediate reliefs and grouped-column shafts.
        for xx in (x-bay*.44,x+bay*.44):
            blade(f,mats,xx,.17,4.23,h+.11,.25)
        blade(f,mats,x-bay*.50,.27,4.23,h+.18,.37)
    blade(f,mats,-width/2+.095,.23,4.23,roof(-width/2),.24)
    blade(f,mats,width/2-.095,.23,4.23,roof(width/2),.24)
    if east:
        for lvl,edge in [(top-6.36,.50),(top-3.18,.338),(top,.166)]:
            for sign in [-1,1]:
                x=edge*width*sign
                f.box(mats['sill'],x-.097,x+.097,.04,.41,lvl-.21,lvl+.24)
        return
    # Pinkish reconstructed artificial stone surrounds the giant traceried arch on Huqiu Rd.
    hw=width*.172; rx=hw*.60; spring=top-6.13; rise=4.36
    for side in [-1,1]:
        u1,u2=sorted((side*hw,side*rx))
        f.box(mats['pink'],u1,u2,.05,.66,4.22,top+.20)
        # Cladding joints in the warm-red Portland-cement facing.
        for k in range(9):
            y=5.27+2.48*k
            if y<top:
                f.box(mats['band'],u1,u2,.661,.674,y,y+.039)
        for j in range(12):
            def edge(k):
                t=k/12
                return (side*rx*(1-t*t),spring+rise*t)
            (xa,ya),(xb,yb)=edge(j),edge(j+1)
            f.quad(mats['pink'],(xa,ya,.66),(xb,yb,.66),(xb,top+.20,.66),(xa,top+.20,.66))
            f.quad(mats['band'],(xa,ya,.30),(xb,yb,.30),(xb,yb,.66),(xa,ya,.66))
    for j in range(3):
        x=(j-1)*(rx*2/3)
        for floor in range(7):
            y=4.64+3.18*floor
            if y+1.88>spring+rise*(1-(abs(x)/rx)**.5):continue
            street_window(f,mats,x,y,rx*.53,1.97,j+2*floor,.19)
        if j<2:
            x+=rx/3
            f.box(mats['stone'],x-.071,x+.071,.21,.31,4.23,spring+rise*.71)
    pointed_head(f,mats['stone'],0,spring,rx,rise,.671,.065)
    f.box(mats['sill'],-hw-.065,hw+.065,.045,.72,top+.2,top+.33)


def build(m, site):
    brown=m.material('褐色泰山面砖',texture=masonry((100,80,70),(83,74,66),23))
    rib=m.material('锐角转角深褐面砖',texture=masonry((92,75,67),(79,70,63),43))
    panel=m.material('赤褐釉面层间面砖',texture=masonry((139,97,79),(113,90,77),11))
    roof=m.material('屋顶和采光天井灰色收边','#7c7771',rough=.88)
    cap=m.material('叠涩女儿墙石帽','#c6beac',rough=.8)
    stone=m.material('底层米黄石材','#c5bba4',rough=.80)
    sill=m.material('窗台和檐线','#9e978c',rough=.84)
    frame=m.material('钢窗及横梃','#373d3e',metal=.18,rough=.52)
    pink=m.material('广学大楼尖券暖色水泥面','#b38b76',rough=.86)
    mats=dict(rib=rib,panel=panel,cap=cap,stone=stone,sill=sill,frame=frame,pink=pink,
              reveal=m.material('窗扇暗边','#303336'),
              band=m.material('粉砂石接缝及拱券内侧','#957765'),
              metal=m.material('门扇五金','#988875',metal=.22))
    mats['shopfront']=m.material('底层玻璃橱窗及陈列',texture=display_case(),emissive='#2a251b',metal=.10,rough=.56)
    mats['signs']=[m.material('入口雕刻字 · '+label,texture=entrance_sign(idx==0))
                  for idx,label in enumerate(('真光大樓','廣學大樓'))]
    mats['panes']=[m.material('钢窗玻璃 '+str(i+1),col,metal=.22,rough=.38) for i,col in enumerate(
        ['#687677','#849296','#566365','#92958d','#70777a','#718491','#788486'])]
    for i,building in enumerate(site['buildings']):
        east = i==0
        ring=building['ring']
        primary=1 if east else 6
        a,b=ring[primary],ring[(primary+1)%len(ring)]
        w=hypot(b[0]-a[0],b[1]-a[1])
        direction=((b[0]-a[0])/w,(b[1]-a[1])/w)
        normal=(-direction[1],direction[0])
        # Both frontage edges happen to run counterclockwise around their OSM outline.
        if (normal[0]>0)!=east: normal=tuple(-n for n in normal)
        f=Frame(m,((a[0]+b[0])/2,(a[1]+b[1])/2),direction,normal)
        footprint=Polygon(ring)
        top=building['height']
        tiers=[(4.16,top-6.36,1.0),(top-6.36,top-3.18,.338),(top-3.18,top,.166)] if east else [
            (4.16,top-2.9,1.0),(top-2.9,top-.61,.370),(top-.61,top,.172)]
        sections=[]
        for k,(lo,hi,extent) in enumerate(tiers):
            section=ring if extent==1 else clipped_level(f,footprint,w,-extent*w,extent*w)
            for j,c in enumerate(section):
                d=section[(j+1)%len(section)]
                length=hypot(d[0]-c[0],d[1]-c[1])
                if length<.025:continue
                xyz=lambda p,y:(p[0],y,p[1])
                m.quad(brown,xyz(c,lo),xyz(c,hi),xyz(d,hi),xyz(d,lo),
                       uv=[(0,lo/2.4),(0,hi/2.4),(length/2.4,hi/2.4),(length/2.4,lo/2.4)])
            m.cap(roof,section,hi)
            sections.append(Polygon(section))
            for index,point in enumerate(section):
                following=section[(index+1)%len(section)]
                delta=(following[0]-point[0],following[1]-point[1])
                ll=hypot(*delta)
                if ll<.12:continue
                du=(delta[0]/ll,delta[1]/ll)
                rail=Frame(m,point,du,(-du[1],du[0]))
                rail.box(roof,0,ll,-.072,.072,hi,hi+.22)
        # The published aerial shows a separate roof access room, air handling boxes
        # and vent pipes on either side of the central lightwell. Keep them on decks.
        for u,v,ww,dd,hh in [
            (-.07*w,-5.5,2.3,3.3,1.37),(.29*w,-4.2,1.22,2.16,.81),
            (-.30*w,-6.1,1.74,1.60,.88),(.03*w,-10.5,1.23,2.0,.74),
            (.13*w,-8.7,.6,.57,1.32)]:
            corners=[f.xz(u+sx*ww/2,v+sz*dd/2) for sx,sz in [(-1,-1),(1,-1),(1,1),(-1,1)]]
            equipment=Polygon(corners)
            for k in (2,1,0):
                if not sections[k].contains(equipment):continue
                if k<2 and sections[k+1].intersects(equipment):break
                h=tiers[k][1]
                f.box(mats['sill'],u-ww/2,u+ww/2,v-dd/2,v+dd/2,h,h+hh)
                f.box(roof,u-ww/2-.07,u+ww/2+.07,v-dd/2-.07,v+dd/2+.07,h+hh,h+hh+.09)
                if ww<2:
                    for t in range(6):
                        x=u-ww*.37+ww*.14*t
                        f.box(frame,x,x+.04,v-dd*.36,v+dd*.36,h+hh+.093,h+hh+.114)
                else:
                    f.box(frame,u-.37,u+.37,v+dd/2,v+dd/2+.035,h+.06,h+hh-.11)
                break
        m.prism(stone,ring,.07,4.16)
        # At the long brick party walls only the street-level shopfront and repeated
        # shallow brick recesses are present in photographs. The smaller court has windows.
        orient=1 if footprint.exterior.is_ccw else -1
        for j,a in enumerate(ring):
            if j==primary:continue
            b=ring[(j+1)%len(ring)]
            ll=hypot(b[0]-a[0],b[1]-a[1])
            du=((b[0]-a[0])/ll,(b[1]-a[1])/ll)
            out=(du[1]*orient,-du[0]*orient)
            g=Frame(m,a,du,out)
            g.box(sill,.03,ll-.03,.008,.16,3.90,4.21)
            major=ll>15
            count=max(1,int(ll/(2.48 if major else 3.12)))
            for n in range(count):
                x=(n+.5)*ll/count
                if major:
                    street_window(g,mats,x,.48,ll/count*.70,2.68,n,.027)
                    blade(g,mats,x,.24,4.24,tiers[0][1]-.17,.15)
                elif ll>3.4:
                    for floor in range(5):
                        street_window(g,mats,x,4.84+floor*3.18,min(ll/count*.56,1.21),1.68,n+floor,.034)
        facade(f,w,east,top,mats)
