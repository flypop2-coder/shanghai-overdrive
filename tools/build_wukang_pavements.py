"""Rebuild the ground streets around Wukang Mansion from the 2026-11-29 Shanghai OSM extract.

Run from the project root with pyosmium, Shapely 2 and NumPy. X increases east
and Z increases south. Municipal widths are maintenance-section measurements.
Per-side sidewalk widths are area/length estimates unless OSM records a width.
"""
import argparse
import gzip
import hashlib
import json
import math
from collections import Counter, defaultdict
from heapq import heappop, heappush
from itertools import pairwise
from pathlib import Path

import osmium
import shapely
from shapely.geometry import LineString, Point, Polygon, box

from build_city_network import project
from build_course_scenery import ROAD_WIDTH, number
from build_local_street_network import CLOSED, NO_MOTOR, SOLID, direction, ground_way
from build_shared_city_tiles import cells, compact, parts, rectangle, shell, xy

ASSETS = Path("dist/assets")
SURVEYS = Path("tools/surveys")
CENTER = (-5923.796, 2195.318)
RADIUS = 2000
AREA = Point(CENTER).buffer(RADIUS, quad_segs=192)
STUDY = Point(CENTER).buffer(3900)
FOOT = {"footway", "pedestrian", "path", "steps", "cycleway"}
MOTOR = set(ROAD_WIDTH) - FOOT - {"raceway"}
CARDINAL = {"北侧": (0, -1), "南侧": (0, 1), "西侧": (-1, 0), "东侧": (1, 0)}


def read(path):
    return json.loads(path.read_bytes())


def write(path, data):
    raw = json.dumps(data, ensure_ascii=False, separators=(",", ":"), allow_nan=False).encode()
    path.write_bytes(gzip.compress(raw, compresslevel=9, mtime=0) if path.suffix == ".gz" else raw + b"\n")


class Inventory(osmium.SimpleHandler):
    def __init__(self):
        super().__init__()
        self.roads, self.paths, self.coords = {}, {}, {}
        self.blocked, self.restrictions, self.crossings = set(), defaultdict(list), {}
        self.viaways, self.islands, self.fences = set(), [], []

    def node(self, node):
        if not node.location.valid():
            return
        lon, lat = node.location.lon, node.location.lat
        if not (121.389 < lon < 121.48 and 31.168 < lat < 31.244):
            return
        t = node.tags
        if t.get("barrier") in CLOSED or t.get("access") in NO_MOTOR:
            self.blocked.add(node.id)
        if t.get("highway") == "crossing" or (t.get("highway") == "traffic_signals" and t.get("crossing")):
            self.crossings[node.id] = dict(t)

    def way(self, way):
        t = way.tags
        if t.get("barrier") in SOLID and len(way.nodes)>1 and all(n.location.valid() for n in way.nodes):
            if any(121.41<n.lon<121.457 and 31.185<n.lat<31.228 for n in way.nodes):
                fence=LineString([project(n.lon,n.lat) for n in way.nodes])
                if AREA.intersects(fence):
                    self.fences.append(fence)
        if (t.get("area:highway") == "traffic_island" or t.get("traffic_calming") == "island"
                or t.get("landuse") == "grass") and way.is_closed() and len(way.nodes) >= 4:
            if all(n.location.valid() for n in way.nodes):
                n = way.nodes[0]
                if 121.411 < n.lon < 121.437 and 31.190 < n.lat < 31.208:
                    self.islands.append(shapely.make_valid(Polygon([project(p.lon,p.lat) for p in way.nodes])))
        kind = t.get("highway", "").removesuffix("_link")
        if kind not in MOTOR | FOOT or t.get("area") == "yes" or t.get("indoor") == "yes":
            return
        if t.get("layer", "0") != "0" or t.get("tunnel", "no") != "no" or t.get("bridge", "no") != "no":
            return
        nodes = way.nodes
        if len(nodes) < 2 or not all(n.location.valid() for n in nodes):
            return
        if not any(121.389 < n.lon < 121.48 and 31.168 < n.lat < 31.244 for n in nodes):
            return
        refs, pts = [], []
        for n in nodes:
            p = project(n.lon, n.lat)
            if refs and math.dist(pts[-1], p) < .12:
                continue
            refs.append(n.ref)
            pts.append(p)
        if len(pts) < 2 or not STUDY.intersects(LineString(pts)):
            return
        self.coords.update(zip(refs, pts))
        table = self.paths if kind in FOOT else self.roads
        table[way.id] = (refs, dict(t))

    def relation(self, rel):
        t = rel.tags
        if t.get("type") != "restriction" or set(t.get("except", "").split(";")) & {"vehicle", "motor_vehicle", "motorcar"}:
            return
        rule = t.get("restriction:motorcar") or t.get("restriction:motor_vehicle") or t.get("restriction")
        via = [m for m in rel.members if m.role == "via"]
        if rule:
            self.viaways.update(m.ref for m in via if m.type == "w")
        if not rule or len(via) != 1 or via[0].type != "n":
            return
        before = [m.ref for m in rel.members if m.role == "from" and m.type == "w"]
        after = [m.ref for m in rel.members if m.role == "to" and m.type == "w"]
        self.restrictions[via[0].ref].extend((a, b, rule) for a in before for b in after)


def distances(graph, starts):
    result = {k: 0 for k in starts}
    heap = [(0, k) for k in sorted(starts)]
    while heap:
        length, a = heappop(heap)
        if length > result[a]:
            continue
        for b, step in graph[a]:
            cost = length + step
            if cost < result.get(b, math.inf):
                result[b] = cost
                heappush(heap, (cost, b))
    return result


def sections(inv, rows):
    by_name, names_at = defaultdict(lambda: defaultdict(list)), defaultdict(set)
    by_segment = defaultdict(list)
    for refs, t in inv.roads.values():
        name = t.get("name")
        if not name:
            continue
        for node in refs:
            names_at[node].add(name)
        for a, b in pairwise(refs):
            step = math.dist(inv.coords[a], inv.coords[b])
            by_name[name][a].append((b, step))
            by_name[name][b].append((a, step))
    junction = defaultdict(set)
    for n, names in names_at.items():
        for road in names:
            for arm in names - {road}:
                junction[road, arm].add(n)
    # The maintenance schedule calls the Tianping arm of the six-way junction
    # Huaihai West Road. The shared OSM junction node is on Middle Huaihai Road.
    for row in rows:
        row_id, full, begin, end, area, width, street_area = row
        side = full[-2:] if full[-2:] in CARDINAL else ""
        name = full[:-2] if side else full
        if name not in by_name:
            continue
        a = junction[name, "淮海中路" if row_id == 679 else begin]
        b = junction[name, end]
        if not a or not b:
            continue
        graph = by_name[name]
        from_a, from_b = distances(graph, a), distances(graph, b)
        shortest = min((from_a[n] for n in b if n in from_a), default=math.inf)
        measured_length = street_area / width
        if not .65 * measured_length < shortest < 1.44 * measured_length:
            continue
        for n, start in from_a.items():
            for m, step in graph[n]:
                if m not in from_b:
                    continue
                error = start + step + from_b[m] - shortest
                if error > max(14, shortest * .065) or from_a[n] > from_a[m]:
                    continue
                walk = area / measured_length / (1 if side else 2)
                by_segment[min(n, m), max(n, m)].append((round(error, 3), side, row_id, width, walk))
    return by_segment


def split_roads(inv, sections_at, heritage):
    names_at, uses, named_shapes = defaultdict(set), Counter(), defaultdict(list)
    for way, (refs, tags) in inv.roads.items():
        uses.update(set(refs))
        if name := tags.get("name"):
            for n in refs:
                names_at[n].add(name)
            named_shapes[name].append((way, LineString([inv.coords[n] for n in refs])))
    result = []
    for way, (refs, tags) in inv.roads.items():
        name = tags.get("name", "")
        kind = tags["highway"].removesuffix("_link")
        rank = 2 if kind in {"motorway", "trunk", "primary"} else 1 if kind in {"secondary", "tertiary"} else 0
        start = 0
        for i in range(1, len(refs)):
            if i != len(refs) - 1 and uses[refs[i]] < 2:
                continue
            ns, start = refs[start:i+1], i
            line = LineString([inv.coords[n] for n in ns])
            if not AREA.intersects(line):
                continue
            mid = line.interpolate(.5, normalized=True)
            one = direction(tags) != 3
            paired = one and bool(name) and any(
                other != way and 3 < geometry.distance(mid) < 35 and not {ns[0], ns[-1]}.intersection(inv.roads[other][0])
                for other, geometry in named_shapes[name]
            )
            if name == "淮海西路":
                paired = one
            a, b = line.interpolate(max(0, line.length/2-1)), line.interpolate(min(line.length, line.length/2+1))
            norm = max(.001, a.distance(b))
            right = (-(b.y-a.y)/norm, (b.x-a.x)/norm)
            sources = defaultdict(float)
            for n, m in pairwise(ns):
                for error, side, row, width, walk in sections_at.get((min(n,m), max(n,m)), ()):
                    sources[(side, row, width, walk)] += math.dist(inv.coords[n], inv.coords[m]) / (1+error)
            sides = {}
            for values, score in sorted(sources.items(), key=lambda p: -p[1]):
                side, row, width, walk = values
                side_sign = 0 if not side else 1 if sum(a*b for a,b in zip(right, CARDINAL[side])) >= 0 else -1
                sides.setdefault(side_sign, (row, width, walk))
            lanes = number(tags.get("lanes"), 0)
            width = number(tags.get("width"), lanes * 3.3 if lanes else ROAD_WIDTH.get(kind, 5.8))
            widths, walks = {}, {}
            default_walk = 3.0 if rank == 2 else 2.5 if rank else 1.9
            for sign in (-1, 1):
                row = sides.get(0) or sides.get(sign)
                if row:
                    widths[sign] = row[1] * (.5 if 0 in sides else 1)
                    walks[sign] = row[2] if .75 <= row[2] <= 12 else default_walk
                else:
                    walks[sign] = default_walk
            if widths:
                filled = next(iter(widths.values()))
                width = widths.get(1, filled) if paired and 0 not in sides else widths.get(-1, filled) + widths.get(1, filled)
            # The south, eastbound half is directly reported. On the north half
            # OSM records a 12 m paved carriageway including its cycle lane.
            if name == "淮海西路" and paired:
                east = right[1] > 0
                west_of_panyu = mid.x < -6745
                width = (8 if west_of_panyu else 8.9) if east else number(tags.get("width"), width)
                if east:
                    walks[1] = 4.67 if west_of_panyu else 4.77
                walks[-1] = 0
            if name == "兴国路" and not widths:
                width = 9  # two marked lanes and the opposing cycle margin
                walks = {-1: 3.05, 1: 3.05}
            if way in heritage["sections"]:
                old = heritage["sections"][way]
                width, walks = old["width"], {-1: old["walkLeft"], 1: old["walkRight"]}
            for sign, side in ((-1, "left"), (1, "right")):
                setting = tags.get("sidewalk:"+side, tags.get("sidewalk:both", tags.get("sidewalk", "")))
                if not name or kind in {"service", "motorway", "trunk", "living_street"}:
                    if not setting and not widths:
                        walks[sign] = 0
                if paired and sign < 0 or setting in {"no", "none", "separate"} or setting == ("right" if sign < 0 else "left"):
                    walks[sign] = 0
                walks[sign] = number(tags.get(f"sidewalk:{side}:width"), walks[sign])
            result.append(dict(way=way, ns=ns, line=line, width=compact(max(1.5, min(65, width))),
                               walk=[walks[-1], walks[1]], rank=rank, tags=tags, paired=paired,
                               rows=sorted(set(s[0] for s in sides.values()))))
    return result


def register_frontages(inv, spans, survey):
    """Use the same stationed kerbs for the rendered road, its adjoining walk and traffic lanes."""
    import numpy as np
    controls = {int(way):rows for way,rows in survey["sections"].items()}
    axes = {way:LineString([inv.coords[node] for node in inv.roads[way][0]]) for way in controls}
    covered = {int(way):key for way,key in survey["coveredEntries"].items()}
    buildings = read(ASSETS/"city-world/landmarks/catalog.json")["entries"]
    walls = {e["id"]:shapely.union_all([Polygon(r,h) for b,_,r,h in e["walls"] if b<.5])
             for e in buildings if e["id"] in covered.values()}
    for span in spans:
        way,line,half = span["way"],span["line"],span["width"]/2
        if way in covered:
            # The mapped hotel access continues underneath the entrance podium.
            # Its exposed asphalt ends at the building, while the public road remains continuous.
            shape = line.buffer(half,cap_style="flat",join_style="mitre")
            span["paved"] = shape.difference(walls[covered[way]].buffer(.20))
            continue
        if way not in controls:
            continue
        axis,knots = axes[way],controls[way]
        start = axis.project(Point(line.coords[0]))
        end = axis.project(Point(line.coords[-1]))
        if end <= knots[0][0] or start >= knots[-1][0]:
            continue
        distances,lefts,rights = zip(*knots)
        stations = {start,end,*[d for d in distances if start < d < end]}
        stations.update(axis.project(Point(p)) for p in line.coords[1:-1])
        rows = []
        for station in sorted(stations):
            p = axis.interpolate(station)
            a,b = axis.interpolate(max(0,station-.1)),axis.interpolate(min(axis.length,station+.1))
            length = max(.001,a.distance(b))
            rows.append((p.x,p.y,(a.y-b.y)/length,(b.x-a.x)/length,
                         float(np.interp(station,distances,lefts)),float(np.interp(station,distances,rights))))
        span["sections"] = rows
        left,right = section_line(rows,0),section_line(rows,1)
        span["paved"] = Polygon([*left.coords,*reversed(right.coords)])
        outer_left = section_line(rows,0,-span["walk"][0])
        outer_right = section_line(rows,1,span["walk"][1])
        span["walkEnvelope"] = Polygon([*outer_left.coords,*reversed(outer_right.coords)])
    return {way:(axis,controls[way]) for way,axis in axes.items()}


def section_line(rows, fraction, margin=0):
    result = []
    for x,z,nx,nz,left,right in rows:
        offset = left+(right-left)*fraction+margin
        result.append((x+nx*offset,z+nz*offset))
    return LineString(result)


def registered_lane_edges(data, profiles):
    import numpy as np
    from local_carriageway_clearance import edge_points
    data.pop("registeredWidths",None)
    for i,row in enumerate(data["edges"]):
        way = data["ways"][row[2]][0]
        if way not in profiles:
            continue
        axis,knots = profiles[way]
        line = LineString(edge_points(data,row))
        start,end = (axis.project(Point(p)) for p in (line.coords[0],line.coords[-1]))
        if end <= knots[0][0] or start >= knots[-1][0]:
            continue
        distances,left,right = zip(*knots)
        stations = [0,*[line.project(axis.interpolate(d)) for d in distances if start+.04 < d < end-.04],line.length]
        profile = []
        for d in stations:
            station = axis.project(line.interpolate(d))
            lo,hi = np.interp(station,distances,left),np.interp(station,distances,right)
            profile.append([round(d,3),round(lo*10),round(hi*10)])
        # Historical clients use edge[3] as a guaranteed symmetric corridor around the OSM axis.
        row[3] = int(min(2*min(-lo,hi) for _,lo,hi in profile))
        data.setdefault("clearances",{})[str(i)] = profile
        data.setdefault("registeredWidths",{})[str(i)] = round(10*(right[0]-left[0]))


def connect_returning_lanes(data, inv, spans):
    """Keep both visits to a shared node when a residential street closes a loop on itself."""
    from itertools import accumulate
    from local_carriageway_clearance import edge_points
    loops = {s["way"] for s in spans if len(set(s["ns"])) < len(s["ns"])}
    node_ix = {n[2]:i for i,n in enumerate(data["nodes"])}
    for i,edge in enumerate(data["edges"]):
        way = data["ways"][edge[2]][0]
        if way not in loops:
            continue
        line = LineString(edge_points(data,edge))
        if not AREA.covers(line):
            continue
        a,b = [data["nodes"][j][2] for j in edge[:2]]
        refs = inv.roads[way][0]
        runs = [refs[j:k+1] for j,n in enumerate(refs) if n==a for k in range(j+1,len(refs)) if refs[k]==b]
        if not runs:
            continue
        def source_length(run):
            return sum(math.dist(inv.coords[n],inv.coords[m]) for n,m in pairwise(run))
        run = min(runs,key=lambda ns:abs(source_length(ns)-line.length))
        visits = defaultdict(list)
        for j,n in enumerate(run):
            visits[n].append(j)
        stations = [0,*accumulate(math.dist(inv.coords[n],inv.coords[m]) for n,m in pairwise(run))]
        stops = set()
        for indices in visits.values():
            for start,end in pairwise(indices):
                stops.update([start,end])
                if end > start+1:
                    half = (stations[end]+stations[start])/2
                    stops.add(min(range(start+1,end),key=lambda k:abs(stations[k]-half)))
        for j in sorted(stops-{0,len(run)-1}):
            n = run[j]
            if n not in node_ix:
                node_ix[n] = len(data["nodes"])
                data["nodes"].append([*(round(v*10) for v in inv.coords[n]),n])
            rows = data.setdefault("interiorJunctions",{}).setdefault(str(i),[])
            station = round(stations[j]*line.length/stations[-1],3)
            if all(abs(s-station)>.15 for _,s in rows):
                rows.append([node_ix[n],station])
                rows.sort(key=lambda p:p[1])


def outside_rows(rows, selected):
    keep = []
    for row in rows:
        rank, width, points, level, style, way = row[:6]
        if level or (style, way) not in selected or len(points) < 2:
            keep.append(row)
            continue
        line = LineString(points)
        if not AREA.intersects(line):
            keep.append(row)
            continue
        for part in parts(line.difference(AREA), "LineString"):
            coords = xy(part.coords)
            if len(coords) >= 2 and part.length > .2:
                keep.append([rank,width,coords,level,style,way])
    return keep


def tiled_spans(spans):
    new = defaultdict(list)
    for s in spans:
        for line in parts(s["line"].intersection(AREA), "LineString"):
            for key in cells(line.bounds):
                for part in parts(line.intersection(rectangle(key)), "LineString"):
                    points = xy(part.simplify(.055).coords)
                    if len(points) >= 2 and part.length > .18:
                        row = [s["rank"],s["width"],points,0,0,s["way"]]
                        surveyed = bool(s["rows"]) or s["tags"].get("name") == "兴国路"
                        if surveyed or "paved" in s:
                            row.extend([int("paved" in s), int(surveyed)])
                        new[key].append(row)
    return new


def road_assets(inv, spans):
    selected = {(0, s["way"]) for s in spans}
    selected.update((4, w) for w in inv.paths)
    tiles = ASSETS / "city-world/tiles"
    index = read(tiles / "index.json")
    keys = set(map(tuple, index["tiles"]))
    new = tiled_spans(spans)
    for key in sorted(set(cells(AREA.bounds))):
        path = tiles / f"{key[0]}_{key[1]}.json"
        if not path.exists() and key not in new:
            continue
        tile = read(path) if path.exists() else {"r":[],"b":[],"g":[],"w":[],"t":[]}
        tile["r"] = outside_rows(tile["r"], selected) + [row[:6] for row in new[key]]
        write(path, tile)
        keys.add(key)
    index["tiles"] = sorted(keys)
    write(tiles / "index.json", index)
    return [row for key in sorted(new) for row in new[key]]


def slices(spans, inv, old, covered, opposing):
    """Retain genuine shared nodes as ends. Keep the radius boundary at its last OSM node."""
    candidates = []
    for s in spans:
        refs, way, t = s["ns"], s["way"], s["tags"]
        if not ground_way(t, way) or not direction(t) or way in opposing or way in inv.viaways:
            continue
        run = []
        def finish():
            if len(run) > 1:
                candidates.append((s, run.copy()))
        for a,b in pairwise(refs):
            if (a in inv.blocked or b in inv.blocked or (way,a,b) in old
                    or (way,min(a,b),max(a,b)) in covered
                    or max(math.dist(inv.coords[n],CENTER) for n in (a,b)) > RADIUS):
                finish()
                run = []
                continue
            if not run:
                run.append(a)
            run.append(b)
        finish()
    return candidates


def extend_network(inv, spans, base=None):
    import subprocess
    import tempfile
    from build_local_street_network import corridors, main_ports
    from local_carriageway_clearance import edge_points

    path = ASSETS / "local-streets/network.json"
    data = read(base or path)
    published = read(path) if base else None
    nodes, ways, edges = data["nodes"], data["ways"], data["edges"]
    prefix = len(edges)
    node_ix = {r[2]:i for i,r in enumerate(nodes)}
    way_ix = {r[0]:i for i,r in enumerate(ways)}
    name_ix = {name:i for i,name in enumerate(data["names"])}
    old, legacy = set(), defaultdict(list)
    new_widths = {(s["way"],a,b):s["width"] for s in spans for a,b in pairwise(s["ns"])}
    for i, edge in enumerate(edges):
        a,b,w = edge[:3]
        way = ways[w][0]
        if way not in inv.roads:
            continue
        ns = inv.roads[way][0]
        a, b = nodes[a][2], nodes[b][2]
        if a not in ns or b not in ns:
            continue
        start = ns.index(a)
        finish = next((i for i in range(start+1,len(ns)) if ns[i] == b), None)
        if finish is None:
            continue
        refs = ns[start:finish+1]
        if len(refs) < 2:
            continue
        for n,m in pairwise(refs):
            old.add((way,n,m))
        widths = [new_widths.get((way,n,m)) for n,m in pairwise(refs)]
        # Preserve station-specific physical pinches and widths beyond this survey.
        if widths and all(w is not None for w in widths) and str(i) not in data.get("clearances", {}):
            edge[3] = round(min(widths) * 10)
        line = LineString(edge_points(data,edge))
        for n in refs:
            legacy[n].append((i,line))
    inv.ways = inv.roads
    covered, ports, opposing = main_ports(corridors(ASSETS),inv,ASSETS)
    candidates = slices(spans,inv,old,covered,opposing)
    used = {node for _, refs in candidates for node in (refs[0],refs[-1])}
    trial = [[n,k,s,*inv.coords[n]] for n in used for k,s in ports.get(n,{}).items() if k in data["main"]]
    with tempfile.TemporaryDirectory() as tmp:
        source, result = Path(tmp)/"proposed.json", Path(tmp)/"verified.json"
        write(source,trial)
        subprocess.run(["node","tools/sample_local_street_anchors.mjs",str(ASSETS),str(source),str(result)],check=True)
        portals = read(result)
    anchors = set(legacy) | set(node_ix) | {p[0] for p in portals}
    forward, reverse = defaultdict(list), defaultdict(list)
    for s,refs in candidates:
        a,b = refs[0],refs[-1]
        flag = direction(s["tags"])
        for start,end,ok in ((a,b,flag & 1),(b,a,flag & 2)):
            if ok:
                forward[start].append(end)
                reverse[end].append(start)
    def reachable(arcs):
        seen = set(anchors)
        stack = list(seen)
        while stack:
            for n in arcs[stack.pop()]:
                if n not in seen:
                    seen.add(n)
                    stack.append(n)
        return seen
    connected = reachable(forward) & reachable(reverse)
    interior = data.setdefault("interiorJunctions", {})
    def add_node(n):
        if n not in node_ix:
            node_ix[n] = len(nodes)
            nodes.append([*(round(q*10) for q in inv.coords[n]),n])
        index = node_ix[n]
        for edge,line in legacy.get(n, ()):
            if index in edges[edge][:2]:
                continue
            rows = interior.setdefault(str(edge),[])
            if all(k != index for k,_ in rows):
                station = round(line.project(Point(inv.coords[n])),3)
                if .05 < station < line.length-.05:
                    rows.append([index,station])
                    rows.sort(key=lambda p:p[1])
        return index
    inserted = set()
    edge_keys = {(ways[e[2]][0],nodes[e[0]][2],nodes[e[1]][2]) for e in edges}
    for s,refs in sorted(candidates, key=lambda pair:(pair[0]["way"],pair[1][0])):
        a,b = refs[0],refs[-1]
        if a not in connected or b not in connected or a == b or (s["way"],a,b) in edge_keys:
            continue
        way,t = s["way"],s["tags"]
        flag = direction(t)
        name = t.get("name:zh") or t.get("name") or "居住街道"
        if name not in name_ix:
            name_ix[name] = len(data["names"])
            data["names"].append(name)
        if way not in way_ix:
            count = int(number(t.get("lanes"), max(1, round(s["width"]/3.4))))
            if flag == 3:
                fwd = int(number(t.get("lanes:forward"),max(1,(count+1)//2)))
                back = int(number(t.get("lanes:backward"),max(1,count-fwd)))
            else:
                fwd,back = (count,0) if flag == 1 else (0,count)
            way_ix[way] = len(ways)
            ways.append([way,name_ix[name],flag | s["rank"] << 2,fwd,back])
        coords = [[round(x*10),round(z*10)] for x,z in LineString([inv.coords[n] for n in refs]).simplify(.10).coords]
        deltas = [d for p,q in pairwise(coords[:-1]) for d in (q[0]-p[0],q[1]-p[1])]
        edges.append([add_node(a),add_node(b),way_ix[way],round(s["width"]*10),*deltas])
        edge_keys.add((way,a,b))
        inserted.update((a,b))
    existing_ports = {(r[0],r[1],r[2]) for r in data["ports"]}
    for n,k,s,y,error in portals:
        if n in inserted:
            row = [node_ix[n],data["main"].index(k),s,y,error]
            if tuple(row[:3]) not in existing_ports:
                data["ports"].append(row)
    turns = {tuple(r) for r in data["turns"]}
    for node in inserted:
        for before,after,rule in inv.restrictions.get(node,[]):
            if before in way_ix and (after in way_ix or rule.startswith("only_")):
                code = 4 if rule == "only_u_turn" else 2 if rule.startswith("only_") else 3 if rule == "no_u_turn" else 1
                turns.add((node_ix[node],way_ix[before],way_ix.get(after,-1),code))
    data["turns"] = sorted(turns)
    if published and len(published["edges"]) > prefix:
        # A corrected short spur must not renumber unrelated saved show entrances.
        def identity(item,graph):
            a,b,w=item[:3]
            return graph["ways"][w][0],graph["nodes"][a][2],graph["nodes"][b][2]
        previous = {identity(row,published):i for i,row in enumerate(published["edges"][prefix:],prefix)}
        appended, free = [None]*(len(edges)-prefix),[]
        for row in edges[prefix:]:
            place = previous.get(identity(row,data))
            if place is None or place>=len(edges) or appended[place-prefix] is not None:
                free.append(row)
            else:
                appended[place-prefix]=row
        queue = iter(free)
        edges[prefix:] = [next(queue) if row is None else row for row in appended]
    margins = data.setdefault("cycleMargins",{})
    for s in spans:
        left,right = cycle_margins(s)
        if (left or right) and s["way"] in way_ix:
            margins[str(s["way"])] = [round(left*10),round(right*10)]
    return data


def cycle_margins(span):
    t = span["tags"]
    estimate = min(1.8,max(0,(span["width"]-3)/2))
    left = t.get("cycleway:left") in {"lane","opposite_lane"} or t.get("cycleway") == "opposite_lane"
    right = t.get("cycleway:right") == "lane"
    if t.get("cycleway") == "lane":
        right = True
        left |= direction(t) == 3
    return (estimate if left else 0), (estimate if right else 0)


def west_huaihai_center(inv):
    """The paired OSM axes occupy one continuous asphalt bed in the municipal image."""
    from shapely.ops import substring
    decks, centerlines = [],[]
    for south,north in [(1073705841,66393995),(1226118463,66393995),(682286684,1074722380)]:
        a,b = [LineString([inv.coords[n] for n in inv.roads[way][0]]) for way in (south,north)]
        lengths = sorted({0,a.length,*[a.project(Point(p)) for p in a.coords],
                          *[a.project(Point(p)) for p in b.coords],*range(2,math.ceil(a.length),2)})
        pairs, middle = [],[]
        for station in lengths:
            p = a.interpolate(station)
            q = b.interpolate(b.project(p))
            pairs.append((p.coords[0],q.coords[0]))
            middle.append(((p.x+q.x)/2,(p.y+q.y)/2))
        for (p,q),(u,v) in pairwise(pairs):
            shape = Polygon([p,q,v,u])
            if shape.area > .03:
                decks.append(shapely.make_valid(shape))
        if south == 682286684:
            # Thin yellow separation is visible between side-street mouths
            # in the Xinhua–Huashan block. Leave the crossings open.
            line = LineString(middle)
            for start,end in ((45,174),(217,265)):
                centerlines.append(substring(line,start,end))
    islands = shapely.union_all(inv.islands)
    return shapely.union_all(decks).difference(islands),centerlines


def registered_surfaces(heritage):
    """Existing native street kits and older Wukang sidewalks retain ownership."""
    from shapely.ops import substring
    import subprocess
    import tempfile
    native, covered = [], []
    names = ("yuyuan-changle-huashan", "yanan-central", "xintiandi-jingan")
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run(["node","tools/sample_street_edges.mjs",str(ASSETS),tmp,*names],check=True)
        for name in names:
            for a,b in pairwise(read(Path(tmp)/f"{name}.json")):
                if not (a[8] and b[8]) or math.dist((a[1],a[2]),CENTER)>RADIUS+25:
                    continue
                def point(sample,offset):
                    return sample[1]-sample[4]*offset,sample[2]+sample[3]*offset
                shape = Polygon([point(a,a[6]),point(b,b[6]),point(b,b[7]),point(a,a[7])])
                if shape.area>.01:
                    native.append(shapely.make_valid(shape))
    for name in names:
        folder = ASSETS / "routes" / name
        for tile in read(folder/"junctions.json")["tiles"]:
            for group, dest in ((tile[2],native),(tile[3],covered)):
                for rings in group:
                    outer, *holes = [[p[:2] for p in ring] for ring in rings]
                    if len(outer) >= 3:
                        p = shapely.make_valid(Polygon(outer, holes))
                        if AREA.intersects(p):
                            dest.append(p)
    for way, (deltas,cuts,*_) in heritage["roads"].items():
        x = z = 0
        points = []
        for dx,dz in zip(deltas[::2],deltas[1::2]):
            x += dx
            z += dz
            points.append((x/10,z/10))
        line = LineString(points)
        props = heritage["sections"][int(way)]
        limits = [0,*[c/10 for c in cuts],line.length]
        for a,b in zip(limits[::2],limits[1::2]):
            if b-a > .2:
                leg = substring(line,a,b)
                covered.append(leg.buffer(props["width"]/2+max(props["walkLeft"],props["walkRight"])+.05,
                                          cap_style="flat",join_style="mitre"))
    return shapely.union_all(native), shapely.union_all(covered)


def ground_buildings():
    data = json.loads(gzip.decompress((ASSETS/"streets/hengfu/blocks.json.gz").read_bytes()))
    landmarks = [e for e in read(ASSETS/"city-world/landmarks/catalog.json")["entries"]
                 if "walls" in e and Point(e["center"]).distance(Point(CENTER)) < RADIUS+150]
    replaced = set(data["suppressed"]) | {r[5] for r in data["rows"]} | {i for e in landmarks for i in e.get("replaceIds",[])}
    manifest = Path("src/wukang-building-tiles.json")
    district, district_ids = [],set()
    for key,revision in (read(manifest) if manifest.exists() else {}).items():
        tx,tz=map(int,key.split("_"))
        tile = json.loads(gzip.decompress((ASSETS/f"streets/hengfu/buildings/{key}.{revision}.json.gz").read_bytes()))
        district_ids.update(tile["remove"])
        for way,_,base,_,rings,_ in tile["rows"]:
            district_ids.add(way)
            if base >= .5:
                continue
            polygons = []
            for values in rings:
                x,z=tx*10240,tz*10240
                points=[]
                for dx,dz in zip(values[::2],values[1::2]):
                    x+=dx;z+=dz
                    points.append((x/10,z/10))
                polygons.append(points)
            district.append(polygons)
    replaced.update(district_ids)
    shapes = []
    def add(outline, holes):
        if len(outline) >= 3:
            shape = shapely.make_valid(Polygon(outline, holes))
            if AREA.intersects(shape):
                shapes.append(shape)
    for key in cells(AREA.bounds):
        path = ASSETS/"city-world/tiles"/f"{key[0]}_{key[1]}.json"
        if path.is_file():
            for _,outline,base,_,holes,way,*_ in read(path)["b"]:
                if base < .5 and way not in replaced:
                    add(outline,holes)
    for _,outline,base,_,holes,way,*_ in data["rows"]:
        if base < .5 and way not in district_ids:
            add(outline,holes)
    for outer,*holes in district:
        add(outer,holes)
    for entry in landmarks:
        for base,_,ring,holes in entry["walls"]:
            if base < .5:
                add(ring,holes)
    return shapely.union_all(shapes)


def fit_road_clearances(data, spans, buildings, fences):
    import numpy as np
    from build_local_street_network import nearest_distances
    from local_carriageway_clearance import edge_points, measure_clearances
    by_way = defaultdict(list)
    for s in spans:
        by_way[s["way"]].append(s)
    solids = [*parts(buildings,"Polygon"),*fences]
    indices, lines, widths = [],[],[]
    for i,row in enumerate(data["edges"]):
        way = data["ways"][row[2]][0]
        if way not in by_way or str(i) in data.get("clearances",{}):
            continue
        line = LineString(edge_points(data,row))
        if not AREA.covers(line):
            continue
        indices.append(i); lines.append(line); widths.append(row[3]/10)
    ds = nearest_distances(np.array(lines,dtype=object),solids)
    selected = [(i,line,width,distance) for i,line,width,distance in zip(indices,lines,widths,ds)
                if distance < width/2+.18]
    small = {"nodes":data["nodes"],"ways":[],"edges":[]}
    mapping, specs = [],{}
    for index,line,width,distance in selected:
        edge = data["edges"][index]
        guaranteed = max(1,math.floor(max(.1,distance-.30)*20))
        if guaranteed >= edge[3]:
            continue
        key=len(mapping)
        mapping.append(index)
        specs[key]=[(0,width,line)]
        small["ways"].append([key])
        small["edges"].append([*edge[:2],key,guaranteed,*edge[4:]])
        edge[3]=guaranteed
    profiles = measure_clearances(small,specs,solids)
    data.setdefault("clearances",{}).update({str(mapping[int(i)]):rows for i,rows in profiles.items()})


def cross_sections(inv, spans, mouth, roads):
    painted, crossings = [], []
    nodes = {}
    for s in spans:
        for n in s["ns"]:
            if n in inv.crossings and (n not in nodes or s["width"] > nodes[n]["width"]):
                nodes[n] = s
    traced = []
    for way,(refs,t) in inv.paths.items():
        if t.get("footway") != "crossing" and t.get("cycleway") != "crossing":
            continue
        line = LineString([inv.coords[n] for n in refs])
        if not AREA.intersects(line) or line.distance(mouth) < 12:
            continue
        traced.append(line)
        marked = t.get("crossing:markings") not in {"no","none"} and t.get("crossing") not in {"unmarked","informal"}
        for part in parts(line.intersection(roads), "LineString"):
            if 2 < part.length < 60:
                crossings.append(part)
                if marked and t.get("cycleway") != "crossing":
                    painted.append(part)
    traced = shapely.STRtree(traced)
    for n,s in nodes.items():
        p = Point(inv.coords[n])
        if not AREA.contains(p) or p.distance(mouth)<22 or len(traced.query(p,predicate="dwithin",distance=5)):
            continue
        line = s["line"]
        d = line.project(p)
        a,b = line.interpolate(max(0,d-1)),line.interpolate(min(line.length,d+1))
        length = max(.01,a.distance(b))
        nx,nz = -(b.y-a.y)/length,(b.x-a.x)/length
        half = s["width"]/2
        cross = LineString([(p.x-nx*half,p.y-nz*half),(p.x+nx*half,p.y+nz*half)])
        crossings.append(cross)
        t = inv.crossings[n]
        if t.get("crossing:markings") in {"yes","zebra","lines","ladder"} or t.get("crossing") in {"marked","zebra"}:
            painted.append(cross)
    return painted, crossings


def road_markings(spans, mouth, excluded, known):
    """Mark only recorded multi-lane streets and mapped cycle margins. Leave junction mouths open."""
    markings = []
    by_node = defaultdict(list)
    for s in spans:
        for n in (s["ns"][0],s["ns"][-1]):
            by_node[n].append(s)
    from shapely.ops import substring
    for s in spans:
        way, line, t = s["way"],s["line"],s["tags"]
        name = t.get("name")
        if not name or way in known or t.get("lane_markings") == "no" or not ground_way(t,way):
            continue
        lanes = int(number(t.get("lanes"),0))
        if not (lanes > 1 and (s["rank"] or t.get("lane_markings") == "yes") or name == "淮海西路"):
            continue
        lo,hi = -s["width"]/2,s["width"]/2
        marks = []
        left_margin,right_margin = cycle_margins(s)
        if left_margin:
            lo += left_margin
            marks.append((lo,0))
        if right_margin:
            hi -= right_margin
            marks.append((hi,0))
        if lanes > 1:
            backward = int(number(t.get("lanes:backward"),lanes//2)) if direction(t)==3 else 0
            for i in range(1,lanes):
                marks.append((lo+(hi-lo)*i/lanes,1 if i==backward else 2))
        trims = []
        for n in (s["ns"][0],s["ns"][-1]):
            arms = [p for p in by_node[n] if p["tags"].get("name") != name and ground_way(p["tags"],p["way"])]
            trims.append(max([0,*[p["width"]/2+1.2 for p in arms]]))
        if line.length < sum(trims)+1:
            continue
        center = substring(line,trims[0],line.length-trims[1])
        for lateral,kind in marks:
            if "sections" in s:
                stripe = section_line(s["sections"],.5+lateral/s["width"])
                offset = substring(stripe,trims[0]/line.length,1-trims[1]/line.length,normalized=True)
            else:
                offset = center.offset_curve(lateral,join_style="mitre")
            if offset.is_empty:
                continue
            for part in parts(offset.intersection(AREA).difference(mouth.buffer(3)), "LineString"):
                for seg in parts(part.difference(excluded),"LineString"):
                    if seg.length >= .4:
                        markings.append((kind,seg))
    return markings


def generate(pbf, mask=None, base=None):
    inv = Inventory()
    inv.apply_file(str(pbf),locations=True,idx="flex_mem")
    survey = read(SURVEYS/"wukang-road-sections.json")
    heritage = read(SURVEYS/"hengfu-streets.json")
    heritage["sections"] = {int(k):v for k,v in heritage["sections"].items()}
    spans = split_roads(inv,sections(inv,survey["maintenance"]),heritage)
    profiles = register_frontages(inv,spans,read(SURVEYS/"wukang-curbs.json"))
    road_rows = road_assets(inv,spans)
    network=extend_network(inv,spans,base)
    connect_returning_lanes(network,inv,spans)
    mouth_spec = heritage["junctions"]["47451483"]
    mouth = Polygon(mouth_spec["pavement"])
    native, occupied = registered_surfaces(heritage)
    original = shapely.union_all([mouth,native,*[s["paved"] if "paved" in s else
                                 s["line"].buffer(s["width"]/2,cap_style="flat",join_style="mitre") for s in spans]])
    west_center, median_marks = west_huaihai_center(inv)
    asphalt = original.union(west_center)
    # A small corner radius joins meeting kerbs without inventing shoulders along straight streets.
    merged = asphalt.buffer(1.8,quad_segs=3).buffer(-1.8,quad_segs=3)
    road = shapely.union_all([asphalt,merged]).intersection(AREA)
    if mask:
        mask.write_bytes(road.wkb)
    aprons = [p for p in parts(road.difference(asphalt),"Polygon") if p.area > .65]
    paths = []
    for s in spans:
        if "walkEnvelope" in s:
            paths.append(s["walkEnvelope"])
            continue
        for sign,depth in zip((-1,1),s["walk"]):
            if depth > .4:
                paths.append(s["line"].buffer(sign*(s["width"]/2+depth),single_sided=True,join_style="mitre"))
    for nodes,t in inv.paths.values():
        if t.get("access") == "private" or t.get("foot") == "no" or t.get("footway") == "crossing" or t.get("cycleway") == "crossing":
            continue
        line = LineString([inv.coords[n] for n in nodes])
        if AREA.intersects(line):
            width = number(t.get("width"),1.8 if t["highway"] in {"path","steps","footway"} else 2.6)
            paths.append(line.buffer(min(12,width)/2,cap_style="round",join_style="round",quad_segs=2))
    buildings = ground_buildings()
    registered_lane_edges(network,profiles)
    fit_road_clearances(network,spans,buildings,inv.fences)
    write(ASSETS/"local-streets/network.json",network)
    sidewalks = shapely.union_all(paths).intersection(AREA).difference(road).difference(occupied).difference(buildings)
    painted,crossings = cross_sections(inv,spans,mouth,road)
    observed = [LineString([row[:2],row[2:4]]) for row in mouth_spec["crossings"]]
    # Existing five surveyed zebra patterns are drawn by their original Wukang
    # way. Only their corner sidewalks and lowered kerbs are produced here.
    ramp_area = shapely.union_all([line.buffer(2.05,quad_segs=3) for line in crossings+observed])
    boundary = road.boundary
    boundary_index = shapely.STRtree(list(parts(boundary,"LineString")))
    core_kerbs = boundary.intersection(sidewalks.buffer(.10)).difference(ramp_area)
    ramps = sidewalks.intersection(ramp_area)
    sidewalks = sidewalks.difference(ramp_area)
    known = set(heritage["sections"]) | set(map(int,read(SURVEYS/"district-junctions.json")["roads"]))
    markings = road_markings(spans,mouth,native.union(occupied).union(ramp_area),known)
    markings.extend((3,line) for l in median_marks for line in parts(l.difference(ramp_area.buffer(1.4)),"LineString"))

    # Cell-local signed decimetres keep shared edges identical across both renderers.
    size = 256
    buckets = defaultdict(lambda:[[],[],[],[],[],[],[],[]])
    def keys(shape):
        left,top,right,bottom = shape.bounds
        for x in range(math.floor(left/size),math.floor(right/size)+1):
            for z in range(math.floor(top/size),math.floor(bottom/size)+1):
                yield x,z
    def encoded(coords,key,loop=False):
        pts = []
        for x,z in coords:
            value = (round(x*10)-key[0]*size*10,round(z*10)-key[1]*size*10)
            if not pts or pts[-1] != value:
                pts.append(value)
        if loop and len(pts)>1 and pts[-1]==pts[0]:
            pts.pop()
        return [v for point in pts for v in point]
    def polygons(geometry,column):
        for original in parts(geometry,"Polygon"):
            if original.area < .20:
                continue
            for key in keys(original):
                tile = box(key[0]*size,key[1]*size,(key[0]+1)*size,(key[1]+1)*size)
                for p in parts(original.intersection(tile).simplify(.075,preserve_topology=True),"Polygon"):
                    if p.area < .20:
                        continue
                    rings = [encoded(ring.coords,key,True) for ring in [p.exterior,*p.interiors]]
                    if len(rings[0]) < 6:
                        continue
                    rings = [r for r in rings if len(r)>=6]
                    if column == 3:
                        for k,r in enumerate(rings):
                            vals = []
                            for x,z in zip(r[::2],r[1::2]):
                                pt = Point(key[0]*size+x/10,key[1]*size+z/10)
                                edge = boundary_index.geometries[boundary_index.nearest(pt)]
                                y = .057+.099*min(1,edge.distance(pt)/1.55)
                                vals.extend((x,z,round(y*1000)))
                            rings[k]=vals
                    buckets[key][column].append(rings)
    polygons(sidewalks,0)
    polygons(shapely.union_all(aprons),2)
    polygons(ramps,3)
    # These complete registered footprints replace the usual symmetric OSM street mesh.
    detailed = [s for s in spans if "paved" in s]
    polygons(shapely.union_all([west_center.difference(original),*[s["paved"] for s in detailed if s["rank"]==1]]),6)
    polygons(shapely.union_all([s["paved"] for s in detailed if s["rank"]==0]),7)
    for line in parts(core_kerbs,"LineString"):
        if line.length < .35:
            continue
        for key in keys(line):
            for p in parts(line.intersection(box(key[0]*size,key[1]*size,(key[0]+1)*size,(key[1]+1)*size)),"LineString"):
                pts = encoded(p.simplify(.065).coords,key)
                if len(pts)>=4:
                    buckets[key][1].append(pts)
    for line in painted:
        mid = line.interpolate(.5,normalized=True)
        key = math.floor(mid.x/size),math.floor(mid.y/size)
        buckets[key][4].append(encoded([line.coords[0],line.coords[-1]],key))
    for kind,line in markings:
        mid = line.interpolate(.5,normalized=True)
        key = math.floor(mid.x/size),math.floor(mid.y/size)
        buckets[key][5].append([kind,*encoded(line.simplify(.06).coords,key)])
    names = {s["tags"].get("name") for s in spans if s["tags"].get("name")}
    metadata = {"center":CENTER,"radius":RADIUS,"streets":len(names),"roadWays":len({s["way"] for s in spans}),
                "publicAndAccessLengthM":round(sum(s["line"].intersection(AREA).length for s in spans)),
                "sidewalkAreaM2":round(sidewalks.area+ramps.area),"mappedCrossings":len(crossings),
                "additionalZebras":len(painted),"measuredRows":len({i for s in spans for i in s["rows"]}),
                "roadGeometrySha256":hashlib.sha256(road.wkb).hexdigest()}
    output = {"size":size,"survey":metadata,"roads":road_rows,"owned":[w for w,(ns,_) in inv.paths.items() if AREA.intersects(LineString([inv.coords[n] for n in ns]))],
              "cells":[[x,z,*layers] for (x,z),layers in sorted(buckets.items())]}
    write(ASSETS/"streets/hengfu/pavements.json.gz",output)
    print(metadata)


def refresh_registered_widths(pbf):
    inv = Inventory()
    inv.apply_file(str(pbf), locations=True, idx="flex_mem")
    survey = read(SURVEYS/"wukang-road-sections.json")
    heritage = read(SURVEYS/"hengfu-streets.json")
    heritage["sections"] = {int(k): v for k, v in heritage["sections"].items()}
    spans = split_roads(inv, sections(inv, survey["maintenance"]), heritage)
    pieces = tiled_spans(spans)
    def key(row):
        return row[5], tuple(row[2][0]), tuple(row[2][-1]), row[1]
    measured = {key(r) for rows in pieces.values() for r in rows if len(r)>7 and r[7]}
    file = ASSETS/"streets/hengfu/pavements.json.gz"
    data = json.loads(gzip.decompress(file.read_bytes()))
    for row in data["roads"]:
        paved = bool(row[6:7] and row[6])
        measured_width = key(row) in measured
        row[6:] = [int(paved), int(measured_width)] if paved or measured_width else []
    write(file, data)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pbf",type=Path)
    parser.add_argument("--mask",type=Path,help="Optional local WKB for street-facing building clearance checks")
    parser.add_argument("--network-base",type=Path,help="Optional published network before this district was appended")
    parser.add_argument("--refresh-width-registration", action="store_true")
    args = parser.parse_args()
    if args.refresh_width_registration:
        refresh_registered_widths(args.pbf)
    else:
        generate(args.pbf,args.mask,args.network_base)
