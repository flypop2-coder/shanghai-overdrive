"""Reconstruct the three Poly One56 slabs and nine riverside pavilions.

The survey's X/Z rings come from OSM. Local s runs from the north end to the
south end of each slab. Local d runs from the glazed river front to Puming Road.
Facade and ground textures are authored. The planted areas reuse the game's
CC0 photogrammetric foliage, credited with the canopy survey in the site file.
"""
from functools import lru_cache
from io import BytesIO
import math
from pathlib import Path

import mapbox_earcut
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont


def png(image):
    stream = BytesIO()
    image.save(stream, format="PNG", optimize=True)
    return stream.getvalue()


@lru_cache(maxsize=1)
def glazing():
    # A continuous curtain wall with slightly different blinds behind panes,
    # narrow division caps and one smoked spandrel for each floor.
    n = 768
    v, u = np.mgrid[0:n, 0:n] / n
    bay, floor = (u * 32).astype(int), (v * 24).astype(int)
    bx, fy = (u * 32) % 1, (v * 24) % 1
    rng = np.random.default_rng(5609)
    variation = rng.normal(0, 2.2, (24, 32))[floor, bay]
    shade = rng.uniform(0, 1, (24, 32))[floor, bay]
    fall = 4 * np.sin(u * 5 - v * 3) + (1 - v) * 8 + variation
    fall += np.where((shade > .80) & (fy > .32), -5, 0)
    fall -= 19 * np.clip((fy - .70) / .08, 0, 1)
    fall -= 17 * ((fy > .95) | (bx < .045))
    fall += 6 * ((bx > .045) & (bx < .09))
    color = np.array([118, 135, 139]) + fall[:, :, None]
    # Some interiors read as a single warm room across a pair of panels.
    occupied = rng.uniform(size=(24, 16))[floor, bay // 2] > .885
    interior = occupied * ((fy > .08) & (fy < .69) & (bx > .07))
    intensity = np.clip((.76 - fy)*1.35, .12, .70)
    light = interior[:, :, None]*intensity[:, :, None]*np.array([175, 132, 86])
    return png(Image.fromarray(np.uint8(color.clip(0, 255)))), png(Image.fromarray(np.uint8(light)))


@lru_cache(maxsize=1)
def river_glass():
    # Each west elevation gets one continuous field. Reflective upper panes
    # alternate with dark spandrel glass. The river-level surroundings occupy a
    # larger angle in low panes, as in the cross-river photograph.
    width, height = 512, 672
    v, u = np.mgrid[:height, :width] / np.array([height, width])[:, None, None]
    albedo, night = [], []
    for section, floors in enumerate((20, 20, 16)):
        rng = np.random.default_rng(5655 + section)
        pane = np.minimum((u*34).astype(int), 33)
        level = np.minimum((v*floors).astype(int), floors-1)
        across, down = (u*34) % 1, (v*floors) % 1
        horizon = .75 + .085*np.sin(5.8*u + 3.1*section) + .06*np.cos(11*u+section)
        # Soft distorted masses reflected from across the river. Their tone
        # carries through adjoining panes while the actual scene also reflects.
        for left, right, lift in ((.10,.25,.14), (.49,.67,.13), (.68,.86,.21)):
            pos = (u + .22*section) % 1
            near = np.clip((pos-left)*41,0,1) * np.clip((right-pos)*39,0,1)
            horizon -= near*lift
        reflected = np.clip((v-horizon) * 17, 0, 1)
        sky = 1 - v
        cell = rng.normal(0, 3.6, (floors,34))[level,pane]
        cast = np.sin(u*5.7+v*2.2+section)*4 + np.cos(11*u-v*4)*2.5
        view = np.stack((81+sky*44, 100+sky*55, 107+sky*58),axis=-1)
        view += (cell + cast - 25*reflected)[:,:,None]
        view += ((v > .61) & (reflected < .2))[:,:,None] * np.array([6, 3, -1])
        # Receding sill cap, a bright metal lip, narrower champagne upright.
        dark = np.clip((down-.67)*29, 0, 1)
        backing = np.stack((60+12*sky,72+15*sky,73+15*sky),axis=-1)
        view = view*(1-dark[:,:,None]*.85)+backing*(dark[:,:,None]*.85)
        view += ((down>.78)&(down<.84))[:,:,None]*np.array([13,12,8])
        view -= ((down>.94)|(across<.063))[:,:,None]*np.array([23,23,22])
        view += ((across>.064)&(across<.126))[:,:,None]*np.array([12,11,7])
        warm = rng.random((floors,17))[level,pane//2] > (.87,.77,.92)[section]
        lit = warm * ((down>.13)&(down<.65)&(across>.09))
        room = np.clip(.96-down*.76,.36,.83)*lit
        blinds = np.where((level+pane//2)%5==0, .75, 1)
        emissive = (room*blinds)[:,:,None] * np.array([220,175,121])
        albedo.append(view.clip(0,255).astype('uint8'))
        night.append(emissive.astype('uint8'))
    return tuple(png(Image.fromarray(np.concatenate(parts, axis=1))) for parts in (albedo,night))


@lru_cache(maxsize=1)
def sign_font():
    paths = [
        Path("/System/Library/Fonts/Hiragino Sans GB.ttc"),
        Path("/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc"),
        Path("/usr/share/fonts/opentype/noto/NotoSansCJKsc-Regular.otf"),
    ]
    for path in paths:
        if path.is_file():
            return ImageFont.truetype(str(path), 64)
    raise RuntimeError("Install Noto Sans CJK or Hiragino Sans GB to rebuild the One56 signs")


def sign_material(mesh, label):
    # Typeset the observed property names onto a dark glazed fascia. The
    # matching emissive mask affects the lettering only at night.
    gate = label == "One56"
    width = 258 if label == "禧玥" else (364 if label == "泰隆银行" else (260 if gate else 398))
    size = (width, 108 if gate else 90)
    albedo = Image.new("RGB", size, (190, 178, 151) if gate else (57, 60, 59))
    light = Image.new("RGB", size, (0, 0, 0))
    font = sign_font()
    for layer, color in ((albedo, (120, 88, 54) if gate else (236, 229, 207)),
                         (light, (58, 38, 20) if gate else (245, 227, 195))):
        draw = ImageDraw.Draw(layer)
        x = 12
        if gate:
            draw.text((width*.5, 23), "保利", font=font.font_variant(size=39), fill=color, anchor="mm")
            draw.text((width*.5, 71), label, font=font.font_variant(size=70), fill=color, anchor="mm")
            continue
        elif label == "禧玥":
            for i in range(10):
                a = i * math.tau/10
                px, py = 41+math.cos(a)*18, 44+math.sin(a)*18
                draw.ellipse((px-6,py-6,px+6,py+6),fill=color)
            x = 82
        elif label == "泰隆银行":
            draw.arc((4, 9, 69, 86), 104, 285, fill=(239, 184, 46), width=10)
            x = 75
        draw.text((x, 43), label, font=font, fill=color, anchor="lm")
    return mesh.material("One56 · "+label, "#ffffff", .22, .36, "#fff2ce",
                         texture=png(albedo), emissive_texture=png(light))


class Frame:
    def __init__(self, origin, longitudinal):
        self.x, self.z = origin
        size = math.hypot(*longitudinal)
        self.sx, self.sz = (longitudinal[0]/size, longitudinal[1]/size)

    def xz(self, s, d):
        return (self.x + self.sx*s + self.sz*d, self.z + self.sz*s - self.sx*d)

    def at(self, s, y, d):
        x, z = self.xz(s, d)
        return (x, y, z)

    def ring(self, a, b, c, d):
        return [self.xz(a, c), self.xz(b, c), self.xz(b, d), self.xz(a, d)]

    def box(self, mesh, mat, a, b, c, d, low, high):
        mesh.prism(mat, self.ring(a, b, c, d), low, high)

    def panel(self, mesh, mat, a, b, low, high, uv=None):
        mesh.quad(mat, self.at(a[0], high, a[1]), self.at(b[0], high, b[1]),
                  self.at(b[0], low, b[1]), self.at(a[0], low, a[1]), uv=uv)


def rectangle(ring):
    a, b = ring[0], ring[1]
    return Frame(a, (b[0]-a[0], b[1]-a[1])), math.dist(a, b), math.dist(a, ring[-1])


def facade_uv(width, floors, seed=0):
    u, v = seed / 32, seed / 24
    w = width / (1.63 * 32)
    return [(u, v), (u+w, v), (u+w, v+floors/24), (u, v+floors/24)]


def glass_face(mesh, fr, mat, a, b, low, high, floors, seed=0):
    fr.panel(mesh, mat, a, b, low, high, facade_uv(math.dist(a, b), floors, seed))


def roof(mesh, fr, p, length, depth, high):
    # Recessed service channel, rooftop equipment and the slotted stone screen.
    # The aerial view shows a light border with a two-bay grid over the plant.
    fr.box(mesh, p["cap"], -.58, length+.58, -.62, depth+.54, high-1.18, high-.6)
    fr.box(mesh, p["plant"], .1, length-.1, .13, depth-.13, high-.60, high-.43)
    for a, b, c, d in [(-.54, .37, -.59, depth+.50),
                        (length-.37, length+.54, -.59, depth+.50),
                        (.37, length-.37, -.59, .28),
                        (.37, length-.37, depth-.28, depth+.50)]:
        fr.box(mesh, p["stone"], a, b, c, d, high-.61, high)
    for start in (1.6, depth*.48, depth-3.25):
        fr.box(mesh, p["coping"], .55, length-.55, start, start+.4, high-.43, high-.10)
    count = max(4, round(length/3.5))
    for i in range(count):
        s = .93 + i*(length-1.86)/count
        fr.box(mesh, p["coping"], s, s+.44, .3, depth*.43, high-.43, high-.05)
        fr.box(mesh, p["coping"], s, s+.36, depth*.60, depth-.25, high-.43, high-.09)
    for s in (length*.18, length*.37, length*.61, length*.79):
        fr.box(mesh, p["metal"], s, s+3.25, depth*.46, depth*.58, high-.44, high-.01)
    fr.panel(mesh, p["crownLight"], (-.53,-.61), (length+.53,-.61), high-.45,high-.17)
    for s in (-.56, length+.56):
        fr.panel(mesh,p["crownLight"],(s,-.56),(s,depth+.47),high-.45,high-.17)


def slab(mesh, fr, p, building, length, depth):
    height, floors = building["height"], building["floorBands"]
    office = building["kind"] == "officeSlab"
    lower = building.get("base", 0)
    lobby, top = (lower if office else 6.7), height-1.2
    visible_floors = floors-2
    # On the two residences the short ends have open recessed loggias. The
    # river-facing glass and stone edges remain continuous from one end to the other.
    inset = .72 if office else 1.03
    west, east = .30, depth-1.04
    section = {"保利·One56": 0, "禧玥": 1, "泰隆银行": 2}[building["riverSign"]]
    ua,ub=(section+.002)/3,(section+.998)/3
    fr.panel(mesh, p["river"], (inset, west), (length-inset, west), lobby, top,
             [(ua,0),(ub,0),(ub,1),(ua,1)])
    glass_face(mesh, fr, p["glass"], (length-inset, east), (inset, east),
               lobby, top, visible_floors, 4)
    for s in (inset, length-inset):
        glass_face(mesh, fr, p["glass"], (s, west), (s, east), lobby, top, visible_floors)
    for s in (.20, length-.50):
        fr.box(mesh, p["stone"], s, s+.52, -.09, .49, lobby, top)
    if not office:
        # On the river side the two apartment slabs have a narrow three-pane
        # bay south of a dark full-height mullion, separate from the end loggias.
        s = length*.889
        fr.box(mesh,p["slab"],s-.38,s+.38,-.04,.34,lobby,top)
        fr.box(mesh,p["bronze"],s-.42,s-.29,-.07,.12,lobby,top)

    pitch = (top-lobby)/visible_floors
    for i in range(visible_floors):
        y = lobby+i*pitch
        # Fine horizontal lips and the real projecting slabs on the two ends.
        fr.box(mesh, p["slab"], .29, length-.29, .16, .36, y, y+.105)
        for a,b in ((-.12, inset+.12), (length-inset-.12, length+.12)):
            fr.box(mesh, p["coping"], a, b, .07, depth-.05, y-.05, y+.22)
            s = a+.04 if a<0 else b-.04
            fr.panel(mesh, p["balustrade"], (s, depth*.32), (s, depth-.16), y+.22, y+.99)
            fr.panel(mesh, p["metal"], (s, depth*.32), (s, depth-.16), y+.99, y+1.07)
    # Street elevation: wide pale limestone ribs in front of recessed glazing.
    n = round((length-5)/1.61)
    for i in range(n):
        s = 2.6 + (length-5.2)*i/(n-1)
        fr.box(mesh, p["stone"], s-.345, s+.345, east-.05, depth, lobby-.04, top+.62)
        # The deep structural reveals cast their own shadows at eye level.
        fr.panel(mesh, p["reveal"], (s+.346, east), (s+.346, depth-.09),
                 lobby, top+.58)
    for s in (-.12, length-.36):
        fr.box(mesh, p["stone"], s, s+.48, depth-.74, depth+.04, lobby, top+.7)

    if not office:
        for a,b in (((1.21, .72), (length-1.21, .72)),
                    ((length-1.21, depth-1.63), (1.21, depth-1.63)),
                    ((1.21, depth-1.63), (1.21, .72)),
                    ((length-1.21, .72), (length-1.21, depth-1.63))):
            glass_face(mesh, fr, p["lobby"], a, b, 0.05, lobby, 1)
        for s in (1.2, length*.32, length*.68, length-1.8):
            fr.box(mesh, p["stone"], s, s+.58, depth-1.08, depth-.25, .05, lobby+.14)
        door = length*.53
        fr.box(mesh, p["coping"], door-4.25, door+4.25, depth-1.6, depth+2.8, 4.22, 4.48)
        for s in (door-2.10, door+1.94):
            fr.box(mesh, p["bronze"], s, s+.17, depth-1.65, depth-.8, .06, 4.24)
        fr.box(mesh, p["bronze"], door-2.10, door+2.10, depth-1.65, depth-.8, 3.98, 4.23)
    roof(mesh, fr, p, length, depth, height)
    # The bank is signed toward the south end; the residences at the north.
    name = building["riverSign"]
    sign = sign_material(mesh, name)
    box_width = 20.6 if name=="保利·One56" else (19.5 if office else 13.8)
    start = length-box_width-1.72 if office else 1.42
    fr.panel(mesh, sign, (start, .105), (start+box_width, .105), top-3.13, top-.08,
             [(0,0),(1,0),(1,1),(0,1)])


def office(mesh, p, b):
    fr = Frame(b["frameOrigin"], b["frameS"])
    # The front shaft is continuous, but the street side steps outward twice.
    # One wing meets the low court podium at the southern end.
    slab(mesh, fr, p, b, 54.2, 21.83)
    y0, high = b["base"], b["height"]
    for a, end, far in ((9.32,39.26,29.17), (39.26,54.2,46.6)):
        near=21.81
        glass_face(mesh,fr,p["glass"],(a,far-.35),(end,far-.35),y0,high-.95,16)
        for edge in (a,end):
            glass_face(mesh,fr,p["glass"],(edge,near),(edge,far-.35),y0,high-.95,16)
        for k in range(max(1,round((end-a)/2))):
            s=a+.4+k*1.9
            if s+.5<end:
                fr.box(mesh,p["stone"],s,s+.47,far-.4,far,y0,high-.90)
        fr.box(mesh, p["stone"], a, end, near, far, high-.98, high-.55)
        fr.box(mesh, p["plant"], a+.45,end-.45,near+.4,far-.4,high-.55,high-.40)
        for s in np.arange(a+.6,end-.6,1.7):
            fr.box(mesh,p["coping"],s,s+.32,near+.37,far-.35,high-.40,high-.18)


def podium(mesh, p, building):
    h = building["height"]
    outer, holes = building["ring"], building["holes"]
    for ring in (outer, *holes):
        for a,b in zip(ring, ring[1:]+ring[:1]):
            mesh.quad(p["glass"], (a[0],h,a[1]), (b[0],h,b[1]), (b[0],.05,b[1]),
                      (a[0],.05,a[1]), uv=facade_uv(math.dist(a,b), 2))
        mesh.walls(p["coping"],ring,h-.83,h)
        mesh.walls(p["slab"],ring,3.85,4.12)
    mesh.cap(p["roof"],outer,h,holes)


def pavilion(mesh, p, b):
    fr, length, depth = rectangle(b["ring"])
    h = b["height"]
    for a,end in (((.38,.38),(length-.38,.38)), ((length-.38,depth-.38),(.38,depth-.38)),
                  ((.38,depth-.38),(.38,.38)), ((length-.38,.38),(length-.38,depth-.38))):
        glass_face(mesh,fr,p["lobby"],a,end,.05,h-.66,2)
    for s in (.02,length-.70):
        for start,end in ((.03,1.70),(depth*.48,depth*.59),(depth-2,depth-.03)):
            fr.box(mesh,p["stone"],s,s+.66,start,end,.04,h-.57)
    for d in (.68,depth-.99):
        fr.box(mesh,p["stone"],.65,length-.65,d,d+.30,.05,.58)
    fr.box(mesh,p["coping"],-.08,length+.08,-.14,depth+.10,h*.50-.20,h*.50+.14)
    fr.box(mesh,p["stone"],-.09,length+.09,-.14,depth+.10,h-.70,h-.32)
    fr.box(mesh,p["roof"],.22,length-.22,.18,depth-.18,h-.31,h-.26)
    for s in (.07,length-.29):
        fr.box(mesh,p["coping"],s,s+.24,-.04,depth+.01,h-.34,h)
    for d in (.02,depth-.28):
        fr.box(mesh,p["coping"],.3,length-.3,d,d+.23,h-.34,h)
    if b["pergola"]:
        fr.box(mesh,p["plant"],1.2,length-1.3,1.5,depth*.50,h-.25,h-.20)
        for s in np.arange(1.1,length-1.05,.81):
            fr.box(mesh,p["coping"],s,s+.19,1.1,depth*.54,h-.05,h+.22)
    else:
        fr.box(mesh,p["metal"],length*.6,length*.86,depth*.57,depth*.78,h-.25,h+.05)


def gate(mesh, p, parts):
    for b in parts:
        mesh.prism(p["stone"], b["ring"], b.get("base", .06), b["height"])
    # Side screen/guard-room window is recessed into the cream gate wall.
    fr = Frame((1195.7,489.18),(-.999,-.053))
    fr.panel(mesh,p["lobby"],(1.1,-6.005),(4.5,-6.005),.85,2.46,facade_uv(3.4,1))
    fr.box(mesh,p["bronze"],.57,5.01,-7.82,-5.89,2.53,2.77)
    fr.panel(mesh,sign_material(mesh,"One56"),(-.41,10.35),(-.41,6.12),1.36,2.68,
             [(0,0),(1,0),(1,1),(0,1)])
    for edge in (-5.81,5.79):
        fr.box(mesh,p["bronze"],.3,4.54,edge-.06,edge+.06,.18,.35)
        fr.box(mesh,p["bronze"],.3,4.54,edge-.06,edge+.06,2.04,2.22)
        for s in np.arange(.32,4.53,.43):
            fr.box(mesh,p["bronze"],s,s+.09,edge-.06,edge+.06,.22,2.16)


@lru_cache(maxsize=1)
def scan_leaves():
    # Bake complete silhouettes from the six slices of each orthographic scan.
    # They are mapped to bowed surfaces so a low camera sees no horizontal cuts.
    path = Path(__file__).resolve().parents[1] / "dist/assets/streets/canopy-layers.webp"
    source = Image.open(path).convert("RGBA")
    cell = source.width // 6
    small = 216
    out = Image.new("RGBA", (3*small, small))
    for axis in range(3):
        tile = Image.new("RGBA", (cell,cell))
        for layer in range(6):
            x, y = layer*cell, axis*cell
            tile.alpha_composite(source.crop((x,y,x+cell,y+cell)))
        tile = tile.resize((small,small), Image.Resampling.LANCZOS)
        rgba = np.asarray(tile).copy()
        rgba[:,:,:3] = (rgba[:,:,:3]*np.array([1.18,1.21,1.12])+3).clip(0,255).astype("uint8")
        grown = np.asarray(tile.getchannel("A").filter(ImageFilter.MaxFilter(3)))
        rgba[:,:,3] = np.maximum(rgba[:,:,3], (grown*.42).astype('uint8'))
        out.paste(Image.fromarray(rgba),(axis*small,0))
    return png(out)


def tree(mesh, leaf, bark, crown):
    x,z,h,w = crown
    rotation = (x*.42+z*.6) % math.tau
    cs, sn = math.cos(rotation), math.sin(rotation)
    depth = w*(.90 + .10*abs(math.sin(x*3.17+z*1.31)))
    _, vertices, indices = mesh.batches[leaf, True]
    first_vertex, first_index = len(vertices),len(indices)

    def position(a,y,b):
        # The scanned trunk base is offset inside its crown volume.
        dx, dz = (a+.03285)*w, (b+.17544)*depth
        return (x+dx*cs+dz*sn, .13+y*h, z-dx*sn+dz*cs)

    for face in range(3):
        a = face*math.pi/3
        csf, snf = math.cos(a), math.sin(a)
        def bowed(u,y):
            along=u-.5
            bulge=.12*math.cos(along*math.pi) - .026
            return position(along*csf-bulge*snf, y, along*snf+bulge*csf)
        for start,end in ((0,.32),(.32,.68),(.68,1)):
            ua,ub=(face%2+.003+start*.994)/3,(face%2+.003+end*.994)/3
            mesh.quad(leaf,bowed(start,1),bowed(end,1),bowed(end,0),bowed(start,0),
                      uv=[(ua,.003),(ub,.003),(ub,.997),(ua,.997)])

    # The top projection follows the crown envelope. Branches and leaf clusters
    # keep their shape from the X2, as well as from the driveway below.
    def top(u,v):
        height=.94-.32*min(1.2,((u-.5)*2)**2+((v-.5)*2)**2)
        return position((u-.5)*.84,height,(v-.5)*.84)
    for u in (0,1/3,2/3):
        for v in (0,1/3,2/3):
            corners=((u,v),(u+1/3,v),(u+1/3,v+1/3),(u,v+1/3))
            mesh.quad(leaf,*(top(i,j) for i,j in corners),
                      uv=[((2.003+i*.994)/3,.003+j*.994) for i,j in corners])

    # Broadleaf light is diffuse across the crown. Its scanned colour already
    # contains individual-leaf shading. Smooth normals follow the tree envelope
    # on both sides, to keep individual projection planes from catching the sun.
    for i in range(first_vertex,len(vertices)):
        vertex=vertices[i]
        px,y,pz=vertex[:3]
        nx=(px+mesh.origin[0]-x)/w*.65
        nz=(pz+mesh.origin[1]-z)/depth*.65
        ny=.75+.4*(y/h-.65)
        mag=math.hypot(nx,ny,nz)
        vertices[i]=(*vertex[:3],round(nx/mag,5),round(ny/mag,5),round(nz/mag,5),*vertex[6:])
    sides=indices[first_index:]
    for i in range(0,len(sides),3):
        indices.extend((sides[i+2],sides[i+1],sides[i]))

    # Trunk sections follow the scan's bend into its two main forks.
    def section(a,b):
        ka=[(a[0]+math.cos(t)*a[3],a[1],a[2]+math.sin(t)*a[3]) for t in (0,1.57,3.14,4.71)]
        kb=[(b[0]+math.cos(t)*b[3],b[1],b[2]+math.sin(t)*b[3]) for t in (0,1.57,3.14,4.71)]
        for j in range(4):
            q=(j+1)%4
            mesh.quad(bark,position(*ka[j]),position(*kb[j]),position(*kb[q]),position(*ka[q]))
    root=(-.033,0,-.175,.032)
    bend=(-.017,.245,-.162,.024)
    fork=(.009,.43,-.116,.020)
    section(root,bend)
    section(bend,fork)
    section(fork,(-.13,.66,.009,.008))
    section(fork,(.108,.61,-.205,.007))


def garden_surface(mesh,material,rings,height,repeat):
    pts=np.array([p for ring in rings for p in ring],dtype=np.float64)
    ends=np.cumsum([len(r) for r in rings],dtype=np.uint32)
    for ai,bi,ci in mapbox_earcut.triangulate_float64(pts,ends).reshape(-1,3):
        a,b,c=pts[ai],pts[bi],pts[ci]
        if (b[0]-a[0])*(c[1]-a[1])>(c[0]-a[0])*(b[1]-a[1]):
            b,c=c,b
        corners=(a,b,c)
        mesh.triangle(material,*[(x,height,z) for x,z in corners],
                      uv=[((x-1100)/repeat,(z-495)/repeat) for x,z in corners])


def landscape(mesh, garden):
    rng = np.random.default_rng(5625)
    yy,xx=np.mgrid[:128,:128]
    grain=rng.normal(0,3.3,(128,128))
    stone = np.array([131,135,134]) + grain[:,:,None]
    rows=yy//32
    edge=((yy%32)<1)|(((xx+rows*29)%64)<1)
    stone[edge]-=17
    plant = np.array([79,100,67]) + (grain*1.7 + np.sin(xx/17)*1.9)[:,:,None]
    drive=mesh.material("One56 · ash granite motor court",rough=.81,texture=png(Image.fromarray(stone.astype("uint8"))))
    lawn=mesh.material("One56 · courtyard groundcover",rough=.94,texture=png(Image.fromarray(plant.astype("uint8"))))
    hedge=mesh.material("One56 · clipped garden hedges","#465d39",rough=.88)
    for rings in garden["drives"]:
        garden_surface(mesh,drive,rings,.17,2.12)
    for rings in garden["beds"]:
        garden_surface(mesh,lawn,rings,.19,2.6)
    for ring in garden["hedges"]:
        mesh.prism(hedge,ring,.16,.91)
    leaf=mesh.material("One56 · scanned broadleaf crowns",rough=.94,texture=scan_leaves())
    mesh.materials[leaf].update(alphaMode="MASK",alphaCutoff=.25,doubleSided=False)
    bark=mesh.material("One56 · courtyard broadleaf bark","#554d3c",rough=.91)
    for crown in garden["crowns"]:
        tree(mesh,leaf,bark,crown)


def build(mesh, site):
    color, occupancy = glazing()
    frontage, interiors = river_glass()
    palette = {
        "river": mesh.material("One56 · continuous riverfront insulated glazing", "#ffffff", .40,.235,
                               "#d9b58c", texture=frontage, emissive_texture=interiors),
        "glass": mesh.material("One56 · river curtain glazing", "#ffffff", .51, .23,
                               "#a8886d", texture=color, emissive_texture=occupancy),
        "lobby": mesh.material("One56 · recessed lobby glazing", "#b4c4c4", .44, .30,
                               "#7e634c", texture=color, emissive_texture=occupancy),
        "stone": mesh.material("One56 · pale honed dry-hung stone", "#c5b99e", .04, .76),
        "coping": mesh.material("One56 · light limestone edges", "#d4cab5", .04, .71),
        "reveal": mesh.material("One56 · recessed stone returns", "#ad9f85", .02, .76),
        "cap": mesh.material("One56 · champagne crown soffit", "#98866c", .30, .53),
        "crownLight": mesh.material("One56 · warm crown coves", "#bea777", .18,.58,"#e9b269"),
        "roof": mesh.material("One56 · warm gray terrace", "#a7a398", .04, .82),
        "slab": mesh.material("One56 · dark spandrel edge", "#566363", .31, .42),
        "balustrade": mesh.material("One56 · smoked loggia rail", "#6d7c7b", .46, .31),
        "plant": mesh.material("One56 · roof plant screens", "#67706b", .33, .66),
        "metal": mesh.material("One56 · satin alloy", "#999c93", .49, .51),
        "bronze": mesh.material("One56 · bronze entrance frames", "#846b4f", .51, .40),
    }
    for b in site["buildings"]:
        kind = b["kind"]
        if kind == "residentialSlab":
            fr, length, depth = rectangle(b["ring"])
            slab(mesh,fr,palette,b,length,depth)
        elif kind == "officeSlab":
            office(mesh,palette,b)
        elif kind == "courtPodium":
            podium(mesh,palette,b)
        elif kind == "riverHouse":
            pavilion(mesh,palette,b)
    gate(mesh,palette,site["entrance"])
    landscape(mesh,site["garden"])
