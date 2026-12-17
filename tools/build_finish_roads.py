"""Build seven post-finish driving lines from the City's 2026-11-29 OSM extract.

Run from the game root: python tools/build_finish_roads.py /path/to/shanghai.osm.pbf
Requires pyosmium and the game's installed Node dependencies. Each surveyed route
starts on the native finish node and lists (OSM way, alighting node) in forward
travel order. Survey source: © OpenStreetMap contributors, ODbL 1.0.
The same 2026-11-29 extract and its checksum are documented in build_city_network.py.
This preserves even the short connectors at multilayer junctions.
"""
import bisect
import json
import math
import subprocess
import sys
from itertools import accumulate, pairwise
from pathlib import Path

import osmium

ROUTES = {
    'north-suzhou': (601145313, [
        (73897628, 874292866), (30620685, 640008009), (1322066965, 640008163), (1322066966, 9148426414),
        (989903066, 9148433618), (769245719, 2182880301), (207995553, 2181350353), (1330117297, 338642241),
        (1330117296, 639992033), (1330117295, 1845703215), (900390009, 8364430727), (1330117293, 1853993812),
        (174737568, 12269472726), (1326094917, 1853993828), (240666066, 1845703319), (1414478166, 9268761645),
        (1004587407, 11228655011),
    ]),
    'bund-lujiazui': (8920858655, [
        (803292726, 495771300), (1192417732, 495771302), (803292728, 495772551), (1255166882, 8895364633),
        (8792644, 63298507), (964451993, 8836021694), (1192417701, 8836021695), (967985515, 8836021696),
        (1217052981, 476913933), (1123874586, 87739322), (10689621, 115547773), (1217052985, 1780414603),
        (1192417713, 602360476), (1202688177, 85516451), (1202688178, 87575288), (967998528, 1768815575),
        (1217052990, 1768815561), (1217052994, 1768815541), (1217052992, 1768815581), (10360980, 87548096),
        (1223691444, 647358756), (1223691441, 147384502), (1223691450, 62542528), (1223691447, 8793154655),
        (1196008696, 62542529), (949849179, 8793154621), (1223691461, 8793154643), (1223691457, 8793154622),
        (949849189, 558640070), (10627804, 93203705),
    ]),
    'xintiandi-jingan': (66899648, [
        (448934518, 313633798), (442026213, 78632221), (442026219, 78632223), (1084974328, 9879041736),
        (1330340324, 824481003), (769230223, 824481236), (44032510, 65667398), (8884713, 64806568),
        (610738425, 64807049), (1005301535, 994217569), (610738422, 559822229), (1101637585, 9849411472),
        (1077453009, 559822364), (1073705816, 4601375504), (1231937678, 68522992), (493378224, 994223819),
        (493378225, 4851496354), (493378222, 4851496356), (493378223, 640197898), (493378337, 640197905),
        (493203289, 4851325601), (493201501, 4851325600), (493201500, 4851304866), (493197603, 4851304856),
        (657158768, 4851304862), (493197602, 4855560465), (656471269, 9412183924), (493673020, 9879068758),
        (1324405453, 9879068757), (1092372216, 9879068752), (1077453014, 9879068754),
    ]),
    'yuyuan-changle-huashan': (483133346, [
        (47087366, 62917024), (39838984, 477598679), (509646063, 4988370714), (509646057, 4988370703),
        (1332638391, 71127139), (14924729, 109425825), (1332638368, 483133333), (1068144845, 600504932),
        (1322916760, 131167245), (1068916333, 152846422), (863774952, 7114684945), (1074383313, 9854775343),
        (1005394018, 9775024282), (1068144841, 554238927), (1068144851, 9269522770), (451728953, 105253317),
    ]),
    'yanan-central': (501897688, [
        (44763033, 828110059), (95658515, 501898002), (43030918, 539065351), (38870662, 1503677487),
        (1200994424, 828094003), (137079719, 1109070305),
    ]),
    'dishu-disney': (3351363284, [
        (414785492, 4770482510), (562622505, 4770448639), (519896784, 4770448638), (404367496, 4770482231),
        (1119576633, 4159208575), (414785493, 4159208580), (414785495, 4142561073), (1119551975, 4066456145),
        (411063505, 4142561872), (1119551979, 4159208587), (414785505, 4159208590), (414785507, 3380786815),
        (1152352632, 10579217261), (1134818946, 12518516219), (1352944652, 12518516220), (1352944651, 9438542960),
        (1152352631, 6810649091), (726605740, 6810649085),
    ]),
    'pudong-airport': (8032192958, [
        (864112883, 3395151069), (481906972, 1037809285), (470455772, 1037809287), (470458522, 1037809296),
        (1290378309, 1037809303), (89504915, 1037809316), (41128792, 4646437483), (1290378308, 8050056150),
        (864111354, 8050056149), (864111353, 8050056148), (864111352, 8050056147), (864111351, 8050056145),
        (864111350, 8050056144), (864111355, 1037809837), (1290378306, 1028950364), (88609561, 370291607),
        (30037680, 14006622615), (1537722417, 13988090351), (1535253704, 13988558623), (1535253703, 1037809230),
        (1290306872, 4646473911), (1104450178, 8085927834), (1535253710, 13988558627), (1535253709, 833705162),
    ]),
}
TOTAL = 4000
WIDTH = {'primary':12, 'secondary':10, 'tertiary':8, 'trunk':12, 'motorway':13,
         'residential':5.8, 'unclassified':6, 'living_street':4, 'service':3.7}
MX = 111195 * math.cos(math.radians(31.226))

class Survey(osmium.SimpleHandler):
    def __init__(self):
        super().__init__()
        self.required = {w for _, spans in ROUTES.values() for w, _ in spans}
        self.ways = {}
        self.nodes = {}
        self.turns = {}

    def way(self, way):
        if way.id not in self.required:
            return
        for n in way.nodes:
            self.nodes[n.ref] = ((n.lon-121.496)*MX, (31.226-n.lat)*111195)
        self.ways[way.id] = (dict(way.tags), [n.ref for n in way.nodes])

    def relation(self, rel):
        if rel.tags.get('type') != 'restriction' or 'motorcar' in rel.tags.get('except','').split(';'):
            return
        rule = rel.tags.get('restriction:motorcar', rel.tags.get('restriction',''))
        via = [r.ref for r in rel.members if r.role=='via' and r.type=='n']
        for a in (r.ref for r in rel.members if r.role=='from' and r.ref in self.required):
            for b in (r.ref for r in rel.members if r.role=='to'):
                if len(via)==1:
                    self.turns.setdefault((a,via[0]),[]).append((rule,b))


def number(text, fallback):
    try:
        return float(text)
    except (ValueError, TypeError):
        return fallback


def trace(survey, route):
    node, ways = route
    points = [survey.nodes[node]]
    attributes = []
    previous = None
    for way, destination in ways:
        tags, nodes = survey.ways[way]
        for rule,b in survey.turns.get((previous,node),[]):
            if (rule.startswith('no_') and b==way) or (rule.startswith('only_') and b!=way):
                raise ValueError(f'Restricted turn {previous}/{node}/{way}')
        lo, hi = nodes.index(node), nodes.index(destination)
        reverse = hi < lo
        oneway = tags.get('oneway','yes' if tags['highway']=='motorway' else 'no')
        if (oneway in ('yes','true','1') and reverse) or (oneway=='-1' and not reverse):
            raise ValueError(f'Wrong-way finish segment {way}')
        part = nodes[hi:lo][::-1] if reverse else nodes[lo+1:hi+1]
        typ=tags['highway'].removesuffix('_link')
        width=number(tags.get('width'), number(tags.get('lanes'),0)*3.3 or WIDTH.get(typ,5.8))
        layer=number(tags.get('layer'),1 if tags.get('bridge')=='yes' else 0)
        rank=2 if typ in ('motorway','trunk','primary') else 1 if typ in ('secondary','tertiary') else 0
        height=layer*5.45+.05 if layer>0 else .025+rank*.025
        for n in part:
            pt=survey.nodes[n]
            if math.dist(pt,points[-1])>.01:
                points.append(pt)
                attributes.append((way,height,width))
        previous,node=way,destination
    return points,attributes


# Ask the renderer's section/grade registry for the actual deck rather than
# inferring top-of-pavement elevation from a multi-level interchange's OSM tags.
REGISTRY = """
import {readFileSync} from 'node:fs';
import {Course} from './src/course.js';
import {elevatedWaySection,elevatedWayStation} from './src/elevated-road-sections.js';
import {deckHeight} from './src/elevated-road-grades.js';
import {districtStreetSection} from './src/district-road-sections.js';
const {name,points}=JSON.parse(readFileSync(0));
const path=name==='bund-lujiazui'?'track.json':'routes/'+name+'/track.json';
const road=new Course({...JSON.parse(readFileSync('dist/assets/'+path)),id:name,finishRoad:[]});
const start=road.at(road.length), [l,r]=road.roadEdges(road.length);
const values=points.map(([x,z,way,y,w])=>{
  const s=elevatedWayStation(way,x,z);
  return [deckHeight(way,s)??y, elevatedWaySection(way,s)?.width??districtStreetSection(way)?.width??w];
});
process.stdout.write(JSON.stringify({start,width:r-l,values}));
"""


def simplify(rows, tolerance=.05):
    def reduce(a,b):
        dx,dz=rows[b][0]-rows[a][0],rows[b][1]-rows[a][1]
        length=max(.00001,dx*dx+dz*dz)
        peak,index=0,None
        for i in range(a+1,b):
            t=max(0,min(1,((rows[i][0]-rows[a][0])*dx+(rows[i][1]-rows[a][1])*dz)/length))
            err=math.dist(rows[i],[x+(y-x)*t for x,y in zip(rows[a],rows[b])])
            if err>peak:peak,index=err,i
        if peak>tolerance:
            return reduce(a,index)[:-1]+reduce(index,b)
        return [rows[a],rows[b]]
    return reduce(0,len(rows)-1)


def prepare(name, points, attributes):
    s=list(accumulate((math.dist(a,b) for a,b in pairwise(points)),initial=0))
    if s[-1]<TOTAL:
        raise ValueError(f'{name} ends at {s[-1]:.0f} m')
    def raw(d):
        i=min(len(points)-2,max(0,bisect.bisect_right(s,d)-1))
        t=(d-s[i])/(s[i+1]-s[i]);a,b=points[i:i+2]
        x,z=(u+t*(v-u) for u,v in zip(a,b))
        return [x,z,*attributes[i]]
    stations=range(0,TOTAL+1,2)
    data=[raw(d) for d in stations]
    payload=json.dumps({'name':name,'points':data})
    registry=json.loads(subprocess.check_output(['node','--input-type=module','-e',REGISTRY],input=payload,text=True))
    start=registry['start'];finish_width=registry['width']
    if math.dist(points[0],(start['x'],start['z']))>.1:
        raise ValueError(f'{name} does not start at the measured gate')
    def value(d,field):
        return registry['values'][max(0,min(TOTAL,d))//2][field]
    rows=[]
    for d in stations:
        # Smooth surveyed junction vertices locally. At a ninety-degree turn
        # the deviation remains inside the carriageway, including narrow streets.
        offsets=(-6,-4,-2,0,2,4,6)
        factors=(1,2,3,4,3,2,1)
        x,z=(sum(raw(d+k)[axis]*w for k,w in zip(offsets,factors))/16 for axis in (0,1))
        y=sum(value(d+k,0) for k in range(-30,32,2))/31
        width=sum(value(d+k,1) for k in range(-12,14,2))/13
        f=min(1,d/20);f=f*f*(3-2*f)
        x=(1-f)*(start['x']+d*start['tx'])+f*x
        z=(1-f)*(start['z']+d*start['tz'])+f*z
        f=min(1,d/40);f=f*f*(3-2*f)
        rows.append([round(x,2),round(z,2),round(start['y']*(1-f)+y*f,3),
                     round(finish_width*(1-f)+width*f,2)])
    return simplify(rows)


def main():
    survey=Survey()
    survey.apply_file(sys.argv[1],locations=True,idx='flex_mem')
    routes={name:prepare(name,*trace(survey,route)) for name,route in ROUTES.items()}
    Path('src/finish-roads.json').write_text(json.dumps(routes,separators=(',',':'))+'\n')

if __name__=='__main__':
    main()
