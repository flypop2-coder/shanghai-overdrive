"""Register Sentinel-2 imagery to each course's planar metres and write map thumbnails."""

import argparse
import json
import math
from pathlib import Path

import numpy as np
import rasterio
from PIL import Image
from rasterio.transform import from_bounds
from rasterio.warp import Resampling, reproject
from shapely.geometry import LineString

ORIGIN = (121.496, 31.226)
SCALE = (111195 * math.cos(math.radians(ORIGIN[1])), 111195)
IDS = [
    "north-suzhou",
    "bund-lujiazui",
    "xintiandi-jingan",
    "yuyuan-changle-huashan",
    "yanan-central",
    "outer-ring",
    "dishu-disney",
    "pudong-airport",
    "shanghai-circuit",
]


def write(path, obj):
    path.write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":")) + "\n")


def build(root, tifs):
    route_dir = root / "routes"
    records = []
    for i, key in enumerate(IDS):
        folder = route_dir / key
        if i == 1:
            data = json.loads((root / "track.json").read_text())
            folder.mkdir(parents=True, exist_ok=True)
            data.update(
                name="外滩 · 陆家嘴",
                startLabel="外滩 · 和平饭店",
                endLabel="陆家嘴 · 花园石桥路",
                description="从和平饭店沿中山东一路南下，经江海关、南浦大桥跨越黄浦江，再驶入陆家嘴高楼群。",
                sources=[
                    {
                        "title": "外滩、南浦大桥与陆家嘴建筑资料",
                        "url": "assets/shanghai/sources.html",
                    }
                ],
            )
        elif (folder / "track.json").exists():
            data = json.loads((folder / "track.json").read_text())
        else:
            continue
        line = LineString(data["points"])
        a, b, c, d = line.bounds
        # Preserve enough adjacent landscape for the 3D horizon and separate preview crop.
        buf = 1850
        extent = [
            math.floor(a - buf),
            math.floor(b - buf),
            math.ceil(c + buf),
            math.ceil(d + buf),
        ]
        l, t, r, bot = extent
        pixel = max(10, (r - l) / 2048, (bot - t) / 2048)
        w, h = math.ceil((r - l) / pixel), math.ceil((bot - t) / pixel)
        trans = from_bounds(
            ORIGIN[0] + l / SCALE[0],
            ORIGIN[1] - bot / SCALE[1],
            ORIGIN[0] + r / SCALE[0],
            ORIGIN[1] - t / SCALE[1],
            w,
            h,
        )
        rgb = np.zeros((3, h, w), dtype=np.uint8)
        for tif in tifs:
            with rasterio.open(tif) as src:
                for band in range(3):
                    reproject(
                        rasterio.band(src, band + 1),
                        rgb[band],
                        src_nodata=0,
                        dst_nodata=0,
                        dst_transform=trans,
                        dst_crs="EPSG:4326",
                        init_dest_nodata=False,
                        num_threads=2,
                        resampling=Resampling.bilinear,
                    )
        Image.fromarray(np.transpose(rgb, (1, 2, 0))).save(
            folder / "terrain.webp", quality=85, method=4
        )
        pts = line.simplify(max(1, line.length / 1900), preserve_topology=False).coords
        data_sources = [
            s for s in data.get("sources", []) if isinstance(s, dict) and "url" in s
        ]
        landmarks = [
            x["name"] for x in data.get("landmarks", []) if isinstance(x, dict)
        ]
        if i == 1:
            landmarks = ["江海关大楼", "南浦大桥", "上海中心大厦"]
        record = {
            "id": key,
            "name": data["name"],
            "length": round(line.length),
            "bounds": [round(v) for v in (a, b, c, d)],
            "extent": extent,
            "officialLength": data.get("officialLength"),
            "accuracy": data.get("accuracy")
            or data.get("geometryNotes")
            or "道路与主要地标按实地资料定位。缺少测绘高度的楼宇、普通立面与街道设施采用近似建模。",
            "photoCredits": data.get("siteAttribution", {}).get("textures", []),
            "outline": [[round(x), round(z)] for x, z in pts],
            "start": data["startLabel"],
            "end": data["endLabel"],
            "description": data["description"],
            "closed": data.get("closed", False),
            "landmarks": landmarks,
            "sources": data_sources,
        }
        records.append(record)
        print(key, record["length"], w, h, flush=True)
    write(route_dir / "catalog.json", records)


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("assets", type=Path)
    p.add_argument("tifs", nargs="+", type=Path)
    args = p.parse_args()
    build(args.assets, args.tifs)
