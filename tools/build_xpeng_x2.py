"""Author the game X2 in metres. Run with Blender 4.5: blender -b -P tools/build_xpeng_x2.py.

Exterior references: XPENG AEROHT's January 2023 permit photographs and October
2022 first-flight photographs. This is an independently drawn visual model.
"""
from collections import defaultdict
from math import asin, cos, sin, pi, radians
from pathlib import Path
import json
import struct

import bpy
from mathutils import Matrix, Vector

OUT = Path(__file__).resolve().parents[1] / "dist/assets"
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

# All authored coordinates are glTF (+Y up, -Z forward).
def vec(p):
    return Vector((p[0], -p[2], p[1]))

def mat(name, rgb, metal=0, rough=.45, alpha=1, glow=0):
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*rgb, alpha)
    m.use_nodes = True
    shader = m.node_tree.nodes.get("Principled BSDF")
    for prop, value in [('Base Color', (*rgb, 1)), ('Metallic', metal), ('Roughness', rough),
                        ('Alpha', alpha), ('Emission Color', (*rgb, 1)), ('Emission Strength', glow)]:
        shader.inputs[prop].default_value = value
    if alpha < 1:
        m.surface_render_method = 'BLENDED'
    return m

pearl = mat('X2_Pearl_Silver', (.77, .81, .85), .52, .25)
carbon = mat('X2_Graphite_Composite', (.009, .013, .020), .36, .26)
rubber = mat('X2_Satin_Seal', (.010, .013, .016), .03, .54)
glass = mat('X2_Smoked_Canopy', (.010, .018, .029), .12, .17, .51)
titanium = mat('X2_Brush_Titanium', (.38, .416, .444), .84, .32)
blue = mat('X2_Harness_Blue', (.035, .108, .23), .08, .52)
seat = mat('X2_Pale_Leather', (.55,.53,.47), .03, .66)
led = mat('X2_Front_Position_Lights', (.82,.94,1), .18,.18,glow=2.5)
red = mat('X2_Aft_Position_Lights', (.90,.025,.016), .13,.19,glow=1.8)
green = mat('X2_Starboard_Light', (.06,.72,.27), .22,.21,glow=1)
display = mat('X2_Flight_Display', (.018,.113,.143), .24,.24,glow=.36)
rotors = []

def obj(name, data=None):
    o = bpy.data.objects.new(name,data)
    scene.collection.objects.link(o)
    return o

def mesh(name, vertices, faces, material, smooth=True):
    geo = bpy.data.meshes.new(name)
    geo.from_pydata([vec(p) for p in vertices], [], faces)
    geo.materials.append(material)
    geo.update()
    for f in geo.polygons:
        f.use_smooth = smooth
    return obj(name,geo)

def panel(name, grid, material, flip=False):
    n = len(grid[0])
    faces = []
    for j in range(len(grid)-1):
        for i in range(n-1):
            a=j*n+i
            face=(a,a+1,a+n+1,a+n)
            faces.append(face[::-1] if flip else face)
    return mesh(name,[v for row in grid for v in row],faces,material)

def tube(name, path, radius, material, smooth=True):
    data=bpy.data.curves.new(name,'CURVE')
    data.dimensions='3D'
    data.resolution_u=5
    data.bevel_depth=radius
    data.bevel_resolution=2
    data.use_fill_caps=True
    if smooth:
        spl=data.splines.new('BEZIER'); spl.bezier_points.add(len(path)-1)
        for p, co in zip(spl.bezier_points,path):
            p.co=vec(co); p.handle_left_type=p.handle_right_type='AUTO'
    else:
        spl=data.splines.new('POLY'); spl.points.add(len(path)-1)
        for p,co in zip(spl.points,path): p.co=(*vec(co),1)
    data.materials.append(material)
    return obj(name,data)

def round_box(name, center, dims, bevel, material, pitch=0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=vec(center))
    o=bpy.context.object; o.name=name
    for v in o.data.vertices:
        v.co.x*=dims[0]; v.co.y*=dims[2]; v.co.z*=dims[1]
    o.data.materials.append(material)
    m=o.modifiers.new('Rounded corners','BEVEL'); m.width=bevel; m.segments=1 if min(dims)<.028 else (2 if max(dims)<.35 else 4)
    o.modifiers.new('Corner normals','WEIGHTED_NORMAL')
    o.rotation_euler.x=radians(pitch)
    return o

def lathe(name, x, z, rings, material, segments=36):
    grid=[]
    for height, radius in rings:
        grid.append([(x+radius*cos(2*pi*i/segments),height,z+radius*sin(2*pi*i/segments)) for i in range(segments+1)])
    return panel(name,grid,material,True)

# Sections measured as proportions in the Dubai views, with a straight raked
# windscreen, a wide nose cut-off and a high, short afterbody. Each station
# defines z, half width, belly height, maximum-beam crease and roof height.
stations=[(-1.86,.278,.576,.685,.706),(-1.77,.396,.420,.692,.735),
          (-1.52,.505,.324,.717,.802),(-1.19,.624,.288,.758,.900),
          (-.76,.729,.282,.803,1.038),(-.32,.804,.284,.859,1.190),
          (.10,.826,.296,.927,1.328),(.42,.824,.317,.987,1.391),
          (.76,.794,.340,1.016,1.396),(1.08,.752,.371,1.022,1.355),
          (1.34,.671,.408,.998,1.276),(1.54,.569,.474,.959,1.157),
          (1.66,.444,.595,.933,1.036),(1.70,.330,.718,.929,.977)]
def lerp(a,b,u): return a+(b-a)*u
def steps(n): return [i/n for i in range(n+1)]
def lookup(knots,q):
    if q<=knots[0][0]:return knots[0][1]
    for (a,b),(c,d) in zip(knots,knots[1:]):
        if q<=c:return lerp(b,d,(q-a)/(c-a))
    return knots[-1][1]
def shape(z):
    n=next((i for i in range(len(stations)-1) if z<=stations[i+1][0]),len(stations)-2)
    a,b=stations[n:n+2]; prev=stations[max(0,n-1)]; nxt=stations[min(len(stations)-1,n+2)]
    span=b[0]-a[0]; u=(z-a[0])/span
    def interp(k):
        da=span*(b[k]-prev[k])/(b[0]-prev[0]); db=span*(nxt[k]-a[k])/(nxt[0]-a[0])
        return (2*u**3-3*u*u+1)*a[k]+(u**3-2*u*u+u)*da+(-2*u**3+3*u*u)*b[k]+(u**3-u*u)*db
    return [interp(k) for k in range(1,5)]
def crown(z,t,side):
    w,k,b,c=shape(z)
    return (side*w*sin(t*pi/2)**.92,b+(c-b)*max(0,cos(t*pi/2))**.88,z)
def skin(z,t,side):
    w,k,b,c=shape(z)
    # A flat white centre belly turns sharply up at the carbon rocker.
    beam=lookup([(0,1),(.12,.995),(.40,.969),(.68,.903),(.79,.828),
                 (.86,.720),(.92,.52),(1,0)],t)
    depth=lookup([(-1.86,.060),(-1.65,.103),(-1.12,.116),(-.94,.014),
                  (-.89,0),(1.17,0),(1.32,.085),(1.7,.092)],z)
    x=w*beam-depth*sin(pi*min(1,t/.81))**2
    rise=lookup([(0,1),(.40,.60),(.68,.27),(.79,.15),(.86,.055),(.92,.017),(1,0)],t)
    return (side*x,k+(b-k)*rise,z)
def strip(name,fn,side,zs,start,end,m,across=4):
    rows=[[fn(z,lerp(start(z),end(z),t),side) for t in steps(across)] for z in zs]
    panel(name,rows,m,side==1)
def const(v): return lambda z:v
def subdivisions(knots,maxstep=.072):
    zs=[]
    for a,b in zip(knots,knots[1:]):
        zs.extend(lerp(a,b,u) for u in steps(max(1,round((b-a)/maxstep)))[:-1])
    return [*zs,knots[-1]]

# The roof splits the front screen and white cap at a curved transverse seal.
# A solid black A-pillar is visible on either side of the windshield.
def frame(z):
    return lookup([(-1.86,.45),(-1.48,.46),(-1.1,.44),(-.6,.414),
                   (.05,.43),(.43,.50),(.85,.60),(1.39,.65),(1.70,.64)],z)
def cowl_edge(t):
    return -1.486+.126*t*t
def roof_edge(t):
    return .339+.143*t*t
for side in [-1,1]:
    for name,z0,z1,m in [
        ('Front silver bonnet',const(-1.86),cowl_edge,pearl),
        ('Windscreen frit at cowl',cowl_edge,lambda t:cowl_edge(t)+.052,rubber),
        ('Raked front windscreen',lambda t:cowl_edge(t)+.052,roof_edge,glass),
        ('Windscreen upper frit',roof_edge,lambda t:roof_edge(t)+.050,rubber),
        ('White roof insert',lambda t:roof_edge(t)+.050,const(1.70),pearl)]:
        rows=[]
        for v in steps(21):
            row=[]
            for t in steps(15):
                z=lerp(z0(t),z1(t),v); row.append(crown(z,t*frame(z),side))
            rows.append(row)
        panel(name,rows,m,side==1)
    # Triangular forward quarter-light, rear gull-wing glazing and tapered C-pillar.
    def window_extent(z):
        return lookup([(-1.42,0),(-1.17,.13),(-.36,.76),(-.08,1),
                       (1.09,1),(1.22,.81),(1.40,.30),(1.49,0)],z)
    def outer(z):return lerp(frame(z)+.054,1,window_extent(z))
    for a,b,m in [(-1.86,-1.40,pearl),(-1.40,1.49,rubber),(1.49,1.70,pearl)]:
        strip('Windscreen pillar',crown,side,subdivisions([a,b]),frame,lambda z:frame(z)+.054,m)
    knots=[-1.86,-1.42,-1.17,-.36,-.08,-.024,.030,1.09,1.22,1.40,1.49,1.70]
    for a,b in zip(knots,knots[1:]):
        zs=subdivisions([a,b])
        sideglass=rubber if a==-.024 else glass
        strip('Gull-wing upper window',crown,side,zs,lambda z:frame(z)+.054,outer,sideglass,9)
        strip('Silver shoulder chine',crown,side,zs,outer,const(1),pearl,7)
    # The second, lower observation pane is cut through the flank. Its aft
    # edge climbs steeply toward the tail in the Guangzhou closed-door view.
    window_top=[(-.31,.66),(-.23,.39),(-.035,.104),(.08,.052),(1.02,.045),(1.13,.064),(1.17,.1)]
    window_bottom=[(-.31,.66),(-.29,.739),(-.19,.774),(.27,.766),(.49,.694),(.81,.475),(1.08,.244),(1.17,.1)]
    def top(z):return lookup(window_top,z)
    def bottom(z):return lookup(window_bottom,z)
    def edged(z,r):return lerp(top(z),bottom(z),r)
    front=[(-1.86,.07),(-1.62,.04),(-1.32,.034),(-1.15,.04),(-1.06,.095),(-.98,.41),(-.95,.56)]
    back=[(-1.86,.69),(-1.56,.766),(-1.23,.779),(-1.06,.756),(-.98,.68),(-.95,.56)]
    aft_top=[(1.20,.45),(1.23,.25),(1.32,.09),(1.51,.062),(1.70,.067)]
    aft_bottom=[(1.20,.45),(1.23,.58),(1.34,.75),(1.55,.79),(1.70,.688)]
    def fill(zs,limits,mats):
        for a,b,m in zip(limits,limits[1:],mats):
            strip('Fuselage skins and side aperture',skin,side,zs,a,b,m,5)
    for f,b,x0,x1 in [(front,back,-1.86,-.95),(aft_top,aft_bottom,1.20,1.70)]:
        zs=subdivisions(sorted(set([i[0] for i in f+b])))
        fill(zs,[const(0),lambda z:lookup(f,z),lambda z:lookup(b,z),const(.84),const(1)],
             [pearl,carbon,rubber,pearl])
    for a,b in [(-.95,-.31),(1.17,1.20)]:
        fill(subdivisions([a,b]),[const(0),const(.79),const(.84),const(1)],[pearl,carbon,pearl])
    zs=subdivisions(sorted(set([i[0] for i in window_top+window_bottom])))
    fill(zs,[const(0),top,lambda z:edged(z,.105),lambda z:edged(z,.895),bottom,const(.79),const(.84),const(1)],
         [pearl,rubber,glass,rubber,pearl,carbon,pearl])
    def trim(z0,z1,forward):
        pts=[]
        for v in steps(24):
            z=lerp(z0,z1,v)
            h=lookup(front if forward else aft_top,z)
            pts.append(skin(z,max(0,h-.006),side))
        tube('Lens bezel',pts,.019,carbon,False)
        tube('Blade LED',[(x+side*.013,y+.004,z) for x,y,z in pts],.0065,led if forward else red,False)
    trim(-1.84,-1.116,True);trim(1.335,1.665,False)
    # Wing-door outline and triangular release, visible from the chase camera.
    shut=[skin(z,t,side) for z,t in [(-.02,.046),(-.17,.27),(-.31,.53),(-.337,.715),(-.29,.81),(.32,.808),(.58,.682),(.88,.46),(1.13,.198),(1.205,.08)]]
    tube('Gull-wing door weatherstrip',shut,.008,rubber)
    p=skin(1.114,.315,side)
    tube('Inset door catch',[(p[0]+side*.004,p[1]-.014,p[2]-.038),(p[0]+side*.004,p[1]+.023,p[2]+.016),(p[0]+side*.004,p[1]-.014,p[2]+.031),(p[0]+side*.004,p[1]-.014,p[2]-.038)],.004,rubber,False)
    for z,frontFace in [(-1.86,True),(1.70,False)]:
        mid=crown(z,0,side)
        ring=[crown(z,t,side) for t in steps(16)]+[skin(z,t,side) for t in steps(22)[1:]]
        # A white belly and black transverse bridge meet at each end.
        verts=[(0,y,z) for _,y,_ in ring]
        panel('Terminal white keel',[[r,v] for r,v in zip(ring,verts)],pearl,frontFace==(side>0))
        rib=[(0,shape(z)[2],z),skin(z,0,side),skin(z,.23,side),(0,skin(z,.23,side)[1],z)]
        mesh('Transverse black light bridge',[(x,y,z+(-.003 if frontFace else .003)) for x,y,z in rib],[(0,1,2,3)],rubber)
    # X bonnet mark sits on the actual skin, separate from the black light bridge.
    outline=[(.012,-1.668),(.076,-1.718),(.065,-1.69),(.019,-1.651),(.066,-1.615),(.077,-1.587),(.01,-1.635)]
    points=[]
    for x,z in outline:
        w,_,_,_=shape(z);t=asin((x/w)**(1/.92))*2/pi
        px,py,pz=crown(z,t,side);points.append((px,py+.003,pz))
    mesh('Bonnet X badge',points,[tuple(range(len(points)))],rubber,False)
# The demonstrator's two landscape instruments flank a portrait touch display.
# The seat shells have contrasting blue webbing and orange adjustment pulls.
ivory=mat('X2_Cabin_Sand',(.42,.398,.35),.07,.54)
orange=mat('X2_Pull_Tab',(.88,.145,.026),.05,.56)
def dashboard_screen(name,center,width,height,pitch):
    x,y,z=center
    round_box(name+' housing',(x,y,z),(width,height,.049),.020,rubber,pitch)
    def screen_part(part,u,v,w,h,depth,material):
        angle=radians(pitch)
        # Local +Y is up in glTF and local +Z faces the flight deck.
        return round_box(part,(x+u, y+v*cos(angle)-depth*sin(angle), z+v*sin(angle)+depth*cos(angle)),
                         (w,h,.002),.001,material,pitch)
    screen_part('Anti-glare LCD',0,0,width*.918,height*.82,.026,display)
    for i in range(4):
        screen_part('LCD scale ticks',width*-.345,i*.013-height*.12,width*(.16 if i==2 else .1),.002,.028,led)
    screen_part('Horizon',width*.16,.001,width*.22,.003,.0285,led)
    def disc(label,u,v,r,material,start,end):
        angle=radians(pitch);pts=[]
        for i in range(18):
            a=lerp(start,end,i/17);vy=v+r*sin(a);depth=.028
            pts.append((x+u+r*cos(a),y+vy*cos(angle)-depth*sin(angle),z+vy*sin(angle)+depth*cos(angle)))
        mesh(label,pts,[tuple(range(len(pts)))],material,False)
    if width>height:
        disc('Artificial horizon sky',width*.18,.005,.026,blue,0,pi)
        disc('Artificial horizon ground',width*.18,.005,.026,ivory,pi,2*pi)
    else:
        screen_part('Navigation viewport',0,.030,width*.73,height*.41,.029,blue)
        screen_part('Landscape track',-.008,.033,.005,.063,.031,led)
def carpet_y(x,z):
    lo,hi=.65,1
    for _ in range(18):
        t=(lo+hi)/2
        if skin(z,t,1)[0]>abs(x): lo=t
        else: hi=t
    return skin(z,(lo+hi)/2,1)[1]+.018
for side in [-1,1]:
    row=[]
    for u in steps(28):
        z=lerp(-.77,.74,u)
        row.append([(side*.57*t,carpet_y(.57*t,z),z) for t in steps(12)])
    panel('Contoured cabin floor',row,rubber,side==1)
# A closed forward bay beneath the instrument panel and a dark aft bulkhead
# keep the interior as deep as the real tub when viewed through the glass.
round_box('Front footwell bulkhead',(0,.528,-.716),(.96,.31,.095),.04,rubber,-12)
round_box('Aft cabin bulkhead',(0,.785,.776),(1.31,.827,.073),.034,rubber,-14)
for side in (-1,1):
    zs=subdivisions([.335,.65,1.19])
    roof=[]
    for z in zs:
        row=[]
        for t in steps(10):
            x,y,z1=crown(z,t*frame(z),side)
            row.append((x*.996,y-.023,z1))
        roof.append(row)
    panel('Inner roof headlining',roof,ivory,side<0)
round_box('Dashboard crash beam',(0,.754,-.458),(1.26,.13,.282),.063,ivory,-8)
round_box('Opaque carbon glare shield',(0,.808,-.502),(1.21,.041,.244),.020,carbon,-8)
dashboard_screen('Port attitude display',(-.337,.797,-.296),.351,.138,-5)
dashboard_screen('Starboard attitude display',(.337,.797,-.296),.351,.138,-5)
round_box('Centre console armrest',(0,.497,.013),(.234,.181,.693),.074,ivory)
round_box('Sloping centre console',(0,.650,-.269),(.238,.339,.117),.055,ivory,-27)
dashboard_screen('Centre touch display',(0,.675,-.200),.155,.251,-27)
# Front profiles at equal chest heights, in metres from the H point. These
# were fitted against the clothed driver/passenger meshes from both sides.
belt_heights=[.034,.06,.083,.108,.13,.15,.175,.20,.225,.25,.275,.30,.325,.35,.375,.40,.42,.438,.45,.464,.476]
belt_contours=[
    [[-.15,-.15,-.15,-.152,-.152,-.154,-.148,-.14,-.126,-.107,-.083,-.056,-.028,-.014,.001,.019,.043,.07,.09,.112,.133],
     [-.14,-.144,-.147,-.149,-.151,-.152,-.146,-.13,-.11,-.095,-.078,-.051,-.024,-.011,.004,.027,.05,.076,.097,.127,.153]],
    [[-.168,-.163,-.162,-.158,-.152,-.141,-.121,-.095,-.077,-.053,-.036,-.017,-.008,0,.025,.053,.069,.084,.095,.107,.166],
     [-.165,-.166,-.165,-.152,-.143,-.132,-.119,-.1,-.082,-.056,-.035,-.025,-.014,-.004,.021,.044,.047,.048,.051,.079,.088]],
]
for seat_index,x in enumerate([-.336,.336]):
    existing=set(scene.objects)
    round_box('Seat shell pan',(x,.566,.255),(.49,.075,.53),.034,carbon)
    round_box('Seat cushion',(x,.588,.205),(.434,.085,.535),.040,seat)
    round_box('Seat back shell',(x,.844,.525),(.482,.642,.149),.071,carbon,29)
    round_box('Upholstered seat back',(x,.851,.472),(.421,.594,.135),.063,seat,29)
    round_box('Black headrest backing',(x,1.184,.651),(.273,.20,.107),.050,carbon,16)
    round_box('Contoured head restraint',(x,1.179,.595),(.253,.182,.106),.051,seat,16)
    for sign in [-1,1]:
        round_box('Raised outer thigh support',(x+sign*.197,.612,.209),(.072,.136,.469),.034,ivory)
        round_box('Seatback wing',(x+sign*.213,.872,.489),(.067,.404,.088),.031,ivory,28)
        centres=[]
        contours=belt_contours[seat_index][0 if sign<0 else 1]
        for h,z in zip(belt_heights,contours):
            spread=.020+.115*min(1,h/.45)**.72
            centres.append((x+sign*spread,.695+h/.954,.275+z))
        centres.extend([(x+sign*.132,1.216,.473),(x+sign*.138,1.21,.515),(x+sign*.141,1.12,.602)])
        row=[[(a-.016,b,c),(a+.016,b,c)] for a,b,c in centres]
        panel('Fitted shoulder restraint',row,blue)
        sx,sy,sz=centres[13]
        round_box('Webbing adjuster',(sx,sy,sz-.004),(.04,.014,.009),.003,titanium,28)
        for i in range(3):
            a,b,c=centres[12+i];d,e,f=centres[13+i]
            mesh('Woven adjustment tab',[(a-.006,b,c-.005),(a+.007,b,c-.005),(d+.007,e,f-.005),(d-.006,e,f-.005)],[(0,1,2,3)],orange)
        # The two shoulder belts meet the short lap-belt receptacle.
        end_x,end_y,end_z=centres[0]
        panel('Lower buckle webbing',[[(x-.017,.705,.123),(x+.017,.705,.123)],
                                     [(end_x-.016,end_y,end_z),(end_x+.016,end_y,end_z)]],blue)
    round_box('Harness latch',(x,.711,.114),(.071,.040,.022),.009,titanium,8)
    for part in set(scene.objects)-existing:
        part.location.z-=.184
round_box('Overhead switch panel',(0,1.278,.076),(.176,.042,.285),.020,rubber,-9)
# Carbon sled legs sweep outward before turning into each continuous flat skid.
for side in [-1,1]:
    points=[(side*.446,.38,-1.105),(side*.51,.236,-1.073),(side*.575,.088,-.975),
            (side*.613,.033,-.82),(side*.628,.029,-.60),(side*.63,.029,.79),
            (side*.608,.065,.994),(side*.560,.186,1.12),(side*.50,.434,1.046)]
    tube('Continuous black landing runner',points,.041,carbon)
    for z in [-.725,.745]:
        round_box('Skid shoe',(side*.628,.026,z),(.084,.049,.183),.022,rubber)
# Three longitudinal underbody features are prominent from below during flight.
for x in [-.37,0,.37]:
    path=[]
    for t in steps(16):
        z=lerp(-.97,.92,t);w,keel,_,_=shape(z)
        path.append((x,carpet_y(x,z)-.022,z))
    tube('Belly panel joint',path,.006,rubber,False)
for z in [-.76,.66]:
    for x in [-.28,.28]:
        round_box('Inspection cover',(x,carpet_y(x,z)-.025,z),(.127,.014,.18),.006,titanium)
# Dubai's test aircraft carries silver rectangular heat sinks between cylindrical
# motor bells. Each original propeller is a two-bladed moulded composite unit.
blade_mat=mat('X2_Propeller_Carbon',(.022,.027,.034),.36,.31)
# Vertex-coloured tips share a draw call with the rest of each blade pair.
blade_node=blade_mat.node_tree.nodes.new('ShaderNodeVertexColor')
blade_node.layer_name='bladeTint'
blade_mat.node_tree.links.new(blade_node.outputs['Color'],blade_mat.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
def blade(pivot, angle, handed):
    sections=[(.048,.045,.000,.012),(.139,.060,.006,.018),(.231,.092,.015,.027),
              (.369,.119,.029,.035),(.523,.137,.045,.031),(.661,.126,.058,.022),
              (.805,.095,.074,.011),(.855,.086,.080,.009),(.907,.065,.087,.005),(.915,.017,.084,.002)]
    grid=[]
    for r,chord,sweep,pitch in sections:
        row=[]
        for u in steps(12):
            th=2*pi*u;t=handed*(sweep+cos(th)*chord/2)
            y=sin(th)*(.0021+.046*chord)+cos(th)*pitch
            # Radial stations are measured from the hub centre to the swept tip.
            along=(r*r-t*t)**.5 if r>.50 else r
            row.append((along*cos(angle)-t*sin(angle),y,along*sin(angle)+t*cos(angle)))
        grid.append(row)
    for part,tint in [(grid[:8],(.020,.026,.032,1)),(grid[7:],(.53,.57,.59,1))]:
        o=panel('Composite blade and painted tip',part,blade_mat,handed>0)
        o.parent=pivot;o['tint']=list(tint)
# The published deployed envelope minus one rotor diameter gives hub spacing.
rotor_radius=.915
half_track=(5.124-2*rotor_radius)/2
half_length=(5.172-2*rotor_radius)/2
for z,end in [(-half_length,'F'),(half_length,'R')]:
    for side,lr in [(-1,'L'),(1,'R')]:
        x=side*half_track; y=.725 if end=='F' else .923
        basez=-1.175 if end=='F' else 1.430
        basey=.648 if end=='F' else .882
        bodyroot=.541 if end=='F' else .526
        # Real pylons are straight stiff tubes socketed into the black cheek panels.
        for start,stop,radius,material in [(0,.19,.082,carbon),(.19,.24,.077,titanium),(.24,1,.056,carbon)]:
            rings=[]
            for f in steps(5):
                t=lerp(start,stop,f);bx=side*lerp(bodyroot,half_track,t)
                bz=lerp(basez,z,t);by=lerp(basey,y,t);r=radius*(1-.06*t)
                rings.append([(bx,by+r*cos(2*pi*u),bz+r*1.05*sin(2*pi*u)) for u in steps(24)])
            panel('Straight carbon flight boom',rings,material,side<0)
        round_box('Finned inverter casing',(x,y,z),(.218,.253,.178),.029,titanium)
        for face in [-1,1]:
            for i in range(12):
                dx=lerp(-.091,.091,i/11)
                round_box('Inverter cooling rib',(x+dx,y,z+face*.092),(.007,.205,.012),.002,titanium)
        for up in [1,-1]:
            pheight=y+up*.225
            lo,hi=sorted([y+up*.119,pheight]);delta=hi-lo
            lathe('Brushless drive endbell',x,z,[(lo,.064),(lo+delta*.085,.092),(lo+delta*.65,.094),(hi-.012,.076),(hi,.05)],titanium,32)
            for u in steps(13)[:-1]:
                a=2*pi*u; yy=y+up*.146
                round_box('Motor ventilation slot',(x+.094*cos(a),yy,z+.094*sin(a)),(.013,.027,.013),.004,rubber)
            name='Rotor_'+end+lr+('_Upper' if up>0 else '_Lower')
            p=obj(name);p.location=vec((x,pheight,z));rotors.append(p)
            angle=radians((16 if up>0 else 83)+(16 if end=='F' else -34)*side)
            handed=side*up*(1 if end=='F' else -1)
            if end+lr in ('FL','RR'):
                angle=(0 if up>0 else pi/2)-asin(handed*.084/rotor_radius)
            for a in [angle,angle+pi]:blade(p,a,handed)
            cap=lathe('Spinner',0,0,[(-.022,.052),(-.011,.062),(.007,.063),(.015,.045),(.018,.001)],carbon,26)
            cap.parent=p
        round_box('Outer position light',(x+side*.111,y,z),(.008,.143,.025),.003,green if side>0 else red)
# Compact draw calls: bake the stationary fittings by material; keep the 8 pivots.
deps=bpy.context.evaluated_depsgraph_get()
groups=defaultdict(list)
for o in list(scene.objects):
    if o.type not in ('MESH','CURVE','FONT'):continue
    groups[(o.parent,o.data.materials[0])].append(o)
for (parent, material), group in groups.items():
    verts=[];faces=[];tints=[]
    for o in group:
        ev=o.evaluated_get(deps);me=ev.to_mesh();off=len(verts);transform=o.matrix_local
        verts.extend(tuple(transform @ v.co) for v in me.vertices)
        if material==blade_mat:tints.extend([o['tint']] * len(me.vertices))
        faces.extend(tuple(off+i for i in poly.vertices) for poly in me.polygons)
        ev.to_mesh_clear()
    geo=bpy.data.meshes.new(material.name)
    geo.from_pydata(verts,[],faces);geo.materials.append(material);geo.update()
    for f in geo.polygons: f.use_smooth=True
    if tints:
        tint=geo.color_attributes.new(name='bladeTint',type='BYTE_COLOR',domain='POINT')
        for attr,color in zip(tint.data,tints): attr.color=color
    baked=obj(material.name,geo);baked.parent=parent
    for o in group:bpy.data.objects.remove(o,do_unlink=True)
# Fix the rail-to-roof height after the shell and rails have been tessellated.
# The lateral fuselage width and longitudinal profile are untouched. Scaling
# vertices here keeps each animated hub's local transform orthonormal.
bpy.context.view_layer.update()
def coordinates():
    return [o.matrix_world@v.co for o in scene.objects if o.type=='MESH' for v in o.data.vertices]
points=coordinates();base=min(v.z for v in points);top=max(v.z for v in points)
yscale=1.362/(top-base)
def height(y):return (y-base)*yscale
for o in scene.objects:
    if o.type=='EMPTY':o.location.z=height(o.location.z)
    elif o.type=='MESH':
        for v in o.data.vertices:
            v.co.z=v.co.z*yscale if o.parent else height(v.co.z)
bpy.context.view_layer.update()
asset=OUT/'models/xpeng-x2.glb'
bpy.ops.export_scene.gltf(filepath=str(asset),export_format='GLB',export_yup=True,export_animations=False)
data=asset.read_bytes()
gltf=json.loads(data[20:20+struct.unpack_from('<I',data,12)[0]])
triangles=sum(gltf['accessors'][p['indices']]['count']//3 for m in gltf['meshes'] for p in m['primitives'])
source='https://www.xiaopeng.com/news/company_news/4775.html'
# Record the parked mesh extent separately from the nominal published dimensions.
bounds=coordinates()
dims=[round(max(v[d] for v in bounds)-min(v[d] for v in bounds),4) for d in range(3)]
def interior_hit(origin,direction):
    deps=bpy.context.evaluated_depsgraph_get()
    found,point,_,_,_,_=scene.ray_cast(deps,vec(origin),vec(direction),distance=3)
    if not found: raise ValueError(f'Cabin measurement missed at {origin}')
    return [round(point.x,4),round(point.z,4),round(-point.y,4)]
seats=[]
for x in [-.336,.336]:
    cushion=interior_hit((x,.64,.275),(0,-1,0))
    hip=[x,round(cushion[1]+.0615,4),.275]
    eye=[x,round(hip[1]+.630,4),.365]
    outer=x+(.094 if x>0 else -.094)
    roof=interior_hit((outer,1.016,.375),(0,1,0))
    floor=interior_hit((x,.452,-.43),(0,-1,0))
    forward_wall=interior_hit((x,hip[1]+.035,-.14),(0,0,-1))
    seats.append(dict(hip=hip,eye=eye,forward=[0,0,-1],cushion=cushion,
                      innerRoofY=roof[1],floorY=floor[1],kneeRoomFrontZ=forward_wall[2]))
assert max(abs(actual-target) for actual,target in zip(dims,[5.124,5.172,1.362])) < .001
meta=dict(id='xpeng-x2',vehicle='小鹏汇天 旅航者 X2',variant='双座电动垂直起降飞行器',title='XPENG AEROHT Voyager X2',
          author='沪上狂飙', creator='Shanghai Overdrive', modelOrigin='original',source=source,
          license='本游戏原创建模',attribution='机体与旋翼为沪上狂飙依据小鹏汇天实机照片独立制作的游戏模型。参考图未嵌入模型。',
          additionalSources=[
              dict(author='广州市政府 · 附录表 A 旅航者 X2 整机展开尺寸与载员',source='https://kgw.gz.gov.cn/attachment/7/7792/7792477/10195110.pdf#page=53'),
              dict(author='小鹏汽车 · 2021 年早期型号尺寸及桨径',source='https://www.xpeng.com/news/017f633e11eb7f4f58e62c9e206e0149'),
              dict(author='小鹏汇天 · 迪拜测试机正前与座舱近照',source='https://www.xiaopeng.com/news/company_news/4484.html'),
              dict(author='小鹏汇天 · 迪拜首飞实机照片',source='https://www.xiaopeng.com/news/company_news/4499.html'),
              dict(author='广州车展 · X2 闭门侧面与滑橇结构',source='https://commons.wikimedia.org/wiki/File:XPeng_X2_at_Auto_Guangzhou_2023_20231126-B.jpg'),
              dict(author='重庆智博会 · 双仪表及中央控制屏',source='https://commons.wikimedia.org/wiki/File:XPeng_X2_at_Smart_China_Expo_2023-D.png')],
          front='-Z',up='+Y',units='meters',dimensionsMeters=dict(length=dims[1],width=dims[0],height=dims[2]),
          paintMaterials=[pearl.name],headlightMaterials=[led.name],taillightMaterials=[red.name],windowMaterials=[glass.name],
          bladeMaterials=[blade_mat.name],
          wheelNodes=[],steeringNodes=[],rotorNodes=[p.name for p in rotors],rotorDiameterMeters=2*rotor_radius,
          cabinSeats=seats,driverEye=seats[0]['eye'],
          dimensionNote='展开版外廓按广州规范附表 A 标定。2021 年发布的早期型号为 4.97 × 4.78 × 1.36 米；本模型采用附表的 5.172 × 5.124 × 1.362 米。',
          triangles=triangles,materials=len(gltf['materials']),embeddedTextures=0,bytes=len(data))
(OUT/'models/xpeng-x2.json').write_text(json.dumps(meta,ensure_ascii=False,indent=2)+'\n')
# The exported airframe contains its seats and restraints. Add the existing
# runtime crew to the studio scene for the card after writing the separate GLB.
bpy.ops.import_scene.gltf(filepath=str(OUT/'models/xpeng-x2-occupants.glb'))
for seat,actor in zip(seats,['X2_Driver','X2_Passenger']):
    scene.objects[actor].location=vec(seat['hip'])
# Render a transparent fleet card from the same model and seated pair.
world=bpy.data.worlds.new('Studio');scene.world=world;world.use_nodes=True
world.node_tree.nodes['Background'].inputs[0].default_value=(.31,.35,.41,1)
world.node_tree.nodes['Background'].inputs[1].default_value=.66
for co,energy,size in [((-3.8,4.4,2.9),480,3.6),((4.8,3.4,-2.3),460,3.2),((0,6,-2.3),170,2.1)]:
    bpy.ops.object.light_add(type='AREA',location=vec(co))
    l=bpy.context.object;l.data.energy=energy;l.data.shape='DISK';l.data.size=size
    l.rotation_euler=(vec((0,.7,0))-l.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add(location=vec((-5.9,2.98,-6.9)))
camera=bpy.context.object; camera.rotation_euler=(vec((0,.63,0))-camera.location).to_track_quat('-Z','Y').to_euler()
camera.data.type='ORTHO'; camera.data.ortho_scale=6.45; scene.camera=camera
scene.render.engine='CYCLES';scene.cycles.samples=16;scene.cycles.use_denoising=True
scene.render.film_transparent=True;scene.render.resolution_x=800;scene.render.resolution_y=450
scene.render.resolution_percentage=100;scene.render.image_settings.file_format='WEBP'
scene.render.image_settings.color_mode='RGBA';scene.render.image_settings.quality=94
scene.render.filepath=str(OUT/'xpeng-x2-card.webp')
bpy.ops.render.render(write_still=True)
