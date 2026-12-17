"""Supplement the three district inventories on documented lit roads.
Pole intervals on these corridors are reconstructed, not individual survey points.
The check uses the same lane edges and elevations as the running game, including
the other carriageway, nearby crossing roads, and loaded building footprints.
"""
import json
import math
from pathlib import Path
import struct
import subprocess
from shapely import STRtree
from shapely.geometry import Point, Polygon
from build_drivable_clearance import LaneSurvey, read

assets = Path('dist/assets')
candidates = json.loads(subprocess.check_output(['node','tools/route-lamp-candidates.mjs']))
roads = LaneSurvey()
buildings, levels = [], []
for file in (assets/'city-world/tiles').glob('*_*.json'):
    for h, outer, base, _, holes, *_ in read(file).get('b',[]):
        if len(outer)>2:
            buildings.append(Polygon(outer,holes))
            levels.append((base,h))
index = STRtree(buildings)
placed = {}
rows = []
for x,z,y,ux,uz,width,height in candidates:
    mark = Point(x,z).buffer(.32)
    if roads.overlap(mark,y+.01,y+height):
        continue
    if any(low<y+height and high>y+.1 for low,high in
           (levels[i] for i in index.query(mark,predicate='intersects'))):
        continue
    gx,gz=math.floor(x/20),math.floor(z/20)
    if any(math.hypot(x-a,z-b)<18 and abs(y-c)<2 for i in range(gx-1,gx+2)
           for j in range(gz-1,gz+2) for a,b,c in placed.get((i,j),[])):
        continue
    placed.setdefault((gx,gz),[]).append((x,z,y))
    angle=round(math.atan2(uz,ux)*128/math.pi)%256
    rows.append(struct.pack('<iihBBBB',round(x*4),round(z*4),round(y*10),angle,round(height*10),
                            min(255,round(width*4)),2 if width>11 else 1))
(assets/'shanghai'/'route-street-lamps.bin').write_bytes(struct.pack('<4sI',b'SHL2',len(rows))+b''.join(rows))
print(len(rows),'clear kerb positions')
