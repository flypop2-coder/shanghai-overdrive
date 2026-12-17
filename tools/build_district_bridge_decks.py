"""Fit the remaining mapped district bridge decks to their physical OSM connections.

Usage: python tools/build_district_bridge_decks.py --pbf shanghai-261128.osm.pbf
Dependencies: pyosmium, Shapely 2, NumPy, and the project's normal Node installation.
Output elevations are estimates in the game's local datum. A layer is an ordering,
never a measured height. No source tiles, access permissions or race routes are edited.
"""
import argparse
from bisect import bisect_left, bisect_right
from collections import Counter, defaultdict
from dataclasses import dataclass
import gzip
import hashlib
from itertools import accumulate, pairwise
import json
import math
from pathlib import Path
from statistics import median
import subprocess

import numpy as np
import osmium
from shapely import LineString, Point, Polygon, STRtree, get_parts, union_all
from shapely.ops import substring

from build_city_network import project
from build_deck_grades import GRADE, limit_grade, simplify
from build_elevated_sections import quant_axis
from build_local_street_network import read_tiles
from survey_width_ranges import street_intervals, width_at

ROOT = Path(__file__).resolve().parents[1]
SURVEYS = ROOT / "tools/surveys"
ASSETS = ROOT / "dist/assets"
GROUND = .08
SLAB = 1.15  # src/route-scene.js, asphalt to bottom edge of the rendered deck
STATION_STEP = 5.0
MOTOR = {"motorway", "trunk", "primary", "secondary", "tertiary", "unclassified",
         "residential", "living_street", "service", "road", "raceway"}
RAIL = {"rail", "light_rail", "subway", "narrow_gauge"}
WATER = {"river", "canal", "stream", "drain", "ditch"}
INACTIVE = {"abandoned", "disused", "construction", "proposed", "demolished", "razed", "removed"}
FALSE = {None, "", "no", "0"}
STANDARD = "https://www.shanghai.gov.cn/gwk/search/content/84848e9fbfc94652bb5d5d6a276cc287"
ORTHOPHOTO = "https://map4.shanghai-map.net/arcgis/rest/services/shyx2026/MapServer"
YANCHAO = 226902646
G1503 = {330864061,330864007}
# (positive-layer continuation, shared OSM node, maximum metres on the approach).
# The three corridors have uninterrupted pavement between the old bridge tag
# and the next real ground junction. The rest of each way stays at level zero.
APPROACHES = {
    71236807: (71234105,847928678,135.),
    257148620: (257148640,2627498622,140.),
    411264082: (1210496302,4127893855,110.),
}
APPROACH_SURVEY = json.loads((SURVEYS / "district-bridge-approaches.json").read_bytes())
NEW_SPANS = {int(way):entry for way,entry in APPROACH_SURVEY["bridges"].items()}
APPROACH_WALKS = {int(way):entry for way,entry in APPROACH_SURVEY.get("walks",{}).items()}
for bridge,entry in NEW_SPANS.items():
    APPROACHES.update({way:(bridge,node,float(length)) for way,node,length in entry["approaches"]})


def read(path):
    return json.loads(path.read_bytes())


def inactive(t):
    for key in ("highway", "railway", "bridge"):
        if t.get(key) in INACTIVE:
            return t[key]
    return next((k for k in sorted(INACTIVE) if t.get(k) not in FALSE), None)


def kind_of(t):
    if t.get("highway", "").removesuffix("_link") in MOTOR and t.get("area") != "yes":
        return "road"
    if t.get("railway") in RAIL:
        return "rail"
    if t.get("waterway") in WATER:
        return "water"
    return None


def tagged_layer(t):
    try:
        return int(t.get("layer", "0")) or int(t.get("bridge") not in FALSE)
    except ValueError:
        return int(t.get("bridge") not in FALSE)


def coordinates(w):
    if len(w.nodes) < 2 or any(not n.location.valid() for n in w.nodes):
        return [], []
    refs = []
    xy = []
    for n in w.nodes:
        p = project(n.lon, n.lat)
        if xy and xy[-1] == p:
            # Preserve the actual abutment node even for a duplicate end vertex.
            if n.ref == w.nodes[-1].ref:
                refs[-1] = n.ref
            continue
        refs.append(n.ref)
        xy.append(p)
    return refs, xy


def decoded_axis(deltas):
    return LineString([(x / 5, z / 5) for x, z in zip(accumulate(deltas[::2]), accumulate(deltas[1::2]))])


def height_at(profile, station):
    if isinstance(profile, int):
        return profile / 100
    return float(np.interp(10 * station, profile[::2], profile[1::2])) / 100


def pavement_width(t, fallback):
    try:
        return min(65., max(2., float(t.get("width", "").split()[0])))
    except (IndexError, ValueError):
        return fallback


class GroundDatum:
    """Match the game's interpolated port surface, including the inverse for course controls."""
    def __init__(self):
        self.cells = defaultdict(list)
        for x, z, cm in read(SURVEYS / "ground-port-heights.json"):
            x, z = x / 10, z / 10
            for a in range(math.floor((x-22)/64), math.floor((x+22)/64) + 1):
                for b in range(math.floor((z-22)/64), math.floor((z+22)/64) + 1):
                    self.cells[a,b].append((x,z,cm/100-GROUND))

    def rise(self, p):
        x, z = p
        total, weight = 0., 1.
        for a,b,offset in self.cells.get((math.floor(x/64), math.floor(z/64)), ()):
            u = ((a-x)**2 + (b-z)**2)/484
            if u < 1e-10:
                return offset
            if u < 1:
                w = (1-u)**3/u
                total += offset*w
                weight += w
        return total/weight

    def from_world(self, p, y):
        rise = self.rise(p)
        if not rise or y >= 1.08 or y < -.2:
            return y
        # The shallow correction is only applied by the renderer within one
        # metre of street grade. Prefer the ground-side solution at a port.
        def error(base):
            t = max(0., min(1., 1-(base-GROUND)))
            return base + rise*t*t*(3-2*t) - y
        lo, hi = -.2, 1.08
        for _ in range(32):
            m = (lo+hi)/2
            if error(m) < 0:
                lo = m
            else:
                hi = m
        return (lo+hi)/2

    def to_world(self, p, y):
        if y >= 1.08 or y < -.2:
            return y
        t = max(0., min(1., 1-(y-GROUND)))
        return y+self.rise(p)*t*t*(3-2*t)


class RaceControls:
    def __init__(self, assets):
        # Runtime applies vertical corrections at each of the old connector gates.
        # Sample the actual tyres, including the routes without elevatedWayRuns.
        js = """
        import {loadNetwork} from './tools/audit_local_street_network.mjs';
        const {main}=loadNetwork(process.argv[1]);
        const result={};
        for (const [id,r] of main.roads)
          result[id]={step:r.step,y:r.samples.map(p=>Math.round(p.y*1000)/1000)};
        process.stdout.write(JSON.stringify(result));
        """
        samples = json.loads(subprocess.check_output(
            ["node", "--input-type=module", "-e", js, str(assets)], cwd=ROOT))
        catalog = read(assets / "routes/catalog.json")
        courses = []
        for item in catalog:
            key = item["id"]
            path = assets if key == "bund-lujiazui" else assets / "routes" / key
            courses.append(dict(read(path/"track.json"), id=key))
        courses.extend(read(assets / "city-world/network.json")["links"])
        self.routes = defaultdict(list)
        for c in courses:
            axis, sample = LineString(c["points"]), samples[c["id"]]
            for field, tolerance in (("sourceWayIds", 2.2), ("osmWays", 2.2), ("opposingWayIds", 18)):
                for w in set(c.get(field, ())):
                    self.routes[w].append((axis, sample, tolerance))

    def at(self, way, point):
        if way not in self.routes:
            return None
        p = Point(point)
        best, value = math.inf, None
        for axis, sample, tol in self.routes[way]:
            d = axis.distance(p)
            if d > tol or d >= best:
                continue
            u = (axis.project(p)+90) / sample["step"]
            i = min(len(sample["y"])-2, max(0, int(u)))
            t = min(1., max(0., u-i))
            best, value = d, (1-t)*sample["y"][i]+t*sample["y"][i+1]
        return value


@dataclass
class Road:
    id: int
    tags: dict
    refs: list
    xy: list
    line: LineString
    layer: int
    width: float
    kind: str = "road"


@dataclass
class Deck:
    road: Road
    encoded: list
    axis: LineString
    stations: list
    # OG-node chainages are converted to the canonical, 20cm quantised axis.


@dataclass
class Crossing:
    upper: Road
    lower: Road
    upper_range: tuple
    lower_range: tuple
    required: float


def road_clearance(road):
    if road.kind == "rail":
        if road.tags.get("highspeed") == "yes":
            return 7.7
        return 6.0 if road.tags.get("electrified") == "no" else 6.55
    hw = road.tags.get("highway", "").removesuffix("_link")
    return 5.0 if hw in ("motorway", "trunk") else 4.5


def encoded_stations(xy, length):
    sums = list(accumulate((math.dist(a,b) for a,b in pairwise(xy)),initial=0.))
    return [s*length/sums[-1] for s in sums]


def crossing_points(geometry):
    if geometry.geom_type == "Point":
        yield geometry
    elif geometry.geom_type in ("MultiPoint","GeometryCollection"):
        for part in geometry.geoms:
            yield from crossing_points(part)


def same_junction(a,b,p,common):
    if not common:
        return False
    for node in common:
        joint=Point(a.xy[a.refs.index(node)])
        if p.distance(joint)<.3:
            return True
        # Two diverging OSM directions can cross again inside the same
        # physical merge throat. They must share that *real* node, remain
        # within one short junction, and have aligned tangents to qualify.
        reach=min(16,(a.width+b.width)/2)
        if p.distance(joint)>reach:
            continue
        vectors=[]
        for r in (a,b):
            s=r.line.project(p)
            if abs(s-r.line.project(joint))>reach:
                break
            left=r.line.interpolate(max(0,s-3))
            right=r.line.interpolate(min(r.line.length,s+3))
            length=left.distance(right)
            if length<.02:
                break
            vectors.append(((right.x-left.x)/length,(right.y-left.y)/length))
        if len(vectors)==2 and abs(sum(x*y for x,y in zip(*vectors)))>.91:
            return True
    return False


def road_extent(road, p, polygon, length):
    scale = length/road.line.length
    s = road.line.project(p)*scale
    stations = [s]
    for x, z in polygon.exterior.coords:
        stations.append(road.line.project(Point(x,z))*scale)
    return min(stations), s, max(stations)


def candidates(assets, known):
    sections = read(SURVEYS / "district-road-sections.json")
    widths = {int(k):sections["profiles"][v][0]/10 for k,v in sections["ways"].items()}
    parts = defaultdict(list)
    levels = {}
    for tile in sorted((assets / "city-world/tiles").glob("*_*.json")):
        for rank, width, xy, layer, style, w in read(tile)["r"]:
            if (layer>0 or (layer==0 and w in APPROACHES)) and not style and w in widths and w not in known:
                parts[w].extend(xy)
                levels[w] = max(layer, levels.get(w,0))
    if not parts:
        raise ValueError("No district tiles at the requested assets path")
    return widths, parts, levels, {int(k):v for k,v in sections.get("widthRanges",{}).items()}


def get_decks(pbf, widths, parts, levels):
    decks, omitted = {}, defaultdict(list)

    class Survey(osmium.SimpleHandler):
        def way(self,w):
            if w.id not in parts:
                return
            t = dict(w.tags)
            reason = inactive(t)
            if reason or kind_of(t) != "road":
                omitted[reason or "notMotorRoad"].append(w.id)
                return
            refs, xy = coordinates(w)
            if len(xy) < 2:
                omitted["invalidGeometry"].append(w.id)
                return
            line = LineString(xy)
            # Match the extract to the unmodified OSM geometry in the shipped
            # tiles; tile simplification is 0.65m and its rounding is 0.1m.
            if max(line.distance(Point(p)) for p in parts[w.id]) > 1.4:
                omitted["sourceGeometryMismatch"].append(w.id)
                return
            enc, axis = quant_axis(line)
            road = Road(w.id,t,refs,xy,line,levels[w.id],widths[w.id])
            decks[w.id] = Deck(road,enc,axis,encoded_stations(xy,axis.length))

    Survey().apply_file(str(pbf),locations=True,idx="flex_mem")
    missing = set(parts)-set(decks)-{w for group in omitted.values() for w in group}
    if missing:
        omitted["missingFromExtract"] = sorted(missing)
    return decks, omitted


def approach_station(deck, station):
    _, node, _ = APPROACHES[deck.road.id]
    return station if deck.road.refs[0]==node else deck.axis.length-station


def check_approaches(pbf,assets,decks):
    """Verify the full grade footprint against roads, water, buildings and
    pedestrian routes, including the separately registered adjoining sidewalk."""
    _, water, buildings = read_tiles(assets)
    surfaces = [STRtree(water), STRtree(buildings)]
    walks = json.loads(gzip.decompress((assets/"city-world/district-footways.json.gz").read_bytes()))["tiles"]
    segments = []
    matched_walks = set()
    for way,(bridge,mouth,length) in APPROACHES.items():
        d,b = decks[way],decks[bridge]
        def direction(r):
            sign={"yes":1,"1":1,"true":1,"-1":-1,"reverse":-1}.get(r.tags.get("oneway"),0)
            return sign if r.refs[0]==mouth else -sign
        names={b.road.tags.get("name"),*NEW_SPANS.get(bridge,{}).get("approachNames",[])}
        if not (d.road.layer==0 and d.road.tags.get("name") in names
                and direction(d.road)==-direction(b.road)
                and mouth in (d.road.refs[0],d.road.refs[-1]) and mouth in (b.road.refs[0],b.road.refs[-1])):
            raise ValueError(f"Unconfirmed bridge approach {way}")
        points=d.road.xy if d.road.refs[0]==mouth else list(reversed(d.road.xy))
        other=b.road.xy if b.road.refs[-1]==mouth else list(reversed(b.road.xy))
        line, up = LineString(points),LineString(other)
        a,p,c = up.interpolate(up.length-7),Point(points[0]),line.interpolate(7)
        cosine=((p.x-a.x)*(c.x-p.x)+(p.y-a.y)*(c.y-p.y))/(a.distance(p)*p.distance(c))
        if cosine<math.cos(math.radians(22)) or line.length<=length+8:
            raise ValueError(f"Short or misaligned approach {way}")
        segment=substring(line,0,length)
        segments.append(segment)
        pavement=segment.buffer(d.road.width/2,cap_style="flat")
        if any(len(index.query(pavement,predicate="intersects")) for index in surfaces):
            raise ValueError(f"Approach pavement intersects water/building {way}")
        roadside=segment.buffer(d.road.width/2+6,cap_style="flat")
        for tx in range(math.floor(roadside.bounds[0]/1024),math.floor(roadside.bounds[2]/1024)+1):
            for tz in range(math.floor(roadside.bounds[1]/1024),math.floor(roadside.bounds[3]/1024)+1):
                key=f"{tx}_{tz}"
                for polygon in walks.get(key,[[]])[0]:
                    rings=[[(tx*1024+s[i]/20,tz*1024+s[i+1]/20) for i in range(0,len(s),3)] for s in polygon]
                    if not Polygon(rings[0],rings[1:]).intersects(roadside):
                        continue
                    registered=APPROACH_WALKS.get(way)
                    corners=set(zip(polygon[0][::3],polygon[0][1::3]))
                    if (not registered or key!=registered["tile"] or len(polygon)!=1 or len(polygon[0])!=12
                            or corners!={tuple(q) for q in registered["corners"]}):
                        raise ValueError(f"Existing sidewalk would need grading {way}")
                    # Both its paving and every exposed curb face are lifted by
                    # the same strip tessellation. Refuse an old registration if
                    # the municipal tile has since split or altered its boundary.
                    if not any(len(e)==15 and e[:2]==e[-3:-1] and set(zip(e[::3],e[1::3]))==corners
                              for e in walks[key][1]):
                        raise ValueError(f"Changed sidewalk boundary {way}")
                    matched_walks.add(way)
                path=assets/f"city-world/tiles/{key}.json"
                if path.exists():
                    for _,width,pts,level,style,_ in read(path)["r"]:
                        if level==0 and style in (1,2,4) and LineString(pts).distance(roadside)<width/2:
                            raise ValueError(f"Mapped roadside path would need grading {way}")

    if matched_walks!=set(APPROACH_WALKS):
        raise ValueError(f"Missing registered bridge approach walks: {set(APPROACH_WALKS)-matched_walks}")
    index = STRtree(segments)
    class Intersections(osmium.SimpleHandler):
        def node(self,n):
            if n.tags.get("highway") in ("traffic_signals","crossing","stop") or n.tags.get("barrier") not in FALSE:
                p=Point(project(n.location.lon,n.location.lat))
                if len(index.query(p,predicate="dwithin",distance=.3)):
                    raise ValueError(f"Unexpected crossing/control on an approach at node {n.id}")

        def way(self,w):
            t=w.tags
            if not (t.get("highway") or t.get("railway")) or inactive(t):
                return
            if t.get("tunnel") not in FALSE and tagged_layer(t)<0:
                # A subway tunnel below an uninterrupted carriageway neither
                # intersects its driving surface nor forms a surface junction.
                return
            _, pts=coordinates(w)
            if len(pts)<2:
                return
            line=LineString(pts)
            for i in index.query(line,predicate="intersects"):
                wid=list(APPROACHES)[i]
                if w.id not in (wid,APPROACHES[wid][0]):
                    raise ValueError(f"Road/path/rail {w.id} crosses approach {wid}")
    Intersections().apply_file(str(pbf),locations=True,idx="flex_mem")


def collect_context(pbf, decks, widths, ranges, registered, surface, races, datum):
    """Collect real shared node IDs separately from unconnected XY crossings."""
    ordered = [d.road for _,d in sorted(decks.items())]
    target = STRtree([r.line for r in ordered])
    target_refs = {n for r in ordered for n in r.refs}
    endpoints = defaultdict(list)
    ground, registered_y, race_y = defaultdict(set), defaultdict(list), defaultdict(list)
    crossings, ambiguity, wet = [], set(), set()
    caps = {}
    checked = set()

    def road_buffer(r,minimum=0.):
        key=r.id,minimum
        if key not in caps:
            spec=ranges.get(r.id)
            if spec:
                # Bound a taper by its larger end width during the crossing
                # test. Neither the cross section nor the driving mesh is edited.
                parts=[]
                for line,_ in street_intervals(r.line,spec):
                    width=max(minimum,width_at(spec,line.coords[0]),width_at(spec,line.coords[-1]))
                    parts.append(line.buffer(width/2,cap_style="flat",quad_segs=3))
                caps[key]=union_all(parts)
            else:
                caps[key]=r.line.buffer(max(minimum,r.width)/2,cap_style="flat",quad_segs=3)
        return caps[key]

    class Context(osmium.SimpleHandler):
        def way(self,w):
            tags = w.tags
            kind = kind_of(tags)
            if not kind or tags.get("tunnel") not in FALSE or tags.get("location") in ("underground","underwater"):
                return
            if inactive(tags):
                return
            refs, xy = coordinates(w)
            if len(xy) < 2:
                return
            layer = tagged_layer(tags)
            if layer < 0:
                return
            wid = w.id
            if wid in decks:
                road = decks[wid].road
            else:
                fallback = 3.6 if kind == "rail" else 5.5 if tags.get("highway") == "service" else 8.
                road = Road(wid,dict(tags),refs,xy,LineString(xy),layer,
                            widths.get(wid,pavement_width(tags,fallback)),kind)
            if wid in registered or wid in decks:
                for side, (n,p) in enumerate(((refs[0],xy[0]),(refs[-1],xy[-1]))):
                    endpoints[tuple(round(v*5) for v in p)].append((f"{wid}/{side}",n))
            near = target.query(road.line, predicate="intersects")
            if not len(near):
                return
            known_surface = wid in surface or (road.layer == 0 and kind == "road")
            nxy = {n:p for n,p in zip(refs,xy) if n in target_refs}
            for n, p in nxy.items():
                if wid in registered:
                    profile, axis = registered[wid]
                    registered_y[n].append(height_at(profile, axis.project(Point(p))))
                elif known_surface and wid not in decks:
                    ground[n].add(wid)
                course = races.at(wid,p)
                if course is not None:
                    race_y[n].append(datum.from_world(p,course))
            for i in near:
                upper = ordered[i]
                if wid == upper.id:
                    continue
                key = tuple(sorted((wid,upper.id)))
                if key in checked:
                    continue
                checked.add(key)
                hit = upper.line.intersection(road.line)
                points = list(crossing_points(hit))
                if not points:
                    continue
                if kind == "water":
                    wet.add(upper.id)
                    continue
                shared = set(upper.refs) & nxy.keys()
                points = [p for p in points if not same_junction(upper,road,p,shared)]
                for wid_for_test in (upper.id,road.id):
                    if wid_for_test in APPROACHES:
                        d=decks[wid_for_test]
                        points=[p for p in points if approach_station(d,d.axis.project(p))<=APPROACHES[wid_for_test][2]]
                if not points:
                    continue
                # Never interpret shared XY as a junction. A same-layer crossing
                # without a common OSM node needs independent vertical evidence.
                lower = road
                other_layer = 0 if wid in surface and wid not in registered else road.layer
                if upper.layer == other_layer:
                    if kind == "road" and (wid in decks or wid in registered):
                        ambiguity.add(key)
                    continue
                if upper.layer < other_layer:
                    if wid not in decks and wid not in registered and wid not in races.routes:
                        ambiguity.add(key)
                        continue
                    upper, lower = road, upper
                # Include both paved shoulders seen in 2026 Shanghai imagery
                # directly beneath this bridge. The lower OSM ways run far
                # beyond the observation, so only this local footprint changes.
                yanchao=upper.id==YANCHAO and lower.id in G1503
                # Active pavement is 12.5m; the measured structure including
                # rail edges is about 13.0m. Include 0.4m observation tolerance.
                structural_width=NEW_SPANS.get(upper.id,{}).get("structureWidthM",0.)
                poly = road_buffer(upper,13.4 if yanchao else structural_width).intersection(
                    road_buffer(lower,19.2 if yanchao else 0.))
                components = [g for g in get_parts(poly) if g.geom_type == "Polygon"]
                for p in points:
                    overlap = next((g for g in components if g.distance(p) < .01),None)
                    if overlap is None:
                        continue
                    def length(r):
                        if r.id in decks:
                            return decks[r.id].axis.length
                        if r.id in registered:
                            return registered[r.id][1].length
                        return r.line.length
                    crossings.append(Crossing(upper,lower,
                        road_extent(upper,p,overlap,length(upper)),road_extent(lower,p,overlap,length(lower)),
                        road_clearance(lower)))

    Context().apply_file(str(pbf),locations=True,idx="flex_mem")
    return ground, registered_y, race_y, crossings, ambiguity, wet, endpoints


def road_world(road, s, decks, profiles, registered, races, datum):
    if road.id in decks:
        d = decks[road.id]
        p = d.axis.interpolate(s).coords[0]
        return datum.to_world(p,height_at(profiles[road.id],s))
    if road.id in registered:
        profile, axis = registered[road.id]
        return datum.to_world(axis.interpolate(s).coords[0],height_at(profile,s))
    p = road.line.interpolate(s).coords[0]
    world = races.at(road.id,p)
    return world if world is not None else datum.to_world(p,GROUND)


def legacy_world(road,s,decks,registered,races,datum):
    # The earlier visual tile raised these positive-layer spans by a fixed
    # amount, except where an already registered race surface actually owned it.
    if road.id in registered:
        return road_world(road,s,{}, {},registered,races,datum)
    axis = decks[road.id].axis if road.id in decks else road.line
    p = axis.interpolate(s).coords[0]
    main = races.at(road.id,p)
    if main is not None:
        return main
    if road.id in decks and road.layer>0:
        return road.layer*5.45+.05
    return datum.to_world(p,GROUND)


def section_samples(extent):
    lo, mid, hi = extent
    subdivisions = max(1, math.ceil((hi-lo)/STATION_STEP))
    return sorted({lo,mid,hi,*(lo+(hi-lo)*i/subdivisions for i in range(1,subdivisions))})


def make_graph(decks, controlled, crossings, races, datum, wet):
    ground, registered_y, race_y = controlled
    graph, ids, xy, nominal = [], {}, [], []
    samples, fixed, hard, origins = {}, {}, defaultdict(set), Counter()
    ties = defaultdict(set)
    breaks = defaultdict(list)
    for c in crossings:
        for road, extent in ((c.upper,c.upper_range),(c.lower,c.lower_range)):
            if road.id in decks:
                breaks[road.id].extend(section_samples(extent))
    for way,d in sorted(decks.items()):
        road, axis = d.road, d.axis
        source = list(zip(d.stations,road.refs,road.xy))
        # Sub-decimetre synthetic knots would collapse in the public encoding.
        # Always keep a true OSM connection when merging nearby synthetic knots.
        cuts = set(float(s) for s in breaks[way])
        if way in APPROACHES:
            cuts.add(approach_station(d,APPROACHES[way][2]))
        for a,b in pairwise(d.stations):
            n = max(1,math.ceil((b-a)/STATION_STEP))
            cuts.update(a+(b-a)*k/n for k in range(1,n))
        rows = [(s,n,p) for s,n,p in source]
        last = -1.
        for s in sorted(cuts):
            index = bisect_left(d.stations,s)
            if s-last < .12 or any(abs(s-t)<.12 for t in d.stations[max(0,index-1):index+1]):
                continue
            rows.append((s,None,axis.interpolate(s).coords[0]))
            last = s
        stations, nodes = [], []
        for s,key,p in sorted(rows,key=lambda row: row[0]):
            if key is not None and key in ids:
                i = ids[key]
            else:
                i = len(graph)
                graph.append([])
                xy.append(p)
                nominal.append([])
                if key is not None:
                    ids[key] = i
            if nodes:
                gap = s-stations[-1]
                if gap <= 1e-6:
                    continue
                graph[nodes[-1]].append((i,gap))
                graph[i].append((nodes[-1],gap))
            nodes.append(i)
            stations.append(s)
            if key is not None:
                ties[i].add(way)
            observations = []
            if key in ground:
                observations.append(("ground",GROUND))
            if way in APPROACHES and approach_station(d,s)>=APPROACHES[way][2]-.001:
                observations.append(("ground",GROUND))
            if key in registered_y:
                observations.append(("registered",median(registered_y[key])))
            known_race = race_y.get(key)
            race = races.at(way,p)
            if race is not None:
                predicted = datum.from_world(p,race)
                observations.append(("course",predicted))
            elif known_race:
                observations.append(("course",median(known_race)))
            if observations:
                source_name, value = observations[-1]
                # Every real OSM member at the same junction is fitted to a
                # single level. Preserve the already published course/registered
                # surfaces when an old surface and flat ground disagree.
                priority = {"ground":0,"registered":1,"course":2}[source_name]
                if i not in fixed or priority >= fixed[i][0]:
                    fixed[i] = (priority,value)
                hard[way].add(i)
                origins[source_name] += 1
            crown = min(1.15,.20+axis.length*.007) if way in wet or road.tags.get("bridge") not in FALSE else .32
            nominal[i].append(GROUND if way in APPROACHES else GROUND+crown)
        samples[way]=(stations,nodes)
    return graph, samples, {i:v for i,(_,v) in fixed.items()}, \
        [median(v) for v in nominal], xy, ties, hard, origins, {i for i,(priority,_) in fixed.items() if priority}


def grade_bounds(graph, fixed):
    """When two inherited heights conflict, spread their difference along the entire
    intervening pavement instead of introducing a vertical spike at a boundary."""
    low, high = limit_grade(graph,fixed)
    conflict = {i for i in fixed if low[i] > high[i]+.002}
    bounded = list(graph)
    while conflict:
        start = next(iter(conflict))
        group = {start}
        queue = [start]
        while queue:
            for j,_ in graph[queue.pop()]:
                if j not in group:
                    group.add(j)
                    queue.append(j)
        conflict.difference_update(group)
        order = sorted(group)
        local_id = {j:k for k,j in enumerate(order)}
        reach = [[(local_id[j],d) for j,d in graph[i]] for i in order]
        anchors = {local_id[i]:fixed[i] for i in group if i in fixed}
        def feasible(scale):
            scaled = [[(j,d*scale) for j,d in edges] for edges in reach]
            lower, upper = limit_grade(scaled,anchors)
            return all(lower[i] <= upper[i]+.0001 for i in anchors)
        a,b = 1.,2.
        while not feasible(b):
            b *= 2
        for _ in range(18):
            m = (a+b)/2
            if feasible(m):
                b=m
            else:
                a=m
        for i in group:
            bounded[i]=[(j,d*b) for j,d in graph[i]]
    return bounded


def fit_decks(graph, soft_graph, fixed, nominal, floors, ceilings, gentle_entry):
    # The Lipschitz envelopes protect physical abutments before asking for more
    # height over a lower street. Keep impossible clearances visible in the audit.
    anchored_bottom, _ = limit_grade(graph,fixed)
    caps = {i:max(cap,anchored_bottom[i]) for i,cap in ceilings.items()}
    caps.update(fixed)
    _, hard_top = limit_grade(graph,caps)
    anchors_bottom = {i:min(y,hard_top[i]) for i,y in floors.items()}
    anchors_bottom.update(fixed)
    hard_bottom, _ = limit_grade(graph,anchors_bottom)
    preferred = {i:min(v+.18,hard_top[i]) for i,v in anchors_bottom.items()}
    preferred.update(fixed)
    soft_bottom, _ = limit_grade(soft_graph, preferred)
    _, soft_top = limit_grade(soft_graph, caps)
    soft_top = [min(a,b) for a,b in zip(soft_top,gentle_entry)]
    values = [min(hard_top[i],max(hard_bottom[i],min(soft_top[i],max(soft_bottom[i],y))))
              for i,y in enumerate(nominal)]
    # Diffuse the grade breaks. Weighted averages use physical edge lengths so
    # densely mapped bend vertices cannot create a short, sudden vertical kink.
    for _ in range(22):
        new = values.copy()
        for i, row in enumerate(graph):
            if i in fixed or not row:
                continue
            total = weights = 0.
            for j,length in row:
                weight = 1/max(.03,length)
                total += weight*values[j]
                weights += weight
            y = .35*values[i]+.65*total/weights
            new[i] = min(hard_top[i],max(hard_bottom[i],y))
        values = new
    lower, upper = limit_grade(graph,dict(enumerate(values)))
    result = [min(hard_top[i],max(hard_bottom[i],(a+b)/2)) for i,(a,b) in enumerate(zip(lower,upper))]
    for i,y in fixed.items():
        result[i] = y
    return result


def encode(samples, values, hard, ties, decks):
    profiles = {}
    for way,(ss,nodes) in samples.items():
        levels = [values[i] for i in nodes]
        if max(levels)-min(levels)<.009 and round(levels[0]*100)==round(levels[-1]*100):
            profiles[way] = round(levels[0]*100)
            continue
        # Re-simplify between shared references, so the uncut way and each
        # fragment meeting it receive exactly the same height at a junction.
        mandatory = {0,len(ss)-1,*(k for k,i in enumerate(nodes)
                          if len(ties.get(i,()))>1 or (i in hard[way] and i in ties))}
        if way in APPROACHES:
            # Exactly flat from the end of the verified corridor onward;
            # a 1 cm residual must not be interpolated across a long street.
            cutoff = approach_station(decks[way],APPROACHES[way][2])
            mandatory.add(min(range(len(ss)),key=lambda k:abs(ss[k]-cutoff)))
        knots = sorted(mandatory)
        keep = {k for lo,hi in pairwise(knots)
                  for k in (lo+j for j in simplify(ss[lo:hi+1],levels[lo:hi+1]))}
        rows = {}
        for k in sorted(keep):
            rows[round(ss[k]*10)] = round(levels[k]*100)
        profiles[way] = [v for row in rows.items() for v in row]
    return profiles


def make_profiles(decks, registered, races, datum, ground, old_y, race_y, crossings, wet):
    graph,samples,fixed,nominal,xy,ties,hard,origins,immutable = make_graph(
        decks,(ground,old_y,race_y),crossings,races,datum,wet)
    # A component bounded only by an unmapped level has no defensible physical
    # approach height. Preserve its mapped visual level and mark it for review.
    seen, unknown = set(), set()
    for start in range(len(graph)):
        if start in seen:
            continue
        visited = {start}
        queue = [start]
        while queue:
            for j,_ in graph[queue.pop()]:
                if j not in visited:
                    visited.add(j)
                    queue.append(j)
        seen.update(visited)
        if visited.isdisjoint(fixed):
            members = {w for i in visited for w in ties.get(i,())}
            unknown.update(members)
            nominal_height = median(decks[w].road.layer for w in members)*5.45+.05
            for i in visited:
                nominal[i] = nominal_height

    def nodes_for(way,extent):
        ss,nodes = samples[way]
        lo,mid,hi = extent
        # Include the nearest regular graph station if the surveyed footprint
        # limit rounded to the same decimetre as an actual source node.
        a=max(0,bisect_left(ss,lo-.13))
        b=min(len(ss),bisect_right(ss,hi+.13))
        return nodes[a:b]

    bounded = grade_bounds(graph,fixed)
    soft_graph = [[(j,d*.052/GRADE) for j,d in row] for row in graph]
    _, to_ground = limit_grade(soft_graph,{i:GROUND for i,y in fixed.items() if abs(y-GROUND) < .01})
    # Start with a horizontal tangent on ordinary pavement. After 16m the
    # preferred approach reaches its 5.2% slope; a necessary clearance can
    # use the 7% physical limit where there is too little approach length.
    t = 16*.052
    gentle = [GROUND+(v-GROUND)**2/(2*t) if v<GROUND+t else v-t/2 for v in to_ground]
    def solve(floors,ceilings):
        heights = fit_decks(bounded,soft_graph,fixed,nominal,floors,ceilings,gentle)
        return encode(samples,heights,hard,ties,decks)
    profiles = solve({},{})
    for _ in range(3):
        floors, ceilings = {}, {}
        for c in crossings:
            u,l = c.upper,c.lower
            if l.id not in decks and u.id not in decks:
                continue
            if u.id in decks:
                y = max(road_world(l,s,decks,profiles,registered,races,datum) for s in section_samples(c.lower_range))
                for i in nodes_for(u.id,c.upper_range):
                    floors[i]=max(floors.get(i,-math.inf),datum.from_world(xy[i],y+c.required+SLAB+.10))
            # Where the upper road is a fixed, previously surveyed deck, the
            # new lower road must also respect its soffit. We do not dig an
            # untagged tunnel to manufacture clearance.
            elif l.id in decks:
                y = min(road_world(u,s,decks,profiles,registered,races,datum) for s in section_samples(c.upper_range))
                cap = max(GROUND,y-SLAB-c.required-.10)
                for i in nodes_for(l.id,c.lower_range):
                    ceilings[i]=min(ceilings.get(i,math.inf),datum.from_world(xy[i],cap))
        # On a continuous bridge, two close approaches below the deck do not
        # create two hills with a sag in mid-span. Join their supporting levels
        # until the next fixed connection or a gap of more than 160 metres.
        for ss,ns in samples.values():
            previous = None
            for k,node in enumerate(ns):
                if node in fixed:
                    previous = None
                if node not in floors:
                    continue
                if previous is not None and k>previous+1 and ss[k]-ss[previous]<160:
                    a,b=floors[ns[previous]],floors[node]
                    for j in range(previous+1,k):
                        u=(ss[j]-ss[previous])/(ss[k]-ss[previous])
                        floors[ns[j]]=max(floors.get(ns[j],-math.inf),a+(b-a)*u)
                previous=k
        updated = solve(floors,ceilings)
        if updated==profiles:
            break
        profiles=updated
    # A mapped but very short upper bridge cannot always reach its street
    # datum *and* clear the lower road. An already passable lower carriageway
    # keeps its old clear envelope. Only the unresolved upper abutments are
    # withheld from navigation; adjacent mapped upper spans still share a node.
    original_fixed = fixed
    old_clear, protected = {}, set()
    for k,c in enumerate(crossings):
        if c.lower.kind=="road":
            above=min(legacy_world(c.upper,s,decks,registered,races,datum) for s in section_samples(c.upper_range))
            below=max(legacy_world(c.lower,s,decks,registered,races,datum) for s in section_samples(c.lower_range))
            old_clear[k]=above-below-SLAB
    adjusted = {}
    fixed_limit = {i:min(decks[w].road.layer*5.45+.05 if decks[w].road.layer>0 else GROUND
                         for w in members) for i,members in ties.items() if i in original_fixed}
    for _ in range(5):
        guard_floor,guard_cap = {},{}
        for k,previous in old_clear.items():
            if previous < 2.5:
                continue
            c=crossings[k]
            high=min(road_world(c.upper,s,decks,profiles,registered,races,datum) for s in section_samples(c.upper_range))
            low=max(road_world(c.lower,s,decks,profiles,registered,races,datum) for s in section_samples(c.lower_range))
            if high-low-SLAB<2.54:
                protected.add(k)
            if k not in protected:
                continue
            preserve=min(previous,c.required)+.08
            if c.upper.id in decks:
                for i in nodes_for(c.upper.id,c.upper_range):
                    h=datum.from_world(xy[i],low+SLAB+preserve)
                    guard_floor[i]=max(guard_floor.get(i,-math.inf),h)
            elif c.lower.id in decks:
                for i in nodes_for(c.lower.id,c.lower_range):
                    h=datum.from_world(xy[i],max(GROUND,high-SLAB-preserve))
                    guard_cap[i]=min(guard_cap.get(i,math.inf),h)
        if not protected:
            break
        bottom,_=limit_grade(graph,guard_floor)
        _,top=limit_grade(graph,guard_cap)
        fixed=original_fixed.copy()
        for i,y in original_fixed.items():
            if i not in immutable:
                fixed[i]=min(top[i],max(y,min(bottom[i],fixed_limit.get(i,math.inf))))
        adjusted={i:y-original_fixed[i] for i,y in fixed.items() if abs(y-original_fixed[i])>.03}
        # Known course/registered controls stay fixed. If one is very close to
        # the protected opening, distribute its disagreement over the span.
        bounded=grade_bounds(graph,{**guard_floor,**guard_cap,**fixed})
        safe_floor=floors.copy()
        safe_cap=ceilings.copy()
        for i,y in guard_floor.items():
            safe_floor[i]=max(safe_floor.get(i,-math.inf),y)
        for i,y in guard_cap.items():
            safe_cap[i]=min(safe_cap.get(i,math.inf),y)
        updated=solve(safe_floor,safe_cap)
        if updated==profiles:
            break
        profiles=updated
    retained=[]
    for w,d in decks.items():
        ss,ns=samples[w]
        for node,s in zip(d.road.refs,d.stations):
            i=ns[min(range(len(ss)),key=lambda j:abs(ss[j]-s))]
            if i in adjusted:
                retained.append([w,node,round(100*adjusted[i])])
    return profiles,unknown,samples,fixed,xy,origins,sorted(retained),{k:old_clear[k] for k in protected}


def compile_decks(pbf, assets, output, audit):
    old = read(SURVEYS / "elevated-road-sections.json")["ways"]
    existing = read(SURVEYS / "elevated-road-grades.json")
    registered = {int(k):(existing[k],decoded_axis(v[1])) for k,v in old.items() if k in existing}
    surface = set(map(int,read(ROOT / "src/district-creek-bridges.json")))
    surface.update(v for row in read(ROOT / "src/hongkou-bridges.json").values() for v in row)
    widths, parts, levels, ranges = candidates(assets,set(map(int,old))|surface)
    decks, omitted = get_decks(pbf,widths,parts,levels)
    check_approaches(pbf,assets,decks)
    races, datum = RaceControls(assets), GroundDatum()
    ground, old_y, race_y, crossings, ambiguous, wet, endpoints = collect_context(
        pbf,decks,widths,ranges,registered,surface,races,datum)
    profiles, unknown, samples, fixed, xy, origins, retained, protected = make_profiles(
        decks,registered,races,datum,ground,old_y,race_y,crossings,wet)
    def world(road,s):
        return road_world(road,s,decks,profiles,registered,races,datum)
    conflicts, reports = [], []
    blocked = set(unknown)|{w for w,node,excess in retained}
    for a,b in ambiguous:
        blocked.update({a,b} & decks.keys())
    protected_results=[]
    previously_open=0
    for k,c in enumerate(crossings):
        u,l = c.upper,c.lower
        above = min(world(u,s) for s in section_samples(c.upper_range))
        below = max(world(l,s) for s in section_samples(c.lower_range))
        net = above-below-SLAB
        if l.kind=="road":
            old_above=min(legacy_world(u,s,decks,registered,races,datum) for s in section_samples(c.upper_range))
            old_below=max(legacy_world(l,s,decks,registered,races,datum) for s in section_samples(c.lower_range))
            if old_above-old_below-SLAB>=2.5:
                previously_open+=1
                if net<2.5:
                    raise ValueError(f"Existing lower carriageway {l.id} lost its 2.5m envelope under {u.id}")
        if k in protected:
            protected_results.append([u.id,l.id,round(100*protected[k]),round(100*net)])
        if net+.015 < c.required:
            conflicts.append([u.id,l.id,round(net*100),round(c.required*100)])
            blocked.update({u.id,l.id} & decks.keys())
        reports.append([u.id,u.tags.get("name"),l.id,l.tags.get("name"),l.kind,
                        list(map(lambda x:round(x,1),c.upper_range)),list(map(lambda x:round(x,1),c.lower_range)),
                        round(net,3),c.required])
    grades, boundary_errors, enc_errors = {},{},{}
    for w,(ss,ns) in samples.items():
        profile=profiles[w]
        max_grade=0. if isinstance(profile,int) else max(
            (abs(y2-y1)/max(1,s2-s1)/10 for (s1,y1),(s2,y2) in pairwise(zip(profile[::2],profile[1::2]))),
            default=0.)
        # Only genuine steep discrepancies count; cm rounding over a sub-metre
        # vertical knot is reported separately rather than hidden in rounding.
        errors=[abs(height_at(profile,s)-fixed[i]) for s,i in zip(ss,ns) if i in fixed]
        boundary_errors[w]=max(errors,default=0.)
        grades[w]=max_grade
        enc_errors[w]=max((abs(height_at(profile,max(0,s-2.5))-height_at(profile,min(ss[-1],s+2.5)))/
                           max(.1,min(ss[-1],s+2.5)-max(0,s-2.5)) for s in ss),default=0.)
        if enc_errors[w] > GRADE+.012 or boundary_errors[w]>.09:
            blocked.add(w)
    # Identify the actual OSM ground continuations at short, unresolved
    # approaches. Merging these blindly would also raise side streets: report
    # the extra length at 7%, leaving those ground surfaces unchanged.
    approach_review = {}
    def review(d,extent,needed,other):
        for node,station,p in zip(d.road.refs,d.stations,d.road.xy):
            if node not in ground or node in old_y or node in race_y:
                continue
            gap=max(0,extent[0]-station,station-extent[-1])
            extra=math.ceil((needed-datum.to_world(p,GROUND))/GRADE-gap)
            if extra>0:
                k=d.road.id,node
                if k not in approach_review or extra>approach_review[k][0]:
                    approach_review[k]=[extra,other,sorted(ground[node])]
    for c in crossings:
        if c.upper.id in decks and c.upper.id in blocked:
            lower=max(world(c.lower,s) for s in section_samples(c.lower_range))
            review(decks[c.upper.id],c.upper_range,lower+SLAB+c.required,c.lower.id)
    for w in sorted(blocked):
        d=decks[w]
        if enc_errors[w]>.08:
            for node,s,p in zip(d.road.refs,d.stations,d.road.xy):
                if node in old_y:
                    review(d,(s,s),datum.to_world(p,median(old_y[node])),"registeredDeck")
    ends = {entry:n for rows in endpoints.values() if len({n for _,n in rows})>1 for entry,n in rows}
    with osmium.io.Reader(str(pbf)) as source:
        timestamp=source.header().get("osmosis_replication_timestamp")
    with pbf.open("rb") as src:
        digest=hashlib.file_digest(src,"sha256").hexdigest()
    stats={"tileCandidates":len(parts)-len(APPROACHES),"profiled":len(profiles)-len(APPROACHES),
           "groundApproaches":len(APPROACHES),"modelledWaterCrossings":len(wet),
           "crossings":len(crossings),"roadCrossings":sum(c.lower.kind=="road" for c in crossings),
           "railCrossings":sum(c.lower.kind=="rail" for c in crossings),
           "crossingsMeetingEstimatedClearance":len(crossings)-len(conflicts),
           "unanchoredWays":len(unknown),"unresolvedLayerPairs":len(ambiguous),
           "waysWithOver8PercentFiveMetreGrade":sum(g>.08 for g in enc_errors.values()),
           "navigationExcluded":len(blocked),
           "junctionsNeedingLongerApproachReview":len(approach_review),
           "protectedLowerCrossings":len(protected_results),
           "previouslyOpenMotorCrossingsPreserved":previously_open,
           "unresolvedUpperJoints":len(retained)}
    data={"source":{"osm":"© OpenStreetMap contributors, ODbL 1.0",
                    "extract":"https://download.geofabrik.de/asia/china/shanghai.html",
                    "timestamp":timestamp,"sha256":digest,"clearanceDesignReference":STANDARD,
                    "localImagery":ORTHOPHOTO},
          "method":{"axis":"OSM way direction, x east / z south, 1/5 m delta pairs. Heights cm, station dm.",
                    "vertical":"Model estimates relative to game datum. Ground 8 cm, existing original OSM node and active race deck constraints. No joins at a crossing of two different OSM nodes.",
                    "clearance":"Overlapping paved footprints, modelled underside 1.15 m below deck. Estimated design targets 4.5 m on urban streets, 5 m on motorways/trunks, rail 6/6.55/7.7 m. Design targets are not site surveys.",
                    "water":"Waterway-only spans have estimated mild crowns; water levels and individual navigation openings have not been surveyed.",
                    "groundApproaches":"Registered approaches retain their ground-road connectivity. Only the checked length extends the bridge grade. Other pavement stays at 8 cm. Shared nodes, road/rail/path crossings, sidewalk tiles, building footprints and water are checked.",
                    "conflicts":"[upperWay,lowerWay,estimatedClearCm,targetCm]; retain physical abutments on short approaches."},
          "counts":stats,"omitted":{k:sorted(v) for k,v in sorted(omitted.items())},
          "groundApproaches":sorted(APPROACHES),
          "localClearanceWidths":[[YANCHAO,w,13.4,19.2] for w in sorted(G1503)],
          "preservedClearance":sorted(protected_results),
          "unresolvedUpperJoints":retained,
          "clearanceConflicts":sorted(conflicts),"navigationExcluded":sorted(blocked),
          "separateEnds":dict(sorted(ends.items())),
          "ways":{k:[profiles[k],decks[k].encoded] for k in sorted(decks)}}
    from pudong_road_revisions import SURVEY as revision_survey, align_district_decks
    align_district_decks(data,json.loads(revision_survey.read_bytes()))
    temp=output.with_suffix(".tmp")
    temp.write_text(json.dumps(data,separators=(",",":"),ensure_ascii=False,allow_nan=False)+"\n")
    temp.replace(output)
    if audit:
        audit.write_text(json.dumps({"stats":stats,"crossings":reports,
             "approachReview":[[w,node,*v] for (w,node),v in sorted(approach_review.items())],
             "ambiguous":sorted(ambiguous),"unanchored":sorted(unknown),
             "steep":{k:round(v,4) for k,v in enc_errors.items() if v>.08},
             "maxRawGrade":max(grades.values()),"maximumBoundaryErrorM":max(boundary_errors.values()),
             "boundarySamples":origins,"examples":{str(w):{"name":decks[w].road.tags.get("name"),
             "refs":decks[w].road.refs,"length":round(decks[w].axis.length,2),"profile":profiles[w],
             "max5mGrade":round(enc_errors[w],4)} for w in (226902646,12103210,39659484) if w in decks}},
             ensure_ascii=False,separators=(",",":")))
    print(json.dumps(stats,ensure_ascii=False),f"{output.stat().st_size} bytes")


if __name__ == "__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--pbf",type=Path,required=True)
    parser.add_argument("--assets",type=Path,default=ASSETS)
    parser.add_argument("--output",type=Path,default=SURVEYS/"district-bridge-decks.json")
    parser.add_argument("--audit",type=Path)
    args=parser.parse_args()
    compile_decks(args.pbf,args.assets,args.output,args.audit)
