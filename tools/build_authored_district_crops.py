"""Crop the georegistered Rob Li 3D city model to other Shanghai courses.
Requires the existing build_jingan_authored_buildings.py beside this file or
supplied by --library. Pass the original GLB, game route, and OSM context.
"""

import argparse, importlib.util, json, struct, tempfile
from pathlib import Path
import numpy as np

p = argparse.ArgumentParser(description=__doc__)
p.add_argument("source", type=Path)
p.add_argument("route", type=Path)
p.add_argument("--context", required=True, type=Path)
p.add_argument("--output", required=True, type=Path)
p.add_argument(
    "--library",
    type=Path,
    default=Path(__file__).with_name("build_jingan_authored_buildings.py"),
)
a = p.parse_args()
spec = importlib.util.spec_from_file_location("registered_city", a.library)
lib = importlib.util.module_from_spec(spec)
spec.loader.exec_module(lib)
track = json.loads((a.route / "track.json").read_text())
ct = json.loads(a.context.read_text())
# The common implementation expects an OSM building way on each historic landmark.
# Highway interchanges and tunnel portals occupy tagged road ways, not urban floors.
context_track = dict(track)
context_track["landmarks"] = [l for l in track["landmarks"] if l.get("osmWay")]
context_track["excludeBuildings"] = sorted(
    set(track.get("excludeBuildings", [])) | set(ct["extraIds"])
)
with tempfile.TemporaryDirectory() as td:
    root = Path(td)
    (root / "track.json").write_text(json.dumps(context_track))
    (root / "city.json").symlink_to((a.route / "city.json").resolve())
    lib.load_inputs(a.source, root, a.context)
# The bright roof of the neighboring high-rise contaminates the 10 m height
# raster at the Lyceum corner. Preserve the existing author's intact theatre
# height, consistent with the three-storey front seen on this specific building.
if track["id"] == "yuyuan-changle-huashan":
    for row in lib.rows:
        if row[5] == 449067893:
            row[0] = 17.73
groups = lib.match(lib.make_components())
a.output.mkdir(parents=True, exist_ok=True)
if not groups:
    (a.output / "covered-ids.json").write_text("[]\n")
    (a.output / "authored-buildings-source.json").write_text(
        json.dumps(
            {
                "source": lib.SOURCE_PAGE,
                "route": track["name"],
                "coverage": {"matchingSourceVolumes": 0},
                "note": "No verified overlap with this original model; no authored-buildings.glb is shipped.",
            },
            ensure_ascii=False,
        )
        + "\n"
    )
    existing = a.output / "authored-buildings.glb"
    if existing.is_file():
        existing.unlink()
    raise SystemExit(0)
stats, volumes = lib.build(groups, a.output)
tmp = a.output / "jingan-authored-buildings.glb"
b = tmp.read_bytes()
n = struct.unpack_from("<I", b, 12)[0]
g = json.loads(b[20 : 20 + n])
binary = b[20 + n :]
g["scenes"][0]["name"] = "Rob Li · " + track["name"]
g["scenes"][0]["extras"]["course"] = track["id"]
j = json.dumps(g, ensure_ascii=False, separators=(",", ":")).encode()
j += b" " * (-len(j) % 4)
render = (
    struct.pack("<4sII", b"glTF", 2, 20 + len(j) + len(binary))
    + struct.pack("<II", len(j), 0x4E4F534A)
    + j
    + binary
)
(a.output / "authored-buildings.glb").write_bytes(render)
tmp.unlink()
s = len(track["stages"])
stages = {}
for i, (station, name) in enumerate(track["stages"]):
    end = track["stages"][i + 1][0] if i + 1 < s else 1e12
    sel = [v for v in volumes if station <= v["station"] < end]
    stages[name] = {
        "volumes": len(sel),
        "first": min((v["station"] for v in sel), default=None),
        "last": max((v["station"] for v in sel), default=None),
    }
dists = [v["roadDistance"] for v in volumes]
iou = [v["footprintIoU"] for v in volumes]
coverage = {
    "stages": stages,
    "volumesWithin50m": sum(d <= 50 for d in dists),
    "volumesWithin100m": sum(d <= 100 for d in dists),
    "minimumFootprintIoU": round(float(np.min(iou)), 4) if iou else None,
    "medianFootprintIoU": round(float(np.median(iou)), 4) if iou else None,
}
stats["modelBytes"] = len(render)
report = {
    "title": track["name"] + " · Rob Li 上海原有建筑模型",
    "author": "Rob Li (LiBinZyu)",
    "sourceTitle": "1960s JingAn area of Shanghai",
    "source": lib.SOURCE_PAGE,
    "originalGLB": lib.SOURCE_DOWNLOAD,
    "originalSha256": lib.SOURCE_SHA,
    "license": "CC BY 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by/4.0/",
    "map": "© OpenStreetMap contributors, ODbL 1.0",
    "mapLicense": "https://www.openstreetmap.org/copyright",
    "registration": {
        "affineRowsXZ": lib.A.tolist(),
        "fitPairs": 15459,
        "globalMedianInlierPairMetres": 0.105,
        "globalP90InlierPairMetres": 0.228,
        "sourceCoordinates": "Mesh POSITION in archive metres, before scene display scaling. Matches the game city footprint frame. The inlier alignment residual is relative to OSM, and not an as-built accuracy statement.",
    },
    "changes": "Cropped complete authored roof and facade geometry by real footprint overlap; preserves original topology, roof materials and window images. Material exposure and UV scale are adapted for daytime mobile racing. Matched contemporary storey counts and tagged heights calibrate single building volumes. Excludes existing site and frontage models through their protected polygons.",
    "limits": "Source is an artistic scene with many generic facades; geometry is constrained by mapped surveyed outlines. Storeys and present individual storefronts are not independently verified. See per-building fit, height basis and route coverage.",
    "coverage": coverage,
    "scene": stats,
    "volumes": volumes,
}
(a.output / "authored-buildings-source.json").write_text(
    json.dumps(report, ensure_ascii=False, separators=(",", ":")) + "\n"
)
print(track["id"], stats, coverage, flush=True)
