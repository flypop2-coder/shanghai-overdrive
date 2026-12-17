"""Label the two new navigable crossings on the same polylines as the streets.
The map is simplified separately at each zoom level, so intersect the actual
strokes at each zoom instead of drawing a second bridge axis over them.
"""

import json
from pathlib import Path
from math import floor


def label_crossings(atlas):
    models = json.loads(
        (
            Path(__file__).resolve().parents[1] / "src/huangpu-bridge-roads.json"
        ).read_bytes()
    )
    index = json.loads((atlas / "index.json").read_bytes())
    for key, highway in [("lupu", "南北高架路"), ("yangpu", "内环高架路")]:
        data = models[key]
        cx, cz = data["center"]
        dx, dz = data["direction"]
        half = data["mainLength"] / 2

        def project(point):
            x, z = point[0] - cx, point[1] - cz
            return (x * dx + z * dz, z * dx - x * dz)

        pad = half + 50
        for level in index["levels"]:
            size = level["size"]
            for x in range(floor((cx - pad) / size), floor((cx + pad) / size) + 1):
                for z in range(floor((cz - pad) / size), floor((cz + pad) / size) + 1):
                    file = atlas / level["id"] / f"{x}_{z}.json"
                    if not file.exists():
                        continue
                    tile = json.loads(file.read_bytes())
                    result = []
                    changed = False
                    for rank, name, layer, line in tile["r"]:
                        if highway not in name or layer <= 0:
                            result.append([rank, name, layer, line])
                            continue
                        pieces = []
                        for a, b in zip(line, line[1:]):
                            p, q = project(a), project(b)
                            cuts = {0.0, 1.0}
                            for axis, limit in [(0, half), (1, data["width"] / 2 + 15)]:
                                if abs(p[axis] - q[axis]) < 0.001:
                                    continue
                                for edge in [-limit, limit]:
                                    t = (edge - p[axis]) / (q[axis] - p[axis])
                                    if 0 < t < 1:
                                        cuts.add(t)
                            cuts = sorted(cuts)
                            for start, end in zip(cuts, cuts[1:]):
                                t = (start + end) * 0.5
                                inside = (
                                    abs(p[0] + t * (q[0] - p[0])) < half
                                    and abs(p[1] + t * (q[1] - p[1]))
                                    < data["width"] / 2 + 15
                                )
                                label = data["name"] if inside else name
                                pts = [
                                    [round(a[i] + step * (b[i] - a[i])) for i in (0, 1)]
                                    for step in [start, end]
                                ]
                                if pts[0] == pts[1]:
                                    continue
                                if pieces and pieces[-1][1] == label:
                                    pieces[-1][-1].append(pts[1])
                                else:
                                    pieces.append([rank, label, layer, pts])
                        if any(row[1] != name for row in pieces):
                            result.extend(pieces)
                            changed = True
                        else:
                            result.append([rank, name, layer, line])
                    if changed:
                        tile["r"] = result
                        file.write_text(
                            json.dumps(tile, ensure_ascii=False, separators=(",", ":"))
                            + "\n"
                        )


if __name__ == "__main__":
    label_crossings(Path(__file__).resolve().parents[1] / "dist/assets/street-map")
