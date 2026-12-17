"""Exterior of the Hyatt on the Bund at 199 Huangpu Road. Coordinates are game metres."""
from io import BytesIO
import math
import json
from pathlib import Path
from random import Random

import mapbox_earcut
import numpy as np
from PIL import Image, ImageDraw


def add(a, b):
    return (a[0] + b[0], a[1] + b[1])


def scale(v, t):
    return (v[0] * t, v[1] * t)


def mix(a, b, t):
    return (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)


def unit(a, b):
    return scale((b[0] - a[0], b[1] - a[1]), 1 / math.dist(a, b))


def mean(points):
    return tuple(sum(p[i] for p in points) / len(points) for i in (0, 1))


def at(p, level):
    return (p[0], level, p[1])


def area(poly):
    return sum(a[0]*b[1] - a[1]*b[0] for a, b in zip(poly, poly[1:] + poly[:1]))


def disk(c, radius, segments=20):
    return [add(c, (radius*math.cos(k*math.tau/segments), radius*math.sin(k*math.tau/segments)))
            for k in range(segments)]


def png(image):
    out = BytesIO()
    image.save(out, format="PNG", optimize=True)
    return out.getvalue()


TOWER_COLUMNS = 16
TOWER_ROWS = 28


def curtain_wall(style, west=False):
    """Draw each hotel's complete elevation. V origin is the roof and does not repeat down the tower."""
    lobby = style == "lobby"
    cols, rows = (8, 7) if lobby else (TOWER_COLUMNS, TOWER_ROWS)
    rng = Random({"river": 199, "crown": 2024, "recess": 320, "lobby": 632}[style] + 883*west)
    w, h = 32, 28
    day = Image.new("RGB", (cols*w, rows*h))
    night = Image.new("RGB", day.size)
    draw, lamps = ImageDraw.Draw(day), ImageDraw.Draw(night)
    skin, pane = {
        "river": ((86, 110, 115), (52, 76, 85)),
        "crown": ((92, 134, 143), (52, 72, 80)),
        "recess": ((103, 111, 108), (62, 75, 77)),
        "lobby": ((96, 112, 112), (72, 87, 88))
    }[style]
    for floor in range(rows):
        y = (rows-1-floor)*h
        bay = 0
        public = lobby or (west and floor >= TOWER_ROWS-2)
        while bay < cols:
            # Public lounges and corner suites share light/curtain settings across a wider group of panes.
            group = 3 if public else 2 if rng.random() < .28 else 1
            on = rng.random() < (.78 if public else .43 if style == "crown" else .30)
            opened = rng.choice((.18, .28, .45, .61, .87, .99))
            amber = rng.choice(((192, 149, 91), (211, 169, 112), (161, 133, 99), (181, 155, 119)))
            for j in range(bay,min(cols,bay+group)):
                x = j*w
                draw.rectangle((x,y,x+w-1,y+h-1), fill=skin)
                if style == "crown":
                    left, right, top, bottom = x+4, x+w-5, y+5, y+h-6
                else:
                    left, right, top, bottom = x+1, x+w-2, y+2, y+h-5
                mid = .5*(left+right)
                for row in range(top,bottom+1):
                    fade = round(6*(bottom-row)/(bottom-top) + 2*math.sin(j*.64+floor*.13))
                    draw.line((left,row,right,row),fill=tuple(v+fade for v in pane))
                if opened < .9:
                    width = max(1,round((right-left)*(1-opened)))
                    for col in range(width):
                        pos = right-col if j%2 else left+col
                        gray = (117 if on else 98) + round(4*math.cos(col*1.45))
                        draw.line((pos,top,pos,bottom),fill=(gray+2,gray+3,gray))
                if on:
                    for row in range(top+1,bottom):
                        v = (row-top)/(bottom-top)
                        for col in range(left+1,right):
                            u = (col-left)/(right-left)
                            covered = (u > opened) if j%2 else (u < 1-opened)
                            lamp = math.exp(-((u-.64)/.19)**2-((v-.29)/.26)**2)
                            light = (.51+.08*math.cos(col*1.50)-.08*v if covered else
                                     .24+.20*(1-v)+.48*lamp)
                            lamps.point((col,row), fill=tuple(round(a*light) for a in amber))
                    lamps.rectangle((int(mid)+1,bottom-3,right-2,bottom-1),fill=(30,27,22))
                # Mullions, trim and the opaque floor spandrel carry no interior light.
                draw.line((int(mid),top,int(mid),bottom),fill=(81,99,101))
                lamps.line((int(mid),top,int(mid),bottom),fill=(0,0,0))
                if style == "river":
                    draw.line((x,y+h-4,x+w-1,y+h-4),fill=(118,135,136))
                    draw.line((x,y+h-1,x+w-1,y+h-1),fill=(58,76,82))
                elif style == "crown":
                    draw.line((x,y+h-1,x+w-1,y+h-1),fill=(80,116,124))
                    draw.line((x,y,x,y+h-1),fill=(87,123,130))
            bay += group
    return png(day), png(night)


def sill_wash():
    """A narrow point source grazes the angled limestone panel directly above the sill."""
    width, height = 96, 64
    day = Image.new("RGB", (width,height))
    night = Image.new("RGB", day.size)
    for y in range(height):
        v = y/(height-1)
        for x in range(width):
            u = x/(width-1)
            joint = ((x+(12 if (y//16)%2 else 0))%24 == 0 or y%16 == 0)
            grain = ((x*7+y*3)%5)-2 - (8 if joint else 0)
            day.putpixel((x,y),(202+grain,192+grain,174+grain))
            falloff = math.exp(-((1.-u)/(.07+.31*(1-v)))**2)*math.exp(-(1-v)*5.5)
            night.putpixel((x,y),tuple(round(v*falloff) for v in (218,151,68)))
    return png(day),png(night)


def stone_tiles():
    img = Image.new("RGB", (192, 128))
    draw = ImageDraw.Draw(img)
    for row in range(4):
        for column in range(5):
            x, y = column*48 - (24 if row%2 else 0), row*32
            variation = (row*7 + column*4)%5
            draw.rectangle((x, y, x+47, y+31), fill=(201+variation, 189+variation, 166+variation))
            draw.line((x, y+31, x+47, y+31), fill=(172, 165, 151))
            draw.line((x, y, x, y+30), fill=(181, 172, 156))
    return png(img)


def marquee():
    # Narrow white metal letters on the dark tiled band seen in the reopening photographs.
    size = (768, 106)
    img = Image.new("RGB", size, (68, 81, 86))
    lit = Image.new("RGB", size)
    draw = ImageDraw.Draw(img)
    for x in range(0, 768, 36):
        draw.line((x, 0, x, 106), fill=(61, 73, 76))
    for y in (21, 53, 85, 105):
        draw.line((0, y, 768, y), fill=(56, 66, 71))
    glyph = {
        "H": [[(0,0),(0,1)],[(.75,0),(.75,1)],[(0,.49),(.75,.49)]],
        "Y": [[(0,0),(.38,.52),(.77,0)],[(.38,.52),(.38,1)]],
        "A": [[(0,1),(.39,0),(.78,1)],[(.13,.68),(.65,.68)]],
        "T": [[(0,0),(.78,0)],[(.39,0),(.39,1)]],
        "B": [[(0,1),(0,0),(.44,0),(.60,.06),(.68,.17),(.68,.31),(.60,.42),(.43,.49),
               (0,.49)],[(.43,.49),(.64,.54),(.73,.67),(.73,.82),(.64,.94),(.46,1),(0,1)]],
        "U": [[(0,0),(0,.71),(.045,.86),(.15,.96),(.3,1),(.46,1),(.62,.95),(.72,.84),
               (.75,.71),(.75,0)]],
        "N": [[(0,1),(0,0),(.75,1),(.75,0)]],
        "D": [[(0,1),(0,0),(.34,0),(.54,.05),(.69,.17),(.77,.38),(.77,.63),(.69,.82),
               (.54,.95),(.34,1),(0,1)]],
        "O": [[(.22,0),(.54,0),(.69,.10),(.76,.31),(.76,.72),(.69,.90),(.54,1),
               (.22,1),(.065,.90),(0,.72),(0,.30),(.065,.1),(.22,0)]],
        "E": [[(.72,0),(0,0),(0,1),(.72,1)],[(0,.48),(.56,.48)]]}
    for target, ink in ((img, (228,228,222)), (lit, (235,228,216))):
        draw = ImageDraw.Draw(target)
        for x, y, height, step, word in ((58,32,42,55,"HYATT"), (353,45,20,23,"ON THE"),
                                         (523,32,42,55,"BUND")):
            for ch in word:
                for stroke in glyph.get(ch, []):
                    draw.line([(round(x+u*height), round(y+v*height)) for u,v in stroke],
                              fill=ink, width=3 if height>30 else 2, joint="curve")
                x += step
    return png(img), png(lit)


def foliage_card(palm):
    """Original cutout leaves. Each palm strip follows the slope of its three-dimensional frond."""
    img = Image.new("RGBA", (160, 144))
    draw = ImageDraw.Draw(img)
    rng = Random(170 if palm else 97)
    if palm:
        draw.line((80,142,80,3), fill=(87,105,71,255), width=3)
        for k in range(23):
            y = 132-k*5.55
            length = 9+57*math.sin(math.pi*(k+3)/29)
            for sign in (-1,1):
                tip = (80+sign*length*rng.uniform(.87,1.04), y-rng.uniform(17,26))
                g = rng.randint(70,100)
                draw.polygon(((80,y+1.7),(80+sign*length*.48,y-8),tip,
                              (80+sign*length*.40,y-12),(80,y-1.5)),
                             fill=(g-16,g+19,g-13,255))
    else:
        for k in range(20):
            x, y = rng.randrange(14,149), rng.randrange(12,98)
            draw.line((80,144,x,y), fill=(79,80,50,255), width=2)
            for j in range(6):
                t = .33+.12*j
                cx, cy = 80+(x-80)*t, 144+(y-144)*t
                for sign in (-1,1):
                    span = rng.uniform(7,13)
                    g = rng.randint(71,106)
                    draw.polygon(((cx,cy), (cx+sign*span*.6,cy-8), (cx+sign*span,cy-10),
                                  (cx+sign*span*.7,cy-1)), fill=(g-19,g+15,g-14,255))
    return png(img)


def paving():
    tile = Image.new("RGB", (192,160))
    draw = ImageDraw.Draw(tile)
    for row in range(5):
        for j in range(5):
            x, y = j*48-(24 if row%2 else 0), row*32
            tone = (row*7+j*5)%8
            draw.rectangle((x, y, x+47, y+31), fill=(154+tone,150+tone,138+tone))
            draw.line((x,y+31,x+48,y+31), fill=(129,127,117))
            draw.line((x,y,x,y+30), fill=(133,129,118))
    return png(tile)


def wet_bronze():
    """Broken highlights where water sheets down the garden's metallic risers."""
    rng = Random(199)
    w, h = 192, 84
    albedo = Image.new("RGB", (w,h))
    lamps = Image.new("RGB", (w,h))
    phases = [rng.uniform(-1,1) for _ in range(w)]
    for y in range(h):
        for x in range(w):
            ridge = math.sin(x*.72+.55*math.sin(y*.18+x*.12))
            ripple = round(7*ridge+3*math.cos(y*.81+phases[x])+rng.uniform(-2,2))
            albedo.putpixel((x,y), (159+ripple,116+ripple,59+ripple))
            wash = .036+.29*(y/(h-1))**1.35*(.60+.40*math.cos(x*math.tau/w)**4)
            lamps.putpixel((x,y),tuple(round(k*wash) for k in (202,128,52)))
    return png(albedo),png(lamps)


def materials(mesh):
    m = {}
    for west in (True, False):
        wing = "West" if west else "East"
        for key, label, gloss in (("river", "curved curtain-wall glass", .30),
                                  ("crown", "aqua piers and punched glass", .34),
                                  ("recess", "glass behind limestone reveals", .35)):
            albedo, light = curtain_wall(key, west)
            m[wing+key] = mesh.material(wing+" tower "+label, metal=.29, rough=gloss, emissive="#f5e3ca",
                                        texture=albedo, emissive_texture=light)
    albedo, light = curtain_wall("lobby")
    m["lobby"] = mesh.material("Podium shopfront and lobby glazing", metal=.25, rough=.34,
                               emissive="#e8d4b6",texture=albedo,emissive_texture=light)
    albedo, light = sill_wash()
    m["washed"] = mesh.material("Champagne limestone above recessed amber sill luminaires",
                                rough=.72,emissive="#f5d594",texture=albedo,emissive_texture=light)
    m["stone"] = mesh.material("Honed champagne limestone panels", rough=.72, texture=stone_tiles())
    m["limestone"] = mesh.material("Cut limestone coping and projecting brows", "#c7bba5", .05, .68)
    m["steel"] = mesh.material("Anodised champagne mullions and metal fascias", "#b0ae9e", .38, .38)
    m["dark"] = mesh.material("Recessed charcoal structural metal", "#444f50", .28, .55)
    m["roof"] = mesh.material("Ballroom stone terrace and rooftop service deck", "#9f9b8b", .02, .85)
    m["timber"] = mesh.material("VUE terrace decking and seats", "#907963", .03, .77)
    m["sky"] = mesh.material("Fritted pale jade atrium skylight", "#768f8e", .34, .29)
    m["awning"] = mesh.material("Low iron glass of the porte cochere", "#a3bfc0", .14, .21)
    m["rail"] = mesh.material("Clear low parapet glass", "#a6c9cb", .12, .28)
    for mat, alpha in (("awning", .49), ("rail", .40)):
        mesh.materials[m[mat]]["alphaMode"] = "BLEND"
        mesh.materials[m[mat]]["pbrMetallicRoughness"]["baseColorFactor"][3] = alpha
    m["foyer"] = mesh.material("Clear double-height lobby glass", "#9fbfc0", .13, .2)
    mesh.materials[m["foyer"]]["alphaMode"] = "BLEND"
    mesh.materials[m["foyer"]]["pbrMetallicRoughness"]["baseColorFactor"][3] = .36
    m["brass"] = mesh.material("Warm bronze crown and porte cochere light", "#baa273", .19, .42, "#cba66f")
    m["lit"] = mesh.material("Wall washers behind hotel window brows", "#c9b69d", .07, .56, "#bf8d4f")
    m["guide"] = mesh.material("Warm-white recessed lines on rounded balconies", "#ded3bb", .10, .48, "#f0d9b3")
    m["crownlight"] = mesh.material("Parallel amber crown rail luminaires", "#cfab78", .15, .44, "#f7b966")
    bronze, spill = wet_bronze()
    m["cascade"] = mesh.material("Huangpu Road wet bronze cascade faces",metal=.27,rough=.35,
                                 emissive="#ebbc81",texture=bronze,emissive_texture=spill)
    m["basalt"] = mesh.material("Honed black granite fountain plinth", "#3e4141", .10, .52)
    m["wetlip"] = mesh.material("Dark water film over bronze pool edges", "#8c7854", .36, .17)
    m["white"] = mesh.material("Satin ivory rings on the entrance cascade", "#e7e5d9", .15, .31)
    m["jet"] = mesh.material("Aerated water of the entrance bubblers", "#bac7c1", .12, .25, "#606959")
    mesh.materials[m["jet"]]["alphaMode"] = "BLEND"
    mesh.materials[m["jet"]]["pbrMetallicRoughness"]["baseColorFactor"][3] = .82
    m["water"] = mesh.material("VUE whirlpool water", "#749e9b", .23, .18)
    m["planter"] = mesh.material("Raised terraces in bush-hammered stone", "#a49d8c", .02, .87)
    m["greens"] = mesh.material("Planted entrance island and terrace foliage", "#384b36", .01, .96)
    for plant, palm in (("leaves", False), ("fronds", True)):
        m[plant] = mesh.material("Cycas frond" if palm else "Entrance shrub leaves",
                                 rough=.88, texture=foliage_card(palm))
        mesh.materials[m[plant]]["alphaMode"] = "MASK"
        mesh.materials[m[plant]]["alphaCutoff"] = .47
    m["flags"] = mesh.material("Huangpu Road forecourt granite flags", rough=.88, texture=paving())
    m["paved"] = mesh.material("Porte cochere entrance granite", "#938c7f", .025, .84)
    diffuse, letters = marquee()
    m["letters"] = mesh.material("East tower Hyatt on the Bund roof letters", rough=.5, metal=.20,
                                  emissive="#e7d7c5", texture=diffuse, emissive_texture=letters)
    return m


def face(mesh, mat, a, b, low, high, clock=False, u=None, v=None):
    corners = [at(a, low), at(a, high), at(b, high), at(b, low)]
    uv = [(u[0], v[0]), (u[0], v[1]), (u[1], v[1]), (u[1], v[0])] if u is not None else None
    if clock:
        corners.reverse()
        if uv:
            uv.reverse()
    mesh.quad(mat, *corners, uv=uv)


def ribbon(mesh, mat, chain, low, high, clock=False, tile=None, start=0):
    dist = start
    for a, b in zip(chain, chain[1:]):
        nxt = dist + math.dist(a, b)
        if tile:
            width, height, base = tile
            face(mesh, mat, a, b, low, high, clock, (dist/width, nxt/width),
                 ((base-low)/height, (base-high)/height))
        else:
            face(mesh, mat, a, b, low, high, clock)
        dist = nxt


def beam(mesh, mat, a, b, width, bottom, top):
    if math.dist(a, b) < .01:
        return
    d = unit(a, b)
    n = scale((-d[1], d[0]), width/2)
    p = [add(a, n), add(b, n), add(b, scale(n, -1)), add(a, scale(n, -1))]
    mesh.prism(mat, p, bottom, top)


def ring_band(mesh, mat, outer, inner, y):
    for i, a in enumerate(outer):
        j = (i+1) % len(outer)
        corners = [at(p, y) for p in (a, outer[j], inner[j], inner[i])]
        if area([a, outer[j], inner[j], inner[i]]) > 0:
            corners.reverse()
        mesh.quad(mat, *corners)


def circle_band(mesh, mat, c, outer, inner, bottom, top, steps=24):
    a, b = disk(c, outer, steps), disk(c, inner, steps)
    mesh.walls(mat, a, bottom, top)
    mesh.walls(mat, list(reversed(b)), bottom, top)
    ring_band(mesh, mat, a, b, top)


def profile_quad(a, via, b, steps=14):
    # Quadratic interpolation through the mapped intermediate vertex at its midpoint.
    control = (2*via[0]-(a[0]+b[0])/2, 2*via[1]-(a[1]+b[1])/2)
    return [mix(mix(a, control, k/steps), mix(control, b, k/steps), k/steps) for k in range(steps+1)]


class TowerPlan:
    def __init__(self, item):
        ring = item["ring"]
        if item["form"] == "west":
            a, b, c, mid, d = ring
        else:
            d, a, b, c, mid = ring
        self.a, self.b, self.c, self.d = a, b, c, d
        self.length = math.dist(a, b)
        self.fwd = unit(a, b)
        self.inner = (-self.fwd[1], self.fwd[0])
        if self.dot(a, d, self.inner) < 0:
            self.inner = scale(self.inner, -1)
        # The mapped nose is only a short chord. The roof photograph shows the actual
        # rounded lookout, about 10 m across, returning smoothly into the convex courtyard wall.
        radius = 5.12 if item["form"] == "west" else 4.76
        station = self.dot(a, c, self.fwd)+.85-radius
        self.nose = [self.point(station+radius*math.sin(k*math.radians(144)/12),
                                radius*(1-math.cos(k*math.radians(144)/12))-.10) for k in range(13)]
        self.b, self.c = self.nose[0], self.nose[-1]
        self.court = profile_quad(self.c, mid, d, 18)
        self.ring = [a, *self.nose, *self.court[1:]]
        self.clock = area(self.ring) < 0
        self.center = mean((a, b, c, mid, d))

    @staticmethod
    def dot(origin, point, axis):
        return sum((point[k]-origin[k])*axis[k] for k in (0, 1))

    def point(self, u, v=0):
        return add(self.a, add(scale(self.fwd, u), scale(self.inner, v)))

    def slice(self, ring, station):
        """Keep the polygon behind a transverse cutting plane, preserving the curved river end."""
        out = []
        for a, b in zip(ring[-1:]+ring[:-1], ring):
            sa = self.dot(self.a, a, self.fwd)-station
            sb = self.dot(self.a, b, self.fwd)-station
            if (sa <= 0) != (sb <= 0):
                out.append(mix(a, b, sa/(sa-sb)))
            if sb <= 0:
                out.append(b)
        return out

    def transverse(self, station, fraction):
        sections = []
        for a, b in zip(self.ring, self.ring[1:]+self.ring[:1]):
            sa = self.dot(self.a, a, self.fwd)
            sb = self.dot(self.a, b, self.fwd)
            if min(sa, sb) <= station < max(sa, sb):
                sections.append(self.dot(self.a, mix(a, b, (station-sa)/(sb-sa)), self.inner))
        return self.point(station, min(sections)+(max(sections)-min(sections))*fraction)


def outer_facade(mesh, m, p, west, base, upper, deck, pitch):
    length = p.length
    bays = 5
    first, end = .13*length, .85*length
    span = (end-first)/bays
    stone = (5.3, 4.2, base)
    glass = (TOWER_COLUMNS*2.25, TOWER_ROWS*pitch, base)
    clock = p.clock
    ribbon(mesh, m["stone"], [p.a, p.point(first, .22)], base, upper, clock, stone)
    # Each hotel room has an angled projecting jamb, a recessed pane and a limestone brow.
    # At the five upper rows the sawtooth stops and the punched aqua facing continues flat.
    for j in range(bays):
        u = first+j*span
        a, b, c = p.point(u, .22), p.point(u+span*.64, -1.30), p.point(u+span, .22)
        ribbon(mesh, m["recess"], [b, c], base, upper, clock,
               (TOWER_COLUMNS*2.65, TOWER_ROWS*pitch, base), j*4.1)
        corner = p.point(u+span*.66, -1.62)
        tip = p.point(u+span, -.22)
        for floor in range(round((upper-base)/pitch)):
            y = base+(floor+1)*pitch
            face(mesh, m["washed"], a,b,y-pitch,y,clock,(0,1),(1,0))
            mesh.prism(m["limestone"], [b, c, tip, corner], y-.37, y-.035)
            face(mesh, m["lit"], mix(corner, tip, .02), mix(corner, tip, .28),
                 y-.405, y-.35, clock)
        mesh.cap(m["limestone"], [a, b, c], upper+.015)
    back = p.point(end, .22)
    round_shoulder = [back, p.point(length*.905, -.15), p.point(length*.955, -.23), p.b]
    ribbon(mesh, m["river"], round_shoulder, base, deck, clock, glass)
    ribbon(mesh, m["river"], p.nose, base, deck, clock, glass, length-end)
    # Across the river end the blue glass is wrapped in a light-coloured edge at every floor.
    rim = round_shoulder + p.nose[1:]
    for floor in range(1, round((deck-base)/pitch)+1):
        y = base+floor*pitch
        ring = [mix(p.center, x, 1.012) for x in rim]
        ribbon(mesh, m["limestone"], ring, y-.18, y+.01, clock)
        for i in range(len(ring)-1):
            q = (rim[i], rim[i+1], ring[i+1], ring[i])
            mesh.quad(m["limestone"], *(at(v, y+.01) for v in q))
        light_arc = [mix(p.center,q,1.0135) for q in p.nose]
        ribbon(mesh,m["guide"],light_arc,y-.155,y-.065,clock)
    ribbon(mesh, m["crown"], [p.a, p.point(end, .20)], upper, deck, clock,
           (end*TOWER_COLUMNS/5, TOWER_ROWS*pitch, base))
    ribbon(mesh, m["steel"], [p.a, p.point(end, .20)], deck-.38, deck+.22, clock)
    # A broad coloured crossover strip is visible halfway up the round end in daylight photographs.
    ribbon(mesh, m["dark"], [mix(p.center, q, 1.006) for q in rim], base+13*pitch,
           base+13*pitch+.96, clock)
    # The moulded outer back is considerably more solid than the river glazing.
    rear = [p.d, mix(p.d, p.a, .16), mix(p.d, p.a, .30), mix(p.d, p.a, .72),
            mix(p.d, p.a, .86), p.a]
    for i, (a, b) in enumerate(zip(rear, rear[1:])):
        ribbon(mesh, m["crown" if i in (1, 3) else "stone"], [a, b], base, deck+.25, clock,
               glass if i in (1, 3) else stone)
    upper_sign = [p.point(.008*length, .03), p.point(.836*length, .19)]
    sign_cap = deck+6.24
    if west:
        ribbon(mesh, m["dark"], upper_sign, deck+.15, sign_cap, clock)
    else:
        face(mesh, m["letters"], *upper_sign, deck+.15, sign_cap, clock, (1, 0), (1, 0))
    # Behind the sign there is a continuous grilled service crown; only the rounded ends are open.
    for t in (.002, .854):
        u = t*length
        outline = [p.point(u, .23), p.point(u, 2.03)]
        ribbon(mesh, m["dark"], outline, deck+.1, sign_cap, clock)
    spine = [p.point(.006*length, .25), p.point(.85*length, .25),
             p.point(.83*length, 2.12), p.point(.016*length, 2.12)]
    mesh.cap(m["roof"], spine, sign_cap+.02)


def terrace_rail(mesh, m, chain, y, clock=False):
    ribbon(mesh, m["rail"], chain, y+.12, y+1.11, clock)
    ribbon(mesh, m["steel"], chain, y+1.10, y+1.17, clock)
    for i, q in enumerate(chain[:-1]):
        if i%2 == 0:
            a, b = mix(q, chain[i+1], .1), mix(q, chain[i+1], .14)
            face(mesh, m["steel"], a, b, y+.12, y+1.16, clock)


def tower(mesh, m, item):
    p = TowerPlan(item)
    west = item["form"] == "west"
    wing = "West" if west else "East"
    m = {**m, **{key: m[wing+key] for key in ("river", "crown", "recess")}}
    base, pitch = 15.4, 3.6
    deck = base+27*pitch
    top_of_stone = base+22*pitch
    outer_facade(mesh, m, p, west, base, top_of_stone, deck, pitch)
    # The first few metres at the river end are recessed behind stacked open balconies.
    slot = p.court[:4]
    setback = [mix(q, p.center, .105) for q in slot]
    ribbon(mesh, m["recess"], [slot[0], *setback, slot[-1]], base, deck, p.clock,
           (TOWER_COLUMNS*2.45, TOWER_ROWS*pitch, base))
    ribbon(mesh, m["river"], p.court[3:], base, deck, p.clock,
           (TOWER_COLUMNS*2.42, TOWER_ROWS*pitch, base), 5.3 if west else 13.3)
    for floor in range(27):
        y = base+floor*pitch
        mesh.cap(m["roof"], [*slot, *reversed(setback)], y+.02)
        ribbon(mesh, m["limestone"], slot, y-.18, y+.02, p.clock)
        ribbon(mesh, m["rail"], slot, y+.04, y+.91, p.clock)
        ribbon(mesh, m["steel"], slot, y+.89, y+.98, p.clock)
        # A thin continuous silver bead follows the curved curtain wall between the floor slabs.
        strip = [mix(p.center, q, 1.0028) for q in p.court[3:]]
        ribbon(mesh, m["steel"], strip, y-.065, y+.025, p.clock)
        if west and floor >= 25:
            ribbon(mesh, m["guide"], setback[1:3], y+pitch-.18, y+pitch-.10, p.clock)
    mesh.cap(m["timber"] if west else m["roof"], p.ring, deck+.025)
    terrace_rail(mesh, m, p.ring+[p.a], deck+.03, p.clock)
    high_court = [mix(q, p.center, .023) for q in p.court[3:]]
    ribbon(mesh, m["river"], high_court, deck+.04, deck+4.30, p.clock,
           (TOWER_COLUMNS*2.42, TOWER_ROWS*4.26, deck+.04-(TOWER_ROWS-1)*4.26), 5.3 if west else 13.3)
    ribbon(mesh, m["steel"], high_court, deck+4.30, deck+4.51, p.clock)
    # Rooftop rooms stop behind the round lookout. The glass railing leaves the outlook open.
    pavilion = p.slice([mix(q, p.center, .10) for q in p.ring], p.length*.74)
    ribbon(mesh, m["river"], pavilion+pavilion[:1], deck+.025, deck+3.30, p.clock,
           (TOWER_COLUMNS*2.55, TOWER_ROWS*3.275, deck+.025-(TOWER_ROWS-1)*3.275))
    mesh.cap(m["roof"], pavilion, deck+3.33)
    plenum = p.slice([mix(q, p.center, .22) for q in p.ring], p.length*.61)
    mesh.prism(m["dark"], plenum, deck+3.33, deck+5.35)
    for t in (.24, .35, .46, .57):
        a, b = p.transverse(p.length*t, .19), p.transverse(p.length*t, .76)
        beam(mesh, m["steel"], a, b, .75, deck+5.36, deck+5.75)
    # Paired open bronze eyebrows follow the roofline, rolling around the round river end.
    # The thin uprights below the cap leave a real gap between roof, sign band and lighting rail.
    front = [p.point(0, .40), p.point(.70*p.length, .36), p.point(.90*p.length, .10),
             p.b, *p.nose[1:], *p.court[1:]]
    halo = [mix(p.center, q, 1.014) for q in front]
    thin = [mix(p.center, q, .96) for q in front]
    z = item["height"]

    def crown_level(q):
        t = max(0., min(1., p.dot(p.a, q, p.fwd)/p.length))
        return z-.55*math.sin(math.pi*t)**2-.26*t

    for i in range(len(halo)-1):
        a, b, c, d = halo[i], halo[i+1], thin[i+1], thin[i]
        za, zb = crown_level(a), crown_level(b)
        for mat, low, high in ((m["crownlight"], -.105, 0.), (m["brass"], -.30, -.22),
                               (m["crownlight"], -.52, -.43), (m["steel"], -1.16, -.98)):
            corners = [at(a,za+low), at(a,za+high), at(b,zb+high), at(b,zb+low)]
            mesh.quad(mat, *(corners[::-1] if p.clock else corners))
        corners = [at(a, za), at(b, zb), at(c, zb), at(d, za)]
        if area([a, b, c, d]) > 0:
            corners.reverse()
        mesh.quad(m["steel"], *corners)
        n = max(1, round(math.dist(a, b)/4.8))
        for k in range(n):
            point = mix(a, b, k/n)
            h = crown_level(point)
            cross = mix(d, c, k/n)
            beam(mesh, m["dark"], point, cross, .14, h-1.17, h-1.00)
            if i > 3 and math.dist(a, b) < 3 and i%2:
                continue
            side = add(point, scale(p.inner, .11))
            beam(mesh, m["steel"], point, side, .12, deck, h-.23)
    if west:
        center = p.transverse(.844*p.length, .49)
        circle_band(mesh, m["timber"], center, 2.75, 1.82, deck+.03, deck+.39)
        circle_band(mesh, m["steel"], center, 2.05, 1.61, deck+.39, deck+.84)
        mesh.cap(m["water"], disk(center, 1.64), deck+.74)
        circle_band(mesh, m["brass"], center, 2.75, 2.50, deck+4.88, deck+5.12)
        for f, g in ((-.74, -.68), (-.08, .997)):
            q = add(center, (f*2.69, g*2.69))
            mesh.prism(m["dark"], disk(q, .085, 6), deck+.025, deck+5.10)
        for u, v in ((.80, .18), (.82, .82), (.91, .35)):
            q = p.transverse(p.length*u, v)
            beam(mesh, m["timber"], q, add(q, scale(p.fwd, 1.66)), .61, deck+.15, deck+.45)
            beam(mesh, m["timber"], q, add(q, scale(p.fwd, .39)), .61, deck+.45, deck+.78)


class LobbyPlan:
    # The positive longitudinal axis runs out of the doors towards Huangpu Road.
    origin = (-694.41, -2363.10)
    across = (.85281, -.52222)
    front = (.52222, .85281)

    def point(self, u, v):
        return add(self.origin, add(scale(self.across, u), scale(self.front, v)))

    def rectangle(self, u0, u1, v0, v1):
        return [self.point(u0, v0), self.point(u1, v0), self.point(u1, v1), self.point(u0, v1)]


def podium(mesh, m, item, plan, skylight):
    ring, top = item["ring"], item["height"]
    clock = area(ring) < 0
    corners = []
    for i, q in enumerate(ring):
        incoming, outgoing = unit(q,ring[i-1]), unit(q,ring[(i+1)%len(ring)])
        span = 3.1 if i in (2,3,8,9) else 1.6 if i in (4,7) else 0.
        start, end = add(q, scale(incoming,span)), add(q,scale(outgoing,span))
        corners.append([mix(mix(start,q,j/5),mix(q,end,j/5),j/5) for j in range(6)] if span else [q])
    shell = [q for corner in corners for q in corner]
    for index in range(len(ring)):
        if index == 5:
            continue
        row = corners[index]+[corners[(index+1)%len(ring)][0]]
        ribbon(mesh, m["limestone"], row, .10, 1.06, clock)
        ribbon(mesh, m["lobby"], row, 1.06, 5.52, clock, (21.8, 7*4.4, 5.52), 4*index)
        ribbon(mesh, m["stone"], row, 5.52, 6.66, clock, (5.3, 4.2, .20))
        ribbon(mesh, m["lobby"], row, 6.66, 10.34, clock, (21.8, 7*3.8, 10.34), 3*index)
        ribbon(mesh, m["stone"], row, 10.34, top, clock, (5.3, 4.2, .20))
        a, b = row[-2:]
        bays = max(2, round(math.dist(a,b)/5.9))
        for i in range(1,bays):
            c = mix(a, b, i/bays)
            d = add(c, scale(unit(a, b), .58))
            beam(mesh, m["limestone"], c, d, .22, 1.05, 10.58)
        ribbon(mesh, m["steel"], row, top-.30, top+.08, clock)
    mesh.cap(m["roof"], shell, top, holes=[skylight])
    # The floor plan shows a shallow curved entry, with the main vestibule set into its centre.
    front = [ring[5], plan.point(12.4, -.82), plan.point(5.30, -2.35),
             plan.point(-5.30, -2.35), plan.point(-12.4, -.82), ring[6]]
    for i, (a, b) in enumerate(zip(front, front[1:])):
        ribbon(mesh, m["foyer"], [a, b], .15, 12.25, clock)
        ribbon(mesh, m["stone"], [a, b], 12.25, top+.05, clock, (5.3, 4.2, .2))
        length = math.dist(a, b)
        splits = max(1, round(length/2.05))
        for n in range(splits):
            p = mix(a, b, n/splits)
            beam(mesh, m["steel"], p, add(p, scale(unit(a, b), .12)), .21, .12, 12.32)
    for h in (3.15, 6.85, 10.64):
        ribbon(mesh, m["steel"], [add(p, scale(plan.front, .10)) for p in front], h, h+.17, clock)
    mesh.cap(m["limestone"], [*front, ring[5]], top+.12)
    # Light reaches the street through a two-storey glazed lobby rather than an opaque room texture.
    room = plan.rectangle(-18.4, 18.4, -14.4, -.24)
    mesh.cap(m["roof"], room, .141)
    mesh.cap(m["limestone"], room, 11.96)
    for u0, u1 in ((-18.5, -6.9), (6.9, 18.5)):
        mesh.prism(m["timber"], plan.rectangle(u0, u1, -14.4, -13.9), .14, 11.9)
    mesh.prism(m["dark"], plan.rectangle(-6.9, 6.9, -14.35, -14.0), .14, 11.95)
    for u in (-15.5, -8.3, 8.3, 15.5):
        mesh.prism(m["limestone"], plan.rectangle(u-.31, u+.31, -8.4, -7.84), .14, 11.95)
        mesh.prism(m["brass"], plan.rectangle(u-.22, u+.22, -7.86, -7.81), 7.81, 8.24)
    for level in (.99, 5.05, 9.74):
        for u0, u1 in ((-17.8,-6.7), (6.7,17.8)):
            beam(mesh, m["lit"], plan.point(u0,-13.84), plan.point(u1,-13.84), .12,
                 level, level+.10)
    for u in (-9.7, 9.7):
        mesh.prism(m["timber"], plan.rectangle(u-1.65, u+1.65, -9.58, -8.88), .15, 1.18)
    for u in (-15, -9, -3, 3, 9, 15):
        beam(mesh, m["brass"], plan.point(u,-4.), plan.point(u,-11.8), .09, 11.76, 11.87)
    threshold = plan.rectangle(-5.9, 5.9, -1.90, -.03)
    mesh.prism(m["paved"], threshold, .10, .17)
    door = plan.rectangle(-4.85, 4.85, -2.05, -.38)
    mesh.prism(m["dark"], door, 3.07, 3.28)
    for u in (-4.5, -3., -1.5, 0, 1.5, 3., 4.5):
        mesh.prism(m["steel"], plan.rectangle(u-.045, u+.045, -.54, -.40), .15, 3.09)
    for a, b in ((-4.44, -3.08), (1.57, 2.95)):
        mesh.prism(m["brass"], plan.rectangle(a, b, -.57, -.48), 1.05, 1.115)


def atrium(mesh, m, plan, outline, top):
    # Survey images show a fan of roof lights above the lower lobby between the two towers.
    hub = plan.point(-22.1, -39.8)
    high = top+3.1
    skin = [*outline]
    rim = [mix(p, hub, .015) for p in skin]
    for i, a in enumerate(rim):
        b = rim[(i+1)%len(rim)]
        corners = (at(hub, high), at(a, top+.21), at(b, top+.21))
        if area([hub, a, b]) > 0:
            corners = corners[::-1]
        mesh.triangle(m["sky"], *corners)
    ribbon(mesh, m["steel"], skin+skin[:1], top, top+.32)
    # Place the rafters on the same tilted planes as the panes.
    for i, (a, b) in enumerate(zip(rim, rim[1:]+rim[:1])):
        ticks = max(1, round(math.dist(a, b)/2.6))
        for j in range(ticks):
            q = mix(a, b, j/ticks)
            if math.dist(q, hub) < .6:
                continue
            side = unit(hub, q)
            side = scale((-side[1], side[0]), .10 if i%2 else .14)
            mesh.quad(m["steel"], at(add(hub, side), high+.07), at(add(q, side), top+.28),
                      at(add(q, scale(side, -1)), top+.28), at(add(hub, scale(side, -1)), high+.07))
    for t in (.28, .52, .76):
        row = [mix(hub, q, t) for q in rim]
        y = high+(top+.21-high)*t+.10
        ribbon(mesh, m["steel"], row+row[:1], y-.05, y+.05)
    # Small glazed rotunda beside the rear ballroom terrace shown on the hotel's meeting plan.
    c = plan.point(-23.6, -45.4)
    r, n = 3.45, 24
    rim = disk(c, r, n)
    mesh.prism(m["limestone"], rim, top+.025, top+.38)
    ribbon(mesh, m["lobby"], rim+rim[:1], top+.38, top+2.65, False, (17, 7*3.9, top))
    for i, a in enumerate(rim):
        b = rim[(i+1)%n]
        mesh.triangle(m["sky"], at(c, top+3.51), at(b, top+2.65), at(a, top+2.65))
        if i%3 == 0:
            beam(mesh, m["steel"], a, mix(a, b, .12), .12, top+.38, top+2.68)


def canopy(mesh, m, plan):
    # The owner's entrance photograph shows the beams on the underside of the glazed canopy,
    # a continuous metal box rim and thin downlight runs over the one-way drop-off.
    us = [-16.3+i*30.0/8 for i in range(9)]
    vs = [-.65+i*25.0/7 for i in range(8)]
    roof = 8.48
    outer = plan.rectangle(us[0]-.24, us[-1]+.24, vs[0]-.25, vs[-1]+.32)
    mesh.cap(m["awning"], outer, roof)
    for i, u in enumerate(us):
        a, b = plan.point(u, vs[0]), plan.point(u, vs[-1]+.20)
        beam(mesh, m["steel"], a, b, .27 if i in (0, 8) else .15, roof-.41, roof+.18)
        if i in (0, 8):
            beam(mesh, m["limestone"], a, b, .62, roof-.93, roof-.28)
    for i, v in enumerate(vs):
        a, b = plan.point(us[0]-.27, v), plan.point(us[-1]+.27, v)
        beam(mesh, m["steel"], a, b, .24 if i in (0, 7) else .16, roof-.26, roof+.22)
        for u in (-12.5, -4.9, 2.5, 10.0):
            beam(mesh, m["brass"], plan.point(u-.27, v), plan.point(u+.27, v), .23,
                 roof-.31, roof-.25)
    # The inner piers are behind the drop-off, and the outer pair sits inside its landscaped island.
    for u in (us[0]+.36, us[-1]-.36):
        for v in (1.1, 23.8):
            mesh.prism(m["limestone"], plan.rectangle(u-.37, u+.37, v-.45, v+.45), .15, roof-.38)
            mesh.prism(m["steel"], plan.rectangle(u-.44, u+.44, v-.52, v+.52), .14, .64)


def shrub(mesh, m, center, radius, y, high, seed):
    mat = m["greens"]
    rng = Random(seed)
    profile = [add(center, scale((math.cos(i*math.tau/8), math.sin(i*math.tau/8)),
                                 radius*rng.uniform(.92, 1.08))) for i in range(8)]
    crown = [mix(q, center, .35+rng.random()*.08) for q in profile]
    mesh.walls(mat, profile, y, y+high*.82, crown)
    peak = at(add(center, (radius*.12, radius*.08)), y+high)
    for i, q in enumerate(crown):
        mesh.triangle(mat, at(q, y+high*.82), peak, at(crown[(i+1)%len(crown)], y+high*.82))
    for i in range(62):
        a = rng.uniform(0, math.tau)
        r = radius*math.sqrt(rng.uniform(.25, 1.05))
        t = (math.cos(a), math.sin(a))
        q = add(center, scale(t, r))
        h = high*(.15+.65*max(0., 1-(r/radius)**2))
        length = rng.uniform(.58, .90)
        spread = rng.uniform(.25, .55)
        direction = (-t[1], t[0])
        low = add(q, scale(t, -.20))
        tip = add(q, scale(t, length*.23))
        mesh.quad(m["leaves"], at(add(low, scale(direction,-spread)), y+h),
                  at(add(tip, scale(direction,-spread)), y+h+length),
                  at(add(tip, scale(direction,spread)), y+h+length),
                  at(add(low, scale(direction,spread)), y+h), uv=[(0,1),(0,0),(1,0),(1,1)])


def fan_palm(mesh, m, root, height, seed):
    rng = Random(seed)
    stem = disk(root, .18, 8)
    top = add(root, (.09, -.15))
    mesh.walls(m["timber"], stem, .47, height, disk(top, .11, 8))
    for i in range(15):
        angle = i*math.tau/15+rng.uniform(-.13, .13)
        v = (math.cos(angle), math.sin(angle))
        side = (-v[1], v[0])
        reach = rng.uniform(1.30, 2.14)
        mid = add(top, scale(v, reach*.54))
        tip = add(top, scale(v, reach))
        up = height+rng.uniform(.36, .77)
        down = height-rng.uniform(.20, .79)
        for p0, p1, y0, y1, w0, w1, uv0, uv1 in (
            (top, mid, height, up, .20, .33, 1, .48),
            (mid, tip, up, down, .33, .20, .48, 0)):
            mesh.quad(m["fronds"], at(add(p0,scale(side,-w0)), y0), at(add(p1,scale(side,-w1)), y1),
                      at(add(p1,scale(side,w1)), y1), at(add(p0,scale(side,w0)), y0),
                      uv=[(0,uv0),(0,uv1),(1,uv1),(1,uv0)])


def cascade(mesh, m, plan):
    # Three ledges face the street, inside the two arms of the one-way loop.
    half = 13.05
    outline = plan.rectangle(-half-.20,half+.20,28.6,32.90)
    inset = plan.rectangle(-half,half,28.75,32.64)
    mesh.walls(m["basalt"],outline,.09,.43,inset)
    mesh.cap(m["basalt"],inset,.43)
    shelves = ((31.72,.96),(30.77,1.59),(29.82,2.25))
    bottom = .43
    for v,top in shelves:
        a,b = plan.point(-half,v),plan.point(half,v)
        ribbon(mesh,m["cascade"],[a,b],bottom,top,True,(2.40,top-bottom,top))
        for x in (-half,half):
            face(mesh,m["cascade"],plan.point(x,28.64),plan.point(x,v),bottom,top,
                 x>0,(0,1),(1,0))
        mesh.cap(m["wetlip"],plan.rectangle(-half,half,28.64,v+.12),top+.005)
        beam(mesh,m["wetlip"],a,b,.12,top-.045,top+.035)
        bottom=top
    # Gently asymmetric, rounded white rings are staggered across three different heights.
    rings=((-11.55,0,.47),(-9.24,1,.41),(-7.26,1,.68),(-5.40,2,.50),
           (-3.44,0,.65),(-1.75,2,.42),(1.02,1,.56),(4.35,2,.54),
           (6.95,0,.49),(10.26,1,.82))
    for index,(u,row,radius) in enumerate(rings):
        v,y=shelves[row]
        def point(t,s):
            thickness=(.115+.026*math.sin(t+.45+index))*radius/.65
            shift=radius+thickness*math.cos(s)
            x=u+.92*shift*math.cos(t)+.05*radius*math.sin(2*t)
            h=y+radius+thickness*.65+shift*math.sin(t)
            z=v-.32+thickness*math.sin(s)+.11*math.sin(t+index)
            return at(plan.point(x,z),h)
        for i in range(28):
            t0,t1=math.tau*i/28,math.tau*(i+1)/28
            for j in range(6):
                s0,s1=math.tau*j/6,math.tau*(j+1)/6
                mesh.quad(m["white"],point(t0,s0),point(t1,s0),point(t1,s1),point(t0,s1))
    rng=Random(632)
    for row,(v,top) in enumerate(((32.24,.43),(31.15,.96),(30.25,1.59))):
        for i in range(9):
            x=-12.+i*3.02+(.48 if row%2 else 0.)
            p=plan.point(x,v)
            height=rng.uniform(.15,.31) if row else rng.uniform(.20,.39)
            width=height*rng.uniform(.31,.43)
            lean=(rng.uniform(-.035,.035),rng.uniform(-.035,.035))
            for lobe in range(3):
                angle=lobe*math.tau/3+rng.uniform(-.36,.36)
                center=add(p,(math.cos(angle)*width*.43,math.sin(angle)*width*.43))
                peak=height*(1. if lobe==0 else rng.uniform(.49,.77))
                radii=[width*rng.uniform(.72,1.1) for _ in range(7)]
                last=None
                bottom=top+.018
                for level,width_scale in ((.015,.88),(.34,.59),(.65,.64),(.83,.78),(.97,.52),(1.,.22)):
                    offset=add(center,scale(lean,level))
                    layer=[add(offset,scale((math.cos(j*math.tau/7),math.sin(j*math.tau/7)),r*width_scale))
                           for j,r in enumerate(radii)]
                    high=top+level*peak
                    if last is not None:
                        mesh.walls(m["jet"],last,bottom,high,layer)
                    last,bottom=layer,high
                mesh.cap(m["jet"],last,bottom)


def setting(mesh, m, plan, driveway):
    # Only pave the hotel's private approach. Both driveway endpoints meet the retained public road.
    slab = [plan.point(u,v) for u,v in ((-18.7, .7), (18.7,-.8),(26.6,20.2),(33.,28.3),
                                         (26.5,35.2),(-29.5,35.2),(-34.7,28.7))]
    # The hotel drawing continues its driveway to the OSM centreline. Trim the
    # private stone at the finished public kerb so granite cannot cover asphalt.
    frontage = json.loads((Path(__file__).parent/"surveys/north-bund-road.json").read_text())["huangpuFrontage"]
    axis = np.asarray(frontage["axis"])
    offsets = np.asarray(frontage["edges"])
    vectors = np.diff(axis,axis=0)
    lengths = np.linalg.norm(vectors,axis=1)
    starts = np.r_[0,np.cumsum(lengths)[:-1]]

    def kerb_distance(q):
        t = np.clip(np.sum((q-axis[:-1])*vectors,axis=1)/lengths**2,0,1)
        residual = q-(axis[:-1]+vectors*t[:,None])
        i = int(np.argmin(np.sum(residual**2,axis=1)))
        tx,tz = vectors[i]/lengths[i]
        station = starts[i]+lengths[i]*t[i]
        return np.interp(station,offsets[:,0],offsets[:,1])-.20 - residual[i]@[-tz,tx]

    def private_ring(ring):
        kept=[]
        for a,b in zip(ring,ring[1:]+ring[:1]):
            da,db=kerb_distance(a),kerb_distance(b)
            if da>=0:
                kept.append(a)
            if (da<0)!=(db<0):
                kept.append(mix(a,b,da/(da-db)))
        return kept

    slab=private_ring(slab)
    pts=np.asarray(slab,dtype=np.float64)
    faces=mapbox_earcut.triangulate_float64(pts,np.array([len(pts)],dtype=np.uint32))
    for i,j,k in faces.reshape(-1,3):
        face_points=[slab[i],slab[j],slab[k]]
        if area(face_points)>0:
            face_points.reverse()
        mesh.triangle(m["flags"],*(at(q,.058) for q in face_points),
                      uv=[(q[0]/6.2,q[1]/4.4) for q in face_points])
    line = driveway["line"]
    left, right = [], []
    for i, q in enumerate(line):
        aim = unit(line[max(0, i-1)], line[min(i+1, len(line)-1)])
        n = (-aim[1], aim[0])
        left.append(add(q, scale(n, 3.22)))
        right.append(add(q, scale(n, -3.22)))
    for i in range(len(line)-1):
        approach=private_ring([left[i],left[i+1],right[i+1],right[i]])
        if len(approach)>=3:
            mesh.cap(m["paved"],approach,.066)
    # The raised planting bed in the southern part of the loop is visible below the entrance canopy.
    border = [plan.point(u, v) for u, v in
              ((-13.6, 31.8), (-14.7, 24.5), (-11.3, 18.8), (-6.4, 15.1),
               (4.2, 15.0), (10.0, 18.5), (13.0, 24.7), (13.2, 31.8))]
    mesh.prism(m["planter"], border, .06, .42)
    center = mean(border)
    mesh.prism(m["greens"], [mix(q, center, .038) for q in border], .42, .53)
    for i, (u, v, r) in enumerate(((-10, 25, 2.7), (-7, 21, 2.15), (-5.7, 25.1, 2.5),
                                     (-1.2, 25.8, 2.5), (3.4, 25.4, 2.8), (7.3, 25.5, 2.6), (4.6, 21.5, 2.7))):
        shrub(mesh, m, plan.point(u, v), r, .48, 1.1+i%3*.14, i+53)
    for i, (u, v, h) in enumerate(((-10.1, 25.1, 2.64), (9.0, 26.6, 2.68), (2.4, 20.5, 2.18))):
        fan_palm(mesh, m, plan.point(u, v), h, 49+i)
    # Low rectangular entrance monument in front of the double-height lobby.
    mesh.prism(m["limestone"], plan.rectangle(-7.8, 6.3, 16.4, 17.2), .38, 1.52)
    mesh.prism(m["steel"], plan.rectangle(-5.9, 4.5, 17.20, 17.25), .70, 1.17)
    cascade(mesh,m,plan)


def build(mesh, site):
    m = materials(mesh)
    plan = LobbyPlan()
    podium_data, *towers = site["buildings"]
    skylight = [plan.point(u, v) for u, v in
                ((-21.8, -42.0), (-16.9, -33.8), (-1.3, -20), (13.9, -3.4),
                 (9.3, -4.0), (0, -4.7), (-12.6, -2.2), (-19.4, -2.4), (-23.6, -8.0))]
    podium(mesh, m, podium_data, plan, skylight)
    atrium(mesh, m, plan, skylight, podium_data["height"])
    for item in towers:
        tower(mesh, m, item)
    setting(mesh, m, plan, site["driveway"])
    canopy(mesh, m, plan)
