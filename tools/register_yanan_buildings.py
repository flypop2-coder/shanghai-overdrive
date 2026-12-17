"""Share upgraded buildings across city and race scenes and retain their neighbours."""

import base64
import copy
import gzip
import hashlib
import json
import os
import struct
from collections import defaultdict
from pathlib import Path

from shapely.geometry import LineString, Point, Polygon
from share_landmark_buffers import BinaryModel


def load(path):
    return json.loads(path.read_bytes())


def write(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n")


def revision(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()[:12]


def restore(entries, originals):
    result = [
        e
        for e in entries
        if e.get("kind") != "yanan-landmark"
        and e["id"] not in {o["entry"]["id"] for o in originals}
    ]
    for item in sorted(originals, key=lambda o: o["at"]):
        result.insert(item["at"], item["entry"])
    return result


class SceneFile:
    """Read GLB or an existing lossless cropped glTF, including its source GLB buffer."""

    def __init__(self, path):
        self.path = path
        self.offset = 0
        raw = path.read_bytes()
        if path.suffix == ".glb":
            self.offset = 28 + struct.unpack_from("<I", raw, 12)[0]
            self.doc = json.loads(raw[20 : self.offset - 8])
        else:
            self.doc = json.loads(raw)
        self.buffers = []
        for buf in self.doc["buffers"]:
            uri = buf.get("uri")
            if uri is None:
                self.buffers.append(raw[self.offset :])
            elif uri.startswith("data:"):
                self.buffers.append(base64.b64decode(uri.split(",")[1]))
            else:
                self.buffers.append((path.parent / uri).read_bytes())

    view = BinaryModel.view
    values = BinaryModel.values


def signature(node):
    meta = node["extras"]
    return tuple(meta.get("streamCell") or meta["cell"])


def indices(model, primitive):
    ref = primitive["indices"]
    return [int.from_bytes(v, "little") for v in model.values(ref)]


def source_masks(path, rows, shapes):
    src = SceneFile(path)
    cells = {signature(n): n for n in src.doc["nodes"] if n.get("mesh") is not None}
    blocked = defaultdict(set)
    for rec in rows:
        key = tuple(rec["cell"])
        node = cells[key]
        geoms = [
            geometry for oid in rec["ids"] for geometry in shapes.get(abs(oid), [])
        ]
        if not geoms:
            raise ValueError(f"Missing existing footprint {rec['ids']}")
        expected = rec.get("sourceTriangles")
        if "bounds" in rec:
            # The published mesh includes the AC author's actual eave overhangs.
            from shapely.geometry import box

            area = box(*rec["bounds"])
        else:
            from shapely.ops import unary_union

            area = unary_union(geoms)
        triangles = []
        for prim in src.doc["meshes"][node["mesh"]]["primitives"]:
            name = src.doc["materials"][prim["material"]]["name"]
            ox, _, oz = node["translation"]
            pts = [
                (x + ox, z + oz)
                for x, _, z in (
                    struct.unpack("<3f", v)
                    for v in src.values(prim["attributes"]["POSITION"])
                )
            ]
            ix = indices(src, prim)
            triangles.append(
                (name, pts, [tuple(ix[i : i + 3]) for i in range(0, len(ix), 3)])
            )
        for tolerance in (0.12, 0.22, 0.3, 0.4, 0.55, 0.8, 1.1, 1.8, 2.4, 3.8, 6, 9):
            zone = area.buffer(tolerance)
            remove = {}
            for name, pts, faces in triangles:
                inside = [zone.covers(Point(v)) for v in pts]
                selected = {face for face in faces if all(inside[i] for i in face)}
                if selected:
                    remove[(key, name)] = selected
            count = sum(map(len, remove.values()))
            if count and (expected is None or count == expected):
                for slot, faces in remove.items():
                    blocked[slot].update(faces)
                break
        else:
            raise ValueError(
                f"{path.name} {rec['ids']} expected {expected}, found {count}"
            )
    return blocked


def variant(source, directory, name, masks, claimed):
    data = SceneFile(source)
    doc = copy.deepcopy(data.doc)
    target = directory / (name + ".gltf")
    for i, buf in enumerate(doc["buffers"]):
        uri = buf.get("uri")
        if uri is None:
            buf.update(
                uri=os.path.relpath(source, directory), byteLength=source.stat().st_size
            )
            for view in doc["bufferViews"]:
                if view["buffer"] == i:
                    view["byteOffset"] = view.get("byteOffset", 0) + data.offset
        elif not uri.startswith("data:"):
            buf["uri"] = os.path.relpath(source.parent / uri, directory)
    extra = bytearray()
    affected = False
    for node in doc["nodes"]:
        if "mesh" not in node:
            continue
        key = signature(node)
        mesh = doc["meshes"][node["mesh"]]
        keep = []
        for prim in mesh["primitives"]:
            mat = doc["materials"][prim["material"]]["name"]
            remove = masks.get((key, mat))
            if not remove:
                keep.append(prim)
                continue
            ix = indices(data, prim)
            remaining = [
                i
                for k in range(0, len(ix), 3)
                if tuple(ix[k : k + 3]) not in remove
                for i in ix[k : k + 3]
            ]
            if len(remaining) == len(ix):
                keep.append(prim)
                continue
            affected = True
            if not remaining:
                continue
            acc = doc["accessors"][prim["indices"]]
            fmt = {5121: "B", 5123: "H", 5125: "I"}[acc["componentType"]]
            extra.extend(bytes(-len(extra) % 4))
            raw = struct.pack("<" + str(len(remaining)) + fmt, *remaining)
            doc["bufferViews"].append(
                {
                    "buffer": len(doc["buffers"]),
                    "byteOffset": len(extra),
                    "byteLength": len(raw),
                    "target": 34963,
                }
            )
            extra.extend(raw)
            new = {
                **acc,
                "count": len(remaining),
                "min": [min(remaining)],
                "max": [max(remaining)],
                "bufferView": len(doc["bufferViews"]) - 1,
            }
            new.pop("byteOffset", None)
            prim["indices"] = len(doc["accessors"])
            doc["accessors"].append(new)
            keep.append(prim)
        mesh["primitives"] = keep
        if not keep:
            node.pop("mesh")
        if "osmIds" in node["extras"]:
            node["extras"]["osmIds"] = [
                i for i in node["extras"]["osmIds"] if abs(i) not in claimed
            ]
    if not affected:
        return None
    # The root array indices are stable for saved catalog selections.
    used = sorted({n["mesh"] for n in doc["nodes"] if "mesh" in n})
    for n in doc["nodes"]:
        if "mesh" in n:
            n["mesh"] = used.index(n["mesh"])
    doc["meshes"] = [doc["meshes"][i] for i in used]
    if extra:
        doc["buffers"].append(
            {
                "uri": "data:application/octet-stream;base64,"
                + base64.b64encode(extra).decode(),
                "byteLength": len(extra),
            }
        )
    for sc in doc["scenes"]:
        ex = sc.get("extras", {})
        if "osmReplacementIds" in ex:
            ex["osmReplacementIds"] = [
                n for n in ex["osmReplacementIds"] if abs(n) not in claimed
            ]
    write(target, doc)
    return target


def register(assets, entries):
    directory = assets / "shanghai/yanan"
    specs = [
        load(f)
        for f in sorted(directory.glob("*.json"))
        if f.with_suffix(".glb").exists()
    ]
    claims = {abs(n) for s in specs for n in s["replaceIds"]}
    geometries = defaultdict(list)
    for file in (assets / "routes").glob("*/city.json"):
        for _, _, ring, _, holes, i, *_ in load(file)["buildings"]:
            if abs(i) in claims:
                geometries[abs(i)].append(Polygon(ring, holes).buffer(0))
    target = assets / "city-world/landmarks/yanan"
    target.mkdir(exist_ok=True)
    variants = {}
    native = {}
    rules = {}
    for course in sorted((assets / "routes").iterdir()):
        for index in sorted(course.glob("*buildings*.json")):
            d = load(index)
            if d.get("volumes"):
                rows = [
                    r for r in d["volumes"] if any(abs(i) in claims for i in r["ids"])
                ]
                filename = (
                    "jingan-authored-buildings.glb"
                    if index.name == "jingan-buildings-source.json"
                    else "authored-buildings.glb"
                )
                key = "registered"
                if any(abs(i) not in claims for r in rows for i in r["ids"]):
                    raise ValueError(
                        "Replacement would erase a neighbouring connected volume: "
                        + str([(r["ids"]) for r in rows])
                    )
            elif d.get("shapes"):
                rows = [
                    dict(r, ids=[r["id"]])
                    for r in d["shapes"]
                    if abs(r["id"]) in claims
                ]
                key = "published"
                filename = "published-buildings.glb"
            else:
                continue
            if not rows:
                continue
            donor = course / filename
            masks = source_masks(donor, rows, geometries)
            rules[course.name, key] = masks
            path = variant(donor, target, course.name + "-" + key, masks, claims)
            if not path:
                raise ValueError(f"No removed faces for {donor}")
            src = "assets/" + str(donor.relative_to(assets))
            url = "assets/" + str(path.relative_to(assets))
            variants[src] = url
            native[src] = url + "?v=" + revision(path)
    # An original registered cell is an independent root of its source model.
    backup = []
    retained = []
    for n, entry in enumerate(entries):
        owned = {abs(i) for i in entry["replaceIds"]}
        overlap = claims & owned
        if not overlap:
            retained.append(entry)
            continue
        backup.append({"at": n, "entry": copy.deepcopy(entry)})
        if entry.get("runtime") == "shanghai-waterfront":
            entry["surveyIds"] = [
                i for i in entry["surveyIds"] if abs(i) not in overlap
            ]
        elif entry["id"] == "xintiandi-jingan-site-3" and owned <= claims:
            continue
        else:
            selection = next(
                (
                    (course, k)
                    for course, k in rules
                    if entry["id"].startswith(f"{course}-{k}-")
                ),
                None,
            )
            if not selection:
                raise ValueError(
                    f"Review existing landmark {entry['id']} before replacing {overlap}"
                )
            url = entry["url"]
            if url not in variants:
                donor = assets / url.removeprefix("assets/")
                crop = variant(
                    donor,
                    target,
                    donor.stem + "-" + selection[0],
                    rules[selection],
                    claims,
                )
                if not crop:
                    raise ValueError(f"No changed faces in {url} for {overlap}")
                variants[url] = "assets/" + str(crop.relative_to(assets))
            entry["yananVariant"] = variants[url]
            entry["revision"] = revision(
                assets / entry["yananVariant"].removeprefix("assets/")
            )
        entry["replaceIds"] = [i for i in entry["replaceIds"] if abs(i) not in overlap]
        if entry["replaceIds"]:
            retained.append(entry)
    write(
        Path(__file__).resolve().parents[1] / "src/yanan-native-variants.json", native
    )
    route = load(assets / "routes/yanan-central/track.json")
    centreline = LineString(route["points"])
    with gzip.open(directory / "corridor.json.gz", "rt") as stream:
        ways = json.load(stream)["roadWays"]
    race_ways = {
        int(k): LineString(v)
        for k, v in ways.items()
        if int(k) in route["sourceWayIds"]
    }
    legacy = load(assets / "city.json")["buildings"]
    for s in specs:
        x, z = s["origin"]
        l, t, r, b = s["bounds"]
        model = directory / (s["id"] + ".glb")
        stop = Point(s.get("arrival", {}).get("point", (x, z)))
        point = centreline.interpolate(centreline.project(stop))
        way = min(race_ways, key=lambda k: race_ways[k].distance(point))
        entry = {
            "id": s["id"],
            "name": s["name"],
            "kind": "yanan-landmark",
            "role": "building",
            "url": "assets/shanghai/yanan/" + model.name,
            "revision": revision(model),
            "district": "上海 · 延安高架沿线",
            "position": [x, 0, z],
            "center": [(l + r) / 2, (t + b) / 2],
            "bounds": s["bounds"],
            "radius": s.get(
                "radius",
                int(max(600, min(2700, 350 + max(w[1] for w in s["walls"]) * 9))),
            ),
            "replaceIds": s["replaceIds"],
            "walls": s["walls"],
            "legacyBlocks": [],
            "credit": "assets/shanghai/yanan/" + model.with_suffix(".json").name,
            "arrival": {
                "course": "yanan-central",
                "way": way,
                "point": [round(point.x, 2), round(point.y, 2)],
                "street": "延安高架路",
            },
        }
        if 438483942 in s["replaceIds"]:
            entry["replacesNative"] = {
                "url": "assets/routes/xintiandi-jingan/site.glb",
                "roots": [3],
            }
        if l > -3300:
            polygons = [Polygon(w[2], w[3]).buffer(0.8) for w in s["walls"]]
            for i, (_, _, ring) in enumerate(legacy):
                geom = Polygon(ring).buffer(0)
                if geom.area and any(
                    geom.intersection(p).area > 0.65 * geom.area for p in polygons
                ):
                    entry["legacyBlocks"].append(i)
        retained.append(entry)
    return retained, backup
