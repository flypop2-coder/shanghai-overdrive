"""Sample WRI/Meta CHMv2 crowns in mapped North Bund riverfront parks (CC BY 4.0)."""
import argparse
import math
from pathlib import Path

import cv2
import numpy as np
import rasterio
import shapely
from rasterio.features import rasterize
from rasterio.transform import Affine
from rasterio.warp import transform_bounds
from shapely.geometry import LineString, Polygon, box

from build_shared_city_tiles import load, write
from build_street_canopies import sample, TILE, PX, PAD, SIZE, LON, LAT, MX, MZ

DIRECTORY = Path(__file__).resolve().parent
CELLS = [(-1, -3), (0, -3)]


def sample_park(assets, raster):
    tiles = assets / "city-world/tiles"
    data = {key: load(tiles / f"{key[0]}_{key[1]}.json") for key in CELLS}
    park = shapely.union_all([Polygon(ring, holes).buffer(0) for t in data.values() for ring, holes in t["g"]])
    # Use the public riverside park strip and leave the garage on its hardstand.
    park = park.intersection(Polygon([(-800,-2280),(-800,-2510),(-345,-2670),(321,-2930),(385,-2695),(-500,-2240)]))
    gaps = [box(297,-2750,336,-2697)]
    for tile in data.values():
        gaps.extend(Polygon(row[1],row[4]).buffer(1.6) for row in tile["b"])
        gaps.extend(Polygon(r,h).buffer(1.0) for r,h in tile["w"])
        gaps.extend(LineString(points).buffer(width/2+.8) for _,width,points,layer,_,_ in tile["r"] if layer>=0)
    usable=park.difference(shapely.union_all(gaps))
    x0,z0,x1,z1=usable.bounds
    l,b,r,t=transform_bounds(raster.crs,"EPSG:4326",*raster.bounds)
    sources=[(raster,box((l-LON)*MX,(LAT-t)*MZ,(r-LON)*MX,(LAT-b)*MZ))]
    candidates=[]
    for i in range(math.floor(x0/TILE), math.floor(x1/TILE)+1):
        for j in range(math.floor(z0/TILE),math.floor(z1/TILE)+1):
            roots,x,z,bounds=sample(sources,i,j)
            if not usable.intersects(bounds):
                continue
            mask=rasterize([(usable,1)],out_shape=roots.shape, transform=Affine(PX,0,x,0,PX,z),dtype="uint8")
            smooth=cv2.GaussianBlur(roots.astype("float32"),(7,7),1.1)
            heights=np.where(mask,smooth,0)
            maximum=cv2.dilate(heights,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(9,9)))
            peaks=np.asarray((heights>=4.6)&(heights>=maximum-.025),np.uint8)
            _,_,_,centroids=cv2.connectedComponentsWithStats(peaks)
            for px,pz in centroids[1:]:
                u,v=round(px),round(pz)
                if not (PAD<=u<SIZE-PAD and PAD<=v<SIZE-PAD):
                    continue
                xx,zz=x+(u+.5)*PX,z+(v+.5)*PX
                if not usable.covers(shapely.Point(xx,zz)):
                    continue
                h=min(22,float(heights[v,u]))
                candidates.append([round(xx,1),round(zz,1),round(h,1),round(min(9.0,max(3.3,.75*h)),1),0])
    kept=[]
    trunks=[t[:2] for tile in data.values() for t in tile["t"] if len(t)<5 or t[4]]
    for row in sorted(candidates,key=lambda r:-r[2]):
        if any(math.dist(row[:2],p)<4.3 for p in trunks):
            continue
        trunks.append(row[:2])
        kept.append(row)
    return kept


if __name__ == "__main__":
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument("raster",type=Path)
    cli.add_argument("--assets",type=Path,default=DIRECTORY.parent/"dist/assets")
    args=cli.parse_args()
    with rasterio.open(args.raster) as ds:
        result=sample_park(args.assets,ds)
    path=DIRECTORY/"surveys/north-bund-canopy.json"
    old=load(path)["crowns"] if path.exists() else []
    write(path,{"source":"WRI/Meta High Resolution Canopy Height Maps v2, CC BY 4.0; © OpenStreetMap contributors, ODbL","crowns":result})
    tiles=args.assets/"city-world/tiles"
    delta=0
    for i,j in CELLS:
        tile=tiles/f"{i}_{j}.json"
        d=load(tile)
        before=len(d["t"])
        d["t"]=[r for r in d["t"] if r not in old]
        d["t"].extend(r for r in result if math.floor(r[0]/1024)==i and math.floor(r[1]/1024)==j and r not in d["t"])
        delta+=len(d["t"])-before
        write(tile,d)
    index=load(tiles/"index.json")
    index["counts"]["t"]+=delta
    write(tiles/"index.json",index)
    print(len(result),"surveyed canopy peaks",delta,"new tree instances")
