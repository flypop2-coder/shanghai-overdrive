"""Build actual connected at-grade street mouths, filleted kerbs and pavements.
Input: game frames from sample_street_edges.mjs and OSM SQLite survey from
build_course_scenery.py. Output coordinates are metres in the game's Shanghai grid.
"""

import argparse
import json
import math
import sqlite3
from pathlib import Path

import numpy as np
import shapely
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import substring

CELL = 160


def parts(g, kind):
    if g.is_empty:
        return
    if g.geom_type == kind:
        yield g
    elif hasattr(g, "geoms"):
        for child in g.geoms:
            yield from parts(child, kind)


def clean(g):
    return g if g.is_valid else shapely.make_valid(g)


def features(db, shape):
    a, b, c, d = shape.bounds
    rows = db.execute(
        'select kind,geom,data from boxes join features using(id) where hi>=? and lo<=? and bottom>=? and top<=? and kind in ("road","building","water","park")',
        (a, c, b, d),
    )
    for kind, blob, meta in rows:
        g = shapely.from_wkb(blob)
        if shape.intersects(g):
            yield kind, g, json.loads(meta)


def line_bearing(line, d):
    a = line.interpolate(max(0, d - 0.55))
    b = line.interpolate(min(line.length, d + 0.55))
    dx, dz = b.x - a.x, b.y - a.y
    mag = math.hypot(dx, dz) or 1
    return dx / mag, dz / mag


def end_cut(point, direction, length):
    x, z = point
    tx, tz = direction
    return LineString(
        [(x - tz * length, z + tx * length), (x + tz * length, z - tx * length)]
    )


def swept_carriageway(left, right):
    # The inside edge can double back on a tight turn with a wide cross-section.
    # An even/odd polygon would punch a hole through two overlapping road slices.
    left, right = np.asarray(left), np.asarray(right)
    a = shapely.polygons(np.stack([left[:-1], right[:-1], right[1:]], axis=1))
    b = shapely.polygons(np.stack([left[:-1], right[1:], left[1:]], axis=1))
    faces = np.concatenate([a, b])
    return shapely.union_all(faces[shapely.area(faces) > 1e-9])


class RoadRun:
    def __init__(self, rows, swept=False):
        self.rows = rows
        self.axis = LineString([(r[1], r[2]) for r in rows])
        # Cumulative distances stay ordered at returning switchbacks.
        self.arc = np.r_[
            0, np.cumsum(np.hypot(np.diff(rows[:, 1]), np.diff(rows[:, 2])))
        ]
        self.border = lambda r, side: (r[1] - r[4] * r[side], r[2] + r[3] * r[side])
        left = [self.border(r, 6) for r in rows]
        right = [self.border(r, 7) for r in rows]
        if swept:
            self.main = swept_carriageway(left, right)
        else:
            ring = Polygon(left + right[::-1])
            self.main = shapely.union_all(list(parts(clean(ring), "Polygon")))
        self.ends = [
            end_cut(r[1:3], r[3:5], max(-r[6], r[7]) + 24) for r in [rows[0], rows[-1]]
        ]
        self.cache = {}

    def row(self, x, z):
        pos = self.axis.project(Point(x, z))
        i = min(
            max(0, np.searchsorted(self.arc, pos, side="right") - 1), len(self.arc) - 2
        )
        t = (pos - self.arc[i]) / max(0.00001, self.arc[i + 1] - self.arc[i])
        return self.rows[i] + (self.rows[i + 1] - self.rows[i]) * t

    def vertex(self, xy):
        # cm quantisation also welds independent GEOS tile clips at the same border.
        key = round(xy[0], 2), round(xy[1], 2)
        if key not in self.cache:
            r = self.row(*key)
            s, x, z, tx, tz = r[:5]
            lane = -(key[0] - x) * tz + (key[1] - z) * tx
            self.cache[key] = [key[0], key[1], round(s, 2), round(lane, 2)]
        return self.cache[key]


def branch_arms(run, geom, width):
    # A way must actually enter the carriageway. Close parallel roads, tracks
    # on another level and building driveways ending before a kerb stay apart.
    boundary = run.main.boundary
    for q in parts(geom.intersection(boundary), "Point"):
        station = geom.project(q)
        vx, vz = line_bearing(geom, station)
        r = run.row(q.x, q.y)
        side = 1 if (q.x - r[1]) * (-r[4]) + (q.y - r[2]) * r[3] > 0 else -1
        if min(r[0] - run.rows[0, 0], run.rows[-1, 0] - r[0]) < width + 5:
            continue
        cross = (-r[4] * vx + r[3] * vz) * side
        if abs(cross) < 0.40:
            continue
        direction = 1 if cross > 0 else -1
        start = max(0, min(geom.length, station - direction * (width + 11)))
        # Limit modelling to the junction throat. The rest is the existing
        # measured street mesh, joined at its own road level.
        end = max(
            0, min(geom.length, station + direction * (20 + min(11, width * 0.65)))
        )
        inside = substring(geom, min(start, station), max(start, station))
        if inside.length < 1 or run.main.intersection(inside).length < min(
            2, width * 0.38
        ):
            continue
        arm = substring(geom, start, end)
        if arm.geom_type != "LineString" or abs(end - station) < 3.5:
            continue
        yield (
            arm,
            end_cut(
                geom.interpolate(end).coords[0],
                line_bearing(geom, end),
                width * 0.5 + 11,
            ),
            side,
        )


def cycle_surfaces(run, bands, unavailable, crossings):
    layers = {}
    for start, end, side, kind, width, material, _ in bands:
        if kind not in ("cycle-track", "quay-walk"):
            continue
        a, b = max(start, run.rows[0, 0]), min(end, run.rows[-1, 0])
        if b <= a:
            continue
        rows = run.rows
        d = np.r_[a, rows[(rows[:, 0] > a) & (rows[:, 0] < b), 0], b]
        rows = np.column_stack([np.interp(d, rows[:, 0], col) for col in rows.T])
        sign, column = (-1, 6) if side == "left" else (1, 7)
        normals = np.column_stack((-rows[:, 4], rows[:, 3]))
        edge = rows[:, 1:3] + normals * rows[:, column, None]

        def ribbon(low, high):
            return swept_carriageway(
                edge + normals * (sign * low), edge + normals * (sign * high)
            ).difference(unavailable)

        # The documented Madang tracks sit behind planted dividers. The
        # surveyed Rui/Jing'an bicycle tracks share the adjacent sidewalk edge.
        if kind == "quay-walk":
            layers.setdefault("walk", []).append(ribbon(0, width))
            continue
        sep = 1.45 if material == "stone-setts" else 0.38
        if material == "stone-setts":
            layers.setdefault("planting", []).append(
                ribbon(0.16, sep).difference(crossings)
            )
        key = "setts" if material == "stone-setts" else "cycle"
        layers.setdefault(key, []).append(ribbon(sep, sep + width))
        layers.setdefault("walk", []).append(ribbon(sep + width, sep + width + 1.9))
    return {key: shapely.union_all(polys) for key, polys in layers.items()}


def serialize(
    run,
    continuation,
    buildings,
    water,
    roads,
    paths,
    parks,
    is_bund,
    side_bands,
    crossings,
    tiles,
    openings,
    branches,
):
    buffer_lines = []
    ends = run.ends[:]
    nearby_roads = []
    envelope = run.main.buffer(37, quad_segs=3)
    for way, geom, width in roads:
        if not geom.intersects(envelope):
            continue
        for arm, cap, side in branch_arms(run, geom, width):
            buffer_lines.append(
                arm.buffer(width / 2, quad_segs=4, cap_style="flat", join_style="round")
            )
            ends.append(cap)
            branches.add(way)
        nearby_roads.append(geom.buffer(width / 2, cap_style="flat", quad_segs=3))
    all_roads = shapely.union_all([run.main, *buffer_lines])
    # A closing rounds the inside kerb at an intersection and keeps the street's
    # straight alignments and real branch bearing. Reserve the mapped building footprint.
    radius = 3.7 if is_bund else 3.0
    rounded = all_roads.buffer(radius, quad_segs=8).buffer(-radius, quad_segs=8)
    outside = rounded.difference(run.main.buffer(-0.035, quad_segs=2))
    building_mask = shapely.union_all(buildings)
    if not building_mask.is_empty:
        outside = outside.difference(building_mask)
    # Do not lower the centre of the road where a mapped roof overhangs it.
    full = shapely.orient_polygons(clean(shapely.union_all([run.main, outside])))
    pad = 8.5 if is_bund and run.rows[0, 0] < 1500 else 2.35
    pavement = full.buffer(pad, quad_segs=7)
    # Join mapped walks to the street as actual polygons. Their locations and
    # widths can depart considerably from a constant offset at a plaza or alley.
    reach = full.buffer(14, quad_segs=3)
    walks = shapely.union_all(
        [g.buffer(w / 2, cap_style="flat", quad_segs=3) for g, w in paths]
    ).intersection(reach)
    if not is_bund and not building_mask.is_empty:
        # Fill very short setbacks to a facade, leaving recorded planting and
        # forecourts with longer setbacks open. The two fronts meet continuously.
        blocks = shapely.union_all([full, building_mask])
        apron = (
            blocks.buffer(2.9, quad_segs=5)
            .buffer(-2.9, quad_segs=5)
            .intersection(reach)
        )
        pavement = shapely.union_all([pavement, apron]).difference(
            shapely.union_all(parks)
        )
    pavement = shapely.union_all([pavement, walks]).difference(full)
    blocked = shapely.union_all([*nearby_roads, building_mask, *water])
    if not blocked.is_empty:
        pavement = pavement.difference(blocked)
    seam = shapely.union_all(ends)
    # Street ends receive no transversely oriented kerb. The mapped side street
    # continues flush beyond this part of the intersection.
    pavement = pavement.difference(
        seam.buffer(pad + 0.05, cap_style="flat", quad_segs=2)
    )
    kerb_cut = shapely.union_all(
        [seam.buffer(0.20, cap_style="flat", quad_segs=2), continuation]
    )
    pavement = pavement.difference(continuation)
    ext = full.difference(run.main.buffer(-0.022, quad_segs=3))
    # Only write the extra asphalt at junctions. The main ribbon has the same
    # cross-sections and its own continuously parameterised material.
    if buffer_lines:
        ext = ext.intersection(shapely.union_all(buffer_lines).buffer(radius * 2.1))
    else:
        ext = Polygon()
    extra = (
        cycle_surfaces(
            run,
            side_bands,
            shapely.union_all(
                [
                    full,
                    blocked,
                    continuation,
                    seam.buffer(pad + 0.05, cap_style="flat"),
                    *parks,
                ]
            ),
            crossings,
        )
        if side_bands
        else {}
    )
    if extra:
        pavement = pavement.union(extra.pop("walk")).difference(
            shapely.union_all(list(extra.values()))
        )
    for tag, area in [("walk", pavement), ("asphalt", ext), *extra.items()]:
        for poly in parts(clean(area), "Polygon"):
            if poly.area < 0.10:
                continue
            a, b, c, d = poly.bounds
            for gx in range(math.floor(a / CELL), math.floor(c / CELL) + 1):
                for gz in range(math.floor(b / CELL), math.floor(d / CELL) + 1):
                    clip = box(gx * CELL, gz * CELL, (gx + 1) * CELL, (gz + 1) * CELL)
                    for piece in parts(clean(clip.intersection(poly)), "Polygon"):
                        if piece.area < 0.08:
                            continue
                        piece = piece.simplify(0.045, preserve_topology=True)
                        rings = [
                            [run.vertex(xy) for xy in ring.coords[:-1]]
                            for ring in [piece.exterior, *piece.interiors]
                        ]
                        if len(rings[0]) >= 3:
                            tiles.setdefault(
                                (gx, gz), {"walk": [], "asphalt": [], "kerbs": []}
                            ).setdefault(tag, []).append(rings)
    for poly in parts(full, "Polygon"):
        for ring in [poly.exterior, *poly.interiors]:
            # Intersect each directed segment separately to retain the outside
            # normal at the two sides of every branch, including on holes.
            current = []
            cell = None

            def flush():
                if len(current) > 1:
                    tiles.setdefault(cell, {"walk": [], "asphalt": [], "kerbs": []})[
                        "kerbs"
                    ].append(current[:])

            coords = list(LineString(ring.coords).simplify(0.045).coords)
            for a, b in zip(coords, coords[1:]):
                segment = LineString([a, b])
                if segment.length < 0.025:
                    continue
                for part in parts(segment.difference(kerb_cut), "LineString"):
                    if part.length < 0.025:
                        continue
                    pp = list(part.coords)
                    if (pp[-1][0] - pp[0][0]) * (b[0] - a[0]) + (
                        pp[-1][1] - pp[0][1]
                    ) * (b[1] - a[1]) < 0:
                        pp.reverse()
                    # Keep each collision edge local in station space on long straights.
                    subdiv = max(1, math.ceil(part.length / 7))
                    verts = [
                        run.vertex(
                            part.interpolate(j / subdiv, normalized=True).coords[0]
                        )
                        for j in range(subdiv + 1)
                    ]
                    for u, v in zip(verts, verts[1:]):
                        if u[:2] == v[:2]:
                            continue
                        newcell = (
                            math.floor((u[0] + v[0]) / (2 * CELL)),
                            math.floor((u[1] + v[1]) / (2 * CELL)),
                        )
                        if newcell != cell or not current or current[-1] != u:
                            flush()
                            cell = newcell
                            current = [u]
                        current.append(v)
            flush()
    for ix, side in [(6, -1), (7, 1)]:
        seq = []
        for row in run.rows:
            x, z = run.border(row, ix)
            pit = Point(x - row[4] * side * 0.30, z + row[3] * side * 0.30)
            seq.append(full.covers(pit))
        begin = None
        for i, open_ in enumerate(seq + [False]):
            if open_ and begin is None:
                begin = run.rows[i, 0] - 1.5
            if not open_ and begin is not None:
                openings.append([begin, run.rows[i - 1, 0] + 1.5, side])
                begin = None


def street_curb_frames(frames, track):
    rows = np.asarray(frames, dtype=float)
    if track.get("carriageway", {}).get("junctionEnvelope") != "both-carriageways":
        return rows
    # Intersect side streets and clip the outside pavements against the full
    # divided street. Keep the primary lane edges in the driving survey.
    rows = rows.copy()
    for run in track["parallelRuns"]:
        opposite = np.asarray(run)
        inside = (rows[:, 0] >= opposite[0, 0]) & (rows[:, 0] <= opposite[-1, 0])
        station = rows[inside, 0]
        left = np.round(np.interp(station, opposite[:, 0], opposite[:, 1]), 4)
        right = np.round(np.interp(station, opposite[:, 0], opposite[:, 2]), 4)
        rows[inside, 6] = np.minimum(rows[inside, 6], left)
        rows[inside, 7] = np.maximum(rows[inside, 7], right)
    return rows


def build(db, frames, track, folder):
    rows = street_curb_frames(json.loads(frames.read_text()), track)
    crossing_areas = []
    survey = track.get("carriageway", {}).get("crossings")
    if survey:
        for row in json.loads((folder / survey).read_text())["rows"]:
            x, z = row["centerXZ"]
            bearing = math.radians(row["worldBearingFromLeftDeg"])
            dx, dz = 18 * math.sin(bearing), -18 * math.cos(bearing)
            crossing_areas.append(
                LineString([(x - dx, z - dz), (x + dx, z + dz)]).buffer(
                    row["paintedDepth"] / 2 + 0.25, cap_style="flat"
                )
            )
    crossings = shapely.union_all(crossing_areas)
    is_bund = frames.stem == "bund-lujiazui"
    drive = set(track.get("sourceWayIds", track.get("osmWays", [])))
    if track.get("carriageway", {}).get("junctionEnvelope") == "both-carriageways":
        drive.update(track.get("opposingWayIds", []))
    runs = []
    tiles = {}
    openings = []
    branches = set()
    start = None
    for i in range(len(rows)):
        street = i < len(rows) - 1 and bool(rows[i, 8])
        if street and start is None:
            start = i
        if street or start is None:
            continue
        swept = bool(track.get("carriageway"))
        run = RoadRun(rows[start : i + 1], swept)
        # Grade/mode changes cut the GIS strip administratively. Guard the full
        # adjoining real lane, including its bend, so a terminating boundary
        # can never curve back across the bridge approach.
        continuation = []
        for group in (
            rows[max(0, start - 20) : start + 1],
            rows[i : min(len(rows), i + 21)],
        ):
            if len(group) > 1:
                continuation.append(
                    RoadRun(group, swept).main.buffer(0.10, quad_segs=2)
                )
        guard = shapely.union_all(continuation)
        start = None
        if run.axis.length < 2:
            continue
        area = run.main.buffer(42, quad_segs=3)
        buildings = []
        water = []
        roads = []
        paths = []
        parks = []
        for typ, g, data in features(db, area):
            if typ == "building" and data[1] < 1.4:
                buildings.append(g)
            elif typ == "water":
                water.append(g)
            elif typ == "park":
                parks.append(g)
            elif typ == "road" and data[2] == 0 and data[3] == 4:
                paths.append((g, data[1]))
            elif (
                typ == "road"
                and data[2] == 0
                and data[3] == 0
                and data[-1] not in drive
            ):
                roads.append((data[-1], g, data[1]))
        runs.append([run.rows[0, 0], run.rows[-1, 0]])
        serialize(
            run,
            guard,
            buildings,
            water,
            roads,
            paths,
            parks,
            is_bund,
            track.get("carriageway", {}).get("sideBands", []),
            crossings,
            tiles,
            openings,
            branches,
        )
    widths = []
    if is_bund:
        # Simplify constant-width stretches to a few knots, within 1 cm of the samples.
        candidates = set()
        for side in [6, 7]:
            line = LineString(rows[:, [0, side]])
            candidates.update(
                int(round((d - rows[0, 0]) / 3)) for d, _ in line.simplify(0.009).coords
            )
        widths = [
            [int(rows[i, 0]), round(rows[i, 6], 3), round(rows[i, 7], 3)]
            for i in sorted(candidates)
        ]
    obj = {
        "runs": runs,
        "widths": widths,
        "openings": sorted(openings),
        "tiles": [
            [
                x,
                z,
                t["asphalt"],
                t["walk"],
                t["kerbs"],
                *(
                    [{k: t[k] for k in ("setts", "cycle", "planting") if k in t}]
                    if any(k in t for k in ("setts", "cycle", "planting"))
                    else []
                ),
            ]
            for (x, z), t in sorted(tiles.items())
        ],
        "sideWays": sorted(branches),
        "source": "© OpenStreetMap contributors, ODbL 1.0. Connected roads from the Shanghai extract, 2026-11-29. Kerb radii and missing widths are reconstructed.",
    }
    folder.mkdir(parents=True, exist_ok=True)
    dest = folder / "junctions.json"
    dest.write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":")) + "\n")
    print(
        frames.stem,
        "runs",
        len(runs),
        "connections",
        len(branches),
        "tiles",
        len(tiles),
        "kB",
        round(dest.stat().st_size / 1024),
        flush=True,
    )


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("database", type=Path)
    p.add_argument("frames", type=Path)
    p.add_argument("assets", type=Path)
    args = p.parse_args()
    with sqlite3.connect(args.database) as db:
        for frames in sorted(args.frames.glob("*.json")):
            folder = args.assets / "routes" / frames.stem
            track = json.loads(
                (
                    args.assets / "track.json"
                    if frames.stem == "bund-lujiazui"
                    else folder / "track.json"
                ).read_text()
            )
            build(db, frames, track, folder)
