"""Street-level planting islands on the west side of the Bund's raised promenade."""
import io
import math
import random

import numpy as np
from PIL import Image, ImageDraw

from bund_garden_walks import update_walking_routes
from bund_planting import encode, ground_tile


# Cross sections read in the 2026 Shanghai Surveying and Mapping Institute
# orthophoto, checked against World Imagery and KMDG's completed-project photos.
# Each row is (bank vertex Z, metres inland to water-side curb, to street-side
# curb). The bank coordinate system is shared with the upper floodwall. The
# satellite canopy alone would incorrectly connect several pedestrian crossings.
# Where overhanging trees hide the western curb, the street-side edge also
# reserves the paved passage visible in the photographs beside the game's
# surveyed carriageway and the tree wells in its paving.
ISLANDS = (
    ('陈毅广场北侧樟树林下', 'grove', (
        (-1709.4, 26.0, 41.2), (-1702, 25.9, 42.2), (-1697.3, 26.1, 39.5),
        (-1692.7, 26.0, 41.3), (-1675.2, 26.2, 41.4), (-1672.7, 26.5, 41.0))),
    ('南京东路与九江路之间树阵 · 东', 'grove', (
        (-1597.0, 29.0, 35.3), (-1585.7, 29.1, 35.8), (-1577.0, 29.2, 35.4),
        (-1575.4, 30.3, 35.0))),
    ('南京东路与九江路之间树阵 · 西', 'grove', (
        (-1591.2, 46.1, 48.6), (-1589.2, 45.9, 48.23), (-1587.4, 45.8, 48.38),
        (-1584.0, 45.8, 48.8), (-1575.1, 45.8, 48.16),
        (-1571.5, 46.7, 47.87))),
    ('九江路至汉口路 · 北花坛', 'garden', (
        (-1521.9, 32.3, 43.0), (-1520.1, 31.7, 44.4), (-1504.2, 31.5, 43.4),
        (-1499.9, 31.6, 43.1))),
    ('九江路至汉口路 · 南花坛', 'garden', (
        (-1490.1, 40.0, 42.8), (-1487.8, 39.9, 42.8), (-1481.4, 39.7, 42.8),
        (-1479.5, 32.8, 42.8), (-1463.0, 33.0, 42.9), (-1459.7, 33.0, 42.9))),
    ('汉口路口东侧花坛', 'garden', (
        (-1450.5, 40.1, 43.0), (-1447.5, 39.7, 43.0), (-1440.9, 40.0, 43.2),
        (-1439.3, 34.9, 43.2), (-1423.1, 35.4, 43.5), (-1418.6, 35.8, 43.6))),
    ('汉口路口以南花坛', 'garden', (
        (-1409.0, 38.2, 44.6), (-1407.2, 38.1, 44.9), (-1397.3, 39.9, 46.3),
        (-1390.2, 41.1, 47.4), (-1387.3, 42.0, 47.8))),
    ('元芳弄至广东路花坛', 'garden', (
        (-1225.8, 40.3, 45.6), (-1223.6, 39.8, 47.1), (-1212.0, 39.5, 46.4),
        (-1200.9, 38.1, 44.8), (-1196.5, 38.3, 44.2))),
    ('广东路口南侧花坛', 'garden', (
        (-1184.4, 36.3, 42.4), (-1182.3, 35.5, 42.7), (-1166.2, 34.9, 41.4),
        (-1160.6, 34.6, 40.66), (-1158.4, 34.6, 40.02), (-1157.0, 36.6, 39.76),
        (-1155.7, 36.8, 39.71), (-1153.0, 37.2, 40.02), (-1150.3, 37.4, 40.30))),
    ('气象信号台广场以北 · 南花坛', 'garden', (
        (-1141.0, 37.8, 40.36), (-1139.5, 32.9, 40.46), (-1133.7, 32.2, 40.86),
        (-1118.2, 32.8, 42.66), (-1100.8, 33.5, 45.04), (-1097.3, 34.0, 45.43))),
)


def lawn_texture():
    """Fine grass at crown scale, with seamless, irregular warm/cool patches."""
    size = 192
    y, x = np.mgrid[:size, :size] * (math.tau / size)
    variation = (1.1 * np.sin(x + 2*y) + .9 * np.cos(3*x - y)
                 + np.random.default_rng(3192).normal(0, 2.8, (size, size)))
    lawn = Image.fromarray(np.uint8(np.clip((59, 71, 48) + variation[..., None], 0, 255)))
    pen = ImageDraw.Draw(lawn)
    rng = random.Random(3192)
    for _ in range(5300):
        x, y = rng.randrange(size), rng.randrange(size)
        dx, dy = rng.choice(((-1, -2), (1, -2), (2, -1), (0, -1), (2, 0)))
        light = rng.randrange(-14, 20)
        rgb = (65 + light, 79 + light, 53 + light)
        for t in (0, .5, 1):
            pen.point((round(x + dx*t) % size, round(y + dy*t) % size), fill=rgb)
    return encode(lawn, 96)


def winter_bedding(pink):
    """Cluster the blossoms around individual crowns at their physical size."""
    size = 192
    source = Image.open(io.BytesIO(ground_tile('viola'))).convert('RGB')
    # One square metre of planted plugs. Each crown has its own colour, and
    # petals are only a few centimetres across when seen from the pavement.
    rng = random.Random(4441 if pink else 4953)
    blossoms = ((166, 106, 143), (178, 119, 155), (207, 164, 176), (132, 112, 158),
                (186, 143, 153)) if pink else (
                (216, 185, 96), (222, 202, 148), (226, 215, 176), (190, 151, 69), (203, 190, 156))
    tiled = Image.new('RGB', (size*3, size*3))
    for tx in range(3):
        for ty in range(3):
            tiled.paste(source, (size*tx, size*ty))
    pen = ImageDraw.Draw(tiled)
    for row in range(6):
        for column in range(7):
            cx = (column + .5*(row%2) + rng.uniform(-.24,.24))*size/7
            cy = (row + rng.uniform(-.19,.19))*size/6
            colour = rng.choice(blossoms)
            for _ in range(rng.randint(5, 9)):
                a = rng.uniform(0, math.tau)
                r = rng.uniform(1, 12)
                bx, by = (cx+r*math.cos(a))%size, (cy+r*math.sin(a))%size
                radius = rng.uniform(2.4, 3.6)
                for px in (bx, bx+size, bx+2*size):
                    for py in (by, by+size, by+2*size):
                        for j in range(5):
                            petal = j*math.tau/5 + a
                            x, y = px+.64*radius*math.cos(petal), py+.64*radius*math.sin(petal)
                            tone = .89+.13*(j/4)
                            tint = tuple(round(c*tone) for c in colour)
                            pen.ellipse((x-radius*.68, y-radius*.57, x+radius*.68, y+radius*.57), fill=tint)
                        pen.point((px, py), fill=(137, 110, 65))
    return encode(tiled.crop((size, size, 2*size, 2*size)), 144)


def build_lower_gardens(ctx):
    curb = ctx.mat('下层花坛 · 芝麻灰花岗石路缘', '#b4b5af', 'barrier',
                   texture=ctx.stair_stone, rough=.87)
    grass = ctx.mat('下层树阵 · 林下草坪', '#a3ada5', texture=lawn_texture(), rough=.97)
    earth = ctx.mat('花坛收边 · 腐殖土', '#514b39', rough=.98)
    pale = ctx.mat('下层花境 · 奶白金黄角堇', '#e1dccd', texture=winter_bedding(False), rough=.94)
    rose = ctx.mat('下层花境 · 烟粉堇紫三色堇', '#dfd5d6', texture=winter_bedding(True), rough=.94)
    footprints = []
    for index, (name, style, trace) in enumerate(ISLANDS):
        survey = np.asarray([(ctx.s_at(z), east, west) for z, east, west in trace])
        stations, east, west = survey.T
        first, last = stations[0], stations[-1]

        def offsets(s):
            return np.interp(s, stations, east), np.interp(s, stations, west)

        # Keep measured corners plus enough intermediate stations for curved
        # banks and leaf masses. The stone curb is one closed, chamfered loop.
        samples = [first]
        for a, b in zip(stations, stations[1:]):
            samples.extend(np.linspace(a, b, math.ceil((b-a)/2.4) + 1)[1:])

        def border(inset):
            result = []
            for station in samples:
                s = first + inset + (station-first) * (last-first-2*inset) / (last-first)
                lo, hi = offsets(s)
                result.append((s, lo+inset, hi-inset))
            return result

        rims = []
        for inset, level in ((0, .02), (0, .690), (.025, .717), (.19, .717),
                             (.213, .692), (.213, .608)):
            rows = border(inset)
            rims.append([ctx.at(s, lo, level) for s, lo, _ in rows] +
                        [ctx.at(s, hi, level) for s, _, hi in reversed(rows)])
        ring = rims[0]
        distances = [0.]
        for i, p in enumerate(ring):
            distances.append(distances[-1] + math.dist(p, ring[(i+1) % len(ring)]))
        for j, (outer, inner) in enumerate(zip(rims, rims[1:])):
            for i in range(len(ring)):
                k = (i+1) % len(ring)
                d0, d1 = distances[i]/3.5, distances[i+1]/3.5
                ctx.mesh.quad(curb, outer[i], inner[i], inner[k], outer[k],
                              uv=[(d0, j*.15), (d0, (j+1)*.15), (d1, (j+1)*.15), (d1, j*.15)])

        def planting(s, lo, hi):
            # Managed bedding runs beside the open centre underneath the
            # surveyed street trees. The recessed soil line exposes the coping.
            near_end = min(1, min(s-first, last-s)/2.0)
            phase = s*.12 + index
            seaside = min((hi-lo)*.23, 1.19 + .27*math.sin(phase))
            roadside = min((hi-lo)*.42, 2.44 + .52*math.cos(phase*.76))
            if style == 'grove':
                seaside, roadside = min(seaside,.58), min(roadside,.70)
            seaside *= .64 + .36*near_end
            roadside *= .64 + .36*near_end
            crown = .908 if style == 'garden' else .735
            shoulder = .645 + (crown-.645)*(.35+.65*near_end)
            return [(lo, .638), (lo+min(.09, seaside*.25), .648), (lo+seaside*.46, shoulder),
                    (lo+seaside, .656), (hi-roadside, .656),
                    (hi-roadside*.62, shoulder+.032*near_end),
                    (hi-roadside*.28, shoulder-.014), (hi-min(.09, roadside*.15), .648), (hi, .638)]

        rows = border(.213)
        last_row = None
        flower = (pale if index in (3,5,7,9) else rose) if style == 'garden' else ctx.foliage
        materials = (earth, ctx.silverleaf, ctx.silverleaf, grass, ctx.foliage,
                     flower, flower, earth)
        for s, lo, hi in rows:
            row = [(s, u, y) for u, y in planting(s, lo, hi)]
            if last_row is not None:
                for j, material in enumerate(materials):
                    vertices = [last_row[j], last_row[j+1], row[j+1], row[j]]
                    scale = 1.21 if material == grass else .96
                    ctx.quad(material, vertices, [(u/scale, t/scale) for t, u, _ in vertices])
            last_row = row
        # Close the taller planted profile above the stone at the short ends.
        for s, lo, hi in (rows[0], rows[-1]):
            profile = [ctx.at(s, u, y) for u, y in planting(s, lo, hi)]
            for j, (p, q) in enumerate(zip(profile, profile[1:])):
                points = [p, q, (q[0], .635, q[2]), (p[0], .635, p[2])]
                ctx.mesh.quad(materials[j], *points, uv=[(pt[0], pt[1]) for pt in points])

        # Only the flowering islands have taller snapdragon drifts. Clusters
        # are offset along both edges, never planted in the transverse entries.
        rng = random.Random(1779 + index)
        if style == 'garden':
            for side_index in (0, 1):
                s = first + rng.uniform(1.4, 2.6)
                while s < last-1.15:
                    drift_end = min(last-1.1, s+rng.uniform(3.8, 8.6))
                    while s < drift_end:
                        lo, hi = offsets(s)
                        section = planting(s, lo+.213, hi-.213)
                        outer = section[-1][0]
                        breadth = outer - section[4][0]
                        stems = [section[2][0]] if side_index == 0 else [
                            outer-breadth*f for f in ((.28,.55,.75) if breadth > 1.25 else (.40,.69))]
                        for anchor in stems:
                            p = ctx.at(s+rng.uniform(-.10,.10), anchor+rng.uniform(-.06,.06), .79)
                            ctx.plant_card(ctx.spikes, p, rng.uniform(0, math.tau),
                                           rng.uniform(.48, .73), rng.uniform(.32, .46), rng.uniform(-.06,.06))
                        s += rng.uniform(.34, .58)
                    s += rng.uniform(3.1, 6.9) if side_index else rng.uniform(5.8, 9.0)
            cluster = first + (last-first)*(.38+.11*(index%3))
            for along, lateral in ((-1.2,.27),(1.1,.38)):
                s = cluster + along
                lo, hi = offsets(s)
                u = lo + (hi-lo)*lateral
                ctx.shrub(s, u, .654, rng.uniform(.64,.99), rng.uniform(.55,.77),
                          rng.uniform(.50,.74), ctx.foliage)

        coords = [[round(p[0], 2), round(p[2], 2)] for p in ring]
        center = [ctx.at(s, (lo+hi)/2, 0) for s, lo, hi in border(0)]
        footprints.append({'name': name, 'type': style, 'outlineXZ': coords,
                           'centerlineMetres': round(sum(math.dist(a,b) for a,b in zip(center, center[1:])),1),
                           'maxWidthMetres': round(float(max(west-east)),1)})

    ctx.site['lowerBeds'] = {
        'islands': footprints, 'curbTopWorldY': .717, 'lowerWalkWorldY': .53,
        'survey': '沿岸正射描摹，树冠遮挡处对照另一季影像；边石位置约 1–3 米，断面高度依竣工照片估算。冬季草花组合依养护单位记录，不代表逐株实测。',
        'references': [
            {'title': '上海市测绘院 · 上海天地图年度影像（2026 层）',
             'url': 'https://shanghai.tianditu.gov.cn/theme-image/index.html'},
            {'title': 'Esri World Imagery · 植被与横向通路复核',
             'url': 'https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9'},
            {'title': 'Klopfer Martin Design Group · Shanghai Bund 竣工现场照片',
             'url': 'https://www.klopfermartin.com/projects/shanghai-bund'},
            {'title': '上海市规划和自然资源局 · 外滩滨水区公共空间城市设计',
             'url': 'https://ghzyj.sh.gov.cn/ghgs/20191231/0032-174998.html'},
            {'title': '黄浦区融媒体中心 · 人民公园公司外滩冬季花卉养护与实景',
             'url': 'https://m.thepaper.cn/newsDetail_forward_32221948'},
        ],
    }
    update_walking_routes(ctx.ROOT.parents[2])
