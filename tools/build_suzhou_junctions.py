"""Rebuild the two Waibaidu bridgeheads from OSM graph geometry and measured imagery.
Run from the repository root with Python 3 and Shapely 2.1+. Image coordinates
refer to XYZ zoom 19, in 1060 x 750 crops centred on the indicated game point.
The reference image pixels are not redistributed.
"""
import json
import math
import subprocess
from pathlib import Path
from shapely import constrained_delaunay_triangles, union_all
from shapely.geometry import LineString, Polygon, box

WORLD = 256 * 2**19
SCALE = 111195 * math.cos(math.radians(31.226))
SOUTH = (-1030,-2050)
NORTH = (-960,-2225)
ZHAPU = (-1240,-2168)
def ring(center, pixels):
    x,z=center
    cx=(121.496+x/SCALE+180)/360*WORLD
    cy=(.5-math.asinh(math.tan(math.radians(31.226-z/111195)))/(2*math.pi))*WORLD
    def convert(u,v):
        lon=(math.floor(cx-530)+u)/WORLD*360-180
        lat=math.degrees(math.atan(math.sinh(math.pi*(1-2*(math.floor(cy-375)+v)/WORLD))))
        return [round((lon-121.496)*SCALE,3),round((31.226-lat)*111195,3)]
    return [convert(*p) for p in pixels]
# Outer kerbs from the southern Y, including its two independent one-way arms.
# The granite quay widens immediately upstream of the north arm.
south=ring(SOUTH,[(377,181),(395,173),(429,214),(459,254),(480,277),(492,293),
 (510,308),(518,316),(534,329),(550,336),(569,340),(586,339),(603,335),
 (619,327),(632,316),(640,303),(646,286),(651,266),(652,246),(657,222),(660,208),(694,219),(680,292),
 (678,334),(681,370),(687,411),(691,448),(701,486),(709,516),
 (638,546),(623,520),(607,499),(580,460),(553,422),(530,390),(510,363),
 (488,332),(470,306),(447,272),(421,233),(396,202)])
island=ring(SOUTH,[(561,371),(565,367),(574,365),(584,366),(600,362),(614,356),(628,354),
 (632,358),(632,376),(631,397),(627,409),(618,417),(609,420),(599,419),(590,413),(580,404)])
plaza=ring(SOUTH,[(501,301),(523,306),(541,309),(560,310),(580,307),(597,302),(608,293),
 (618,279),(630,252),(640,222),(651,208),(660,208),(657,222),(652,246),(651,266),(646,286),
 (640,303),(632,316),(619,327),(603,335),(586,339),(569,340),(550,336),(534,329),(518,316),(510,308)])
# Ends of the stripe-centre axis at the west leg, corrected against the field
# image separately from the two crossings already owned by Zhongshan East Rd.
westCross=ring(SOUTH,[(491,342),(523,321)])
# Photo-visible curb return from N Suzhou Rd into the truss and from truss to
# Huangpu Rd. The continuation on the east is drawn by the hotel-frontage mesh.
north=ring(NORTH,[(445,329),(474,337),(511,309),(558,326),(585,343),(607,348),
 (611,386),(592,400),(577,406),(567,419),(559,436),(551,454),(541,469),
 (494,462),(497,444),(497,429),(494,415),(487,402),(475,394),(447,387)])
zhapu=ring(ZHAPU,[(529,318),(550,311),(563,305),(577,296),(589,279),(595,259),
 (659,270),(660,286),(667,308),(679,327),(699,341),(687,369),(647,354),
 (622,347),(598,344),(571,344),(553,350),(536,355)])
# Original axes, stations, widths and already-registered bridge deck edges.
raw = subprocess.check_output(['node','--input-type=module','-e',"""
import {loadNetwork} from './tools/audit_local_street_network.mjs';
const {main,graph}=loadNetwork('dist/assets'), mainBeds=[], roads={};
for(const [id,lo,hi] of [['waibaidu',0,235],['north-suzhou',0,42],
 ['zhapu-road-bridge',195,232],['sichuan-road-bridge',0,160]]){
 const r=main.road(id), path=[];
 const stop=Math.min(hi,r.length);
 for(let t=lo;t<stop+1;t++) {
  const s=Math.min(t,stop),[l,u]=r.roadEdges(s),a=r.at(s,l),b=r.at(s,u);
  path.push([[a.x,a.z],[b.x,b.z],a.y]);
 }
 mainBeds.push(path);
}
for(const [i,e] of graph.data.edges.entries()){
 const way=graph.data.ways[e[2]][0];
 if(![47270544,469632300,177594557,177594555,469632301,47270944].includes(way))continue;
 const r=graph.road('local-'+i); const path=[];
 for(let i=0;i<r.xy.length;i+=2)path.push([r.xy[i],r.xy[i+1]]);
 roads[way]={path,width:e[3]/10};
}
console.log(JSON.stringify({roads,mainBeds}));
"""])
source=json.loads(raw)
roads=source['roads']
island=Polygon(island)
southPoly=Polygon(south,[island.exterior.coords])
northPoly=Polygon(north)
zhapuPoly=Polygon(zhapu)
shapes=[southPoly,northPoly,zhapuPoly]
profiles={}
for way,info in roads.items():
    line=LineString(info['path']); width=info['width']
    if way=='47270944': # the existing hotel frontage owns the eastern arm
        continue
    # Only photographed returns alter the original kerb-to-kerb survey.
    if way in ('177594555','177594557'):
        rows=[]
        for s in range(0,math.ceil(line.length)+1,2):
            d=min(s,line.length); p=line.interpolate(d)
            a=line.interpolate(max(0,d-1.5)); b=line.interpolate(min(line.length,d+1.5))
            ln=a.distance(b); nx=(a.y-b.y)/ln;nz=(b.x-a.x)/ln
            limits=[]
            for sign in (-1,1):
                ray=LineString([(p.x,p.y),(p.x+nx*8*sign,p.y+nz*8*sign)])
                v=ray.intersection(southPoly)
                lines=[v] if v.geom_type=='LineString' else [q for q in getattr(v,'geoms',[]) if q.geom_type=='LineString']
                v=next((q for q in lines if q.distance(p)<.03),None)
                limits.append(round(sign*max(width/2,min(7,v.length) if v else width/2),2))
            rows.append([round(d,2),*limits])
        profiles[way]=rows
    shapes.append(line.buffer(width/2,cap_style='flat',join_style='round',quad_segs=5))
primary=[]
for path in source['mainBeds']:
    for a,b in zip(path,path[1:]):
        p=Polygon([a[0],a[1],b[1],b[0]])
        if p.is_valid and p.area>.001:primary.append(p)
sheet=union_all(shapes).difference(union_all(primary)).difference(island)
# The east arm's own 8.2 m granite roadway and paving meet this apron.
hotel=LineString(roads['47270944']['path']).buffer(4.1,cap_style='flat')
sheet=sheet.difference(hotel)
# Height is sampled on a grid so the tyre surface follows the visual apron.
triangles=[]
for geom in getattr(sheet,'geoms',[sheet]):
    if geom.geom_type!='Polygon': continue
    x0,z0,x1,z1=geom.bounds
    for x in range(math.floor(x0/5)*5,math.ceil(x1),5):
        for z in range(math.floor(z0/5)*5,math.ceil(z1),5):
            cut=geom.intersection(box(x,z,x+5,z+5))
            if cut.area<.001: continue
            for tri in constrained_delaunay_triangles(cut).geoms:
                if tri.area>.0001: triangles.append(list(tri.exterior.coords)[:3])
verts=[]; ids={}; indices=[]
for tri in triangles:
    for x,z in tri:
        key=(round(x,2),round(z,2))
        if key not in ids: ids[key]=len(verts); verts.append(key)
        indices.append(ids[key])
grades=[]
for path in source['mainBeds']:
    grade=[]
    for a in path[::2]:
        (x,z),(u,v),y=a
        if z > -1990 or z < -2240 or (-1190 < x < -1100) or (x>-1100 and -2200<z<-2100): continue
        grade.append([round((x+u)/2,3),round((z+v)/2,3),round(math.dist((x,z),(u,v))/2,3),round(y,4)])
    for a,b in zip(grade,grade[1:]):
        if math.dist(a[:2],b[:2])<3:grades.append([a,b])
out={'plaza':plaza,'westCross':westCross,'grades':grades,'axes':{k:v['path'] for k,v in roads.items() if k!='47270944'},'profiles':profiles,'vertices':verts,'triangles':indices,'island':list(island.exterior.coords)[:-1]}
Path('src/suzhou-junctions.json').write_text(json.dumps(out,separators=(',',':'))+'\n')
