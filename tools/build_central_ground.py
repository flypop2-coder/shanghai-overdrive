"""Build the mapped ground surfaces underneath the central Shanghai streets.

The derived polygons are clipped to district/tile boundaries in the game's metre
projection. The map does not distinguish every individual paving or planting type.
"""
import argparse
import gzip
import json
from collections import Counter, defaultdict
from pathlib import Path

import osmium
import rasterio
import rasterio.features
import rasterio.windows
import shapely
from shapely.geometry import LineString, Polygon, shape

from build_course_scenery import LON, LAT, MX, MZ, local
from build_shared_city_tiles import SIDE, cells, load, parts, polygon, rectangle

# Large urban blocks supply a low neutral ground between separately mapped
# features. The other classes carry explicit OSM surface, vegetation or use tags.
def surface(tags):
    if (tags.get("building") or tags.get("building:part") or tags.get("indoor")
            or tags.get("bridge") not in (None, "no") or tags.get("tunnel") not in (None, "no")
            or tags.get("layer", "0") not in ("0", "0.0") or tags.get("location") == "underground"):
        return None
    land, leisure, nature = tags.get("landuse"), tags.get("leisure"), tags.get("natural")
    if land == "forest" or nature in ("wood", "scrub", "tree_row"):
        return "wood"
    if land in ("meadow", "grass", "village_green", "orchard") or nature == "grassland":
        return "grass"
    if leisure in ("garden", "park") or land == "recreation_ground":
        return "park"
    if tags.get("amenity") == "parking" and tags.get("parking", "surface") in ("surface", "street_side", "lane"):
        return "parking"
    if (tags.get("place") == "square" or tags.get("area:highway") in ("pedestrian", "footway")
            or (tags.get("highway") in ("pedestrian", "footway") and tags.get("area") == "yes")):
        return "square"
    if land in ("residential", "commercial", "retail", "industrial", "brownfield", "construction"):
        return "urban"
    return None


class Covers(osmium.SimpleHandler):
    def __init__(self, boundary):
        super().__init__()
        self.boundary = boundary
        self.factory = osmium.geom.WKBFactory()
        self.features = defaultdict(list)
        self.wgs = shapely.affinity.affine_transform(boundary.envelope, [1/MX, 0, 0, -1/MZ, LON, LAT]).bounds
        self.source_counts = Counter()

    def area(self, feature):
        kind = surface(feature.tags)
        if not kind:
            return
        outer = next(iter(feature.outer_rings()), None)
        if outer is None or not outer[0].location.valid():
            return
        # City landcover polygons are small, but large parks can cross a boundary.
        try:
            geom = shapely.from_wkb(self.factory.create_multipolygon(feature))
        except (RuntimeError, osmium.InvalidLocationError):
            return
        a,b,c,d = geom.bounds
        l,t,r,f = self.wgs
        if a>r or c<l or b>f or d<t:
            return
        area = shapely.make_valid(local(geom))
        if not area.intersects(self.boundary):
            return
        clipped = area.intersection(self.boundary)
        self.features[kind].extend(parts(clipped, "Polygon"))
        self.source_counts[kind] += 1


WORLDCOVER = "https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_N30E120_Map.tif"


def built_cover(path, boundary):
    # The regional Sentinel colour atlas includes building shadows sampled at
    # 24 m per texel. Use classified urban ground in its place at street level.
    bbox = shapely.affinity.affine_transform(boundary.envelope, [1/MX, 0, 0, -1/MZ, LON, LAT]).bounds
    with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR"):
        with rasterio.open(path) as source:
            limits = rasterio.windows.from_bounds(*bbox, source.transform)
            region = rasterio.windows.Window(round(limits.col_off)-2, round(limits.row_off)-2,
                                              round(limits.width)+4, round(limits.height)+4)
            classes = source.read(1, window=region)
            built = classes == 50
            outlines = rasterio.features.shapes(classes, mask=built, transform=source.window_transform(region))
            result = []
            for rings, _ in outlines:
                geom = shapely.make_valid(local(shape(rings)))
                result.extend(parts(geom.intersection(boundary), "Polygon"))
            return result


def generate(assets, pbf, land_cover):
    district_file = Path(__file__).parent/"surveys/central-shanghai-boundaries.json"
    districts = load(district_file)["districts"]
    outline = shapely.union_all([polygon(o,h) for d in districts.values() for o,*h in d["polygons"]])
    survey = Covers(outline)
    survey.apply_file(str(pbf), locations=True, idx="flex_mem")
    survey.features["built"] = built_cover(land_cover, outline)
    observations = load(Path(__file__).parent/"surveys/district-road-observations.json")["ways"]
    shared_walks = {int(way) for way, data in observations.items() if "pumingDesign" in data.get("source", [])}
    available = set(map(tuple, load(assets/"city-world/tiles/index.json")["tiles"]))
    # In a grade-separated crossing the mapped ground must not cover an open
    # ramp. Preserve the surveyed holes, the parking entrance, and other tunnels.
    track = load(assets/"track.json")
    openings = [polygon(r) for r in track["portalSurface"]["holes"]]
    garage = load(Path(__file__).parent.parent/"src/bund-parking-layout.json")
    openings.append(LineString(garage["driveway"]).buffer(garage["width"]/2+1.4))
    trees = {k:shapely.STRtree(v) for k,v in survey.features.items()}
    tiles = {}
    for x,z in sorted(cells(outline.bounds)):
        rect = rectangle((x,z))
        if not outline.intersects(rect) or (x,z) not in available:
            continue
        city = load(assets/f"city-world/tiles/{x}_{z}.json")
        excluded = [polygon(r,h) for r,h in city["w"]] + [g for g in openings if rect.intersects(g)]
        # Park and street-tree plots in the scene are more specific than the
        # 10 m built-up raster underneath. Keep them green on the same surface.
        tile_greens = [polygon(r,h) for r,h in city.get("g",[])]
        joint_paths = []
        for _,width,line,level,style,way in city["r"]:
            if level < 0:
                excluded.append(LineString(line).buffer(width*.5+1.5,quad_segs=2))
            elif level == 0 and style == 0 and way in shared_walks:
                axis = LineString(line)
                joint_paths.append(axis.buffer(width/2+6, cap_style="flat").difference(
                    axis.buffer(width/2, cap_style="square")))
        land = rect.intersection(outline).difference(shapely.union_all(excluded))
        rows = []
        # Each layer owns its footprint only once, even when a square or
        # parking court lies inside a larger park or mixed use block.
        for kind in ("mixedWalk","square","parking","wood","grass","park","sceneGrass","urban","built"):
            k = "grass" if kind=="sceneGrass" else kind
            if land.is_empty:
                break
            group = tile_greens if kind=="sceneGrass" else joint_paths if k=="mixedWalk" else survey.features.get(k)
            if not group:
                continue
            nearby = group if kind in ("sceneGrass","mixedWalk") else [group[i] for i in trees[k].query(rect,predicate="intersects")]
            if not nearby:
                continue
            mask = shapely.union_all(nearby).intersection(land)
            mask = shapely.set_precision(shapely.make_valid(mask), .2)
            for p in parts(mask, "Polygon"):
                if p.area < 1:
                    continue
                def ring(r):
                    return [[round((u-x*SIDE)*5),round((v-z*SIDE)*5)] for u,v in list(r.coords)[:-1]]
                rows.append([k,ring(p.exterior),*[ring(h) for h in p.interiors]])
            land = land.difference(mask)
        if rows:
            tiles[f"{x}_{z}"] = rows
    record = dict(size=SIDE, unitsPerMetre=5, tiles=tiles, areas=survey.source_counts,
                  source="© OpenStreetMap contributors, Shanghai 2026-11-29, ODbL 1.0",
                  builtCover="ESA WorldCover 2021 v200, class 50, modified, CC BY 4.0",
                  sharedFootway="浦建委综规〔2023〕40号，浦明路东昌路至张杨路两侧各6米人非共板")
    target = assets/"city-world/central-ground.json.gz"
    raw = json.dumps(record,ensure_ascii=False,separators=(",",":")).encode()
    target.write_bytes(gzip.compress(raw,compresslevel=9,mtime=0))
    print(len(tiles),"ground tiles,",sum(map(len,tiles.values())),"polygons,",target.stat().st_size,"bytes",survey.source_counts)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--assets",type=Path,required=True)
    parser.add_argument("--pbf",type=Path,required=True)
    parser.add_argument("--land-cover",default="/vsicurl/"+WORLDCOVER,
                        help="ESA WorldCover 2021 v200 Shanghai raster or local cropped GeoTIFF")
    args=parser.parse_args()
    generate(args.assets,args.pbf,args.land_cover)

