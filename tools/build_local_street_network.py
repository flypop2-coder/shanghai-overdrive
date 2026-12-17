"""Build supplemental public motor streets on the Shanghai scenery tiles without changing the 23 main courses.

python tools/build_local_street_network.py --pbf shanghai-20261129.osm.pbf
Uses the exact OSM PBF, built city-world tiles and surveyed WGS84 inputs from build_city_network.py.
Dependencies are pyosmium, Shapely 2, and NumPy. A Node.js helper checks each actual game deck.
"""

from __future__ import annotations

import argparse
from collections import Counter, defaultdict
import gzip
from heapq import heapify, heappop, heappush
from itertools import pairwise
import hashlib
import json
import math
from pathlib import Path
import subprocess
import tempfile

import numpy as np
import osmium
import shapely
from shapely.geometry import LineString, Point, Polygon
from shapely.strtree import STRtree

from build_city_network import load_courses, project
from build_suzhou_bridge_network import add_street_ports
from lianhua_campus_access import lianhua_approach
from fengxian_school_approach import GRADED_BRIDGES, SURVEY as SCHOOL, school_approach
from build_district_road_sections import district_polygons, way_sections
from build_ground_road_joins import wukang_surveyed_widths

ROOT = Path(__file__).resolve().parents[1]
SURFACE_BRIDGES = {way for span in json.loads((ROOT / "src/hongkou-bridges.json").read_text()).values() for way in span}
SURFACE_BRIDGES.update(GRADED_BRIDGES)
SURFACE_BRIDGES.update(map(int,json.loads((ROOT / "src/district-creek-bridges.json").read_text())))
DISTRICT_DECKS=json.loads((ROOT/'tools/surveys/district-bridge-decks.json').read_bytes())
DRIVING_DECKS=(set(map(int,DISTRICT_DECKS['ways']))
               - set(map(int,DISTRICT_DECKS['navigationExcluded']))
               - set(map(int,DISTRICT_DECKS.get('groundApproaches',[]))))
WATER_SPANS=SURFACE_BRIDGES | DRIVING_DECKS
# These individually verified operations take precedence over a stale generic
# OSM one-way tag, retaining vehicle access, turn restrictions and gates.
TWO_WAY_STREETS={int(w) for w,obs in json.loads((ROOT/'tools/surveys/district-road-observations.json').read_bytes())['ways'].items()
                 if obs.get('motorDirection') == 'both'}
MOTOR = {
    "primary",
    "primary_link",
    "secondary",
    "secondary_link",
    "tertiary",
    "tertiary_link",
    "unclassified",
    "residential",
    "living_street",
}
NO_MOTOR = {
    "no",
    "private",
    "customers",
    "delivery",
    "destination",
    "agricultural",
    "forestry",
    "permissive:private",
    "permit",
    "official",
    "emergency",
    "bus",
    "psv",
    "taxi",
    "military",
}
SOLID = {
    "fence",
    "wall",
    "retaining_wall",
    "city_wall",
    "guard_rail",
    "jersey_barrier",
    "hedge",
    "ditch",
}
CLOSED = SOLID | {
    "bollard",
    "block",
    "chain",
    "gate",
    "lift_gate",
    "swing_gate",
    "sliding_gate",
    "bus_trap",
    "cycle_barrier",
    "sump_buster",
    "cattle_grid",
    "turnstile",
    "stile",
    "log",
    "kerb",
    "spikes",
    "wedge",
}
GROUND = {"", "no", "0"}
FALLBACK_NAME = {
    "living_street": "生活街道",
    "residential": "居住街道",
    "service": "通行便道",
}
MAX_FEEDER_DISTANCE = 1350
GAP_TOLERANCE = 1.02


def read(path):
    return json.loads(Path(path).read_text())


def write(path, obj):
    Path(path).write_text(
        json.dumps(obj, separators=(",", ":"), ensure_ascii=False, allow_nan=False)
        + "\n"
    )


def car_access(tags):
    value = next(
        (
            tags[k]
            for k in ("motorcar", "motor_vehicle", "vehicle", "access")
            if k in tags
        ),
        "",
    )
    return value


def ground_way(t, way=None):
    hw = t.get("highway", "")
    if hw not in MOTOR and not (
        hw == "service"
        and t.get("name")
        and car_access(t) in ("yes", "designated", "permissive")
        and not t.get("service")
    ):
        return False
    if car_access(t) in NO_MOTOR or any(
        t.get(k + ":conditional")
        for k in ("motorcar", "motor_vehicle", "vehicle", "access", "oneway")
    ):
        return False
    if ((way in SURFACE_BRIDGES and t.get("layer","0") in ("0","1")) or way in DRIVING_DECKS) and t.get("bridge") in ("yes","viaduct","flyover"):
        t = {k: v for k, v in t.items() if k not in ("bridge", "layer")}
    if t.get("oneway") in ("reversible", "alternating") or any(
        t.get(k, "") not in GROUND for k in ("bridge", "tunnel", "layer", "covered")
    ):
        return False
    return (
        t.get("area") != "yes"
        and t.get("location") not in ("underground", "underwater", "overhead", "indoor")
        and t.get("access:lanes") != "no"
        and t.get("service")
        not in ("driveway", "parking_aisle", "emergency_access", "drive-through")
        and "公交专用" not in t.get("name", "")
        and not t.get("construction")
        and not t.get("proposed")
    )


def direction(t):
    v = t.get(
        "oneway:motorcar",
        t.get(
            "oneway:motor_vehicle",
            t.get(
                "oneway",
                "yes" if t.get("junction") in ("roundabout", "circular") else "no",
            ),
        ),
    )
    forward = (
        v not in ("-1", "reverse")
        and t.get("motor_vehicle:forward", t.get("vehicle:forward")) not in NO_MOTOR
    )
    backward = (
        v not in ("yes", "true", "1")
        and t.get("motor_vehicle:backward", t.get("vehicle:backward")) not in NO_MOTOR
    )
    return int(forward) | (int(backward) << 1)


def read_tiles(assets):
    tiles = assets / "city-world" / "tiles"
    specs = defaultdict(list)
    solid = []
    revised = []
    legacy = read(ROOT / "src/drivable-clearance.json")
    city = read(ROOT / "src/district-clearance.json")
    revisions = {int(k.split("/")[0]) for patch in (legacy,city) for k in patch["shells"]}
    revisions.update(map(int,legacy["floors"]))
    revisions.update(map(int,read(ROOT/"tools/surveys/subsurface-building-sites.json")["sites"]))
    def add_building(row):
        if row[5] in revisions:
            revised.append(row)
        elif row[2] < 2.9 and len(row[1]) >= 3:
            solid.append(Polygon(row[1],row[4]))
    water = []
    # These survey rows replace older footprints in the same way as
    # hengfuIndex.tileRows; checking both footprints would put a removed wall
    # back into the measured driving envelope.
    overlay = assets / "streets/hengfu/blocks.json.gz"
    buildings = {"rows": [], "suppressed": []}
    if overlay.exists():
        buildings = json.loads(gzip.decompress(overlay.read_bytes()))
    replaced = set(buildings["suppressed"]) | {r[5] for r in buildings["rows"]}
    surveyed = wukang_surveyed_widths(assets)
    for tx, tz in read(tiles / "index.json")["tiles"]:
        tile = read(tiles / f"{tx}_{tz}.json")
        for rank, width, coords, level, style, way in tile["r"]:
            width = surveyed.get((way, tuple(coords[0]), tuple(coords[-1])), width)
            if (level == 0 or level == 1 and way in SURFACE_BRIDGES or level>0 and way in DRIVING_DECKS) and style == 0 and width >= 3.15 and len(coords) > 1:
                specs[way].append((rank, width, LineString(coords)))
        for ring, holes in tile["w"]:
            if len(ring) >= 3:
                water.append(Polygon(ring, holes))
        for row in tile["b"]:
            if row[5] not in replaced:
                add_building(row)
    for row in buildings["rows"]:
        add_building(row)
    if revised:
        shells = json.loads(subprocess.check_output(
            ["node", str(ROOT / "tools/street_clearance_footprints.mjs")],
            input=json.dumps(revised).encode()))
        solid.extend(Polygon(ring, holes) for ring,holes in shells)
    return specs, water, solid


class Survey(osmium.SimpleHandler):
    def __init__(self, needed):
        super().__init__()
        self.needed = needed
        self.ways = {}
        self.coords = {}
        self.blocked = set()
        self.fences = []
        self.restrictions = defaultdict(list)
        self.viaways = set()
        self.via_relations = []

    def node(self, obj):
        t = obj.tags
        if (
            t.get("barrier") in CLOSED
            or t.get("locked") == "yes"
            or t.get("motor_vehicle", t.get("vehicle", t.get("access", ""))) in NO_MOTOR
        ):
            self.blocked.add(obj.id)

    def way(self, obj):
        barrier = obj.tags.get("barrier") in SOLID
        if not barrier and obj.id not in self.needed:
            return
        ns = []
        pts = []
        for n in obj.nodes:
            if not n.location.valid():
                return
            if ns and n.ref == ns[-1]:
                continue
            ns.append(n.ref)
            pts.append(project(n.lon, n.lat))
        if len(pts) < 2:
            return
        if barrier:
            self.fences.append(LineString(pts))
        if obj.id in self.needed:
            tags=dict(obj.tags)
            if obj.id in TWO_WAY_STREETS:
                tags['oneway:motorcar']='no'
            self.ways[obj.id] = (ns, tags)
            self.coords.update(zip(ns, pts))

    def relation(self, obj):
        t = obj.tags
        if t.get("type") != "restriction" or set(t.get("except", "").split(";")) & {
            "motorcar",
            "motor_vehicle",
            "vehicle",
        }:
            return
        rule = (
            t.get("restriction:motorcar")
            or t.get("restriction:motor_vehicle")
            or t.get("restriction")
            or t.get("restriction:conditional")
        )
        if not rule:
            return
        via = [m for m in obj.members if m.role == "via"]
        src = [m.ref for m in obj.members if m.role == "from" and m.type == "w"]
        dst = [m.ref for m in obj.members if m.role == "to" and m.type == "w"]
        if any(m.type == "w" for m in via):
            intermediates = [m.ref for m in via if m.type == "w"]
            self.viaways.update(intermediates)
            self.via_relations.append((obj.id, rule, src, intermediates, dst,
                len(via) == len(intermediates) and not any("conditional" in tag.k for tag in t)))
            return
        if len(via) == 1 and via[0].type == "n":
            self.restrictions[via[0].ref].extend((a, b, rule) for a in src for b in dst)


def resolve_via_rules(survey, primary_ways, gateways):
    """Retain ordered via-way restrictions only when each turn node is unambiguous."""
    unresolved = set()
    output = []
    for rel, rule, src, via, dst, permanent in survey.via_relations:
        if not (permanent and len(src)==len(dst)==1 and rule.startswith(("only_","no_"))):
            unresolved.update(via)
            continue
        chain=src+via+dst
        if any(w not in survey.ways or w in primary_ways for w in chain):
            unresolved.update(via)
            continue
        roads=[survey.ways[w] for w in chain]
        joins=[set(a[0]).intersection(b[0]) for a,b in pairwise(roads)]
        if any(len(j)!=1 for j in joins):
            unresolved.update(via)
            continue
        refs=[next(iter(j)) for j in joins]
        if len(set(refs))!=len(refs) or any(n in gateways for n in refs):
            unresolved.update(via)
            continue
        # A two-way from/to way that passes through the turn node does not
        # identify the side from which the driver is approaching.
        ends=[(roads[0],refs[0],True),(roads[-1],refs[-1],False)]
        def usable_end(road, node, incoming):
            ns,t = road
            if ns.count(node)!=1:return False
            at=ns.index(node)
            if direction(t)==3:return at in (0,len(ns)-1)
            return (at>0 if incoming else at<len(ns)-1) if direction(t)==1 else (at<len(ns)-1 if incoming else at>0)
        if not all(usable_end(*e) for e in ends):
            unresolved.update(via)
            continue
        good=True
        for (ns,t),a,b in zip(roads[1:-1],refs,refs[1:]):
            if ns.count(a)!=1 or ns.count(b)!=1 or not direction(t)&(1 if ns.index(b)>ns.index(a) else 2):
                good=False
        if good:
            output.append([rel,rule.startswith("only_"),chain,refs])
        else:unresolved.update(via)
    survey.viaways=unresolved
    return output


def corridors(assets):
    cs = load_courses(assets)
    for c in read(assets / "city-world" / "network.json")["links"]:
        # These bridges register exact end nodes after the public, signed ground
        # streets are collected. Keep the existing local approaches and saved IDs.
        if c.get("suzhouBridge"):
            continue
        cs[c["id"]] = {
            **c,
            "ways": set(c.get("sourceWayIds", [])),
            "line": LineString(c["points"]),
        }
    return cs


def suzhou_bridge_surfaces(assets):
    # These hand-built crossings own both the deck and their modelled ramps.
    # The remaining part of a longer OSM approach can still be a local street.
    surfaces = {}
    for link in read(assets / "city-world/network.json")["links"]:
        if not link.get("suzhouBridge"):
            continue
        width = max(max(-left,right) for _,left,right,*_ in link["carriageway"]["rows"])
        surface = LineString(link["points"]).buffer(width+.25,cap_style="flat").buffer(.15)
        for way in link["sourceWayIds"]:
            surfaces[way] = surface
    return surfaces


def main_ports(cs, survey, assets):
    covered = set()
    ports = defaultdict(dict)
    opposing = set()
    closed = {}
    for key in cs:
        candidates = assets / "routes" / key / "cross-sections.json"
        if candidates.is_file():
            closed[key] = [
                r
                for r in read(candidates).get("access", [])
                if r.get("motorVehicle") == "no"
            ]
    for key, c in cs.items():
        axis = c["line"]
        opposing.update(c.get("opposingWayIds", []))
        for oid in c["ways"]:
            if oid not in survey.ways:
                continue
            ns, t = survey.ways[oid]
            shape = shapely.points([survey.coords[n] for n in ns])
            ss = shapely.line_locate_point(axis, shape)
            offset = shapely.distance(axis, shape)
            for i, (a, b) in enumerate(pairwise(ns)):
                original = math.dist(survey.coords[a], survey.coords[b])
                delta = abs(ss[i + 1] - ss[i])
                if c.get("closed"):
                    delta = min(delta, axis.length - delta)
                if (
                    original < 0.01
                    or max(offset[i], offset[i + 1]) > 14
                    or not 0.72 * original < delta < 1.20 * original
                ):
                    continue
                covered.add((oid, min(a, b), max(a, b)))
                if not ground_way(t):
                    continue
                for j, n in ((i, a), (i + 1, b)):
                    station = float(ss[j])
                    if (
                        offset[j] > 2.9
                        or n in survey.blocked
                        or n in survey.restrictions
                    ):
                        continue
                    if any(
                        v["from"] - 0.1 <= station <= v["to"] + 0.1
                        for v in closed.get(key, [])
                    ):
                        continue
                    ports[n][key] = station
    return covered, ports, opposing


def nearest_distances(segments, obstacles):
    if not obstacles:
        return np.full(len(segments), 30.0)
    # The 27m cap is larger than any included carriageway half-width.
    ix, ds = STRtree(obstacles).query_nearest(
        segments, all_matches=False, max_distance=27.0, return_distance=True
    )
    distances = np.full(len(segments), 27.0)
    distances[ix[0]] = ds
    return distances


def exposed_water(water, specs):
    # The water polygons extend under both bridge decks and their abutments.
    # Keep water collision everywhere beyond those mapped road surfaces.
    passages = [g.buffer(width / 2 + 1, cap_style="square") for w in WATER_SPANS
                for _, width, g in specs.get(w, [])]
    if not passages:
        return water
    decks = shapely.union_all(passages)
    return [body.difference(decks) if decks.intersects(body) else body for body in water]


def north_bund(x, z):
    # Allow the public one-way loop north of the old race corridor to reach
    # Gaoyang Road and return via East Changzhi Road.
    return -1650 <= x <= 1600 and -4096 <= z <= -2170


def build(args):
    audit = {} if getattr(args,"audit_stages",None) else None
    previous = read(args.out) if args.out.is_file() else None
    assets = args.assets
    cs = corridors(assets)
    bridge_surfaces = suzhou_bridge_surfaces(assets)
    specs, water, buildings = read_tiles(assets)
    sections = way_sections()
    district = shapely.union_all([*district_polygons().values(), school_approach(), lianhua_approach()])
    shapely.prepare(district)
    wanted = set(specs) | set.union(*(c["ways"] for c in cs.values()))
    if audit is not None:
        audit["paint"] = sorted(set(specs))
    data = Survey(wanted)
    data.apply_file(str(args.pbf), locations=True)
    covered, candidates, opp = main_ports(cs, data, assets)
    via_rules=resolve_via_rules(data,set.union(*(c["ways"] for c in cs.values())),candidates)
    # A later authored Huashan Road deck now draws several opposing directions.
    # Keep the published local navigation on their exact original OSM spans.
    published_opposing = defaultdict(set)
    for a, b, w, *_ in (previous or {}).get('edges', []):
        way = previous['ways'][w][0]
        if way not in opp or way not in data.ways:
            continue
        ns = data.ways[way][0]
        lo, hi = ns.index(previous['nodes'][a][2]), ns.index(previous['nodes'][b][2])
        published_opposing[way].update(pairwise(ns[lo:hi+1]))
    stats = Counter()
    links = []
    desc = {}
    cache = []
    for oid, (ns, t) in sorted(data.ways.items()):
        if (
            oid not in specs
            or (oid in opp and oid not in published_opposing)
            or oid in data.viaways
            or not ground_way(t, oid)
            or not direction(t)
        ):
            continue
        rows = specs[oid]
        paint = shapely.union_all([g for _, _, g in rows])
        rank = min(r for r, w, g in rows)
        width = min(w for r, w, g in rows)
        allowed = paint.buffer(GAP_TOLERANCE, quad_segs=3)
        shapely.prepare(allowed)
        index = []
        coords = []
        for a, b in pairwise(ns):
            if (
                a in data.blocked
                or b in data.blocked
                or (oid, min(a, b), max(a, b)) in covered
                or (oid in opp and (a,b) not in published_opposing[oid])
            ):
                continue
            pa, pb = data.coords[a], data.coords[b]
            if math.dist(pa, pb) < 0.17:
                continue
            index.append((a, b))
            coords.append([pa, pb])
        if not coords:
            continue
        segments = shapely.linestrings(coords)
        rendered = shapely.covers(allowed, segments)
        for (a, b), g, ok in zip(index, segments, rendered):
            if oid in bridge_surfaces and bridge_surfaces[oid].covers(g):
                continue
            if ok:
                cache.append((oid, a, b, width, g))
            else:
                stats["unpaintedRawPairs"] += 1
        flags = direction(t)

        def number(tag, default):
            try:
                return max(0, min(12, int(t.get(tag, default))))
            except (TypeError, ValueError):
                return default

        typical = SCHOOL["motorLanesPerCarriageway"] if oid in SCHOOL["frontage"] else max(1, round(width / 3.3))
        total = number("lanes", typical)
        forward = (
            number(
                "lanes:forward",
                total if flags == 1 else 0 if flags == 2 else max(1, (total + 1) // 2),
            )
            if flags & 1
            else 0
        )
        back = (
            number("lanes:backward", total if flags == 2 else max(1, total - forward))
            if flags & 2
            else 0
        )
        if oid in sections:
            _, road_forward, road_opposing, *_ = sections[oid]
            forward = road_forward if flags & 1 else 0
            back = road_opposing if flags & 2 else 0
        desc[oid] = [
            t.get("name:zh")
            or t.get("name")
            or FALLBACK_NAME.get(t["highway"], "市区道路"),
            flags | (rank << 2),
            forward,
            back,
        ]
    if audit is not None:
        audit["candidate"] = sorted({e[0] for e in cache})
    segments = np.array([e[4] for e in cache], dtype=object)
    hard = np.minimum.reduce(
        [nearest_distances(segments, r) for r in [exposed_water(water, specs), buildings, data.fences]]
    )
    for (oid, a, b, width, geom), d in zip(cache, hard):
        # Keep a full ordinary car clear of water, closed fences and buildings. Reduce usable width where the artwork pinches.
        useful = math.floor(min(width / 2, d - 0.30) * 20 + 1e-7)
        if useful < 30:
            stats["solidOrWaterPairs"] += 1
            continue
        links.append((oid, a, b, useful, geom.length))
    if audit is not None:
        audit["clear"] = sorted({e[0] for e in links})
    by_node = defaultdict(list)
    for row in links:
        _, a, b, _, d = row
        by_node[a].append((b, d))
        by_node[b].append((a, d))
    trial = [
        [n, k, s, *data.coords[n]]
        for n, rr in sorted(candidates.items())
        if n in by_node
        for k, s in rr.items()
    ]
    with tempfile.TemporaryDirectory() as tmp:
        src = Path(tmp) / "proposed.json"
        out = Path(tmp) / "checked.json"
        write(src, trial)
        subprocess.run(
            [
                "node",
                str(ROOT / "tools/sample_local_street_anchors.mjs"),
                str(assets),
                str(src),
                str(out),
            ],
            check=True,
        )
        portals = read(out)
    source = set(p[0] for p in portals)
    best = {n: 0.0 for n in source}
    queue = [(0.0, n) for n in source]
    heapify(queue)
    while queue:
        d, n = heappop(queue)
        if d != best[n]:
            continue
        for other, ds in by_node[n]:
            nd = d + ds
            if nd >= best.get(other, math.inf):
                continue
            x, z = data.coords[other]
            limit = 4450 if north_bund(x, z) else MAX_FEEDER_DISTANCE
            if nd <= limit or shapely.intersects_xy(district,x,z):
                best[other] = nd
                heappush(queue, (nd, other))
    links = [e for e in links if e[1] in best and e[2] in best]
    if audit is not None:
        audit["reached"] = sorted({e[0] for e in links})
    # Both admission from the main graph and return to a physical gate must exist under signed one-way tags.
    forward = defaultdict(list)
    reverse = defaultdict(list)
    for oid, a, b, _, _ in links:
        flag = desc[oid][1]
        if flag & 1:
            forward[a].append(b)
            reverse[b].append(a)
        if flag & 2:
            forward[b].append(a)
            reverse[a].append(b)

    def reachable(graph):
        seen = set(source)
        todo = list(seen)
        while todo:
            n = todo.pop()
            for o in graph[n]:
                if o not in seen:
                    seen.add(o)
                    todo.append(o)
        return seen

    usable = reachable(forward) & reachable(reverse)
    links = [e for e in links if e[1] in usable and e[2] in usable]
    if audit is not None:
        audit["signed"] = sorted({e[0] for e in links})
    incident = defaultdict(set)
    pairs = defaultdict(dict)
    for oid, a, b, w, d in links:
        incident[a].add((oid, b))
        incident[b].add((oid, a))
        pairs[oid][a, b] = w
    portals = [r for r in portals if r[0] in incident]
    junctions = {
        n for n, v in incident.items() if len(v) != 2 or len({o for o, _ in v}) > 1
    }
    junctions.update(r[0] for r in portals)
    junctions.update(data.restrictions)
    pin_source = previous or (read(args.retain_junctions_from) if getattr(args,'retain_junctions_from',None) else None)
    if pin_source:
        # Existing map pins and saved drives reference local-N by its original
        # edge index and station. Keep old endpoints even on an extended way.
        junctions.update(row[2] for row in pin_source["nodes"])
    raw = []
    geom_length = 0
    for oid, edges in sorted(pairs.items()):
        seq = []

        def emit(seq):
            if not seq:
                return
            ns = [e[0] for e in seq] + [seq[-1][1]]
            if ns[0] == ns[-1] and len(seq) > 1:
                cut = len(seq) // 2
                emit(seq[:cut])
                emit(seq[cut:])
                return
            coords = LineString([data.coords[n] for n in ns]).simplify(0.18).coords
            geom = [[round(x * 10), round(z * 10)] for x, z in coords]
            geom = [p for i, p in enumerate(geom) if not i or p != geom[i - 1]]
            if len(geom) < 2:
                return
            raw.append((oid, ns[0], ns[-1], min(e[2] for e in seq), geom))

        for a, b in pairwise(data.ways[oid][0]):
            if (a, b) not in edges:
                if seq:
                    emit(seq)
                    seq = []
                continue
            if seq and (a in junctions or seq[-1][1] != a):
                emit(seq)
                seq = []
            seq.append((a, b, edges[a, b]))
        if seq:
            emit(seq)
    interior = {}
    if previous:
        old_edges = {(previous["ways"][w][0], previous["nodes"][a][2], previous["nodes"][b][2]): i
                     for i, (a, b, w, *_) in enumerate(previous["edges"])}
        found = {tuple(row[:3]) for row in raw}
        missing = old_edges.keys() - found
        # An extra side street may now join the middle of a saved local-N. Keep
        # its original geometry and stations; split only the routing adjacency.
        from local_carriageway_clearance import edge_points
        starts = {(w,a):row for row in raw for w,a in [row[:2]]}
        incorporated = set()
        for key in sorted(missing):
            way, a, b = key
            index = old_edges[key]; chain = []; n = a
            while (way,n) in starts and n != b and (way,n) not in incorporated:
                piece = starts[way,n]; chain.append(piece); incorporated.add((way,n)); n = piece[2]
            if n != b or not chain:
                raise ValueError(f'Previous road {index} lost PBF/scene coverage: {key}')
            geometry = edge_points(previous,previous['edges'][index]); line = LineString(geometry)
            stops = [[row[2], round(line.project(Point(data.coords[row[2]])),3)] for row in chain[:-1]]
            interior[index] = stops
            raw.append((way,a,b,min(row[3] for row in chain),np.rint(geometry*10).astype(int).tolist()))
        raw = [row for row in raw if row[:2] not in incorporated or row[:3] in missing]
        raw.sort(key=lambda row: old_edges.get(tuple(row[:3]), len(old_edges)))
    nodeids = sorted({n for e in raw for n in e[1:3]})
    nodeix = {n: i for i, n in enumerate(nodeids)}
    wayids = sorted({e[0] for e in raw})
    wayix = {w: i for i, w in enumerate(wayids)}
    titles = sorted({desc[w][0] for w in wayids})
    nameix = {s: i for i, s in enumerate(titles)}
    nodes = [
        [round(data.coords[n][0] * 10), round(data.coords[n][1] * 10), n]
        for n in nodeids
    ]
    roads = []
    for w, a, b, width, coords in raw:
        dx, dz = coords[0]
        deltas = []
        for x, z in coords[1:-1]:
            deltas.extend((x - dx, z - dz))
            dx, dz = x, z
        roads.append([nodeix[a], nodeix[b], wayix[w], width, *deltas])
        geom_length += sum(math.dist(u, v) for u, v in pairwise(coords)) / 10
    main = list(cs)
    ports = [
        [nodeix[n], main.index(k), s, y, err]
        for n, k, s, y, err in portals
        if n in nodeix
    ]
    rules = []
    for node, rels in sorted(data.restrictions.items()):
        if node not in nodeix:
            continue
        for prev, nxt, tag in rels:
            if prev not in wayix:
                continue
            if nxt not in wayix and not tag.startswith("only_"):
                continue
            rules.append(
                [
                    nodeix[node],
                    wayix[prev],
                    wayix.get(nxt, -1),
                    4
                    if tag.startswith("only_u_turn")
                    else 2
                    if tag.startswith("only_")
                    else 3
                    if tag.startswith("no_u_turn")
                    else 1,
                ]
            )
    with osmium.io.Reader(str(args.pbf)) as reader:
        stamp = reader.header().get(
            "osmosis_replication_timestamp"
        ) or reader.header().get("timestamp")
    with args.pbf.open("rb") as source_file:
        source_hash = hashlib.file_digest(source_file, "sha256").hexdigest()
    result = {
        "version": 1,
        "source": {
            "title": "© OpenStreetMap contributors",
            "license": "ODbL 1.0",
            "url": "https://www.openstreetmap.org/copyright",
            "snapshot": stamp[:10] if stamp else None,
            "extractSHA256": source_hash,
        },
        "main": main,
        "names": titles,
        "nodes": nodes,
        "ways": [[w, nameix[desc[w][0]], *desc[w][1:]] for w in wayids],
        "edges": roads,
        "ports": ports,
        "turns": rules,
    }
    result["viaTurns"]=[rule for rule in via_rules if all(w in wayix for w in rule[2][:-1])]
    if interior:
        result['interiorJunctions'] = {i:[[nodeix[n],s] for n,s in entries] for i,entries in interior.items()}
    from local_carriageway_clearance import measure_clearances
    result["clearances"] = measure_clearances(result, specs, [*exposed_water(water, specs), *buildings, *data.fences])
    from build_huangpu_bridge_links import add_crossing_ports
    links = read(assets / "city-world/network.json")["links"]
    missing_optional=[] if not previous else None
    add_street_ports(result,links,missing_optional=missing_optional)
    add_crossing_ports(result, links)
    args.out.parent.mkdir(parents=True, exist_ok=True)
    write(args.out, result)
    from fit_district_drivable_widths import fit_municipal
    fit_municipal(assets,args.out,args.pbf,STRtree([*buildings,*data.fences,*exposed_water(water,specs)]))
    from fit_quantized_facade_limits import fit_limits
    fitted=read(args.out)
    if fit_limits(fitted,buildings): write(args.out,fitted)
    gates = result['ports'] + result.get('lanePorts', [])
    if audit is not None:
        audit["missingOptionalLanePorts"]=missing_optional or []
        audit["ambiguousVia"] = sorted(data.viaways)
        audit["opposing"] = sorted(opp)
        write(args.audit_stages,audit)
    summary = {
        "nodes": len(nodes),
        "ways": len(wayids),
        "edges": len(roads),
        "kilometres": round(geom_length / 1000, 1),
        "places": len(titles),
        "physicalGateways": len(gates),
        "mainGateways": dict(Counter(main[r[1]] for r in gates)),
        "turnRules": len(rules),
        "bytes": args.out.stat().st_size,
        "rejected": dict(stats),
        "missingOptionalLanePorts": missing_optional or [],
    }
    print(json.dumps(summary, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--pbf", type=Path, required=True)
    p.add_argument("--assets", type=Path, default=ROOT / "dist/assets")
    p.add_argument(
        "--out", type=Path, default=ROOT / "dist/assets/local-streets/network.json"
    )
    p.add_argument("--audit-stages",type=Path,help="Write way IDs retained after each eligibility and connectivity check.")
    p.add_argument("--retain-junctions-from",type=Path,
        help="Preserve existing OSM junctions in a fresh candidate graph for a reviewed road update")
    build(p.parse_args())
