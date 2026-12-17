"""Seven surveyed Shimao towers on either side of Weifang West Road, in world metres."""
from io import BytesIO
import math
from random import Random

from PIL import Image, ImageDraw


def png(im):
    output = BytesIO()
    im.save(output, format="PNG", optimize=True)
    return output.getvalue()


def facade_panels(curtain):
    """Original albedo and sparse residential illumination. Each repeat has 12 x 8 bays."""
    rng = Random(1972 if curtain else 5103)
    bay, floor = 32, 40
    warm = (203, 174, 160)
    base = Image.new("RGB", (12 * bay, 8 * floor), (111, 150, 149) if curtain else warm)
    lights = Image.new("RGB", base.size)
    draw, night = ImageDraw.Draw(base), ImageDraw.Draw(lights)
    for row in range(8):
        for col in range(12):
            x, y = col * bay, row * floor
            margin = 1 if curtain else 4
            l, r = x + margin, x + bay - margin - 1
            t, b = y + (1 if curtain else 6), y + floor - (4 if curtain else 8)
            tone = rng.choice((-8, -5, -3, 0, 0, 2, 5, 8))
            if not curtain:
                cast = rng.choice((-3, -1, 0, 1, 3))
                draw.rectangle((x, y, x+bay-1, y+floor-1), fill=tuple(c+cast for c in warm))
                draw.line((x+15, y, x+15, t), fill=(173, 142, 132))
                draw.line((x, y+floor-2, x+bay, y+floor-2), fill=(176, 146, 135))
                draw.rectangle((l-1, t-1, r+1, b+1), fill=(125, 124, 111))
            glass = (108, 155, 159) if curtain else (102, 145, 148)
            for yy in range(t, b+1):
                gradient = round(7*(b-yy)/(b-t)) + tone
                draw.line((l, yy, r, yy), fill=tuple(c+gradient for c in glass))
            if rng.random() < (.17 if curtain else .39):
                end = l+rng.randrange(3, max(5,(r-l)*2//3))
                draw.rectangle((l, t, end, b), fill=(145+tone, 161+tone, 151+tone))
                for pos in range(l+1, end, 3):
                    draw.line((pos,t,pos,b), fill=(135+tone,151+tone,144+tone))
            bar = (143, 165, 156) if curtain else (153, 155, 141)
            draw.line((x+18,t,x+18,b),fill=bar)
            draw.line((l,t+8,r,t+8),fill=bar)
            if curtain:
                draw.line((x,y+floor-3,x+bay-1,y+floor-3),fill=(116,148,147))
                draw.line((x,y+floor-1,x+bay-1,y+floor-1),fill=(162,179,172))
            glow=rng.random()
            if glow < .122:
                light = (172,132,83) if glow < .067 else (108,131,129)
                night.rectangle((l+1,t+1,r-1,b-1),fill=light)
                if col%3:
                    night.rectangle((l,t,x+17,b),fill=tuple(v//4 for v in light))
                night.line((x+18,t,x+18,b),fill=(0,0,0))
                night.line((l,t+8,r,t+8),fill=(0,0,0))
    return png(base), png(lights)


def mix(a,b,t):
    return tuple(x+(y-x)*t for x,y in zip(a,b))


def raised(p,y):
    return p[0],y,p[1]


def circle(c, radius, segments=10):
    return [(c[0]+radius*math.cos(math.tau*i/segments),c[1]+radius*math.sin(math.tau*i/segments))
            for i in range(segments)]


class SlabPlan:
    """Tower-aligned coordinates. Negative cross-axis is always the river side."""
    def __init__(self, ring):
        self.ring=ring
        count=len(ring)
        center=tuple(sum(p[i] for p in ring)/count for i in (0,1))
        dx=[p[0]-center[0] for p in ring]
        dz=[p[1]-center[1] for p in ring]
        angle=.5*math.atan2(2*sum(x*z for x,z in zip(dx,dz)),
                            sum(x*x-z*z for x,z in zip(dx,dz)))
        a=(math.cos(angle),math.sin(angle))
        self.axis=a if a[1]>0 else tuple(-v for v in a)
        self.depth=(self.axis[1],-self.axis[0])
        stations=[sum((p[i]-center[i])*self.axis[i] for i in (0,1)) for p in ring]
        mid=(max(stations)+min(stations))/2
        self.radius=(max(stations)-min(stations))/2
        self.center=tuple(center[i]+self.axis[i]*mid for i in (0,1))
        self.profile=[self.local(p) for p in ring]
        self.area=sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(ring,ring[1:]+ring[:1]))

    def local(self,p):
        v=tuple(p[i]-self.center[i] for i in (0,1))
        return sum(v[i]*self.axis[i] for i in (0,1))/self.radius, sum(v[i]*self.depth[i] for i in (0,1))

    def world(self,s,d):
        return tuple(self.center[i]+self.axis[i]*s*self.radius+self.depth[i]*d for i in (0,1))

    def section(self,s):
        hits=[]
        for (u,v),(w,q) in zip(self.profile,self.profile[1:]+self.profile[:1]):
            if min(u,w)<=s<=max(u,w) and abs(w-u)>1e-8:
                hits.append(v+(q-v)*(s-u)/(w-u))
        return min(hits),max(hits)

    def rectangle(self,s,d,length,width):
        r=length/(2*self.radius)
        return [self.world(s-r,d-width/2),self.world(s+r,d-width/2),
                self.world(s+r,d+width/2),self.world(s-r,d+width/2)]


def facade(mesh,mat,a,b,bottom,top,start,pitch,phase,reverse=False):
    length=math.dist(a,b); u=start/32+phase
    uv=[(u,-bottom/(8*pitch)),(u,-top/(8*pitch)),
        (u+length/32,-top/(8*pitch)),(u+length/32,-bottom/(8*pitch))]
    pts=[raised(a,bottom),raised(a,top),raised(b,top),raised(b,bottom)]
    if reverse:
        pts.reverse();uv.reverse()
    mesh.quad(mat,*pts,uv=uv)


def main_block(mesh,mat,plan,item,roof,pitch):
    ring=plan.ring; area=plan.area
    mesh.prism(mat['plinth'],ring,0,.6)
    thresholds=(-.91,-.77,-.64,-.55,-.39,-.26,-.14,.14,.26,.39,.55,.64,.77,.91)
    period=item['tower']*.137
    for a,b in zip(ring,ring[1:]+ring[:1]):
        ua,_=plan.local(a); ub,_=plan.local(b); length=math.dist(a,b)
        edge=[0.,1.]
        if abs(ua-ub)>1e-7:
            edge+= [(s-ua)/(ub-ua) for s in thresholds if min(ua,ub)<s<max(ua,ub)]
        edge.sort()
        tangent=((b[0]-a[0])/length,(b[1]-a[1])/length)
        sign=1 if area>0 else -1
        outward=(sign*tangent[1],-sign*tangent[0])
        faces_river=sum(a*b for a,b in zip(outward,plan.depth))<-.30
        for m,n in zip(edge,edge[1:]):
            p,q=mix(a,b,m),mix(a,b,n)
            s=abs(ua+(ub-ua)*(m+n)*.5)
            curtain=faces_river and (s<.14 or .26<s<.39 or .64<s<.77 or s>.91)
            if not faces_river and s<.16 and length>8:
                curtain=True
            facade(mesh,mat['lobby'],p,q,.6,5.0,m*length,pitch,period,area<0)
            facade(mesh,mat['glass' if curtain else 'wall'],p,q,5.0,roof,m*length,pitch,period,area<0)
        # Two refuge floors are marked in the published section. Only the re-entrant
        # land-side service bays receive the narrow external ventilation stripe.
        if length<11 and not faces_river and abs((ua+ub)/2)<.72:
            p=tuple(a[i]+outward[i]*.035 for i in (0,1))
            q=tuple(b[i]+outward[i]*.035 for i in (0,1))
            for level in (17,33):
                h=5.0+(level-1)*pitch
                facade(mesh,mat['louvre'],p,q,h,h+.52,0,pitch,period,area<0)
    mesh.cap(mat['roof'],ring,roof)


def bay(mesh,mat,plan,station,width,roof,pitch,phase,project):
    """A bowed glass bay, with relief at its neck and individual projected balcony sills."""
    stations=[station+width*f for f in (-1,-.5,0,.5,1)]
    depths=[plan.section(s)[0] for s in stations]
    inner=[plan.world(s,d+.10) for s,d in zip(stations,depths)]
    outer=[plan.world(s,d-project*(1-.69*((s-station)/width)**2))
           for s,d in zip(stations,depths)]
    profile=outer+inner[::-1]
    length=0
    for a,b in zip(outer,outer[1:]):
        facade(mesh,mat['glass'],a,b,5.0,roof,length,pitch,phase,True)
        length+=math.dist(a,b)
    for i in (0,-1):
        facade(mesh,mat['glass'],outer[i],inner[i],5.0,roof,0,pitch,phase,i==0)
    mesh.cap(mat['metal'],profile,roof)
    # Deep bands are a feature of the corner stacks. The central curtain is continuous.
    if abs(station)>.65:
        outer_lip=[plan.world(s,d-project*(1-.69*((s-station)/width)**2)-.31)
                   for s,d in zip(stations,depths)]
        sill=outer_lip+inner[::-1]
        for floor in range(1,int((roof-5.0)/pitch)-4):
            h=5.0+floor*pitch
            for a,b in zip(outer_lip,outer_lip[1:]):
                mesh.quad(mat['sill'],raised(a,h-.17),raised(a,h),raised(b,h),raised(b,h-.17))
            for i in range(len(outer)-1):
                mesh.quad(mat['sill'],raised(outer[i],h),raised(outer[i+1],h),
                          raised(sill[i+1],h),raised(sill[i],h))


def river_piers(mesh,mat,plan,top):
    # Paired piers separate the rose-stone window bays from the glazed galleries.
    for s in (-.58,-.41,-.17,.17,.41,.58):
        near,_=plan.section(s)
        profile=plan.rectangle(s,near-.13,.62,.43)
        mesh.prism(mat['sill'],profile,5,top)


def glazed_crown(mesh,mat,plan,width,base,top,pitch,phase):
    stations=[width*i/8 for i in range(-8,9)]
    fronts=[]; backs=[]
    for s in stations:
        near, far=plan.section(s)
        bow=1.35*(1-(s/width)**2)
        fronts.append(plan.world(s,near-.38-bow))
        # The projecting stair and lift pods belong to the reverse of the main slab.
        backs.append(plan.world(s,min(far-.72,near+15.0)))
    outline=fronts+backs[::-1]
    winding=sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(outline,outline[1:]+outline[:1]))
    dist=0.
    for a,b in zip(outline,outline[1:]+outline[:1]):
        facade(mesh,mat['crown'],a,b,base,top,dist,pitch,phase,winding<0)
        dist+=math.dist(a,b)
    mesh.cap(mat['roof'],outline,top)
    for a,b in zip(fronts,fronts[1:]):
        mesh.quad(mat['metal'],raised(a,top-.36),raised(a,top),raised(b,top),raised(b,top-.36))
    return outline


def terrace(mesh,mat,plan,s,length,width,low,high,central=False):
    near,far=plan.section(s); d=(near+far)/2
    # Camera views across the river show daylight through the attic colonnades.
    for f in (-.39,-.21,.21,.39) if central else (-.34,.34):
        t=s+f*length/plan.radius
        for side in (-1,1):
            foot=plan.rectangle(t,d+side*width*.32,.56 if central else .47,.60)
            mesh.prism(mat['posts'],foot,low,high-.65)
    rect=plan.rectangle(s,d+.75,length*(.205 if central else .35),width*.68)
    mesh.prism(mat['case' if central else 'sill'],rect,low,high+(.46 if central else 1.12))
    corners=[(-.51,.28),(-.5,-.23),(-.42,-.47),(-.22,-.59),(.22,-.59),(.42,-.47),
             (.5,-.23),(.51,.28),(.46,.48),(-.46,.48)]
    outline=[plan.world(s+u*length/plan.radius,d+v*width) for u,v in corners]
    mesh.walls(mat['canopy'],outline,high-.73,high)
    eye=plan.world(s+.33*length/plan.radius,d)
    hole=circle(eye,min(1.44,.106*width),12)
    mesh.cap(mat['roof'],outline,high,holes=[hole])
    mesh.cap(mat['shade'],outline,high-.73,holes=[hole])
    mesh.walls(mat['canopy'],hole,high-.73,high)
    return d


def build(mesh,site):
    rose, night=facade_panels(False)
    jade, sky=facade_panels(True)
    mat={
        'wall':mesh.material('Shimao rose granite and recessed windows','#ffffff',.10,.63,
                             '#d4bc9c',texture=rose,emissive_texture=night),
        'glass':mesh.material('Shimao sea-green bay glazing','#f6ffff',.25,.33,
                              '#cbb9a0',texture=jade,emissive_texture=sky),
        'crown':mesh.material('Shimao rounded jade glass crown','#eafff8',.30,.31,
                              '#c2b8a4',texture=jade,emissive_texture=sky),
        'lobby':mesh.material('Shimao granite and glass at street level','#ccae9c',.12,.48,
                              '#bca985',texture=rose,emissive_texture=night),
        'louvre':mesh.material('Shimao inset refuge vents','#635f56',.19,.68),
        'sill':mesh.material('Shimao corner balcony edges','#ceb3a0',.11,.59),
        'plinth':mesh.material('Shimao granite plinth','#926e64',.13,.64),
        'roof':mesh.material('Shimao roof finish','#938c80',.14,.63),
        'canopy':mesh.material('Shimao pale metal eaves','#b1aaa0',.27,.46),
        'posts':mesh.material('Shimao attic columns','#a99a8b',.22,.50),
        'metal':mesh.material('Shimao crown edge and finial','#879793',.37,.40),
        'case':mesh.material('Shimao skyhouse metal green','#557b79',.26,.40),
        'shade':mesh.material('Shimao roof soffit','#574f49',.17,.67),
    }
    for b in site['buildings']:
        plan=SlabPlan(b['ring']); h=b['height']; n=b['tower']; phase=n*.137
        wing=h*(.785 if n in (7,8) else .802)
        crown=h*(.862 if n in (7,8) else .875)
        roof=h*(.913 if n in (7,8) else .934)
        pitch=(crown-5.0)/(b['levels']-3)
        main_block(mesh,mat,plan,b,wing,pitch)
        river_piers(mesh,mat,plan,wing)
        for s,w,projection in ((-.774,.078,1.25),(0.,.143,1.75),(.774,.078,1.25)):
            bay(mesh,mat,plan,s,w,wing,pitch,phase,projection)
        glazed_crown(mesh,mat,plan,.552,wing,crown,pitch,phase)
        for s in (-.78,.78):
            terrace(mesh,mat,plan,s,plan.radius*.38,13.6,wing,wing+4.75)
        arcade_width=.71 if n in (7,8) else .67 if n in (3,5) else .63
        center_depth=terrace(mesh,mat,plan,0,plan.radius*arcade_width,14.6,crown,roof,central=True)
        top=roof+(h-roof)*.31
        head=plan.rectangle(0,center_depth,7.6,6.6)
        mesh.prism(mat['case'],head,roof+.04,top)
        for s in (-.048,0,.048):
            mesh.prism(mat['metal'],plan.rectangle(s,center_depth-3.34,.12,.17),roof+.1,top)
        c=plan.world(0,center_depth)
        mesh.walls(mat['metal'],circle(c,.28),top,h-.12,circle(c,.065))
        mesh.prism(mat['metal'],circle(c,.066,8),h-.12,h)
