"""Add mapped roof form/material and footprint-clipped CNBH 2020 building heights.
Preserve tagged OSM heights/levels and independently reconstructed landmarks.
"""

import argparse
import json
import math
from pathlib import Path

import numpy as np
import osmium
import rasterio
import shapely
from pyproj import Transformer
from rasterio.windows import Window
from shapely.geometry import Polygon

MX = 111195 * math.cos(math.radians(31.226))
BASE_TYPES = {
    "roof",
    "shed",
    "hut",
    "garage",
    "garages",
    "kiosk",
    "greenhouse",
    "carport",
}
SHAPES = {
    "gabled",
    "hipped",
    "half-hipped",
    "mansard",
    "pyramidal",
    "round",
    "dome",
    "skillion",
    "gambrel",
    "onion",
}
COLORS = {
    "red": "#945749",
    "brown": "#795848",
    "grey": "#85888a",
    "gray": "#85888a",
    "white": "#cecac0",
    "blue": "#6887a0",
    "green": "#648370",
    "black": "#50565b",
    "beige": "#c6b7a3",
    "yellow": "#bda77c",
    "silver": "#aaafb0",
}


def tint(s):
    if s in COLORS:
        return COLORS[s]
    if (
        s
        and len(s) == 7
        and s[0] == "#"
        and all(c in "0123456789abcdefABCDEF" for c in s[1:])
    ):
        return s
    return None


class Tags(osmium.SimpleHandler):
    def __init__(self, ids):
        super().__init__()
        self.ids = ids
        self.data = {}

    def record(self, o):
        t = o.tags
        if o.id in self.ids and (t.get("building") or t.get("building:part")):
            self.data[o.id] = dict(t)

    way = record
    relation = record


def height(ds, proj, ring, holes):
    def pixel(points):
        x, z = np.array(points).T
        a, b = proj.transform(121.496 + x / MX, 31.226 - z / 111195)
        return [
            (
                (v - ds.transform.c) / ds.transform.a,
                (w - ds.transform.f) / ds.transform.e,
            )
            for v, w in zip(a, b)
        ]

    shape = Polygon(pixel(ring), [pixel(h) for h in holes if len(h) > 2])
    if not shape.is_valid or shape.area < 3.6:
        return None
    l, t, r, b = shape.bounds
    x0, y0, x1, y1 = math.floor(l), math.floor(t), math.ceil(r), math.ceil(b)
    if x0 < 0 or y0 < 0 or x1 > ds.width or y1 > ds.height:
        return None
    yy, xx = np.mgrid[y0:y1, x0:x1]
    inside = shapely.contains_xy(shape, xx + 0.5, yy + 0.5)
    if np.count_nonzero(inside) < 4:
        return None
    raster = ds.read(1, window=Window(x0, y0, x1 - x0, y1 - y0))
    values = raster[inside]
    valid = values[(values >= 2.1) & (values < 550)]
    if len(valid) < 4 or len(valid) < len(values) * 0.65:
        return None
    q, h, p = np.percentile(valid, [25, 50, 75])
    return round(float(h), 1) if p - q <= max(7, h * 0.65) else None


def main():
    a = argparse.ArgumentParser(description=__doc__)
    a.add_argument("pbf", type=Path)
    a.add_argument("height_tif", type=Path)
    a.add_argument("routes", type=Path)
    args = a.parse_args()
    files = {f: json.loads(f.read_text()) for f in args.routes.glob("*/city.json")}
    tags = Tags({x[5] for city in files.values() for x in city["buildings"]})
    tags.apply_file(str(args.pbf))
    cache = {}
    with rasterio.open(args.height_tif) as ds:
        proj = Transformer.from_crs(4326, ds.crs, always_xy=True)
        for path, city in files.items():
            props = {}
            n = 0
            for b in city["buildings"]:
                h, base, ring, style, holes, wid, is_part = b[:7]
                t = tags.data.get(wid, {})
                extra = {}
                for k, key in [
                    ("colour", "wall"),
                    ("roof:colour", "roofTint"),
                    ("building:colour", "wall"),
                ]:
                    if clr := tint(t.get(k)):
                        extra[key] = clr
                if t.get("roof:shape") in SHAPES:
                    extra["roof"] = t["roof:shape"]
                    try:
                        extra["rise"] = (
                            min(
                                45,
                                float(t.get("roof:height", 0))
                                or float(t.get("roof:levels", 0)) * 3,
                            )
                            or None
                        )
                    except ValueError:
                        pass
                mat = t.get("building:material") or t.get("facade:material")
                if mat in {
                    "brick",
                    "plaster",
                    "concrete",
                    "glass",
                    "stone",
                    "metal",
                    "timber",
                }:
                    extra["material"] = mat
                if t.get("building") in {
                    "terrace",
                    "house",
                    "detached",
                    "residential",
                    "apartments",
                    "industrial",
                    "retail",
                    "commercial",
                }:
                    extra["use"] = t["building"]
                if extra:
                    props[wid] = extra
                if (
                    is_part
                    or base > 0.1
                    or not t
                    or any(
                        t.get(k)
                        for k in [
                            "height",
                            "building:height",
                            "building:levels",
                            "start_date:height",
                        ]
                    )
                    or t.get("building") in BASE_TYPES
                ):
                    continue
                key = (wid, ring[0][0], ring[0][1])
                if key not in cache:
                    cache[key] = height(ds, proj, ring, holes)
                if cache[key] is not None:
                    b[0] = max(base + 1, cache[key])
                    n += 1
            city["buildingTags"] = props
            city["heightSource"] = {
                "name": "CNBH-10 m 2020",
                "count": n,
                "url": "https://doi.org/10.5281/zenodo.7923866",
                "method": "Median of at least four valid pixel centres within an otherwise untagged footprint, with mapped courtyards removed. OSM heights and levels take precedence.",
            }
            path.write_text(
                json.dumps(city, ensure_ascii=False, separators=(",", ":")) + "\n"
            )
            print(path.parent.name, n, "heights", len(props), "tagged", flush=True)


if __name__ == "__main__":
    main()
