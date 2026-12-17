"""Index mapped building use and levels for the Shanghai evening facades."""
import argparse
import gzip
import json
from collections import Counter
from pathlib import Path

import osmium
import shapely
from shapely.geometry import Polygon

from build_course_scenery import local


USES = {
    "home": {"residential", "apartments", "house", "detached", "semidetached_house", "terrace", "dormitory"},
    "office": {"office", "offices", "commercial", "business"},
    "hotel": {"hotel", "hostel", "guest_house", "motel"},
    "retail": {"retail", "mall", "supermarket", "kiosk", "marketplace"},
    "industrial": {"industrial", "warehouse", "factory", "depot", "hangar", "garages", "garage", "storage_tank", "construction"},
    "civic": {"civic", "public", "government", "school", "university", "college", "kindergarten",
              "hospital", "clinic", "library", "religious", "church", "temple", "sports_hall", "transportation"},
}
NAMES = [None, *USES]
TYPES = {tag: index for index, name in enumerate(NAMES[1:],1) for tag in USES[name]}


def building_use(tags):
    for key in ("building:use", "tourism", "amenity", "building", "building:part"):
        for tag in tags.get(key, "").split(";"):
            if tag.strip() in TYPES:
                return TYPES[tag.strip()]
    if tags.get("office") not in (None, "no", "vacant"):
        return NAMES.index("office")
    if tags.get("shop") not in (None, "no", "vacant"):
        return NAMES.index("retail")
    return 0


class Survey(osmium.SimpleHandler):
    def __init__(self, needed):
        super().__init__()
        self.needed = needed
        self.records = {}
        self.land = []
        self.factory = osmium.geom.WKBFactory()

    def record(self, ident, tags):
        if abs(ident) not in self.needed or ("building" not in tags and "building:part" not in tags):
            return
        try:
            levels = float(tags.get("building:levels", "0"))
            levels = int(levels) if 0 < levels <= 180 else 0
        except (ValueError, OverflowError):
            levels = 0
        self.records[ident] = (building_use(tags), levels)

    def way(self, obj):
        self.record(obj.id, obj.tags)

    def relation(self, obj):
        self.record(-obj.id, obj.tags)

    def area(self, obj):
        if "building" in obj.tags or "building:part" in obj.tags:
            return
        kind = TYPES.get(obj.tags.get("landuse")) or TYPES.get(obj.tags.get("amenity"))
        if not kind:
            return
        try:
            footprint = local(shapely.from_wkb(self.factory.create_multipolygon(obj)))
        except (RuntimeError, ValueError, osmium.InvalidLocationError):
            return
        for geom in shapely.get_parts(shapely.make_valid(footprint)):
            if geom.geom_type == "Polygon" and geom.area >= 40:
                self.land.append((geom,kind))


def load(path):
    return json.loads(path.read_bytes())


def generate(assets, pbf):
    rings = {}
    for tile in (assets/"city-world/tiles").glob("*_*.json"):
        for _,ring,_,_,_,ident,*_ in load(tile)["b"]:
            if ident:
                rings.setdefault(ident,ring)
    for b in load(assets/"shanghai/districts.json")["buildings"]:
        if b["poly"]:
            ident = int(b["id"][1:]) * (-1 if b["id"][0]=="r" else 1)
            rings.setdefault(ident,b["poly"][0][0])
    for f in (assets/"routes").glob("*/city.json"):
        for _,_,ring,_,_,ident,*_ in load(f)["buildings"]:
            if ident and -ident not in rings:
                rings.setdefault(ident,ring)

    survey = Survey({abs(i) for i in rings})
    survey.apply_file(str(pbf), locations=True, idx="flex_mem")
    land_index = shapely.STRtree([geom for geom,_ in survey.land])
    def zoning(point):
        hits = land_index.query(point, predicate="within")
        return survey.land[min(hits,key=lambda i:survey.land[i][0].area)][1] if len(hits) else 0

    shapes, owners, records, stats = [], [], {}, Counter()
    for ident,ring in sorted(rings.items()):
        if len(ring)<3:
            continue
        geom = Polygon(ring)
        actual = ident if ident in survey.records or -ident not in survey.records else -ident
        kind, levels = survey.records.get(actual,(0,0))
        if kind:
            stats["buildingUse"] += 1
        else:
            kind = zoning(geom.representative_point())
            if kind:
                stats["parcelUse"] += 1
        if levels:
            stats["levels"] += 1
        if kind or levels:
            records[actual] = levels*8+kind
        shapes.append(geom)
        owners.append(actual)

    # Bund race geometry predates the signed OSM IDs used by the shared city.
    # Match overlapping footprints so the same home keeps its evening lights.
    index = shapely.STRtree(shapes)
    legacy = []
    for _,_,ring in load(assets/"city.json")["buildings"]:
        geom = shapely.make_valid(Polygon(ring))
        point = geom.representative_point()
        hits = index.query(point,predicate="within")
        matching = [(abs(shapes[i].area-geom.area),i) for i in hits
                    if .7*geom.area < shapes[i].area < 1.45*geom.area and shapes[i].is_valid
                    and shapes[i].intersection(geom).area > .72*max(shapes[i].area,geom.area)]
        ident = owners[min(matching)[1]] if matching else 0
        legacy.append([ident,records.get(ident,0) or zoning(point)])
    export = dict(types=NAMES, records=sorted(records.items()), legacy=legacy, counts=stats,
                  source="© OpenStreetMap contributors, Shanghai 2026-11-29, ODbL 1.0")
    target = assets/"city-world/building-uses.json.gz"
    target.write_bytes(gzip.compress(json.dumps(export,separators=(",",":")).encode(),compresslevel=9,mtime=0))
    print(len(rings),"footprints,",len(records),"indexed,",dict(stats),target.stat().st_size,"bytes")


if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--assets",type=Path,required=True)
    parser.add_argument("--pbf",type=Path,required=True)
    args=parser.parse_args()
    generate(args.assets,args.pbf)
