"""Reconcile the shared landmark catalog with the original Shanghai scene.

Run python tools/build_shared_landmarks.py [--assets dist/assets] with Shapely 2.
The regional catalog supplies other buildings, street furniture and registered
city models. Waterfront entries reuse original material and geometry sources.
"""

import argparse
import base64
import hashlib
import json
import math
import struct
from collections import defaultdict
from pathlib import Path

from shapely.geometry import Point, Polygon
from shapely.ops import unary_union
from share_landmark_buffers import share_crop_buffers
import register_yanan_buildings as yanan


RUNTIME = "shanghai-waterfront"
CREDIT = "assets/shanghai/sources.html"
BUND_CENTER = 10726438
MEMORIAL_PARTS = (524424596, 524424598, 524424599, 524424601, 524424602, 524424603)
SURVEY_PREFIXES = ("waterfront-pudong-survey-", "waterfront-huangpu-roofs-", "waterfront-street-block-")
NORTH_BRIDGES = (815631996, 815631994, 815631991)


def read(path):
    return json.loads(path.read_bytes())


def write(path, obj):
    path.write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":")) + "\n")


def signed(key):
    return int(key[1:]) * (-1 if key.startswith("r") else 1)


def geo_id(key):
    if isinstance(key, int):
        return f"osm/{'relation' if key < 0 else 'way'}/{abs(key)}"
    return "osm/" + {"r": "relation", "w": "way", "n": "node"}[key[0]] + "/" + key[1:]


def bounds(points):
    xs, zs = zip(*points)
    return [round(min(xs), 2), round(min(zs), 2), round(max(xs), 2), round(max(zs), 2)]


def register_fengxian(assets, entries):
    campus = read(assets / "shanghai/fengxian-campus.json")
    entry = {
        "id": "stiei-fengxian", "name": "上海电子信息职业技术学院（奉贤校区）",
        "district": "奉贤区 · 奉城镇", "street": "瓦洪公路", "kind": "fengxian-campus",
        "role": "campus", "url": "assets/shanghai/fengxian-campus.json", "position": [0, 0, 0],
        "bounds": bounds(p for ring in campus["grounds"] for p in ring), "radius": 1300,
        "center": [18379.10, 33322.50], "credit": "assets/routes/map-survey.html#stiei-fengxian",
        "arrival": {"street": "瓦洪公路", "way": 1336754105, "point": [18359.0, 33359.0]},
        "replaceIds": sorted(b["id"] for b in campus["buildings"] if isinstance(b["id"], int)),
    }
    return [e for e in entries if e["id"] != entry["id"]] + [entry]


def register_lianhua(assets, entries):
    campus = read(assets / "shanghai/sta-lianhua-campus.json")
    entry = {
        "id": "sta-lianhua", "name": "上海戏剧学院 · 莲花路校区", "district": "上海 · 闵行区",
        "kind": "sta-lianhua-campus", "role": "campus", "url": "assets/shanghai/sta-lianhua-campus.json",
        "bounds": campus["bounds"], "radius": 1000, "center": [-9589.4, 9568.5],
        "position": [0, 0, 0], "replaceIds": [],
        "arrival": {"street": "莲花路", "way": 705377109, "point": [-9381.97, 9533.41]},
        "credit": "assets/routes/map-survey.html#sta-lianhua",
    }
    return [e for e in entries if e["id"] != entry["id"]] + [entry]


def midpoint(b):
    return [round((b[0] + b[2]) / 2, 2), round((b[1] + b[3]) / 2, 2)]


def survey_entry(identifier, name, records, radius):
    bbox = bounds(p for row in records for shell in row["poly"] for p in shell[0])
    ids = sorted(signed(row["id"]) for row in records)
    return {
        "id": identifier,
        "name": name,
        "runtime": RUNTIME,
        "bounds": bbox,
        "center": midpoint(bbox),
        "radius": radius,
        "position": [0, 0, 0],
        "surveyIds": ids,
        "replaceIds": ids.copy(),
        "credit": CREDIT,
    }


def regional_groups(prefix, name, records):
    cells = defaultdict(list)
    for row in records:
        bbox = bounds(p for shell in row["poly"] for p in shell[0])
        x, z = midpoint(bbox)
        cells[math.floor(x / 480), math.floor(z / 480)].append(row)
    for (i, j), rows in sorted(cells.items()):
        tallest = max(row.get("apex", row["h"]) for row in rows)
        radius = round(min(1350, max(330, 250 + 3 * tallest)))
        yield survey_entry(f"{prefix}{i}_{j}", name, rows, radius)


def north_bank_skyline(entries, points):
    for e in entries:
        if e["id"] == "waterfront-bund":
            minimum = 1250
        elif e["id"].startswith("waterfront-pudong-") and not e["id"].startswith(SURVEY_PREFIXES):
            minimum = 2400
        elif e.get("finish") == "pudong":
            minimum = 4500 if e["id"] in {
                "shanghai-tower", "jin-mao", "world-financial-center", "oriental-pearl"
            } else 1800
        else:
            continue
        left, top, right, bottom = e["bounds"]
        farthest = max(math.hypot(max(left - x, 0, x - right), max(top - z, 0, z - bottom))
                       for x, z in points)
        # Allow a 250 m approach before the first or last bridge and round up.
        e["radius"] = max(minimum, 100 * math.ceil((farthest + 250) / 100))


def retain_neighbouring_meshes(assets, entry, footprint, ids, expected_faces, basename):
    """Re-index one registered street block while reusing the original GPU data."""
    model = assets / "routes/yanan-central/authored-buildings.glb"
    survey = read(model.with_name("authored-buildings-source.json"))["volumes"]
    tower = next(v for v in survey if set(v["ids"]) == set(ids))
    if tower["sourceTriangles"] != expected_faces:
        raise ValueError(f"{basename} source changed; inspect it before replacement")
    raw = model.read_bytes()
    json_size = struct.unpack_from("<I", raw, 12)[0]
    doc = json.loads(raw[20 : 20 + json_size])
    binary_offset = 28 + json_size
    source_root = next(
        doc["nodes"][i] for i in doc["scenes"][0]["nodes"]
        if doc["nodes"][i]["extras"]["streamCell"] == tower["cell"]
    )
    origin = source_root["translation"]
    zone = unary_union([Polygon(part[0], part[1:]).buffer(3) for part in footprint])
    node = {**source_root, "mesh": 0}
    out = {
        "asset": doc["asset"],
        "scene": 0,
        "scenes": [{"nodes": [0]}],
        "nodes": [node],
        "meshes": [{"name": source_root["name"], "primitives": []}],
        "accessors": [],
        "bufferViews": [],
        "buffers": [
            {"uri": "../../routes/yanan-central/authored-buildings.glb", "byteLength": len(raw)}
        ],
        "materials": [],
        "textures": [],
        "images": [],
        "samplers": doc["samplers"],
    }
    view_map = {}

    def original_view(index):
        if index not in view_map:
            view = doc["bufferViews"][index]
            view_map[index] = len(out["bufferViews"])
            out["bufferViews"].append({**view, "byteOffset": binary_offset + view.get("byteOffset", 0)})
        return view_map[index]

    def raw_values(index, fmt):
        accessor = doc["accessors"][index]
        view = doc["bufferViews"][accessor["bufferView"]]
        start = binary_offset + view.get("byteOffset", 0) + accessor.get("byteOffset", 0)
        stride = view.get("byteStride", struct.calcsize(fmt))
        return [struct.unpack_from(fmt, raw, start + i * stride) for i in range(accessor["count"])]

    material_map = {}

    def material_index(index):
        if index not in material_map:
            material = doc["materials"][index].copy()
            pbr = material["pbrMetallicRoughness"].copy()
            material["pbrMetallicRoughness"] = pbr
            if "baseColorTexture" in pbr:
                texture_info = pbr["baseColorTexture"]
                texture = doc["textures"][texture_info["index"]]
                image = doc["images"][texture["source"]]
                pbr["baseColorTexture"] = {**texture_info, "index": len(out["textures"])}
                out["textures"].append({**texture, "source": len(out["images"])})
                out["images"].append({**image, "bufferView": original_view(image["bufferView"])})
            material_map[index] = len(out["materials"])
            out["materials"].append(material)
        return material_map[index]

    kept_points = []
    indices = bytearray()
    removed = 0
    for primitive in doc["meshes"][source_root["mesh"]]["primitives"]:
        attributes = primitive["attributes"]
        positions = raw_values(attributes["POSITION"], "<3f")
        source_indices = doc["accessors"][primitive["indices"]]
        component_fmt = {5121: "B", 5123: "H", 5125: "I"}[source_indices["componentType"]]
        values = [v for v, in raw_values(primitive["indices"], "<" + component_fmt)]
        world = [(p[0] + origin[0], p[2] + origin[2]) for p in positions]
        inside = [zone.covers(Point(p)) for p in world]
        kept = []
        for i in range(0, len(values), 3):
            face = values[i : i + 3]
            if all(inside[k] for k in face):
                removed += 1
            else:
                kept.extend(face)
        if not kept:
            continue
        kept_points.extend(world[k] for k in set(kept))
        new_attributes = {}
        for kind, accessor_id in attributes.items():
            a = doc["accessors"][accessor_id]
            new_attributes[kind] = len(out["accessors"])
            out["accessors"].append({**a, "bufferView": original_view(a["bufferView"])})
        if len(kept) == len(values):
            view = original_view(source_indices["bufferView"])
        else:
            indices.extend(b"\0" * (-len(indices) % 4))
            data = struct.pack(f"<{len(kept)}{component_fmt}", *kept)
            view = len(out["bufferViews"])
            out["bufferViews"].append(
                {"buffer": 1, "byteOffset": len(indices), "byteLength": len(data), "target": 34963}
            )
            indices.extend(data)
        idx = len(out["accessors"])
        out["accessors"].append(
            {**source_indices, "bufferView": view, "count": len(kept), "min": [min(kept)], "max": [max(kept)]}
        )
        out["meshes"][0]["primitives"].append(
            {**primitive, "attributes": new_attributes, "indices": idx, "material": material_index(primitive["material"])}
        )
    if removed != tower["sourceTriangles"]:
        raise ValueError(f"Expected {tower['sourceTriangles']} {basename} faces, found {removed}")
    out["buffers"].append({
        "uri": "data:application/octet-stream;base64," + base64.b64encode(indices).decode("ascii"),
        "byteLength": len(indices),
    })
    omitted = {"omittedBuilding": geo_id(ids[0])} if len(ids) == 1 else {"omittedBuildings": [geo_id(n) for n in ids]}
    out["nodes"][0]["extras"] = {**source_root["extras"], **omitted}
    target = assets / f"city-world/landmarks/{basename}-neighbours.gltf"
    write(target, out)
    entry.update(
        url="assets/city-world/landmarks/" + target.name,
        replaceIds=[n for n in entry["replaceIds"] if n not in ids],
        bounds=bounds(kept_points),
        roots=[0],
    )
    entry["center"] = midpoint(entry["bounds"])


def detail_ids(assets, by_id, buildings):
    for tower in read(assets / "shanghai/pudong-landmarks.json")["landmarks"]:
        by_id[tower["id"]].update(geoId="osm/" + tower["osmid"], role="building",
                                  revision=tower["sha256"][:12])
    for i in range(7):
        e = by_id[f"north-suzhou-site-{i}"]
        bridge = i >= 4
        oid = NORTH_BRIDGES[i - 4] if bridge else e["replaceIds"][0]
        e.update(geoId=geo_id(oid), role="bridge" if bridge else "building")
    broadway = by_id["north-suzhou-site-2"]
    broadway["replaceIds"] = sorted(set(broadway["replaceIds"]) | {744512992})
    for key in ("north-suzhou-consulate", "north-suzhou-photo-landmarks", "north-suzhou-frontages"):
        item = by_id[key]
        item.update(geoId=geo_id(item["replaceIds"][0]), role="building")
    quay = read(assets / "routes/north-suzhou/quay-edge-source.json")["alignment"]
    by_id["north-suzhou-quay-edge"].update(
        geoId=geo_id(quay["way"]) + "#bellagio-north-bank", role="detail"
    )
    for i in range(2):
        item = by_id[f"bund-riverfront-{i}"]
        item.update(geoId=geo_id(item["replaceIds"][0]), role="building")
    # The restaurant occupies the fourth-floor terrace of the model itself.
    fosun = by_id["bund-riverfront-1"]
    fosun["replaceIds"] = sorted(set(fosun["replaceIds"]) | {1557232624})
    fosun["reference"] = "https://www.fosunfoundation.com/zh/cloud-bistro"

    kiosk = read(assets / "shanghai/bund-info.json")
    by_id["bund-info"].update(geoId=geo_id(kiosk["sourceFeature"]), role="building")
    by_id["bund-podium"]["role"] = "detail"
    by_id["bund-podium"]["revision"] = read(assets / "shanghai/bund-podium.json")["sha256"][:12]
    by_address = {b["bund"].replace("10–12", "12"): b["id"] for b in buildings if "bund" in b}
    features = []
    for i, feature in enumerate(read(assets / "shanghai/bund-podium.json")["features"]):
        address = feature["name"].split(" ")[0]
        if address in by_address:
            key = geo_id(by_address[address])
            suffix = "nan-jing-east-canopy" if "南京东路" in feature["name"] else (
                "entrance-lions" if "卧狮" in feature["name"] else "river-entrance"
            )
            detail = f"{key}#{suffix}"
        else:
            if "陈毅市长像" not in feature["name"]:
                raise ValueError("Identify the new podium feature before sharing the building")
            detail = "osm/node/476071294"
        features.append({"geoId": detail, "root": i, "name": feature["name"]})
    by_id["bund-podium"]["features"] = features


def north_suzhou_frontage_crop(entry, records, model, crop):
    # This cell has 17 original FlightGear footprints, sharing one primitive.
    # Select original indices so neighbouring facades retain their UVs and normals.
    expected = {160152535: 37, 160152533: 28}
    zones = {oid: Polygon(records[oid]["poly"][0][0]).buffer(0.75) for oid in expected}

    # The original theatre and its east neighbour are both offset from the
    # mapped wall. Match the actual AC surface vertices, down to a centimetre.
    donors = read(model.parents[2] / "shanghai/huangpu/rockbund-capitol.json")["flightGearDonors"]
    donor_corners = {tuple(v): d["id"] for d in donors for v in d["footprintVertices"]}
    expected.update({d["id"]: d["triangleCount"] for d in donors})

    def retain(source, root, primitive):
        x, _, z = root["translation"]
        positions = (struct.unpack("<3f", p) for p in source.values(primitive["attributes"]["POSITION"]))
        owners = [
            donor_corners.get((round(x+u, 2), round(z+v, 2))) or
            next((oid for oid, zone in zones.items() if zone.covers(Point(x+u, z+v))), None)
            for u, _, v in positions]
        found = dict.fromkeys(expected, 0)
        keep = []
        for _, face in source.faces(primitive):
            a, b, c = (owners[i] for i in face)
            if a is not None and a == b == c:
                found[a] += 1
            else:
                keep.extend(face)
        if found != expected:
            raise ValueError(f"Recheck the consulate, residence and theatre footprints in the original cell: {found}")
        return keep

    share_crop_buffers(model, crop, (expected, retain))
    entry["localSource"] = {"course": "north-suzhou", "file": model.name,
                            "cell": [-3, -5], "omittedIds": list(expected)}
    entry["replaceIds"] = [oid for oid in entry["replaceIds"] if oid not in expected]
    entry["revision"] = hashlib.sha256(crop.read_bytes()).hexdigest()[:12]


def register_surveyed_buildings(assets, entries, buildings, selected=None):
    """Give each mapped footprint a single visual owner in every driving mode."""
    surveys = [(folder, read(p)) for folder in ("residences", "hongkou", "huangpu")
               for p in sorted((assets / "shanghai" / folder).glob("*.json")) if p.with_suffix(".glb").is_file() and (selected is None or p.stem in selected)]
    existing = {signed(b["id"]): b for b in buildings}
    legacy = read(assets / "city.json")["buildings"]
    claimed = {oid for _, s in surveys for oid in s["replaceIds"]}
    result = []
    for entry in entries:
        if entry.get("kind") in ("pudong-residence", "hongkou-landmark", "huangpu-landmark") and (selected is None or entry["id"] in selected):
            continue
        overlap = claimed.intersection(entry.get("replaceIds", []))
        if overlap:
            if entry.get("runtime") != RUNTIME:
                raise ValueError(f"Inspect existing detailed model {entry['id']} before replacing {overlap}")
            entry["replaceIds"] = [n for n in entry["replaceIds"] if n not in overlap]
            entry["surveyIds"] = [n for n in entry["surveyIds"] if n not in overlap]
            if not entry["surveyIds"]:
                continue
            entry["bounds"] = bounds(p for n in entry["surveyIds"] for part in existing[n]["poly"] for p in part[0])
            entry["center"] = midpoint(entry["bounds"])
        result.append(entry)
    for folder, survey in surveys:
        directory = assets / "shanghai" / folder
        hongkou = folder == "hongkou"
        slug = survey["id"]
        model = directory / (slug+".glb")
        raw = model.read_bytes()
        size = struct.unpack_from("<I", raw, 12)[0]
        doc = json.loads(raw[20:20+size])
        ox, oz = survey["origin"]
        positions = [doc["accessors"][p["attributes"]["POSITION"]]
                     for mesh in doc["meshes"] for p in mesh["primitives"]]
        bbox = bounds((ox+v[k][0], oz+v[k][2]) for v in positions for k in ("min","max"))
        walls = survey.get("walls")
        if slug == "sinar-mas-plaza":
            from build_magnolia_arcade import walls as arcade_walls
            contours = read(Path(__file__).with_name("surveys") / "magnolia-arcade.json")
            walls = arcade_walls(survey,contours)
        if walls is None:
            walls = [[b.get("base",0), b["height"], b["ring"], b.get("holes", [])]
                     for b in survey["buildings"] if b.get("walls",True)]
        polygons = [Polygon(b["ring"], b.get("holes") or []).buffer(1) for b in survey.get("buildings", [])]
        # The original Bund city mesh predates OSM IDs. Suppress only generalized
        # shells spatially matching a mapped building, never a whole parcel.
        overlaps = []
        for i, (_, _, ring) in enumerate(legacy):
            if not any(bbox[0]-6 <= x <= bbox[2]+6 and bbox[1]-6 <= z <= bbox[3]+6 for x,z in ring):
                continue
            shell = Polygon(ring).buffer(0)
            if shell.area > 0 and any((area := shell.intersection(poly).area) > .62*shell.area or
                                      (area > .75*poly.area and shell.area < 1.8*poly.area) for poly in polygons):
                overlaps.append(i)
        ring_ids = list(dict.fromkeys(survey["replaceIds"]))
        if len(ring_ids) != len(survey["replaceIds"]):
            raise ValueError(f"Duplicate IDs in {slug}")
        public_space = survey.get("role") == "public-space"
        result.append({"id": slug, "name": survey["name"], "kind": {"hongkou":"hongkou-landmark", "huangpu":"huangpu-landmark", "residences":"pudong-residence"}[folder],
                       "district": survey.get("navigationDistrict") or {"hongkou":"虹口 · 北外滩", "huangpu":"黄浦 · 人民广场" if slug == "shanghai-museum-peoples-square" else "黄浦 · 外滩与苏州河", "residences":"浦东滨江建筑"}[folder],
                       "role": "detail" if public_space else "building", "url": f"assets/shanghai/{folder}/{model.name}",
                       "revision": hashlib.sha256(raw).hexdigest()[:12],
                       "position": [ox, 0, oz], "bounds": bbox, "center": midpoint(bbox),
                       "radius": survey.get("radius", 4900 if slug == "sinar-mas-plaza" else 3000 if hongkou else 2600), "replaceIds": ring_ids, "walls": walls,
                       "arrival": survey["arrival"],
                       "legacyBlocks": overlaps, "credit": "上海滨江建筑实景重建 · © OpenStreetMap contributors, ODbL 1.0"})
    return result


def register_bund_public_space(assets, entries):
    kiosk = read(assets / "shanghai/bund-info.json")
    for slug in ("bund-observation-deck", "bund-parking"):
        model = assets / "shanghai" / (slug+".glb")
        spec = read(model.with_suffix(".json"))
        box = spec["bounds"]
        place = {"arrival":{"course":"bund-lujiazui","way":1068447135,
                            "point":[-997.12,-1671.72],"street":"中山东一路"},
                 "district":"黄浦 · 外滩与苏州河"} if slug == "bund-observation-deck" else {}
        if slug == "bund-observation-deck":
            # The timber stand is the occupied roof of this row of shops.
            # Its southmost bay keeps the separately authored visitor centre.
            top = kiosk["floorY"] + kiosk["parapetTopMetresAboveFloor"]
            kiosk_wall = [kiosk["floorY"], round(top,3), kiosk["replacementFootprint"], []]
            approach = spec["bridgeApproach"]
            place.update(replaceIds=[signed(kiosk["sourceBuildingId"]), approach["facilityWay"]],
                         walls=[*spec["timberTerrace"]["shopWalls"], *approach["facilityWalls"], kiosk_wall])
        entries.append({"id":slug, "name":spec["name"], "kind":"bund-public-space",
                        "role":"detail", "url":"assets/shanghai/"+model.name,
                        "revision":hashlib.sha256(model.read_bytes()).hexdigest()[:12],
                        "bounds":box, "position":[0,0,0], "center":midpoint(box), "radius":2200,
                        "replaceIds":[], "credit":CREDIT, **place})


def register_hongqiao(assets, entries):
    directory=assets/'shanghai/hongqiao'
    site=read(directory/'hongqiao-terminals.json')
    asset=directory/'hongqiao-terminals.glb'
    entries[:]=[e for e in entries if e['id']!=site['id']]
    x,z=site['origin']
    entries.append(dict(id=site['id'],name=site['name'],role='building',kind='airport-terminal',
        district='上海 · 虹桥机场',url='assets/shanghai/hongqiao/'+asset.name,
        revision=hashlib.sha256(asset.read_bytes()).hexdigest()[:12],position=[x,0,z],
        bounds=site['bounds'],center=midpoint(site['bounds']),radius=3700,replaceIds=site['replaceIds'],
        walls=site['walls'],credit=site['attribution']))


def register_suzhou_bridges(assets, entries):
    bridges = read(assets / "shanghai/bridges/bridges.json")["bridges"]
    bridges.append(read(assets / "shanghai/bridges/waibaidu-bridge.json"))
    catalog = {entry["id"]: entry for entry in entries}
    for spec in bridges:
        slug = spec["id"]
        # Keep the landmark keys in saved routes while replacing individual roots.
        native_root = {"waibaidu-bridge": 4, "sichuan-road-bridge": 5}.get(slug)
        key = f"north-suzhou-site-{native_root}" if native_root is not None else slug
        file = "shanghai/bridges/" + spec["file"]
        north, south = spec["axis"]
        center = [(a+b)/2 for a,b in zip(north,south)]
        entry = {"id":key, "name":spec["name"], "geoId":spec["geoId"],
                 "url":"assets/"+file, "position":spec["position"], "bounds":spec["bounds"],
                 "center":center, "radius":2300, "replaceIds":[], "role":"bridge",
                 "waterfrontDistrict":True, "district":"苏州河 · 虹口与黄浦",
                 "arrival":{"course":spec.get("course", slug), "way":spec["roadIds"][0],
                            "point":center,
                            "street":spec["name"]},
                 "revision":hashlib.sha256((assets/file).read_bytes()).hexdigest()[:12],
                 "credit":"assets/shanghai/bridges/"+("waibaidu-bridge.json" if slug == "waibaidu-bridge" else "bridges.json")}
        if native_root is not None:
            entry["replacesNative"] = {"url":"assets/routes/north-suzhou/site.glb", "roots":[native_root]}
        if key in catalog:
            catalog[key].clear()
            catalog[key].update(entry)
        else:
            entries.append(entry)


def register_waterfront_neighbourhood(entries, survey, links):
    # Regional GLBs inside the original survey use the same metre frame. Mark
    # their exact catalog roots, including cells cropped around detailed towers.
    occupied = {oid for entry in entries for oid in entry["replaceIds"]}
    approach_points = [p for link in links if link["id"] in ("waibaidu", "yanan-east", "huaihai-east")
                       for p in link["points"] if any(w <= p[0] <= e and n <= p[1] <= s
                                                     for w, n, e, s in survey["bounds"])]
    for entry in entries:
        if not entry.get("url") or entry["url"].startswith("assets/shanghai/") or entry.get("venue"):
            continue
        l, t, r, b = entry["bounds"]
        if any(w <= l and n <= t and e >= r and s >= b for w, n, e, s in survey["bounds"]):
            entry["waterfrontDistrict"] = True
            # From the southern slip road a driver can still see the Shanghai
            # Mansions and Post Office across Suzhou Creek.
            farthest = max(math.hypot(max(l-x, 0, x-r), max(t-z, 0, z-b)) for x, z in approach_points)
            entry["radius"] = max(entry["radius"], 100 * math.ceil((farthest + 180) / 100))
    # Share the remaining drawable survey records in spatial cells. A complete
    # imported building owns its component parts as well as its main outline.
    complete = {oid for entry in entries if entry.get("url") for oid in entry["replaceIds"]}
    records = [row for row in survey["buildings"]
               if signed(row["id"]) not in occupied and (not row.get("covered") or row.get("front"))
               and (not row.get("parent") or signed(row["parent"]) not in complete)]
    entries.extend(regional_groups(SURVEY_PREFIXES[2], "外滩两岸实测街坊", records))


def run(assets):
    catalog_path = assets / "city-world/landmarks/catalog.json"
    catalog = read(catalog_path)
    survey = read(assets / "shanghai/districts.json")
    buildings = survey["buildings"]
    by_osm = {signed(b["id"]): b for b in buildings}
    entries = [
        e for e in yanan.restore(catalog["entries"], catalog.get("yananDonors", []))
        if not e["id"].startswith(SURVEY_PREFIXES) and e.get("kind") != "bund-public-space" and e.get("kind") not in ("pudong-residence", "hongkou-landmark", "huangpu-landmark")
        and e["id"] not in {"waterfront-bund-center", "waterfront-huangpu-memorial"}
    ]
    by_id = {entry["id"]: entry for entry in entries}
    # These archives are selected street blocks used by independent routes as
    # well as the common city. Retain shape, materials, roots and triangle order,
    # then reference the original route GLB for their shared vertex and image data.
    for crop in sorted(catalog_path.parent.glob("*.glb")):
        kind, _, course = crop.stem.partition("-")
        if kind not in {"published", "registered"}:
            continue
        filename = "published-buildings.glb" if kind == "published" else (
            "jingan-authored-buildings.glb" if course == "xintiandi-jingan" else "authored-buildings.glb"
        )
        model = assets / "routes" / course / filename
        if crop.name == "published-north-suzhou.glb":
            north_suzhou_frontage_crop(by_id["north-suzhou-published--3--5"], by_osm, model, crop)
        else:
            share_crop_buffers(model, crop)
    for e in entries:
        if e["id"] == "waterfront-bund" or e["id"].startswith("waterfront-pudong-"):
            if e["id"] == "waterfront-bund":
                shops = signed(read(assets / "shanghai/bund-info.json")["sourceBuildingId"])
                e["replaceIds"] = [oid for oid in e["replaceIds"] if oid != shops]
            # The Customs House and No. 23 crowns already include these parts.
            hidden_parts = {178407326, 177995048} if e["id"] == "waterfront-bund" else set()
            e.update(runtime=RUNTIME, surveyIds=[oid for oid in e["replaceIds"] if oid not in hidden_parts])
            e.pop("url", None)
    detail_ids(assets, by_id, buildings)
    central = by_id["yanan-central-registered--3--2"]
    central["localSource"] = {
        "course": "yanan-central", "file": "authored-buildings.glb",
        "cell": [-3, -2], "omittedIds": [BUND_CENTER],
    }
    retain_neighbouring_meshes(assets, central, by_osm[BUND_CENTER]["poly"], [BUND_CENTER], 10, "bund-center")
    museum_path = assets / "shanghai/huangpu/shanghai-museum-peoples-square.json"
    if museum_path.with_suffix(".glb").exists():
        museum = read(museum_path)
        ids = museum["replaceIds"]
        block = by_id["yanan-central-registered--5--1"]
        block["localSource"] = {"course":"yanan-central", "file":"authored-buildings.glb",
                                "cell":[-5, -1], "omittedIds":ids}
        rings = [[b["ring"], *b.get("holes", [])] for b in museum["buildings"]]
        retain_neighbouring_meshes(assets, block, rings, ids, 32, "peoples-square")
    center = survey_entry("waterfront-bund-center", "外滩中心", [by_osm[BUND_CENTER]], 2300)
    center.update(geoId=geo_id(BUND_CENTER), role="building")
    entries.append(center)

    monument = survey_entry("waterfront-huangpu-memorial", "人民英雄纪念塔",
                            [by_osm[oid] for oid in MEMORIAL_PARTS], 650)
    memorial = read(assets / "shanghai/bund-observation-deck.json")["memorial"]
    mesh_path = assets / "shanghai/huangpu-memorial.glb"
    del monument["runtime"]
    monument.update(geoId="osm/way/47007059", role="monument", kind="bund-public-space",
                    url="assets/shanghai/huangpu-memorial.glb", waterfrontDistrict=True, radius=1700,
                    revision=hashlib.sha256(mesh_path.read_bytes()).hexdigest()[:12],
                    position=memorial["position"], walls=memorial["walls"])
    # Each surveyed granite pillar has a flat and a sloping part. The closed
    # parent outlines would fill the gaps between those parts.
    monument["replaceIds"] = sorted(set(MEMORIAL_PARTS) | {signed(by_osm[n]["parent"]) for n in MEMORIAL_PARTS})
    entries.append(monument)

    occupied = {oid for e in entries for oid in e["replaceIds"]}
    reflections = read(assets / "shanghai/pudong-reflections.json")["buildings"]
    available = [row for oid, row in by_osm.items() if oid not in occupied and (not row.get("covered") or row.get("front"))]
    entries.extend(regional_groups(SURVEY_PREFIXES[0], "陆家嘴街区立面",
                                   [b for b in available if b["id"] in reflections]))
    entries.extend(regional_groups(SURVEY_PREFIXES[1], "黄浦街区逐址屋顶",
                                   [b for b in available if b["id"] not in reflections and b.get("roof")]))
    north_bank_skyline(entries, read(assets / "routes/north-suzhou/track.json")["points"])
    entries = register_surveyed_buildings(assets, entries, buildings)
    register_bund_public_space(assets, entries)
    register_hongqiao(assets, entries)
    register_suzhou_bridges(assets, entries)
    river_bridges = read(assets / "shanghai/bridges/huangpu.json")["entries"]
    owners = {entry["id"] for entry in river_bridges}
    entries = [entry for entry in entries if entry["id"] not in owners] + river_bridges
    register_waterfront_neighbourhood(entries, survey, read(assets / "city-world/network.json")["links"])
    entries, yanan_donors = yanan.register(assets, entries)
    entries = register_fengxian(assets, entries)
    entries = register_lianhua(assets, entries)
    owners = {}
    for e in entries:
        for oid in e["replaceIds"]:
            if oid in owners:
                raise ValueError(f"Footprint {geo_id(oid)} owned by both {owners[oid]} and {e['id']}")
            owners[oid] = e["id"]
    catalog.update(version=2, entries=entries, yananDonors=yanan_donors)
    write(catalog_path, catalog)
    print(f"{len(entries)} landmark entries, {len(owners)} distinct OSM building and part IDs")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--assets", type=Path, default=Path("dist/assets"))
    run(parser.parse_args().assets)
