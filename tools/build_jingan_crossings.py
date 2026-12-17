"""Bake the photographed crossings from a course survey. Pass the asset folder and sampled frames."""

import argparse
import json
import math
from pathlib import Path

import numpy as np
import shapely
from shapely.geometry import LineString, Polygon

from build_junctions import RoadRun, parts, street_curb_frames


def read(path):
    return json.loads(path.read_text())


def bake(folder, frames):
    survey = read(folder / "observed-crossings.json")
    roadside = read(folder / "roadside.json")
    junctions = read(folder / "junctions.json")
    track_path = folder / "track.json"
    track = read(track_path) if track_path.is_file() else {}
    run = RoadRun(street_curb_frames(read(frames), track), swept=True)
    surfaces = [run.main]
    for tile in junctions["tiles"]:
        for rings in tile[2]:
            surfaces.append(
                Polygon(
                    [v[:2] for v in rings[0]], [[v[:2] for v in h] for h in rings[1:]]
                )
            )
    asphalt = shapely.union_all([shapely.make_valid(poly) for poly in surfaces])
    prefix = "sh-ortho-"
    strokes = survey.get("diagonalJunction", {}).get("strokes", [])
    replaced = {item for row in [*survey["rows"], *strokes] for item in row.get("replacesRoadsideIds", [])}
    replaced.update(survey.get("replacesRoadsideIds", []))
    objects = [o for o in roadside["objects"] if not str(o[4]).startswith(prefix) and o[4] not in replaced]

    def bake_stripes(station, axis, depth, skew, flags, key):
        start, end = np.asarray(axis.coords)
        u = (end - start) / axis.length
        perpendicular = np.array([-u[1], u[0]]) * depth / 2
        # Centre the painted keys on the measured crossing stroke.
        count = max(1, int((axis.length - 0.35) / 0.90))
        inner = (axis.length - (0.90 * (count - 1) + 0.45)) / 2
        triangles = []
        for i in range(count):
            a = start + (inner + i * 0.90) * u
            b = a + 0.45 * u
            key_shape = Polygon(
                [
                    a - perpendicular,
                    b - perpendicular,
                    b + perpendicular,
                    a + perpendicular,
                ]
            )
            for polygon in parts(key_shape.intersection(asphalt), "Polygon"):
                for triangle in shapely.get_parts(
                    shapely.constrained_delaunay_triangles(polygon)
                ):
                    triangles.append(
                        [run.vertex(v) for v in list(triangle.exterior.coords)[:3]]
                    )
        if triangles:
            mid = (start + end) / 2
            objects.append(
                [
                    "crossing",
                    *np.round(mid, 2),
                    0,
                    prefix + key,
                    "",
                    flags,
                    round(axis.length, 2),
                    station,
                    {"skew": round(skew, 5), "triangles": triangles},
                ]
            )

    for row in survey["rows"]:
        s = row["station"]
        center = np.asarray(row["centerXZ"])
        bearing = math.radians(row["worldBearingFromLeftDeg"])
        u = np.array([math.sin(bearing), -math.cos(bearing)])
        angle = math.radians(row["angleDegFromAcross"])
        left, right = [np.interp(s, run.rows[:, 0], run.rows[:, k]) for k in (6, 7)]
        axis = LineString(
            [center + u * left / math.cos(angle), center + u * right / math.cos(angle)]
        )
        bake_stripes(s, axis, row["paintedDepth"], math.tan(angle), 2, str(s))
    for stroke in strokes:
        bake_stripes(
            stroke["station"],
            LineString(stroke["endpointsXZ"]),
            stroke.get("paintedDepth", 3.15),
            0,
            0,
            str(stroke["osmWay"]),
        )
    roadside["objects"] = sorted(objects, key=lambda o: o[8])
    roadside["crossingSource"] = "observed-crossings.json"
    (folder / "roadside.json").write_text(
        json.dumps(roadside, ensure_ascii=False, separators=(",", ":")) + "\n"
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path)
    parser.add_argument("frames", type=Path)
    args = parser.parse_args()
    bake(args.folder, args.frames)
