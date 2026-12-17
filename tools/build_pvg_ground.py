"""Register the airport ground and ancillary buildings to the same metric grid as ZSPD.

Inputs: Shanghai OSM PBF and the Copernicus S2B_51RUQ_20261031_0_L2A
true-colour GeoTIFF. Outputs are cover the public aerodrome and adjoining landside maintenance and freight districts.
"""
import json
import math
import sys
from pathlib import Path
import numpy as np
import osmium
import rasterio
from PIL import Image
from rasterio.warp import Resampling, reproject
from rasterio.transform import from_bounds
from shapely.geometry import Polygon, LineString
from shapely.ops import polygonize, unary_union

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'dist/assets/routes/pudong-airport'
MX, MZ = 111195 * math.cos(math.radians(31.226)), 111195
def xy(lon,lat):
    return ((lon-121.496)*MX,(31.226-lat)*MZ)
def coords(ring):
    return [[round(x,1),round(z,1)] for x,z in list(ring.coords)[:-1]]
def write(path,obj):
    path.write_text(json.dumps(obj,separators=(',',':'),ensure_ascii=False)+'\n')

class Airport(osmium.SimpleHandler):
    def __init__(self):
        super().__init__()
        self.outlines=[]
        self.blocks=[]
    def way(self,w):
        boundary=w.id in (399613062,1450921740,1450921741)
        if not boundary and ('building' not in w.tags or not w.is_closed()):
            return
        first=w.nodes[0].location
        if not first.valid() or not (121.75<first.lon<121.89 and 31.078<first.lat<31.199):
            return
        pts=[xy(n.lon,n.lat) for n in w.nodes if n.location.valid()]
        if boundary:
            self.outlines.append(LineString(pts))
        if len(pts)<4 or not w.is_closed():return
        poly=Polygon(pts)
        if not poly.is_valid or poly.area<300 or w.tags.get('building')=='construction':return
        self.blocks.append((w.id,dict(w.tags),poly))

def generate(pbf,tifs):
    airport=Airport()
    airport.apply_file(str(pbf),locations=True,idx='flex_mem')
    polys=list(polygonize(unary_union(airport.outlines)))
    if not polys:raise ValueError('OSM aerodrome boundary changed')
    site=max(polys,key=lambda p:p.area).buffer(1050,quad_segs=4).simplify(5)
    left,top,right,bottom=(round(v,1) for v in site.bounds)
    cols,rows=math.ceil((right-left)/8),math.ceil((bottom-top)/8)
    dest=np.zeros((3,rows,cols),np.uint8)
    crs=from_bounds(121.496+left/MX,31.226-bottom/MZ,121.496+right/MX,31.226-top/MZ,cols,rows)
    for tif in tifs:
      with rasterio.open(tif) as src:
        for i,b in enumerate(dest):
            reproject(rasterio.band(src,i+1),b,init_dest_nodata=False,dst_crs='EPSG:4326',dst_transform=crs,resampling=Resampling.bilinear,src_nodata=0)
    if (dest.max(axis=0)==0).mean()>.015:raise ValueError('incomplete image')
    Image.fromarray(np.moveaxis(dest,0,2)).save(OUT/'airport-ground.webp',quality=88,method=6)
    omitted={41128791,39023151,70364442,1576050063,469939227,727016358,958378356,469352130,469352132,469352134,326267137,230069192,1447982936,1447982772,1447988739}
    catalog=json.loads((ROOT/'dist/assets/city-world/landmarks/catalog.json').read_text())
    for e in catalog['entries']:
        if e['id'].startswith('pudong-airport-'):
            omitted.update(int(str(k).removeprefix('w')) for k in e.get('replaceIds',[]) if not str(k).startswith('r'))
    blocks=[]
    for wid,t,p in airport.blocks:
        x,z=p.centroid.coords[0]
        if wid in omitted or not site.covers(p.centroid):continue
        # Permanent freight/maintenance halls on the outer aprons. Around the
        # passenger terminals the existing precinct models retain ownership.
        if not ((x>32200 and z>11700) or (x<28600 and z>6800) or (x>30800 and z<6900)):continue
        if p.area<900 or 'parking' in t or t.get('man_made')=='bridge':continue
        shape=p.simplify(.7)
        try:h=float(t.get('height','').replace('m','')) if t.get('height') else float(t['building:levels'])*3.6
        except (KeyError,ValueError):h=17.5 if t.get('building')=='hangar' else 12 if p.area>4800 else 8
        blocks.append([wid,round(h,1),coords(shape.exterior),[coords(i) for i in shape.interiors],t.get('name','')])
    write(OUT/'ground-layout.json',{'bounds':[left,top,right,bottom],'outline':coords(site.exterior),'buildings':blocks})
    write(ROOT/'src/pvg-ancillary-ids.json',[b[0] for b in blocks])
    print('Airport ground',cols,rows,'buildings',len(blocks))
if __name__=='__main__':generate(Path(sys.argv[1]),[Path(t) for t in sys.argv[2:]])
