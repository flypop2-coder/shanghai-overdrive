"""Rebuild public walking contours under East Changzhi Road, in game metres.

The four subway entrance anchors are OSM nodes. Portal orientations are
fitted to the 2026 Shanghai orthophoto and the public entrance images.
The station, concourse connections and shop widths are estimates.
"""
import json
import math
from pathlib import Path

from shapely.geometry import LineString, Polygon
from shapely.ops import unary_union
from build_magnolia_court import court_plan
from build_magnolia_link import station_link
from build_magnolia_atrium import atrium

OUT = Path(__file__).with_name('surveys') / 'magnolia-station.json'


def axis(x, z, u, v):
    c, s = u / math.hypot(u, v), v / math.hypot(u, v)

    def at(a, b):
        return (x + c * a - s * b, z + s * a + c * b)

    at.rect = lambda a,b,A,B: Polygon([at(a,b), at(A,b), at(A,B), at(a,B)])
    at.local = lambda X,Z: ((X-x)*c+(Z-z)*s, (Z-z)*c-(X-x)*s)
    return at


def ring(path):
    return [[round(x,4),round(z,4)] for x,z in list(path.coords)[:-1]]


def outline(shape):
    if shape.geom_type=='MultiPolygon':
        return [row for part in shape.geoms for row in outline(part)]
    return [[ring(shape.exterior), *[ring(h) for h in shape.interiors]]]


def run():
    origin=[-193.804,-2907.06,.909,-.417]
    station=axis(*origin)
    lift=axis(-225.74,-2810.2975,math.cos(math.radians(28)),math.sin(math.radians(28)))
    # Each portal axis follows its own facade. The street side of 2/3
    # faces north. 1 is a detached, sloped entrance in the trees.
    portals=[
        (3116485255,[-181.453,-2959.688,.932,-.361],2.5,0,-1,2.69,.431),
        (3116528829,[-162.692,-2912.798,.931,-.365],-3.9,5.27,-1,2.61,.198),
        (3116529329,[-285.382,-2855.766,.902,-.432],3.45,5.35,1,2.6,.198),
        (3116529229,[-321.201,-2899.121,.889,-.458],-5.8,-7.6,-1,2.85,.198),
    ]
    length=10.56
    main=station.rect(-150,-27,56,-6.0)
    parts=[main]
    entrances=[]
    wells=[]
    paths=[]
    for index,(node,frame,u,v,sign,w,level) in enumerate(portals,1):
        face=axis(*frame)
        at=axis(*face(u,v),sign*frame[2],sign*frame[3])
        well=at.rect(-.03,-w-.13,length+.02,w+.13)
        wells.append(well)
        foot=at(length+3.88,0)
        a,b=station.local(*foot)
        path=[foot,station(a,-16.5)]
        paths.append(path)
        parts.extend([at.rect(length-.055,-w-.24,length+7.22,w+.24),
                      LineString(path).buffer(2.84,cap_style=2,join_style=2)])
        entrances.append(dict(id=index,node=node,face=frame,start=[u,v],sign=sign,
                              width=w,level=level,cut=ring(well.exterior)))
    # The unpaid concourse links both banks of exits. The south branches
    # stay connected to LG1. Terminate the roof before each stair opening.
    west,east=paths[2][0],paths[1][0]
    retail=[
        [west,station(-89,36),station(-89,54),lift(-21,18),lift(-11,18)],
        [east,station(8,38),station(-34,58),station(-50,92),lift(20,21),lift(11,21)],
        [station(-89,36),station(8,38)],
    ]
    for p in retail:
        parts.append(LineString(p).buffer(3.99,cap_style=2,join_style=2))
    parts.extend([lift.rect(-16,11.96,16,28.5),lift.rect(-15,-1.8,-7.85,13.1),
                  lift.rect(7.85,-1.8,15,13.1)])
    court,arcade,mouth=court_plan(axis)
    parts.append(arcade)
    passage,passage_floor,passage_mouth,flight,opening=station_link(axis,court,retail[0][1])
    parts.append(passage_floor)
    hall=unary_union(parts).difference(unary_union(wells+[flight])).buffer(0)
    site=axis(*portals[1][1][:2],.909,-.417)
    atrium_plan,terrace,roof,well,trim=atrium(axis,outline,ring,site,court,hall)
    ceiling=hall.union(roof).difference(unary_union([opening,well]))
    hall=hall.union(terrace)
    assert hall.is_valid and hall.geom_type=='Polygon'
    # Cut only the outer wall segments across actual stair mouths and
    # the red and white galleries. The ends of the flight carry the jambs.
    gates=[lift.rect(-7.89,11.8,-2.81,12.2),lift.rect(2.81,11.8,7.89,12.2),mouth]
    gates.extend([passage_mouth,flight.buffer(.041)])
    gates.extend(trim)
    boundary=hall.boundary.difference(unary_union(gates+[w.buffer(.05) for w in wells]))
    walls=[[[round(x,4),round(z,4)] for x,z in l.coords] for l in boundary.geoms]
    record=dict(origin=origin,run=length,entrances=entrances,floor=outline(hall),
                walls=walls,links=paths,retail=retail,court=court,
                passage=passage,ceiling=outline(ceiling),ring=atrium_plan)
    OUT.write_text(json.dumps(record,ensure_ascii=False,indent=None,separators=(',',':'))+'\n')
    for i,p in enumerate(paths):
        print(i+1,*(round(t,2) for t in station.local(*p[0])))
    print(OUT.name,'floor',round(hall.area),'m²')
    print('corners',sum(len(a) for a in walls))


if __name__=='__main__':
    run()
