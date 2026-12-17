"""Register the forecourts at the five-way intersection without duplicate paving.

uv run --with shapely python tools/wukang_plaza.py
Run after updating the building lots or rebaking the Hengfu sidewalk survey.
Metre coordinates are estimates from the street views and municipal aerial
survey. The curb/ramp limits are snapped to the game's existing paved beds.
"""
import gzip
import json
import subprocess
from pathlib import Path

from shapely import Polygon, union_all, set_precision

ROOT=Path(__file__).resolve().parents[1]
source=ROOT/'dist/assets/streets/hengfu'
# Use the same cross sections a driver or pedestrian will actually see.
rows=json.loads(subprocess.check_output(['node','--input-type=module','-e',"""
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {loadNetwork} from './tools/audit_local_street_network.mjs';
import {decodeWukangBuildings} from './src/hengfu-streetscape.js';
const {graph}=loadNetwork('dist/assets/');
const roads=[];
for (let id of [5084,5085,5089,5203,5318,5521]){
  const r=graph.road('local-'+id), left=[],right=[];
  function cross(s) {
    const [a,b]=r.roadEdges(s).map(d=>r.at(s,d));
    left.push([a.x,a.z]);right.push([b.x,b.z]);
  }
  for(let s=0;s<r.length;s+=.5)cross(s);
  cross(r.length);roads.push(left.concat(right.reverse()));
}
const dir='dist/assets/streets/hengfu/buildings/';
const rev=JSON.parse(fs.readFileSync(dir+'survey.json')).tiles['-6_2'];
const raw=JSON.parse(gunzipSync(fs.readFileSync(dir+'-6_2.'+rev+'.json.gz')));
const lots=decodeWukangBuildings(raw,-6,2).rows.filter(([,r])=>r.some(([x,z])=>Math.hypot(x+5965,z-2243)<145));
console.log(JSON.stringify({roads,lots}));
"""],cwd=ROOT))

def poly(pts):
    return Polygon(pts).buffer(0)

paved=[]
for tx,tz,walks,_,corners,ramps,_,_,*asphalt in json.loads(gzip.decompress((source/'pavements.json.gz').read_bytes()))['cells']:
    if tx!=-24 or tz not in (8,9):continue
    for sections in [walks,ramps,corners,*asphalt]:
        stride=3 if sections is ramps else 2
        for shell in sections:
            rings=[[(256*tx+r[i]/10,256*tz+r[i+1]/10) for i in range(0,len(r),stride)] for r in shell]
            paved.append(Polygon(rings[0],rings[1:]).buffer(0))
mouth=json.loads((ROOT/'tools/surveys/hengfu-streets.json').read_text())['junctions']['47451483']['pavement']
ground=union_all([*paved,poly(mouth),*map(poly,rows['roads'])])
lots={i:poly(ring) for _,ring,_,_,holes,i,info in rows['lots']}
# Terrace, corner returns and flanking service paths. Edges hidden by
# the old building or its back yard are clipped to the new ground shell.
fronts=[
    [(-6011,2285),(-5984,2265.5),(-5968,2254),(-5969,2290),(-5970.8,2304),(-5982,2304),(-6000,2289),(-6009,2292)],
    [(-6005,2258),(-5980,2228),(-5987,2205),(-5998,2178),(-5993,2173.4),(-5972.9,2237.4),(-6000.8,2260.5)],
    [(-5951.5,2226),(-5946.5,2225.9),(-5895,2187.9),(-5896,2191.5),(-5947,2229)],
    [(-5951.9,2259),(-5945.9,2239.2),(-5942.2,2236.6),(-5914,2217.9),(-5907,2227),(-5938.2,2253),(-5942,2272)],
    [(-5976,2240.1),(-5978,2232.8),(-5979,2220.7),(-5975.4,2230.3)],
    [(-5969,2213),(-5976,2186),(-5948,2175),(-5940,2178),(-5958.4,2212.9)],
    [(-5962,2270.5),(-5957,2266.7),(-5939,2299),(-5962,2309)],
    [(-6005,2258.6),(-6007,2264.3),(-6036,2286),(-6042,2276.5),(-6023,2251.2),(-6017,2250.9)]
]
def parts(geom):
    if geom.geom_type=='Polygon':
        if geom.area>.05:yield geom
    elif hasattr(geom,'geoms'):
        for child in geom.geoms:yield from parts(child)
def coords(r):
    return [[round(x,2),round(z,2)] for x,z in list(r.coords)[:-1]]
fitted=set_precision(union_all(list(map(poly,fronts))).difference(ground).difference(union_all(list(lots.values()))),.01)
data=[]
for shape in parts(fitted.simplify(.014,preserve_topology=True)):
    data.append([coords(shape.exterior),*[coords(r) for r in shape.interiors]])
print(len(data),'path sections,',round(fitted.area,1),'m²')
(ROOT/'src/wukang-forecourts.json').write_text(json.dumps(data,separators=(',',':'))+'\n')

