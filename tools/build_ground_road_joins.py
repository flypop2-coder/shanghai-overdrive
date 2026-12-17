"""Register shared edge vertices of ground streets where the rendering tile or OSM way ends.

Units are decimetres for points and widths, thousandths for miter components.
An ambiguous junction retains its mapped approaches, crossings and corner fills.
"""
from collections import Counter, defaultdict
import json
import math
from pathlib import Path
import gzip
from survey_width_ranges import width_at

ROOT = Path(__file__).resolve().parents[1]
SURVEY = ROOT/'tools/surveys'
TILES = ROOT/'dist/assets/city-world/tiles'


def wukang_surveyed_widths(assets):
    file = assets / "streets/hengfu/pavements.json.gz"
    if not file.exists():
        return {}
    return {(r[5], tuple(r[2][0]), tuple(r[2][-1])): r[1]
            for r in json.loads(gzip.decompress(file.read_bytes()))["roads"] if len(r) > 7 and r[7]}


def write_ground_ports():
    network=json.loads((ROOT/'dist/assets/local-streets/network.json').read_bytes())
    anchors={}
    for node, road, station, cm, *_ in network['ports']+network.get('lanePorts',[]):
        x,z=network['nodes'][node][:2]
        anchors[x,z]=cm
    rows=[[x,z,y] for (x,z),y in sorted(anchors.items())]
    (SURVEY/'ground-port-heights.json').write_text(json.dumps(rows,separators=(',',':'))+'\n')


def build():
    data=json.loads((SURVEY/'district-road-sections.json').read_bytes())
    widths={int(k):data['profiles'][v][0]/10 for k,v in data['ways'].items()}
    ranges={int(k):v for k,v in data.get('widthRanges',{}).items()}
    surveyed=wukang_surveyed_widths(ROOT/"dist/assets")
    nodes=defaultdict(list)
    for tile in sorted(TILES.glob('*_*.json')):
        for rank,width,points,layer,style,way in json.loads(tile.read_bytes())['r']:
            if layer or style or way not in widths or len(points)<2: continue
            pavement=surveyed.get((way,tuple(points[0]),tuple(points[-1])),widths[way])
            for p,q in [(points[0],points[1]),(points[-1],points[-2])]:
                dx,dz=q[0]-p[0],q[1]-p[1];length=math.hypot(dx,dz)
                if length<.09: continue
                end_width=width_at(ranges[way],p) if way in ranges else pavement
                nodes[round(p[0]*10),round(p[1]*10)].append((way,dx/length,dz/length,end_width,tile.stem))
    joins={};stats=Counter()
    for (x,z),arms in sorted(nodes.items()):
        # The hotel driveway is a side opening, not another continuation
        # of the three northbound lanes at the IFC roundabout.
        if (x,z)==(248,-13445):
            arms=[a for a in arms if a[0] in (289722806,1211164733)]
        # At larger intersections continue an unambiguous piece of the same way.
        # At a two-arm node both endpoints also meet when the OSM way ID changes.
        pieces=defaultdict(list)
        for a in arms: pieces[0 if len(arms)==2 else a[0]].append(a)
        for pair in pieces.values():
            if len(pair)!=2:continue
            a,b=pair
            dot=-a[1]*b[1]-a[2]*b[2]
            if dot<.05:continue
            nx=(a[2]-b[2])/(1+dot);nz=(b[1]-a[1])/(1+dot)
            shared=(a[3]+b[3])/2
            mismatch=.5*math.hypot((a[2]*a[3]+b[2]*b[3]),(a[1]*a[3]+b[1]*b[3]))
            if mismatch<.045:continue
            # Joining two distinct multi-carriageway branches to one enormous
            # cap would invent road area. A change of class keeps its own mouth.
            if max(a[3],b[3])>1.65*min(a[3],b[3]):continue
            stats['tile' if a[4]!=b[4] else 'way']+=1
            stats['maxMisalignmentMm']=max(stats['maxMisalignmentMm'],round(mismatch*1000))
            for arm in pair:
                joins.setdefault(arm[0],{})[f'{x},{z}']=[round(nx*1000),round(nz*1000),round(shared*10)]
    out={k:v for k,v in sorted(joins.items())}
    (SURVEY/'ground-road-joins.json').write_text(json.dumps(out,separators=(',',':'))+'\n')
    print(dict(stats), len(out),'ways')


if __name__=='__main__':
    build()
    write_ground_ports()
