"""The restored Shanghai Rowing Club and its open public-space structures, in metres."""
from io import BytesIO
from math import cos, hypot, pi, sin
from random import Random

from PIL import Image, ImageDraw


def masonry(tile, mortar, seed):
    """Periodic running bond; 2.4 m of brick to each UV repeat."""
    rng = Random(seed)
    im = Image.new("RGB", (256, 256), mortar)
    d = ImageDraw.Draw(im)
    for row in range(32):
        for k in range(-1, 8):
            x = k * 32 + (row % 2) * 16
            value = rng.randint(-12, 12)
            color = tuple(max(0, min(255, c + value)) for c in tile)
            y = row * 8
            d.rectangle((x + 1, y + 1, x + 31, y + 7), fill=color)
            for _ in range(10):
                shade = rng.choice((-7, 5))
                d.point((x + rng.randint(1, 31), y + rng.randint(1, 7)),
                        fill=tuple(max(0, min(255, c + shade)) for c in color))
    out = BytesIO()
    im.save(out, "PNG", optimize=True)
    return out.getvalue()


class Frame:
    """A metric frame for a frontage. u follows the wall and v points out of it."""
    def __init__(self, mesh, origin, along, outward):
        self.m = mesh
        self.o, self.u, self.v = origin, along, outward

    def xz(self, u, v):
        return (self.o[0] + u*self.u[0] + v*self.v[0], self.o[1] + u*self.u[1] + v*self.v[1])

    def p(self, u, y, v):
        x, z = self.xz(u, v)
        return x, y, z

    def sub(self, u, v, across, out):
        def direction(q):
            return (self.u[0]*q[0]+self.v[0]*q[1], self.u[1]*q[0]+self.v[1]*q[1])
        return Frame(self.m, self.xz(u, v), direction(across), direction(out))

    def quad(self, mat, *pts, uv=None):
        self.m.quad(mat, *(self.p(*p) for p in pts), uv=uv)

    def tri(self, mat, *pts):
        self.m.triangle(mat, *(self.p(*p) for p in pts))

    def box(self, mat, x0, x1, v0, v1, y0, y1):
        self.m.prism(mat, [self.xz(x0,v0), self.xz(x1,v0), self.xz(x1,v1), self.xz(x0,v1)], y0, y1)

    def wall(self, mat, x0, x1, y0, y1, v=0):
        self.quad(mat, (x0,y0,v),(x0,y1,v),(x1,y1,v),(x1,y0,v),
                  uv=([(x0/2.4,y0/2.4),(x0/2.4,y1/2.4),(x1/2.4,y1/2.4),(x1/2.4,y0/2.4)]
                      if "baseColorTexture" in self.m.materials[mat]["pbrMetallicRoughness"] else None))

    def rod(self, mat, a, b, width, thick=None):
        """Rectangular steel or stone members oriented between the given endpoints."""
        dx, dy, dz = (b[i] - a[i] for i in range(3))
        planar = hypot(dx, dz)
        length = hypot(planar, dy)
        if length < .001:
            return
        nx, nz = (-dz/planar, dx/planar) if planar > .001 else (1,0)
        hw, ht = width/2, (thick or width)/2
        side = (hw*nx,0,hw*nz)
        depth = (ht*dy*nz/length, ht*(dz*nx-dx*nz)/length, -ht*dy*nx/length)
        def ring(p):
            return [tuple(p[i]+s*side[i]+t*depth[i] for i in range(3))
                    for s,t in [(-1,-1),(-1,1),(1,1),(1,-1)]]
        lo, hi = ring(a), ring(b)
        for i in range(4):
            j=(i+1)%4
            self.quad(mat,lo[i],lo[j],hi[j],hi[i])
        self.quad(mat,*hi)

    def segment_arch(self, x, y, half, rise, depth, mat, frame, joints=None, thickness=.17):
        """Segmental arch with an inset fanlight and projecting individually cut voussoirs."""
        previous = None
        for i in range(13):
            a = i*pi/12
            end=(x+half*cos(a),y+rise*sin(a),depth)
            outside=(x+(half+thickness)*cos(a),y+(rise+thickness)*sin(a),depth+.09)
            if previous:
                old, outer = previous
                self.tri(mat,(x,y,depth),old,end)
                self.quad(joints if joints and i%3==0 else frame,old,outer,outside,end)
            previous=end,outside

    def sash(self, x, y, w, h, glass, trim, mullion, sill, arch=False):
        self.box(trim,x-w/2-.09,x+w/2+.09,.015,.115,y-.07,y+h+.08)
        self.box(glass,x-w/2,x+w/2,.113,.136,y,y+h)
        self.box(mullion,x-.038,x+.038,.138,.166,y,y+h)
        self.box(mullion,x-w/2,x+w/2,.138,.166,y+h*.55-.035,y+h*.55+.035)
        self.box(sill,x-w/2-.17,x+w/2+.17,.015,.28,y-.17,y-.055)
        if arch:
            self.segment_arch(x,y+h,w/2,.33,.145,glass,trim,sill)


def rounded_polygon(f,mat,uv,r,y,topr,high,n=8):
    lower=[]; upper=[]
    for j in range(n):
        a=2*pi*j/n+pi/n
        lower.append(f.xz(uv[0]+r*cos(a),uv[1]+r*sin(a)))
        upper.append(f.xz(uv[0]+topr*cos(a),uv[1]+topr*sin(a)))
    f.m.walls(mat,lower,y,high,upper)
    f.m.cap(mat,upper,high)


def build(m, site):
    f = Frame(m, site['origin'], (.883,.4694), (.4694,-.883))
    brick=m.material('会所 · 红褐色清水砖',texture=masonry((145,94,72),(117,98,81),15))
    stone=m.material('窗拱浅石和门头砂岩','#c7bba6',rough=.86)
    red=m.material('红砖线脚和扶壁','#855441',rough=.89)
    eave=m.material('灰白窗套与檐口','#d1c8b0',rough=.75)
    slate=m.material('四坡屋面灰板岩',metal=.09,rough=.69,
                     texture=masonry((112,121,129),(92,99,105),52))
    seam=m.material('咬合板铅灰脊瓦','#78818a',metal=.14)
    glass=m.material('深色木窗玻璃','#586465',metal=.24,rough=.34)
    wood=m.material('旧木榫框与赭色百叶','#665144')
    steel=m.material('深褐格构钢架','#4d4b46',metal=.24,rough=.56)
    cable=m.material('绷索和接头','#6d685c',metal=.28,rough=.57)
    plaza=m.material('原泳池石灰色铺面','#b9ad97',rough=.94)
    paver=m.material('植草砖与防滑石材','#adab92',rough=.94)
    grass=m.material('草砖草缝','#77795c',rough=.96)
    lamp=m.material('线性灯架及灯条','#c8b897',emissive='#765d39',rough=.63)
    # Four clubhouse elevations. The river front has five arched upper sashes.
    fronts=[(f.sub(0,7.68,(1,0),(0,1)),8.2,True),
            (f.sub(0,-7.68,(-1,0),(0,-1)),8.2,False),
            (f.sub(8.2,0,(0,-1),(1,0)),7.68,False),
            (f.sub(-8.2,0,(0,1),(-1,0)),7.68,False)]
    for j,(g,half,river) in enumerate(fronts):
        g.wall(brick,-half,half,.16,8.25)
        for y,t,proj,mat in [(0,.3,.16,stone),(3.64,.14,.17,red),(3.81,.15,.24,eave),
                            (7.7,.10,.14,red),(8,.17,.23,eave),(8.18,.16,.35,wood)]:
            g.box(mat,-half-.04,half+.04,-.02,proj,y,y+t)
        for x in [-half+.27,half-.27]:
            g.box(red,x-.24,x+.24,.025,.17,.29,8.03)
        count=5 if j<2 else 3
        span=(half-1.35)*2
        for i in range(count):
            x=-span/2+i*span/(count-1)
            g.sash(x,4.75,1.26 if river else 1.43,1.95,glass,eave,eave,stone,True)
            is_door=(not river and i==count//2)
            g.sash(x,.29 if is_door else .55,1.65 if is_door else 1.18,
                   2.59 if is_door else 2.24,glass,stone,eave,stone)
            if is_door:g.rod(stone,(x-.9,3.08,.17),(x+.9,3.08,.17),.18,.21)
        if j>=2:
            # Historic truss outline on the brick side walls, visible through both open wings.
            for a,b in [((-6.9,3.91,.25),(0,7.73,.25)),((0,7.73,.25),(6.9,3.91,.25))]:
                g.rod(wood,a,b,.15)
    # Pitched slate facets; the little octagonal glazed skylight is visible from above.
    A,B,C,D=(-8.6,8.34,-8.04),(8.6,8.34,-8.04),(8.6,8.34,8.04),(-8.6,8.34,8.04)
    R,S=(-.82,11.07,0),(.82,11.07,0)
    for pts in [(A,B,S,R),(C,D,R,S)]:
        f.quad(slate,*pts,uv=[(x/2.9,z/3.3) for x,_,z in pts])
    for pts in [(D,A,R),(B,C,S)]:
        m.triangle(slate,*(f.p(*p) for p in pts),uv=[(z/2.9,x/3.3) for x,_,z in pts])
    for a,b in [(A,R),(D,R),(B,S),(C,S),(R,S)]:f.rod(seam,a,b,.095)
    rounded_polygon(f,wood,(0,0),1.65,10.75,1.65,11.26)
    rounded_polygon(f,glass,(0,0),1.48,11.26,1.37,11.67)
    rounded_polygon(f,seam,(0,0),1.55,11.65,.18,12.08)
    for j in range(8):
        a=(2*j+1)*pi/8
        f.rod(stone,(1.47*cos(a),11.26,1.47*sin(a)),(1.37*cos(a),11.67,1.37*sin(a)),.085)
    # The original design team distinguishes an eight-frame light plaza east of the
    # clubhouse from the steel canopy over the former swimming pool to its west.
    for sign,outer,segments in ((-1,38.4,7),(1,34.6,7)):
        start=9.2
        for k in range(segments+1):
            u=sign*(start+(outer-start)*k/segments)
            for v in (-6.45,6.45):
                f.box(stone,u-.19,u+.19,v-.19,v+.19,.075,.51)
                for off in (-.074,.074):
                    f.rod(steel,(u+off,.48,v),(u+off,5.34,v),.075,.13)
                if sign<0:
                    end=v*.52
                    for q in range(6):
                        def ha(i):
                            t=i/6
                            return (u,3.5+1.81*sin(t*pi/2),v+(end-v)*t)
                        f.rod(steel,ha(q),ha(q+1),.088,.13)
                else:
                    # East frames have cantilever arms and light bars, open sky between them.
                    f.rod(steel,(u,5.32,v),(u,5.61,v*.52),.16,.13)
                    f.rod(lamp,(u,5.47,v*.56),(u,5.31,v*.93),.058,.068)
            if sign<0:
                for delta in (-.06,.06):
                    for a,b in [((-6.45,5.28),(-2.12,6.81)),((-2.12,6.81),(0,7.59)),((0,7.59),(2.12,6.81)),((2.12,6.81),(6.45,5.28))]:
                        f.rod(steel,(u+delta,a[1],a[0]),(u+delta,b[1],b[0]),.084,.14)
                    f.rod(steel,(u+delta,6.81,-2.12),(u+delta,6.81,2.12),.084,.13)
        if sign<0:
            for v in [-6.45,-4.8,-2.12,0,2.12,4.8,6.45]:
                h=7.59-.355*abs(v)
                f.rod(steel if v in (-6.45,-2.12,2.12,6.45) else cable,
                      (-start,h,v),(-outer,h,v),.106 if abs(v)!=4.8 else .035)
            for v in (-5.5,-3.5,3.5,5.5):
                f.rod(cable,(-start,7.59-.355*abs(v),v),(-outer,7.59-.355*abs(v),v),.035)
        # Model the accessible paving above the world's terrain, rather than z-fighting with it.
        a,b=sorted((sign*start,sign*(outer+.52)))
        f.box(paver if sign==1 else plaza,a,b,-6.76,6.76,.052,.095)
        if sign<0:
            for v in (-5.99,5.99):
                f.box(plaza,a,b,v-.5,v+.5,.09,.54)
                f.box(eave,a,b,v-.56,v+.56,.52,.61)
            for v in (-2.1,0,2.1):f.box(wood,a+.2,b-.2,v-.085,v+.085,.096,.105)
            # Low terraces around the former basin. These fit above the shared city ground.
            for i in range(3):
                f.box(plaza,a+i*.43,a+(i+1)*.43,-5.42,5.42,.096,.18+(2-i)*.13)
        else:
            for i in range(29):
                u=a+.4+i*(b-a-.8)/28
                f.box(grass,u,u+.095,-6.2,6.2,.096,.103)
            for i in range(12):
                v=-6+i*1.08
                f.box(grass,a+.21,b-.21,v,v+.08,.104,.11)
    # The freestanding masonry portal survives on the south side of the west wing.
    gate=f.sub(-23,-6.83,(1,0),(0,-1))
    for x in (-2.12,2.12):
        gate.box(red,x-.49,x+.49,-.4,.21,.08,4.26)
        gate.box(stone,x-.57,x+.57,-.44,.33,.08,.57)
        gate.box(stone,x-.55,x+.55,-.42,.32,3.49,3.72)
    for i in range(16):
        a,b=i*pi/16,(i+1)*pi/16
        for z in (-.4,.24):
            gate.quad(stone if i%4 else red,(1.66*cos(a),2.92+1.48*sin(a),z),
                      (2.14*cos(a),2.92+1.94*sin(a),z),(2.14*cos(b),2.92+1.94*sin(b),z),
                      (1.66*cos(b),2.92+1.48*sin(b),z))
        gate.quad(red,(1.66*cos(a),2.92+1.48*sin(a),-.4),(1.66*cos(a),2.92+1.48*sin(a),.24),
                  (1.66*cos(b),2.92+1.48*sin(b),.24),(1.66*cos(b),2.92+1.48*sin(b),-.4))
    for mat,y,width in [(red,4.71,.34),(stone,4.99,.19),(red,5.16,.20)]:
        gate.box(mat,-2.86,2.86,-.46,.34,y,y+width)
