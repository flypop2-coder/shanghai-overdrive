"""Register short public spans between at-grade streets on opposite sides of mapped water."""

from pathlib import Path
import argparse
import json

import osmium
import shapely
from shapely.geometry import LineString
from shapely.strtree import STRtree
from fengxian_school_approach import school_approach
from lianhua_campus_access import lianhua_approach
from build_city_network import project, load_courses
from build_district_road_sections import ROOT, district_polygons, RoadSurvey
from build_street_atlas import OBSERVED_LEVELS
from build_local_street_network import ground_way, read_tiles, read


def identify(pbf, assets):
    bounds = district_polygons()
    bounds["fengxian-approach"] = school_approach()
    bounds["lianhua-approach"] = lianhua_approach()
    survey = RoadSurvey(bounds)
    survey.apply_file(str(pbf), locations=True)
    ways = survey.ways
    _, water, _ = read_tiles(assets)
    water = STRtree(water)
    ground_nodes = set()
    rail = []
    ground_rows = [(refs, line) for oid, (tags, refs, line) in ways.items()
                   if tags.get("bridge", "no") in ("no", "0", "") and ground_way(tags, oid)]
    for refs, _ in ground_rows:
        ground_nodes.update(refs)

    class Rail(osmium.SimpleHandler):
        def way(self, w):
            if (
                w.tags.get("railway") in ("rail", "light_rail", "subway")
                and w.tags.get("tunnel") != "yes"
                and w.tags.get("layer", "0") == "0"
            ):
                rail.append(LineString([project(n.lon, n.lat) for n in w.nodes]))

    Rail().apply_file(str(pbf), locations=True)
    crossings = STRtree([line for _, line in ground_rows] + rail)
    excluded = {way for spans in read(ROOT / "src/hongkou-bridges.json").values() for way in spans}
    for road in load_courses(assets).values():
        excluded.update(road["ways"])
    for road in read(assets / "city-world/network.json")["links"]:
        excluded.update(road["sourceWayIds"])
    found = {}
    for oid, (t, refs, line) in ways.items():
        if (
            oid in excluded
            or t.get("bridge") not in ("yes", "viaduct")
            or t.get("layer", "0") not in ("0", "1")
            or not ground_way(
                {k: v for k, v in t.items() if k not in ("bridge", "layer")}, oid
            )
            or any(n not in ground_nodes for n in (refs[0], refs[-1]))
            or not 6 <= line.length <= 150
        ):
            continue
        hits = water.query(line, predicate="intersects")
        if len(hits) == 0:
            continue
        wet = shapely.union_all(water.geometries[hits])
        if line.intersection(wet).length < min(5, 0.3 * line.length):
            continue
        # A surface road or railway below the span would require its actual
        # grade and an approach ramp. End junctions may touch other streets.
        inside = shapely.ops.substring(line, 2, line.length - 2)
        if len(crossings.query(inside, predicate="crosses")):
            continue
        found[oid] = t.get("bridge:name") or t.get("name") or "无名河桥"
    revision = read(ROOT / "tools/surveys/pudong-road-revisions.json")
    for oid in revision["surfaceBridges"]:
        label = revision["roads"][str(oid)]["newMap"][1]
        found[oid] = label.split(" ")[0] or "无名河桥"
    for oid, section in OBSERVED_LEVELS.items():
        if section.get('roadDeck') == 'atGrade' and oid in ways:
            found[oid] = section['site']
    return {str(k): v for k, v in sorted(found.items())}


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--pbf", required=True, type=Path)
    p.add_argument("--assets", type=Path, default=ROOT / "dist/assets")
    args = p.parse_args()
    found = identify(args.pbf, args.assets)
    (ROOT / "src/district-creek-bridges.json").write_text(
        json.dumps(found, ensure_ascii=False, indent=2) + "\n"
    )
    print("Registered river crossing spans", len(found))
