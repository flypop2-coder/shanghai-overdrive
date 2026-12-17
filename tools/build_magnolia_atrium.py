"""Inferred public galleries below the western podium, in metres.

The HMA view of the glass descent has the exhibition pavilion on
the left. The central screen wraps a balcony seen from LG2. Preserve
the hotel and retail shells in the recorded local grid. Dimensions,
levels, lateral offsets and the shape of the underground link are
reconstructed, not survey measurements of the shop interior.
"""
import math
from shapely.geometry import LineString, Polygon, Point
from shapely import union_all
from shapely.geometry.polygon import orient


def atrium(axis,outline,ring,site,court,main_floor):
    p=site(-213.675,46.833)
    q=site(-199.664,53.246)
    origin=[*p,q[0]-p[0],q[1]-p[1]]
    hotel=axis(*origin)
    width,run=1.841,11.364
    roof=hotel.rect(-.014,-width-.066,run+1.656,width+.066)
    stair=hotel.rect(-.02,-width-.046,run-.016,width+.046)
    route=LineString([hotel(run-.226,0),hotel(run+6.531,0),site(-195.511,54.61)])
    hall=union_all([hotel.rect(-.328,-width-.299,run+3.846,width+.299),
                    route.buffer(3.076,join_style=1)])
    # The shopping centre uses rounded corners of differing radii.
    # Fit the visible girder and silver columns to a continuous curve
    # rather than to a circle or a surveyed exterior shop outline.
    rim=[]
    for i in range(76):
        t=i*math.pi/38
        def pos(a,b):
            return math.copysign(abs(a)**b,a)
        x=10.794*pos(math.cos(t),.684)-1.27*math.sin(t)
        v=8.457*pos(math.sin(t),.736)+.523*math.cos(t*2)
        rim.append(site(-182.228+x,48.735+v))
    well=Polygon(rim)
    surround=well.buffer(6.788,quad_segs=6).simplify(.066)
    east=LineString([site(-173.63,57.97),site(-164.501,58.253),
                     site(-160.901,56.231)]).buffer(3.461,cap_style=2,join_style=2)
    assert main_floor.intersection(east).area>9
    a,b=court['outer'][24:26]
    def lerp(t):
        return tuple(x+t*(y-x) for x,y in zip(a,b))
    gate=LineString([lerp(.033),lerp(.386)])
    # A twin descending flight to the south of the LED atrium. It
    # has its own landing and joins the LG2 court on its north edge.
    v=lerp(.2095)
    h=axis(*v,b[0]-a[0],b[1]-a[1])
    head=h(0,-17.815)
    delta=[*head,v[0]-head[0],v[1]-head[1]]
    lower=axis(*delta)
    deep,r=1.863,10.304
    cut=lower.rect(-.01,-deep-.048,r+1.524,deep+.048)
    toes=lower.rect(-.093,-deep-.046,r-.033,deep+.046)
    approach=h.rect(-3.694,-22.345,3.694,-4.371)
    top_zone=union_all([surround,east,hall,approach])
    assert top_zone.contains(cut) and top_zone.contains(roof)
    assert top_zone.contains(well) and well.distance(roof)>4 and well.distance(cut)>3.72
    foyer=union_all([surround,approach,h.rect(-gate.length/2,-9.22,gate.length/2,.024)])
    assert foyer.intersection(Polygon(court['outer'])).area<.31
    lower_hall=foyer.difference(toes)
    assert lower_hall.is_valid and len(lower_hall.interiors)==1
    under=foyer.difference(union_all([well,cut]))
    top=top_zone.difference(stair)
    top_zone=top.difference(union_all([cut,well]))
    # Walk the exterior clockwise, keeping the interiors to the right.
    shell=orient(foyer,sign=-1).exterior
    gate_cut=h.rect(-gate.length/2-.074,-.096,gate.length/2+.074,.141)
    def line(pts):
        return [[round(x,4),round(y,4)] for x,y in pts]
    walls=[line(row.coords) for row in shell.difference(gate_cut).geoms]
    record=dict(well=ring(well.exterior),bottom=outline(lower_hall),
                underside=outline(under),walls=walls,gate=line(gate.coords),
                hotel=dict(origin=origin,width=width,run=run,foot=hotel(run+3.356,0),
                           cut=ring(roof.exterior),level=.616),
                stairs=dict(origin=delta,width=deep,run=r,foot=lower(r+3.533,0),
                            cut=ring(cut.exterior),level=-5.10),
                east=line([site(-161.814,56.299),site(-166.428,57.739),site(-170.052,58.59)]),
                exit=line([lower(r+1.949,0),h(0,.512),h(2.419,4.612)]))
    return record,top_zone,top,roof,[well.buffer(.032),cut.buffer(.057),stair.buffer(.079)]
