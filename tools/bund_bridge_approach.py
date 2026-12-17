"""East footway of Waibaidu Bridge to the raised Bund walk, via Huangpu Park."""

import json
import math
from pathlib import Path

import mapbox_earcut
import numpy as np


SURVEY = Path(__file__).with_name("surveys") / "bund-bridge-walk.json"
BRIDGE = Path(__file__).resolve().parents[1] / "src" / "waibaidu-bridge-layout.json"


def vertex(point, height):
    return (float(point[0]), float(height), float(point[1]))


def close_ring(points):
    return [*points, points[0]]


def open_ring(points):
    return points[:-1] if np.array_equal(points[0], points[-1]) else points


def facing(ctx, material, a, b, low_a, low_b, high_a, high_b):
    length = np.linalg.norm(b - a)
    points = [vertex(a, low_a), vertex(a, high_a), vertex(b, high_b), vertex(b, low_b)]
    ctx.mesh.quad(material, *points, uv=[(u, p[1] / 3) for u, p in zip((0, 0, length / 3, length / 3), points)])


def triangle(ctx, material, a, b, c):
    # World z runs south. Clockwise XZ winding presents the upper (walkable) face.
    if (b[0]-a[0])*(c[2]-a[2]) > (b[2]-a[2])*(c[0]-a[0]):
        b, c = c, b
    pts = [a, b, c]
    ctx.mesh.triangle(material, *pts, uv=[(p[0]/3, p[2]/3) for p in pts])


def quad(ctx, material, a, b, c, d):
    triangle(ctx, material, a, b, c)
    triangle(ctx, material, a, c, d)


def polygon(ctx, material, ring, height, holes=()):
    rings = [open_ring(r) for r in (ring, *holes)]
    points = np.concatenate(rings).astype(np.float64)
    ends = np.cumsum([len(r) for r in rings], dtype=np.uint32)
    ix = mapbox_earcut.triangulate_float64(points, ends).reshape(-1, 3)
    for i, j, k in ix:
        triangle(ctx, material, *(vertex(points[n], height) for n in (i, j, k)))


def curved_quay(p):
    """Interpolate the circular island only; keep both flat-bridge edges as mapped."""
    out = [p[0]]
    for i, (a, b) in enumerate(zip(p, p[1:])):
        before = p[i-1] if i else 2*a-b
        after = p[i+2] if i+2 < len(p) else 2*b-a
        count = math.ceil(np.linalg.norm(b-a)/2.8)
        for t in np.linspace(0, 1, count+1)[1:]:
            out.append((2*a + (-before+b)*t + (2*before-5*a+4*b-after)*t*t
                         + (-before+3*a-3*b+after)*t*t*t)/2)
    return out


def quay_wall(ctx, points, heights, cap_height=.99):
    """Stone floodwall, tidal staining and a bevelled cap. Open at the bridge and deck joints."""
    p = np.asarray(points)
    directions = np.diff(p, axis=0)
    lengths = np.linalg.norm(directions, axis=1)
    if np.min(lengths) < .001:
        raise ValueError("Coincident quay cross-sections")
    directions /= lengths[:, None]
    normals = np.column_stack((-directions[:, 1], directions[:, 0]))
    closed = np.array_equal(p[0], p[-1])
    offsets = [normals[0]]
    for first, second in zip(normals, normals[1:]):
        offsets.append((first+second)/(1+np.dot(first,second)))
    offsets.append(normals[-1])
    if closed:
        offsets[0] = offsets[-1] = (normals[-1]+normals[0])/(1+np.dot(normals[-1],normals[0]))

    profile = [(.0,-.02), (.0,cap_height-.12), (.025,cap_height-.055),
               (.070,cap_height), (.425,cap_height), (.478,cap_height-.043),
               (.485,cap_height-.078), (.435,cap_height-.13), (.435,-.02)]
    for i, length in enumerate(lengths):
        a, b = p[i], p[i+1]
        ha, hb = heights[i:i+2]
        # Photographs of Suzhou Creek show a solid stone parapet over the vertical quay.
        facing(ctx, ctx.wet, a, b, -2.1, -2.1, -.27, -.27)
        facing(ctx, ctx.flood, a, b, -.27, -.27, ha-.015, hb-.015)
        count = max(1, round(float(length)/1.32))
        fractions = [0.]
        for j in range(1, count):
            fractions.extend(((j/count)-.012/length, j/count))
        fractions.append(1.)
        for j, (t, u) in enumerate(zip(fractions, fractions[1:])):
            qa, qb = a+(b-a)*t, a+(b-a)*u
            oa = offsets[i]+(offsets[i+1]-offsets[i])*t
            ob = offsets[i]+(offsets[i+1]-offsets[i])*u
            y0, y1 = ha+(hb-ha)*t, ha+(hb-ha)*u
            for k, ((x0, dy0), (x1, dy1)) in enumerate(zip(profile, profile[1:])):
                corners = [vertex(qa+oa*x0,y0+dy0), vertex(qa+oa*x1,y0+dy1),
                           vertex(qb+ob*x1,y1+dy1), vertex(qb+ob*x0,y1+dy0)]
                material = ctx.quay_plinth if j%2 and k in (0,1,2,3,4,5) else ctx.granite
                ctx.mesh.quad(material, *corners, uv=[(t*length/3,0),(t*length/3,.34),
                                                       (u*length/3,.34),(u*length/3,0)])


def memorial_court(ctx, rim, inner_walk, level):
    # The circular ramp passes around the existing tower plinth. Both arms meet
    # the plaza on the west. The outer ring continues across the two flat bridges.
    centre = np.mean(open_ring(inner_walk),axis=0)
    entry = np.asarray((-876.4,-2025.4)) - centre
    entry_angle = math.atan2(entry[1],entry[0])
    rose = ctx.mat("黄浦公园·下沉庭院暖灰石壁", "#a68c78", "barrier", texture=ctx.dressed, rough=.84)
    for a, b in zip(close_ring(rim), close_ring(rim)[1:]):
        def section(p):
            direction = p-centre
            theta = math.atan2(direction[1],direction[0])-entry_angle
            angle = abs(math.atan2(math.sin(theta),math.cos(theta)))
            # Upper and lower survey paths are at separate levels. Fit the
            # longitudinal gradient between the upper entries and lower court.
            fraction = float(np.clip((angle-.42)/2.04,0,1))
            lower = level-3.15*fraction
            radius = np.linalg.norm(direction)
            inner = centre+direction*(10.35/radius)
            wall = centre+direction*(14.4/radius)
            return inner, wall, lower
        inner_a, wall_a, ya = section(a)
        inner_b, wall_b, yb = section(b)
        triangle(ctx, ctx.apron, vertex(centre,level),vertex(inner_a,level),vertex(inner_b,level))
        facing(ctx, ctx.quay_facing, inner_a, inner_b, ya, yb, level, level)
        quad(ctx, ctx.apron, vertex(inner_a,ya),vertex(wall_a,ya),vertex(wall_b,yb),vertex(inner_b,yb))
        facing(ctx, rose, wall_a, wall_b, ya, yb, level, level)
        quad(ctx, ctx.tile, vertex(wall_a,level),vertex(a,level),vertex(b,level),vertex(wall_b,level))


def park_facility(ctx, footprint, triangle_roof):
    # OSM records only the dark 14 x 7.4 m rectangle. Both orthophotos also
    # resolve a separate blue-grey triangular roof and a pale diagonal curb.
    # Heights are local fits to the adjoining garden and raised public footway.
    slab = .51
    roof = ctx.mat("园侧低屋面 · 炭灰防水层","#535751","paving",texture=ctx.dressed,rough=.91)
    edge = ctx.mat("园侧屋面 · 金属压边","#838981","barrier",metal=.22,rough=.57)
    frame = ctx.mat("采光顶 · 灰铝压盖与胶条","#859697","barrier",metal=.24,rough=.42)
    glass = [ctx.mat("采光顶 · 青灰夹层面板"+str(i+1),tone,"barrier",metal=.20,rough=.24)
             for i,tone in enumerate(("#496969","#526e6f","#415e61"))]

    r = np.asarray(open_ring(footprint))
    centre = np.mean(r,axis=0)
    # Cut the membrane inside the coping, so the flat deck and coping surfaces
    # share their outline instead of layering two almost-coplanar quads.
    inner_ring = [centre+(p-centre)*.969 for p in r]
    def roof_y(p):
        return 3.02+.10*np.dot(p-r[0],r[2]-r[1])/np.dot(r[2]-r[1],r[2]-r[1])
    for i,a in enumerate(r):
        j=(i+1)%len(r)
        b,ia,ib=r[j],inner_ring[i],inner_ring[j]
        ya,yb=roof_y(a),roof_y(b)
        facing(ctx,ctx.quay_plinth,a,b,slab,slab,slab+.19,slab+.19)
        facing(ctx,ctx.quay_facing,a,b,slab+.19,slab+.19,ya-.13,yb-.13)
        facing(ctx,edge,a,b,ya-.13,yb-.13,ya+.08,yb+.08)
        quad(ctx,edge,vertex(a,ya+.08),vertex(ia,roof_y(ia)+.08),
             vertex(ib,roof_y(ib)+.08),vertex(b,yb+.08))
        facing(ctx,edge,ia,ib,roof_y(ia),roof_y(ib),roof_y(ia)+.08,roof_y(ib)+.08)
    quad(ctx,roof,*(vertex(p,roof_y(p)) for p in inner_ring))

    a,b,c=triangle_roof
    def point(s,t):
        return b+(a-b)*s+(c-b)*t
    def glazing_y(s,t):
        return 3.72+.54*(s+t)
    def top(st):
        return vertex(point(*st),glazing_y(*st))
    exterior = [(0.,0.),(1.,0.),(0.,1.)]
    for sa,sb in zip(close_ring(exterior),close_ring(exterior)[1:]):
        p,q=point(*sa),point(*sb)
        ya,yb=glazing_y(*sa),glazing_y(*sb)
        facing(ctx,ctx.quay_facing,p,q,slab,slab,ya-.15,yb-.15)
        facing(ctx,edge,p,q,ya-.15,yb-.15,ya,yb)
    inside = [(.011,.009),(.812,.009),(.011,.815)]
    for i,p in enumerate(exterior):
        j=(i+1)%3
        # The pale surface on the diagonal is wider than the two side curbs.
        quad(ctx,ctx.quay_facing,top(p),top(exterior[j]),top(inside[j]),top(inside[i]))

    # Emit the glazing and frame as one tessellated plane. The rectangle grid
    # is clipped against the diagonal without trimming away the narrow panes.
    def cuts(count, fraction):
        values=[0.]
        for i in range(1,count):
            values.extend([i/count-fraction/2,i/count+fraction/2])
        return values+[1.]
    xs,ts=cuts(6,.006),cuts(8,.0047)
    def clip_diagonal(corners):
        clipped=[]
        prev=corners[-1]
        for p in corners:
            d,v=1-sum(prev),1-sum(p)
            if (d>=0)!=(v>=0):
                f=d/(d-v)
                clipped.append((prev[0]+(p[0]-prev[0])*f,prev[1]+(p[1]-prev[1])*f))
            if v>=0:clipped.append(p)
            prev=p
        return clipped
    def panel_vertex(st):
        u,v=st
        return top((inside[0][0]+u*(inside[1][0]-inside[0][0]),
                    inside[0][1]+v*(inside[2][1]-inside[0][1])))
    for i,(s0,s1) in enumerate(zip(xs,xs[1:])):
        for j,(t0,t1) in enumerate(zip(ts,ts[1:])):
            cell=clip_diagonal([(s0,t0),(s1,t0),(s1,t1),(s0,t1)])
            material=frame if i%2 or j%2 else glass[(i//2+j//4)%len(glass)]
            for k in range(1,len(cell)-1):
                triangle(ctx,material,*(panel_vertex(p) for p in (cell[0],cell[k],cell[k+1])))
    return [[slab,round(max(roof_y(p) for p in r)+.08,2),r.tolist(),[]],
            [slab,glazing_y(1,0),triangle_roof.tolist(),[]]]


def build_bridge_approach(ctx):
    data = json.loads(SURVEY.read_text())
    features = {key: np.asarray(f["points"], dtype=float) for key, f in data["features"].items()}
    bridge = json.loads(BRIDGE.read_text())
    north, south = np.asarray(bridge["axis"])
    southward = (south-north)/np.linalg.norm(south-north)
    east = np.asarray((southward[1],-southward[0]))
    inner = bridge["roadWidth"]/2
    outer = inner+bridge["sidewalkWidth"]
    bridge_y = bridge["deckY"]

    def bridge_point(s, u):
        return south+southward*s+east*u

    base, top = features["flight"]
    flight_length = float(np.linalg.norm(top-base))
    tangent = (top-base)/flight_length
    landward = np.asarray((-tangent[1],tangent[0]))

    def at(station, offset):
        return base+tangent*station+landward*offset

    def station(point):
        return float(np.dot(point-base,tangent))

    def offset(point):
        return float(np.dot(point-base,landward))

    crest = ctx.h(0)
    rise = .74
    landing_y = bridge_y+rise
    coast = features["parkCoast"]
    grass = features["garden"]
    quay = features["quay"]
    water_outline = [*quay[:6], *curved_quay(quay[6:26]), *quay[26:]]
    seam_outer = np.asarray(ctx.at(0,0,crest))[[0,2]]
    seam_inner = np.asarray(ctx.at(0,ctx.width(0),crest))[[0,2]]
    water_outline[-1] = seam_outer

    # XY positions of these short jogs are part of the mapped park perimeter.
    water_step = min(coast, key=lambda p: np.linalg.norm(p-at(5.95,-3.54)))
    projection = min(coast, key=lambda p: np.linalg.norm(p-at(4.79,-9.48)))
    river_join = min(coast, key=lambda p: np.linalg.norm(p-at(61.76,-9.02)))
    join = station(river_join)
    near_river = offset(water_step)
    inner_bank = 3.90
    ramp_edge = -1.42
    stair_offsets = np.asarray((2.85, 3.29, 3.73, 4.17, 4.61))

    outer_turn = bridge_point(1.78,outer+.52)
    river0 = at(0,near_river)
    joint_end = .065
    low_apron = [bridge_point(joint_end,inner), bridge_point(joint_end,outer), outer_turn,
                 river0, at(0,ramp_edge), at(0,inner_bank),
                 at(-.7,6.4), np.asarray((-981.40,-2077.98)),
                 np.asarray((-986.48,-2077.38)), bridge_point(5.0,inner)]
    polygon(ctx,ctx.apron,low_apron,bridge_y)
    # The two assets use different millimetre-quantised local origins. A shallow
    # movement joint underlaps both cut edges, as the seal does at a bridge abutment.
    quad(ctx,ctx.step,vertex(bridge_point(-.04,inner),bridge_y-.004),
         vertex(bridge_point(-.04,outer),bridge_y-.004),
         vertex(bridge_point(joint_end+.035,outer),bridge_y-.004),
         vertex(bridge_point(joint_end+.035,inner),bridge_y-.004))

    def panel(mat, a, b, left, right, ya, yb):
        quad(ctx,mat,vertex(at(a,left),ya),vertex(at(a,right),ya),
             vertex(at(b,right),yb),vertex(at(b,left),yb))

    def ramp_y(a):
        return bridge_y+rise*a/flight_length

    panel(ctx.apron,0,flight_length,near_river,ramp_edge,bridge_y,landing_y)
    levels = [0, *stair_offsets, flight_length]
    for i, (a,b) in enumerate(zip(levels,levels[1:])):
        y = bridge_y+rise*i/len(stair_offsets)
        panel(ctx.step_top,a,b,ramp_edge,inner_bank,y,y)
        if i:
            near, far = at(a,ramp_edge), at(a,inner_bank)
            facing(ctx, ctx.step_face, near, far, y-rise/len(stair_offsets),
                   y-rise/len(stair_offsets),y,y)
        # The dividing cheek closes the gap between the slope and true treads.
        p, q = at(a,ramp_edge), at(b,ramp_edge)
        facing(ctx,ctx.step_face,p,q,ramp_y(a),ramp_y(b),y,y)
        p, q = at(a,inner_bank), at(b,inner_bank)
        facing(ctx,ctx.quay_facing,p,q,.50,.50,y,y)

    # Accessible-side handrail returns stop short of the two transverse paths.
    # The posts use the stone mesh writer, since its round-rail helper uses a
    # horizontal reference vector unavailable on a perfectly vertical centreline.
    rail = [vertex(at(a,ramp_edge),ramp_y(a)+.88) for a in (.45,flight_length-.50)]
    ctx.round_rail(ctx.steel,rail,.031,8)
    for a in np.linspace(.63,flight_length-.72,4):
        p, y = at(a,ramp_edge), ramp_y(a)
        tube = [p + .023*np.asarray((math.cos(t),math.sin(t))) for t in np.arange(8)*math.tau/8]
        ctx.mesh.walls(ctx.steel,tube,y-.02,y+.88)

    def river(s):
        f = (s-station(projection))/(join-station(projection))
        return offset(projection)+f*(offset(river_join)-offset(projection))

    def land(s):
        return float(np.interp(s,(flight_length,station(grass[8]),station(grass[7])),
                               (inner_bank,offset(grass[8]),offset(grass[7]))))

    def upper(s):
        f = np.clip((s-flight_length)/(join-flight_length),0,1)
        return float(landing_y+f*(crest-landing_y))

    projection_end = at(flight_length,river(flight_length))
    # Water edge projects before the top of the ramp; the projecting deck's
    # southern face closes against the sloping surface and never covers it.
    polygon(ctx,ctx.tile,[water_step,projection,projection_end,at(flight_length,near_river)],landing_y)
    facing(ctx,ctx.quay_facing,water_step,at(flight_length,near_river),
           ramp_y(station(water_step)),landing_y,landing_y,landing_y)

    # Fit the flush grey cross-courses within the strip. There is exactly one
    # paving face at every height, including the bands and both approach joints.
    bands = np.arange(15.7,join-1,6.3)
    cuts = sorted({flight_length,station(grass[8]),join,*(s+d for s in bands for d in (-.19,.19))})
    cuts_at_top = [river(flight_length),near_river,ramp_edge,inner_bank]
    def across(s,u):
        scale = (u-cuts_at_top[0])/(inner_bank-cuts_at_top[0])
        return at(s,river(s)+scale*(land(s)-river(s)))

    for a, b in zip(cuts,cuts[1:]):
        mid = (a+b)*.5
        mat = ctx.courses if np.min(np.abs(bands-mid))<.2 else ctx.tile
        # Keep the four separate vertices where this band meets the ramp, the
        # treads and the projecting quay. Millimetre export then preserves all
        # three common edges even when the width of the strip changes.
        for l,r in zip(cuts_at_top,cuts_at_top[1:]):
            quad(ctx,mat,vertex(across(a,l),upper(a)),vertex(across(a,r),upper(a)),
                 vertex(across(b,r),upper(b)),vertex(across(b,l),upper(b)))
        facing(ctx,ctx.quay_facing,at(a,land(a)),at(b,land(b)),.51,.51,upper(a),upper(b))

    southern_grass = np.asarray((-891.94,-1983.17))
    glazing = features["parkGlazing"]
    facility_walls = park_facility(ctx,features["parkFacility"],glazing)
    plaza_inside = [seam_inner, southern_grass, np.asarray((-897.29,-1993.11)),
                    grass[3], grass[4], glazing[2], glazing[1], at(join,land(join))]
    court = list(open_ring(features["roundIsland"]))
    north_window = list(open_ring(features["northOpening"]))
    south_window = list(open_ring(features["southOpening"]))
    # Use the chord on the public entrance side of the island's circular ramp.
    # The otherwise concave cut in the historic outline is a wall on the ramp.
    court = court[:21]+court[26:]
    outer_ring = [river_join, *water_outline, *plaza_inside]
    polygon(ctx,ctx.apron,outer_ring,crest,[court,north_window,south_window])
    memorial_court(ctx,court,features["lowerRingPath"],crest)

    quay_points = [outer_turn, river0, water_step, projection, projection_end, river_join, *water_outline]
    quay_heights = [bridge_y,bridge_y,ramp_y(station(water_step)),landing_y,landing_y]+[crest]*(len(quay_points)-5)
    quay_wall(ctx,quay_points,quay_heights)
    for hole in (north_window,south_window):
        # Order edges with the parapets on the land side of each water opening.
        area = sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(close_ring(hole),close_ring(hole)[1:]))
        edge = close_ring(hole if area < 0 else hole[::-1])
        quay_wall(ctx,edge,[crest]*len(edge),.93)
    for a,b in zip(plaza_inside,plaza_inside[1:]):
        if np.array_equal(a,glazing[2]):
            continue  # The roof fascia already closes this shared boundary.
        facing(ctx,ctx.quay_facing,a,b,.50,.50,crest,crest)

    def route_vertex(p):
        return vertex(p,upper(station(p)))

    mid = (inner+outer)/2
    bridge_start = bridge_point(-1.2,mid)
    bridge_seam = bridge_point(0,mid)
    bridge_entry = [vertex(bridge_start,bridge_y+.16*1.2/2.28),vertex(bridge_seam,bridge_y),
                    vertex(bridge_point(3.68,mid),bridge_y),
                    vertex(features["bridgeLandingPath"][2],bridge_y)]
    centre_way = features["pavedWalk"]
    continuation = [route_vertex(centre_way[1]), route_vertex(at(join,-5.09)),
                    *[vertex(p,crest) for p in centre_way[2:]], vertex((seam_outer+seam_inner)/2,crest),
                    ctx.at(2,ctx.width(2)/2,ctx.h(2))]
    ramp_mid = (near_river+ramp_edge)/2
    ctx.paths["外白渡桥南堍经黄浦公园至外滩江堤"] = [
        *bridge_entry, vertex(at(0,ramp_mid),bridge_y), vertex(at(flight_length,ramp_mid),landing_y), *continuation]
    steps = [vertex(base,bridge_y)]
    for i,a in enumerate(stair_offsets):
        steps.extend((vertex(at(a-.025,0),bridge_y+rise*i/len(stair_offsets)),
                      vertex(at(a+.025,0),bridge_y+rise*(i+1)/len(stair_offsets))))
    ctx.paths["黄浦公园桥头石阶"] = [*steps,vertex(top,landing_y),route_vertex(centre_way[1])]
    ctx.site["bridgeApproach"] = {
        "osmFootways": [431722284,906417851,177931046,906417852,178411801,177931018],
        "osmWaterOpenings": [178411803,178411798],
        "facilityWay": 178564468, "facilityWalls": facility_walls,
        "bridgeFootwayWidth": bridge["sidewalkWidth"], "bridgeTimberSeam": list(vertex(bridge_seam,bridge_y)),
        "steps": len(stair_offsets), "rampRunMetres": round(flight_length,3),
        "rampRiseMetres": rise, "rampClearWidthMetres": round(ramp_edge-near_river-.05,3),
        "bundSeam": list(vertex((seam_outer+seam_inner)/2,crest)),
        "survey": "tools/surveys/bund-bridge-walk.json", "confidence": data["confidence"],
    }
    known = {row["url"] for row in ctx.site["sources"]}
    ctx.site["sources"].extend(r for r in data["sources"] if r["url"] not in known)
