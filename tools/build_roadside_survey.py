"""Export roadside objects from an OSM .pbf against the game's nine route and building footprints.
Usage: python build_roadside_survey.py path/to/shanghai.osm.pbf path/to/dist/assets out_dir
Requires pyosmium, shapely>=2 and numpy. All input and output use the game's WGS84/local metre transform.
"""

import argparse
import bisect
import hashlib
import itertools
import json
import math
import re
import unicodedata
from collections import Counter, defaultdict
from dataclasses import dataclass
from pathlib import Path

import numpy as np
import osmium
import shapely
from shapely.geometry import LineString, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.strtree import STRtree

LON = 121.496
LAT = 31.226
MZ = 111195
MX = MZ * math.cos(math.radians(LAT))
ROAD_WIDTH = {
    "motorway": 13,
    "trunk": 12,
    "primary": 12,
    "secondary": 10,
    "tertiary": 8,
    "unclassified": 6,
    "residential": 5.8,
    "living_street": 4,
    "service": 3.7,
    "pedestrian": 5,
    "raceway": 12,
}
CAR = set(ROAD_WIDTH) - {"pedestrian", "raceway"}
RADIUS = {
    "stop": 155,
    "metro": 165,
    "crossing": 115,
    "exit": 15,
    "frontage": 87,
    "entrance": 130,
    "bench": 115,
    "bin": 110,
    "bikes": 105,
    "hydrant": 95,
    "postbox": 130,
    "bollard": 75,
    "cabinet": 100,
    "address": 100,
}
OBJECT_TYPES = {
    "bench": "bench",
    "waste_basket": "bin",
    "bicycle_parking": "bikes",
    "post_box": "postbox",
}
RETAIL = {
    "restaurant",
    "fast_food",
    "cafe",
    "pharmacy",
    "bank",
    "post_office",
    "ice_cream",
    "bar",
    "pub",
    "library",
}
MARKED = {
    "zebra",
    "yes",
    "lines",
    "ladder",
    "ladder:paired",
    "zebra:paired",
    "dashes",
    "dots",
    "surface",
    "zebra;dots",
    "dots;zebra",
    "lines:paired",
    "rainbow",
    "crosswalk",
}
DONOT_MARK = {"unmarked", "informal", "no"}
SOURCE_URL = "https://download.openstreetmap.fr/extracts/asia/china/shanghai.osm.pbf"
LICENSE = "https://www.openstreetmap.org/copyright"


def json_read(p):
    return json.loads(p.read_text())


def write_json(p, data, pretty=False):
    p.write_text(
        json.dumps(
            data,
            ensure_ascii=False,
            indent=2 if pretty else None,
            separators=None if pretty else (",", ":"),
        )
        + "\n"
    )


def number(v, fallback):
    match = re.search(r"-?\d+(?:\.\d+)?", str(v or ""))
    return float(match[0]) if match else fallback


def xz(lon, lat):
    return [(lon - LON) * MX, (LAT - lat) * MZ]


def label(t):
    for key in ("name:zh-Hans", "name:zh", "name", "brand:zh", "brand", "name:en"):
        s = t.get(key, "").strip()
        if s and len(s) <= 96:
            return re.sub(r"\s+", " ", s)
    return ""


def ground_tags(t):
    return (
        t.get("location", "")
        not in ("underground", "underwater", "indoor", "rooftop", "overhead")
        and (t.get("indoor", "no") in ("no", ""))
        and t.get("level", "").strip() in ("", "0", "G", "ground", "0.0")
        and (t.get("layer", "0").strip() in ("0", "+0", ""))
        and t.get("tunnel", "no") in ("no", "")
    )


def mark_kind(t):
    if t.get("public_transport") == "stop_position":
        return ""
    if t.get("highway") == "bus_stop" or (
        t.get("public_transport") == "platform" and t.get("bus") == "yes"
    ):
        return "stop"
    if t.get("railway") == "subway_entrance":
        return "metro"
    if t.get("highway") == "motorway_junction":
        return "exit"
    if (
        t.get("highway") == "crossing"
        or (
            t.get("highway") == "traffic_signals"
            and any(k in t for k in ("crossing", "crossing:markings", "crossing_ref"))
        )
        or (t.get("footway") == "crossing" or t.get("cycleway") == "crossing")
    ):
        return "crossing"
    if t.get("emergency") == "fire_hydrant":
        return "hydrant"
    if t.get("man_made") == "street_cabinet":
        return "cabinet"
    if t.get("barrier") == "bollard":
        return "bollard"
    if t.get("amenity", "") in OBJECT_TYPES:
        return OBJECT_TYPES[t["amenity"]]
    if t.get("entrance", "") in (
        "main",
        "yes",
        "exit",
        "secondary",
        "staircase",
    ) and t.get("access", "") not in ("private", "no"):
        return "entrance"
    if (
        t.get("tourism") == "information"
        and t.get("information") in ("office", "visitor_centre")
        and label(t)
    ):
        return "frontage"
    if (
        t.get("shop", "")
        and t.get("shop")
        not in ("no", "vacant", "mall", "department_store", "wholesale")
    ) or t.get("amenity", "") in RETAIL:
        return "frontage"
    return ""


def affirm_mark(t):
    marks = t.get("crossing:markings", "")
    if marks in DONOT_MARK or t.get("crossing") in DONOT_MARK:
        return False
    if marks in MARKED or "zebra" in marks:
        return True
    if t.get("crossing_ref", "") == "zebra":
        return True
    return t.get("crossing") in ("zebra", "marked", "uncontrolled")


def house_number(t):
    raw = (
        unicodedata.normalize("NFKC", t.get("addr:housenumber", ""))
        .strip()
        .replace("號", "号")
        .replace("–", "-")
        .replace("－", "-")
    )
    if ";" in raw or "," in raw:
        return ""
    match = re.match(
        r"^(?:No\.?\s*)?(\d+(?:\s*[-~至]\s*\d+)?[A-Za-z]?(?:弄(?:\d+(?:[-~至]\d+)?[A-Za-z]?)?)?)",
        raw,
        re.IGNORECASE,
    )
    if not match:
        return ""
    value = re.sub(r"\s+", "", match[1])
    return value if value.endswith("弄") else value + "号"


def address_label(t):
    street = t.get("addr:street", "").strip()
    value = house_number(t)
    return street + value if street and len(street) <= 28 and value else ""


def source_ground_road(t):
    return (
        t.get("tunnel", "no") in ("", "no")
        and t.get("bridge", "no") in ("", "no")
        and number(t.get("layer"), 0) == 0
        and t.get("location", "") != "underground"
    )


def lane_width(t):
    base = t.get("highway", "").removesuffix("_link")
    lanes = number(t.get("lanes"), 0)
    return min(
        53,
        max(
            2.4,
            number(
                t.get("width"),
                min(31, lanes * 3.3) if lanes >= 1 else ROAD_WIDTH.get(base, 5),
            ),
        ),
    )


def heading(dx, dz):
    return math.atan2(dx, dz)


def road_dir(geom, p):
    at = geom.project(p)
    a = geom.interpolate(max(0, at - 2.3))
    b = geom.interpolate(min(geom.length, at + 2.3))
    length = a.distance(b)
    return ((b.x - a.x) / length, (b.y - a.y) / length) if length > 0.05 else (0.0, 1.0)


def orient_face(point, road):
    cp = road.geometry.interpolate(road.geometry.project(point))
    d = cp.distance(point)
    if d > 0.08:
        return heading((cp.x - point.x) / d, (cp.y - point.y) / d)
    tx, tz = road_dir(road.geometry, point)
    return heading(tz, -tx)


@dataclass
class Road:
    id: int
    geometry: LineString
    base: str
    ground: bool
    width: float
    name: str
    layer: float
    signed: str
    tunnel: bool
    aliases: tuple


@dataclass
class Candidate:
    kind: str
    id: str
    point: Point
    tags: dict
    refs: tuple = ()
    way: LineString | None = None


class Corridor:
    def __init__(self, tracks):
        # A grid of buffered short segments makes node filtering work for the long diagonal corridors, too.
        self.blocks = defaultdict(list)
        for tr in tracks:
            geom = tr.line
            for d in np.arange(0, geom.length, 320):
                mid = geom.interpolate(min(d + 160, geom.length))
                for gx in range(
                    math.floor((mid.x - 830) / 1024),
                    math.floor((mid.x + 830) / 1024) + 1,
                ):
                    for gz in range(
                        math.floor((mid.y - 830) / 1024),
                        math.floor((mid.y + 830) / 1024) + 1,
                    ):
                        self.blocks[gx, gz].append((mid.x, mid.y))

    def includes(self, x, z, extra=0):
        return any(
            (x - vx) ** 2 + (z - vz) ** 2 <= (650 + extra) ** 2
            for vx, vz in self.blocks.get(
                (math.floor(x / 1024), math.floor(z / 1024)), ()
            )
        )


class Reader(osmium.SimpleHandler):
    def __init__(self, corridor):
        super().__init__()
        self.corridor = corridor
        self.objects = []
        self.roads = []
        self.crossways = []
        self.stations = []
        self.station_members = {}
        self.join_nodes = set()
        self.members = defaultdict(list)
        self.crossing_parents = defaultdict(list)
        self.platforms = set()
        self.bus_lines = defaultdict(set)
        self.path_joins = defaultdict(list)
        self.entrances = set()
        self.car_nodes = defaultdict(list)

    def node(self, n):
        if not len(n.tags) or not n.location.valid():
            return
        t = n.tags
        kind = mark_kind(t)
        isstation = t.get("railway") in ("station", "halt") or (
            t.get("public_transport") == "station" and t.get("subway") == "yes"
        )
        has_addr = address_label(t)
        if not kind and not isstation and not has_addr:
            return
        x, z = xz(n.location.lon, n.location.lat)
        if not self.corridor.includes(x, z):
            return
        tags = dict(t)
        p = Point(x, z)
        if isstation and label(tags):
            self.stations.append((p, label(tags)))
        if (
            has_addr
            and ground_tags(t)
            and t.get("public_transport", "") not in ("stop_position", "platform")
        ):
            self.objects.append(Candidate("address", "n" + str(n.id), p, tags, (n.id,)))
        if not kind:
            return
        if kind in ("metro", "entrance"):
            self.entrances.add(n.id)
        if kind == "stop":
            self.platforms.add("n" + str(n.id))
        self.objects.append(Candidate(kind, "n" + str(n.id), p, tags, (n.id,)))
        if kind in ("crossing", "exit"):
            self.join_nodes.add(n.id)

    def way(self, w):
        t = w.tags
        base = t.get("highway", "").removesuffix("_link")
        mark = mark_kind(t)
        isstation = (
            t.get("railway") == "station"
            or t.get("public_transport") == "station"
            and t.get("subway") == "yes"
        )
        walk = base in ("pedestrian", "footway", "steps", "path")
        has_addr = address_label(t) and t.get("building", "") not in ("", "no")
        if not (base in ROAD_WIDTH or mark or isstation or has_addr or walk):
            return
        if len(w.nodes) < 2:
            return
        try:
            ll = [(n.lon, n.lat, n.ref) for n in w.nodes if n.location.valid()]
        except (ValueError, RuntimeError, osmium.InvalidLocationError):
            return
        if len(ll) < 2:
            return
        pts = [xz(lon, lat) for lon, lat, _ in ll]
        if not any(self.corridor.includes(*p, extra=135) for p in pts):
            return
        line = LineString(pts)
        refs = tuple(v[2] for v in ll)
        if line.length < 0.15:
            return
        if (
            walk
            and ground_tags(t)
            and not t.get("bridge")
            and t.get("access", "") not in ("no", "private")
        ):
            for j in (0, len(ll) - 1):
                ref = refs[j]
                if ref not in self.entrances:
                    continue
                p = Point(pts[j])
                q = line.interpolate(
                    min(line.length, 3.5) if j == 0 else max(0, line.length - 3.5)
                )
                if q.distance(p) > 0.25:
                    self.path_joins[ref].append(
                        (int(base == "steps"), heading(q.x - p.x, q.y - p.y))
                    )
        if has_addr and pts[0] == pts[-1] and len(pts) > 3:
            poly = Polygon(pts)
            if poly.is_valid and 8 <= poly.area < 9000:
                self.objects.append(
                    Candidate(
                        "address",
                        "w" + str(w.id),
                        poly.representative_point(),
                        dict(t),
                        refs,
                        line,
                    )
                )
        if base in ROAD_WIDTH and t.get("area", "no") != "yes":
            ground = source_ground_road(t)
            rd = Road(
                w.id,
                line,
                base,
                ground,
                lane_width(t),
                label(t),
                number(t.get("layer"), 0),
                t.get("destination:zh-Hans")
                or t.get("destination:zh")
                or t.get("destination", ""),
                t.get("tunnel", "no") not in ("", "no")
                or t.get("location", "") == "underground",
                tuple(
                    filter(
                        None,
                        {
                            t.get(k, "")
                            for k in (
                                "name",
                                "name:zh",
                                "name:zh-Hans",
                                "name:en",
                                "official_name",
                            )
                        },
                    )
                ),
            )
            idx = len(self.roads)
            self.roads.append(rd)
            for n in refs:
                if n in self.join_nodes:
                    self.members[n].append(idx)
                if ground and base in CAR - {"motorway", "trunk"}:
                    self.car_nodes[n].append(idx)
        if isstation and label(t):
            self.stations.append((line.centroid, label(t)))
        if mark:
            if mark == "crossing" and (
                t.get("footway") == "crossing" or t.get("cycleway") == "crossing"
            ):
                if not source_ground_road(t):
                    return
                cand = Candidate(
                    mark,
                    "w" + str(w.id),
                    line.interpolate(0.5, normalized=True),
                    dict(t),
                    refs,
                    line,
                )
                self.crossways.append(cand)
                for n in refs:
                    self.crossing_parents[n].append(cand)
            elif mark in ("bikes", "stop", "frontage") and line.length < 750:
                p = (
                    Polygon(pts).representative_point()
                    if len(pts) > 3 and pts[0] == pts[-1]
                    else line.interpolate(0.5, normalized=True)
                )
                self.objects.append(
                    Candidate(mark, "w" + str(w.id), p, dict(t), refs, line)
                )
                if mark == "stop":
                    self.platforms.add("w" + str(w.id))

    def relation(self, r):
        t = r.tags
        if t.get("type") == "route" and t.get("route") in ("bus", "trolleybus"):
            ref = (t.get("ref:zh") or t.get("ref") or "").strip()
            if ref and len(ref) <= 22 and t.get("disused") != "yes":
                for m in r.members:
                    sid = m.type + str(m.ref)
                    if sid in self.platforms and (
                        not m.role or m.role.startswith("platform")
                    ):
                        self.bus_lines[sid].add(ref)
            return
        if t.get("public_transport") not in ("stop_area", "stop_area_group") and t.get(
            "site"
        ) not in ("railway", "station"):
            return
        if t.get("bus") == "yes" and t.get("subway") != "yes":
            return
        name = label(t)
        if not name:
            return
        for m in r.members:
            if m.type == "n":
                self.station_members.setdefault(m.ref, name)


class Track:
    def __init__(self, file, assets):
        data = json_read(file)
        self.id = data.get("id", "bund-lujiazui")
        self.data = data
        self.line = LineString(data["points"])
        self.ways = set(data.get("sourceWayIds", data.get("osmWays", [])))
        self.sections = data.get("sections", [])
        self.stations = [row[0] for row in self.sections]
        self.grades = data.get("heights", [])
        self.heights = [row[0] for row in self.grades]
        self.names = data.get("stages", [])
        self.labels = [r[0] for r in self.names]
        self.isbund = self.id == "bund-lujiazui"
        entries = []
        self.existing_crossings = []
        if self.isbund:
            survey = json_read(assets / "shanghai" / "districts.json")
            for b in survey["buildings"]:
                if (
                    b.get("min", b.get("base", 0)) > 1
                    or b.get("h", 5) < 3
                    or b.get("bund")
                ):
                    continue
                for p in b["poly"]:
                    if len(p[0]) >= 3:
                        entries.append((Polygon(p[0], p[1:]), b.get("id", "")))
            bounds = [box(*b) for b in survey["bounds"]]
            for h, base, ring in json_read(assets / "city.json")["buildings"]:
                if base > 1 or h < 3 or len(ring) < 3:
                    continue
                p = Polygon(ring)
                if (
                    any(b.covers(p.representative_point()) for b in bounds)
                    or p.distance(self.line) < 14
                ):
                    continue
                entries.append((p, ""))
            for kind, x, z, *rest in survey["streets"]["nodes"]:
                if kind not in ("crossing", "traffic_signals"):
                    continue
                p = Point(x, z)
                d = self.line.project(p)
                if (d < 1657 or d > 9492) and self.line.distance(p) < 13:
                    self.existing_crossings.append(d)
        else:
            for h, base, ring, style, holes, *rest in json_read(
                file.parent / "city.json"
            )["buildings"]:
                if base <= 1 and h >= 3.25 and len(ring) >= 3:
                    entries.append(
                        (Polygon(ring, holes), "w" + str(rest[0]) if rest else "")
                    )
        self.blocks = []
        self.build_ids = defaultdict(list)
        for poly, sid in entries:
            if not poly.is_valid or poly.is_empty or poly.area < 9:
                continue
            if sid:
                self.build_ids[sid].append(len(self.blocks))
            self.blocks.append(orient(poly, 1))
        self.bt = STRtree(self.blocks)

    def section(self, s):
        if self.sections:
            return self.sections[max(0, bisect.bisect_right(self.stations, s) - 1)][1:3]
        return ("elevated" if 3450 < s < 7620 else "street", 8.25)

    def grade(self, s):
        if not self.grades:
            return 11 if 3460 < s < 7600 else 0.45
        i = max(0, bisect.bisect_right(self.heights, s) - 1)
        a = self.grades[i]
        if i == len(self.grades) - 1:
            return a[1]
        b = self.grades[i + 1]
        return a[1] + (b[1] - a[1]) * max(0, min(1, (s - a[0]) / max(0.1, b[0] - a[0])))

    def carries(self, road, p, d):
        if self.ways:
            return road.id in self.ways
        dist = p.distance(self.line)
        if (
            dist > 5.8
            or abs(np.dot(road_dir(self.line, p), road_dir(road.geometry, p))) < 0.86
        ):
            return False
        stage = self.names[max(0, bisect.bisect_right(self.labels, d) - 1)][1]
        return bool(road.name and road.name in stage) or dist < 2.3


def resolve_station(item, reader, stationtree):
    t = item.tags
    ref = t.get("ref", "").strip()
    own = label(t)
    if re.fullmatch(r"(\w+号?[口门]?|出入口|出口|入口|地铁站)", own, re.ASCII):
        if not ref:
            ref = own
        own = ""
    node = int(item.id[1:]) if item.id.startswith("n") else None
    station = reader.station_members.get(node, "")
    if not station and stationtree is not None:
        options = []
        for i in stationtree.query(item.point.buffer(330)):
            q, name = reader.stations[int(i)]
            name = name.split("（")[0]
            options.append((q.distance(item.point), name))
        options.sort()
        if options:
            d, name = options[0]
            other = min([dd for dd, n in options if n != name] or [1e5])
            if d < 265 and (other > d + 80 or d < 80):
                station = name
    if station and not station.endswith("站"):
        station += "站"
    if ref:
        suffix = ref if "口" in ref or "出口" in ref else ref + "号口"
        return (station + " " + suffix).strip() if station else suffix
    return station or own


def get_near_road(item, reader, roadtree, maxdist=48, allow_walk=False):
    pts = []
    for i in roadtree.query(item.point.buffer(maxdist)):
        r = reader.roads[int(i)]
        if not r.ground or r.base not in CAR | (
            {"pedestrian"} if allow_walk else set()
        ):
            continue
        if r.base in ("trunk", "motorway"):
            continue
        cd = r.geometry.distance(item.point)
        edge = cd - r.width / 2
        if cd > maxdist:
            continue
        priority = (
            (5 if r.base == "service" else 2 if r.base == "living_street" else 0)
            if item.kind in ("stop", "metro")
            else 0
        )
        # Compare distance to the edges, not the centre of a narrow neighbouring service lane.
        pts.append((abs(edge) + priority, -r.width, r.id, r))
    return min(pts)[-1] if pts else None


def facemount(tr, item, road):
    """Place labels only on visible, nearby, outward-facing walls of the game's actual mesh."""
    p = item.point
    entrance = item.kind == "entrance"
    if item.tags.get("access") in ("private", "no") or item.tags.get("shop") in (
        "mall",
        "department_store",
    ):
        return None
    candidates = []
    for idx in tr.bt.query(p.buffer(3.8 if entrance else 3.0)):
        b = tr.blocks[int(idx)]
        if b.area > (65000 if entrance else 2050):
            continue
        if not b.covers(p) and b.distance(p) > (1.1 if entrance else 1.75):
            continue
        if b.exterior.distance(p) > (2.9 if entrance else 8):
            continue
        if not road and not entrance:
            continue
        ring = list(b.exterior.coords)
        for j in range(1, len(ring)):
            (x, z), (xx, zz) = ring[j - 1], ring[j]
            dx, dz = xx - x, zz - z
            length = math.hypot(dx, dz)
            if length < (2.2 if entrance else 2.9):
                continue
            dx, dz = dx / length, dz / length
            ux, uz = dz, -dx  # outward for a CCW projected exterior
            along = max(0, min(length, (p.x - x) * dx + (p.y - z) * dz))
            height = math.hypot(x + dx * along - p.x, z + dz * along - p.y)
            if height > (3.0 if entrance else 8.0):
                continue
            remain = 0.5 if entrance else 1.12
            a = max(remain, min(length - remain, along))
            px, pz = x + dx * a, z + dz * a
            anchor = Point(px + ux * 0.1, pz + uz * 0.1)
            if road:
                target = road.geometry.interpolate(road.geometry.project(anchor))
                distance = anchor.distance(target)
                if distance < 0.2 or distance > (160 if entrance else 51):
                    continue
                facing = (
                    (target.x - anchor.x) * ux + (target.y - anchor.y) * uz
                ) / distance
                if facing < (-0.9 if entrance else 0.57):
                    continue
                score = height + (1 - facing) * (1 if entrance else 3.2)
                if not entrance:
                    # Avoid labels in inner alleys or behind a nearer building.
                    ray = LineString(
                        [
                            (anchor.x + 0.4 * ux, anchor.y + 0.4 * uz),
                            (target.x, target.y),
                        ]
                    )
                    if any(
                        tr.blocks[int(k)].intersection(ray).length > 1
                        for k in tr.bt.query(ray)
                        if int(k) != int(idx)
                    ):
                        continue
            else:
                score = height
            normal = heading(ux, uz)
            width = max(
                0.75, min(2 * min(a, length - a) - 0.1, 5.7 if not entrance else 2.0)
            )
            if not entrance and width < 1.55:
                continue
            candidates.append((score, anchor.x, anchor.y, normal, width))
    if not candidates:
        return None
    _, x, z, yaw, width = min(candidates)
    return Point(x, z), yaw, width


def address_mount(tr, item, reader, roadtree):
    p = item.point
    name = address_label(item.tags)
    street = item.tags["addr:street"].strip()
    if not name:
        return None
    matched = tr.build_ids.get(item.id) if item.id.startswith("w") else None
    if item.id.startswith("w") and not matched:
        return None
    ids = matched or tr.bt.query(p.buffer(1.05))
    blocks = []
    for idx in ids:
        shape = tr.blocks[int(idx)]
        if shape.area > 7300 or (not matched and shape.distance(p) > 1.0):
            continue
        # Shop points on different floors often share a shopping centre's address.
        # A mapped house-number point away from the street wall cannot identify
        # an exterior doorway of a large building.
        if not matched and shape.area > 2000 and shape.exterior.distance(p) > 4:
            continue
        blocks.append(shape)
    if not blocks:
        return None
    roads = []
    norm = lambda n: re.sub(r"\s+", "", n).casefold()
    for idx in roadtree.query(p.buffer(122)):
        r = reader.roads[int(idx)]
        if (
            r.ground
            and r.base in CAR | {"pedestrian"}
            and r.base not in ("trunk", "motorway")
            and any(norm(a) == norm(street) for a in r.aliases)
        ):
            roads.append(r)
    if not roads:
        return None
    choices = []
    for b in blocks:
        for road in roads:
            ring = list(b.exterior.coords)
            if b.distance(road.geometry) > 36:
                continue
            # A documented public entrance on this exterior is a better anchor
            # than the centroid of a building with only an address tag.
            preferred = [p]
            if tr.gate_tree is not None:
                near = []
                for i in tr.gate_tree.query(b):
                    gate = tr.gates[int(i)]
                    if b.exterior.distance(gate) < 1.5:
                        near.append(gate)
                if near:
                    preferred = near
            for origin in preferred:
                for start, end in itertools.pairwise(ring):
                    x, z = start
                    xx, zz = end
                    dx, dz = xx - x, zz - z
                    ln = math.hypot(dx, dz)
                    if ln < 1.3:
                        continue
                    dx, dz = dx / ln, dz / ln
                    nx, nz = dz, -dx
                    along = (origin.x - x) * dx + (origin.y - z) * dz
                    # Number plaque beside (rather than in front of) the entrance.
                    fromdoor = preferred != [p] or item.tags.get("entrance") in (
                        "yes",
                        "main",
                    )
                    if fromdoor:
                        along += 0.79
                    a = min(ln - 0.32, max(0.32, along))
                    wall = Point(x + dx * a + nx * 0.09, z + dz * a + nz * 0.09)
                    rdpoint = road.geometry.interpolate(road.geometry.project(wall))
                    gap = rdpoint.distance(wall)
                    if gap > 49 or gap <= 0.2:
                        continue
                    facing = (
                        (rdpoint.x - wall.x) * nx + (rdpoint.y - wall.y) * nz
                    ) / gap
                    if facing < 0.51:
                        continue
                    facing_score = (
                        origin.distance(wall) + gap * 0.30 + 3.2 * (1 - facing)
                    )
                    if fromdoor and origin.distance(wall) > 3.1:
                        continue
                    if not matched and origin == p and origin.distance(wall) > 13:
                        continue
                    ray = LineString(
                        [(wall.x + nx * 0.3, wall.y + nz * 0.3), (rdpoint.x, rdpoint.y)]
                    )
                    if any(
                        tr.blocks[int(i)].intersection(ray).length > 1.35
                        for i in tr.bt.query(ray)
                    ):
                        continue
                    choices.append(
                        (facing_score, wall.x, wall.y, heading(nx, nz), road.name)
                    )
    if not choices:
        return None
    _, x, z, yaw, street_name = min(choices)
    return Point(x, z), yaw, 0.58, (street_name or street) + house_number(item.tags)


def format_obj(kind, point, yaw, sid, name, flags, span, station):
    return [
        kind,
        round(point.x, 2),
        round(point.y, 2),
        round(yaw, 4),
        sid,
        name,
        int(flags),
        round(span, 2),
        round(station, 1),
    ]


def crossing(tr, item, reader, roadtree):
    node = int(item.id[1:]) if item.id[0] == "n" else None
    attached = reader.crossing_parents.get(node, [])
    if not affirm_mark(item.tags) and not any(affirm_mark(w.tags) for w in attached):
        return None
    eligible = []
    if node is not None:
        for idx in reader.car_nodes.get(node, []):
            r = reader.roads[idx]
            if r.ground and r.base in CAR - {"motorway", "trunk"}:
                eligible.append((0, -r.width, r.id, r))
    if not eligible:
        return None
    p = item.point
    _, _, _, road = min(eligible)
    d = tr.line.project(p)
    way = next((w for w in attached if w.way.length >= 2.7), None)
    tx, tz = road_dir(road.geometry, p)
    span = road.width
    if way:
        geom = way.way.intersection(road.geometry.buffer(road.width / 2, quad_segs=2))
        parts = [
            g
            for g in shapely.get_parts(geom)
            if g.geom_type == "LineString" and g.distance(p) < 1 and g.length > 1.8
        ]
        if parts:
            seg = min(parts, key=lambda g: g.distance(p))
            a = seg.coords[0]
            b = seg.coords[-1]
            crossx, crossz = b[0] - a[0], b[1] - a[1]
            length = math.hypot(crossx, crossz)
            if 2.0 < length < 50 and abs((tx * crossx + tz * crossz) / length) < 0.78:
                span = length
                tx, tz = crossz / length, -crossx / length
                p = seg.interpolate(0.5, normalized=True)
                d = tr.line.project(p)
    race = (
        tr.carries(road, p, d)
        and tr.section(d)[0] not in ("highway", "elevated", "tunnel", "circuit")
        and tr.grade(d) < 2.5
    )
    if tr.isbund and race and any(abs(ref - d) < 15 for ref in tr.existing_crossings):
        return None
    # Legacy markings in the two surveyed districts extend across multiple mapped lanes.
    if (
        tr.isbund
        and p.distance(tr.line) < 11
        and any(abs(ref - d) < 12 for ref in tr.existing_crossings)
    ):
        return None
    if (
        tr.section(d)[0] in ("tunnel", "highway", "elevated", "circuit")
        and p.distance(tr.line) < tr.section(d)[1] + 1
    ):
        return None
    return format_obj(
        "crossing",
        p,
        heading(tx, tz),
        item.id,
        "",
        2 if race else 0,
        min(48, max(2.1, span)),
        d,
    )


def exit_sign(tr, item, reader):
    if item.id[0] != "n":
        return None
    node = int(item.id[1:])
    join = [reader.roads[i] for i in reader.members.get(node, [])]
    poss = [
        r
        for r in join
        if r.base in ("motorway", "trunk", "primary")
        and tr.carries(r, item.point, tr.line.project(item.point))
        and not r.tunnel
    ]
    if not poss:
        return None
    p = item.point
    d = tr.line.project(p)
    if (
        d < 16
        or d > tr.line.length - 20
        or p.distance(tr.line) > 6.2
        or tr.section(d)[0] == "tunnel"
    ):
        return None
    name = label(item.tags)
    ref = item.tags.get("ref", "").strip()
    if not name:
        names = sorted({r.signed for r in join if r.signed})
        name = names[0] if len(names) == 1 else ""
    if not ref and not name:
        return None
    if len(name) > 26:
        name = name.split(";")[0]
    txt = " ".join(
        s for s in (ref + "出口" if ref else "出口", name.replace(";", " / ")) if s
    )
    # OSM maps the split, not the physical sign. Place a small roadside directional board
    # on the diverging side at that station. The renderer may move it out to its final curb.
    tx, tz = road_dir(tr.line, p)
    a = tr.line.interpolate(d)
    roadwidth = max(tr.section(d)[1], max(r.width / 2 for r in poss))
    side = 1
    others = [
        r
        for r in join
        if r.id not in tr.ways
        and r.base in ("motorway", "trunk")
        and r.geometry.length > 9
        and not r.tunnel
    ]
    ranked = []
    for rd in others:
        at = rd.geometry.project(p)
        for off in (-13, 13):
            q = rd.geometry.interpolate(max(0, min(rd.geometry.length, at + off)))
            vx, vz = q.x - p.x, q.y - p.y
            if vx * tx + vz * tz > 2:
                ranked.append(
                    abs(vx * (-tz) + vz * tx) * (1 if vx * (-tz) + vz * tx >= 0 else -1)
                )
    if ranked:
        shift = max(ranked, key=abs)
        if abs(shift) > 1.1:
            side = 1 if shift > 0 else -1
    edge = roadwidth + 2.45
    return format_obj(
        "exit",
        Point(a.x - tz * edge * side, a.y + tx * edge * side),
        heading(-tx, -tz),
        item.id,
        txt,
        16,
        3.4,
        d,
    )


def point_item(tr, item, reader, roadtree, stationtree):
    kind = item.kind
    p = item.point
    t = item.tags
    if kind == "crossing":
        return crossing(tr, item, reader, roadtree)
    if kind == "exit":
        return exit_sign(tr, item, reader)
    if not ground_tags(t):
        return None
    if (
        t.get("access") in ("private", "no")
        or t.get("proposed")
        or t.get("disused") == "yes"
    ):
        return None
    if kind == "hydrant" and t.get("fire_hydrant:type") in ("underground", "wall"):
        return None
    if kind == "stop" and t.get("public_transport") == "stop_position":
        return None
    tr.line.project(p)
    road = get_near_road(
        item, reader, roadtree, allow_walk=kind in ("frontage", "entrance")
    )
    yaw = orient_face(p, road) if road else 0.0
    name = label(t)
    flags = 0
    size = 0.0
    if kind == "address":
        mount = address_mount(tr, item, reader, roadtree)
        if not mount:
            return None
        p, yaw, size, name = mount
        flags |= 8
    elif kind in ("frontage", "entrance"):
        if item.id == "n4451279453":
            name = "外滩info"  # Operator's published storefront identity, January 2026.
        if kind == "frontage" and (not name or len(name) > 42):
            return None
        if kind == "entrance":
            if (ref := t.get("ref", "")) and not name:
                name = ref
            if t.get("entrance") == "staircase" and not name:
                return None
        mount = facemount(tr, item, road)
        if mount:
            p, yaw, size = mount
            flags |= 8
            if item.id == "n4451279453":
                size = min(size, 3.8)
        elif (
            kind == "frontage"
            or not name
            or kind == "entrance"
            and not (t.get("ref") or any(k in name for k in ("门", "口", "Gate")))
        ):
            return None
    elif kind == "stop":
        if not road or not name:
            return None
        if t.get("shelter") == "yes":
            flags |= 1
        if t.get("bench") == "yes":
            flags |= 4
        if item.way is not None and item.way.length > 2:
            if item.way.is_ring:
                size = min(25, max(1.4, 0.42 * item.way.length))
            else:
                size = min(25, max(1.4, item.way.length))
        else:
            size = 3.9 if flags & 1 else 0.68
        # Source platforms on China PBF are separately mapped nodes at the loading edge.
        # If a width estimated from lanes would place one just inside the carriageway,
        # move at most 2m outward. A centreline node has no evidenced boarding side.
        cp = road.geometry.interpolate(road.geometry.project(p))
        gap = p.distance(cp)
        if gap < 1.45:
            return None
        if gap < road.width / 2 + 0.21:
            correction = road.width / 2 + 0.24 - gap
            if correction > 2.1:
                return None
            p = Point(
                p.x + (p.x - cp.x) / gap * correction,
                p.y + (p.y - cp.y) / gap * correction,
            )
    elif kind == "metro":
        name = resolve_station(item, reader, stationtree)
        size = 1.25
    elif kind == "bench":
        size = min(4.4, max(1.1, number(t.get("length"), 1.8)))
        if t.get("backrest") == "yes":
            flags |= 4
    elif kind == "bikes":
        count = number(t.get("capacity"), 0)
        size = min(7.0, max(1.6, count * 0.5)) if count else 2.8
    # Restrict generic props to the outside of driven race surfaces where they are at ground level.
    station = tr.line.project(p)
    racekind, racewidth = tr.section(station)
    dist = tr.line.distance(p)
    if (
        tr.grade(station) < 2.1
        and racekind not in ("tunnel", "elevated")
        and dist < racewidth + 0.2
    ):
        return None
    # A ground prop needs a clear footprint outside rendered buildings.
    if kind not in ("frontage", "entrance", "metro", "address") and any(
        tr.blocks[int(i)].contains(p) and tr.blocks[int(i)].exterior.distance(p) > 0.6
        for i in tr.bt.query(p)
    ):
        return None
    if kind in ("bench", "bin", "bikes", "postbox", "bollard", "hydrant", "cabinet"):
        name = ""
    if kind in ("metro", "entrance") and not (flags & 8) and item.id.startswith("n"):
        directions = reader.path_joins.get(int(item.id[1:]), [])
        if directions:
            yaw = min(directions)[1]
    if kind not in ("frontage", "entrance", "address") and "direction" in t:
        degrees = {
            "N": 0,
            "NE": 45,
            "E": 90,
            "SE": 135,
            "S": 180,
            "SW": 225,
            "W": 270,
            "NW": 315,
        }.get(t["direction"])
        if degrees is None and re.fullmatch(r"\d{1,3}(\.\d+)?", t["direction"]):
            degrees = float(t["direction"])
        if degrees is not None:
            a = math.radians(degrees)
            yaw = heading(math.sin(a), -math.cos(a))
    return format_obj(kind, p, yaw, item.id, name, flags, size, station)


def deduplicate(rows):
    out = []
    clusters = defaultdict(list)
    addresses = defaultdict(list)
    # Explicit side facilities win over anonymous nodes/ways at the same spot.
    rows.sort(
        key=lambda r: (
            r[0],
            -(4 if r[6] & 1 else 0) - (2 if r[5] else 0),
            r[4][0] != "n",
            r[4],
        )
    )
    for row in rows:
        kind, x, z, yaw, _sid, name, _flags, _size, _d = row
        cell = (int(x // 12), int(z // 12))
        if kind == "address":
            if any(math.hypot(x - a, z - b) < 44 for a, b in addresses[name]):
                continue
            addresses[name].append((x, z))
        same = []
        for cx in range(cell[0] - 1, cell[0] + 2):
            for cz in range(cell[1] - 1, cell[1] + 2):
                same.extend(clusters.get((kind, cx, cz), ()))
        if kind == "stop":
            radius = 7.5
        elif kind == "crossing":
            radius = 2.6
        elif kind == "frontage":
            radius = 2.5
        elif kind == "address":
            radius = 12
        else:
            radius = 0.78
        if any(
            math.hypot(x - q[1], z - q[2]) < radius
            and (q[5] == name or math.hypot(x - q[1], z - q[2]) < 0.5)
            and (kind != "crossing" or abs(math.cos(yaw - q[3])) > 0.85)
            for q in same
        ):
            continue
        clusters[kind, *cell].append(row)
        out.append(row)
    out.sort(key=lambda r: (r[8], r[0], r[4]))
    return out


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pbf", type=Path)
    parser.add_argument("assets", type=Path)
    parser.add_argument("outdir", type=Path)
    args = parser.parse_args()
    args.outdir.mkdir(parents=True, exist_ok=True)
    files = [
        args.assets / "track.json",
        *sorted((args.assets / "routes").glob("*/track.json")),
    ]
    tracks = [Track(f, args.assets) for f in files]
    reader = Reader(Corridor(tracks))
    reader.apply_file(str(args.pbf), locations=True, idx="flex_mem")
    # A tagged footway crossing can contain an untagged junction node on the
    # carriageway. The shared OSM node prevents a line on a passing skybridge
    # from being mistaken for an at-grade crossing.
    existing = {
        int(v.id[1:])
        for v in reader.objects
        if v.kind == "crossing" and v.id.startswith("n")
    }
    for way in reader.crossways:
        if not affirm_mark(way.tags):
            continue
        for node, xy in zip(way.refs, way.way.coords):
            if node in existing or node not in reader.car_nodes:
                continue
            reader.objects.append(
                Candidate("crossing", "n" + str(node), Point(xy), {}, (node,))
            )
            existing.add(node)
    candidates = reader.objects
    roadtree = STRtree([r.geometry for r in reader.roads])
    stata = STRtree([p for p, _ in reader.stations]) if reader.stations else None
    ot = STRtree([o.point for o in candidates])
    h = osmium.io.Reader(str(args.pbf))
    stamp = h.header().get("osmosis_replication_timestamp")
    h.close()
    info_ref = "https://www.meet-in-shanghai.net/cn/news/shanghai-tourism-public-service-companion-every-journey-the-bund-info-made-a-shining-appearance-415236/"
    doc = {
        "schema": 1,
        "additionalSource": {
            "poi": "n4451279453",
            "title": "上海市文旅推广网 · 外滩info / 陈毅广场旅游咨询服务中心",
            "date": "2026-01-03",
            "url": info_ref,
            "appearance": "Warm cream two-arched frontage, circular blue badge and blue fascia lettering. Photographs used for factual reference only.",
        },
        "source": {
            "name": "© OpenStreetMap contributors",
            "license": "ODbL 1.0",
            "licenseUrl": LICENSE,
            "url": SOURCE_URL,
            "timestamp": stamp,
            "sha256": hashlib.file_digest(args.pbf.open("rb"), "sha256").hexdigest(),
        },
        "origin": [LON, LAT],
        "coordinates": "WGS84 with origin 121.496 E, 31.226 N. X is east and Z is south in metres. Angle is THREE rotation.y (radians). A sign faces world (sin(yaw), cos(yaw)) in XZ. A crossing spans its local X axis. The final column is nearest course station, in metres from the start.",
        "scope": "Positions of small freestanding objects refer to mapped surface features. Most are at the lower street level even when the player drives overhead. Only exit boards use the moving grade of a motorway deck. The separate photo-model manifest identifies generic labels to suppress when that structure is present.",
        "licenseTerms": "https://opendatacommons.org/licenses/odbl/1-0/",
        "objectsColumns": [
            "kind",
            "x",
            "z",
            "yaw",
            "osmId",
            "label",
            "flags",
            "span",
            "station",
        ],
        "flags": {
            "1": "tagged shelter=yes",
            "2": "at-grade crossing of driven race carriageway",
            "4": "bench=yes at platform or bench backrest=yes",
            "8": "position on the exterior of the matching ground-level rendered building",
            "16": "motorway exit board at the sourced split, upstream-facing, height relative to route",
        },
        "coverage": {},
        "notes": [
            "Survey snapshot, not a continuously live inventory. Only explicitly mapped features are represented.",
            "Doorways/shop frontage panels are positioned on nearby visible building exteriors. Their appearance, widths and exact sign hardware are reconstructions.",
            "Markings require explicit OSM marking tags, a ground-level vehicular way and a shared OSM intersection. No zebra markings are inferred solely from traffic lights.",
            "Bus stop_position nodes refer to the carriageway and are never rendered. Shelter geometry is enabled only for shelter=yes on the mapped platform.",
            "Confirmed motorway exit names are read from junction nodes or linked ramp destination tags. The board sits at the nearest shoulder; its engineering position and panel size are estimated.",
            "Street numbers use tagged street and house number, matched to the rendered exterior facing that exact named street. Placard size and position beside the threshold are modelled.",
            "Bus route badges come from direct membership as boarding platform in OSM bus/trolleybus route relations, as at the extracted date.",
            "Street furniture is ground-level except the motorway exit signs. Lamp, tree and signal layers are already supplied elsewhere.",
        ],
    }
    for tr in tracks:
        tr.gates = [
            item.point
            for item in candidates
            if item.kind == "entrance"
            and ground_tags(item.tags)
            and tr.line.distance(item.point) < 196
        ]
        tr.gate_tree = STRtree(tr.gates) if tr.gates else None
        rows = []
        for idx in ot.query(tr.line.buffer(max(RADIUS.values()), quad_segs=4)):
            item = candidates[int(idx)]
            if item.point.distance(tr.line) > RADIUS[item.kind]:
                continue
            obj = point_item(tr, item, reader, roadtree, stata)
            if obj:
                rows.append(obj)
        rows = deduplicate(rows)
        count = dict(sorted(Counter(r[0] for r in rows).items()))
        doc["coverage"][tr.id] = {
            "count": len(rows),
            "kinds": count,
            "paintedRaceCrossings": sum(
                r[0] == "crossing" and bool(r[6] & 2) for r in rows
            ),
            "signedRoutes": sum(r[0] == "exit" for r in rows),
        }
        natural_key = lambda s: [
            (0, int(v)) if v.isdigit() else (1, v) for v in re.split(r"(\d+)", s) if v
        ]
        services = {
            r[4]: sorted(reader.bus_lines[r[4]], key=natural_key)
            for r in rows
            if r[0] == "stop" and reader.bus_lines[r[4]]
        }
        doc["coverage"][tr.id]["platformsWithRoutes"] = len(services)
        payload = {
            "version": 1,
            "attribution": "© OpenStreetMap contributors · ODbL 1.0",
            "objects": rows,
            "stopRoutes": services,
        }
        if any(row[4] == "n4451279453" and row[0] == "frontage" for row in rows):
            payload["verifiedFrontage"] = {
                "n4451279453": {
                    "name": "外滩info",
                    "building": "w160033736",
                    "wall": "#d8c798",
                    "lettering": "#164aaf",
                    "source": info_ref,
                }
            }
        write_json(args.outdir / (tr.id + ".json"), payload)
        print(tr.id, len(rows), count, flush=True)
    write_json(args.outdir / "attribution.json", doc, True)


if __name__ == "__main__":
    main()
