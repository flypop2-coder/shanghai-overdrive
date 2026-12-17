"""Pedestrian connection between the two public courts at LG1."""
from shapely.geometry import Polygon, LineString
from shapely import union_all


def station_link(axis,court,entry):
    site=axis(-162.692, -2912.798,.909,-.417)
    # A straight pair of escalators follows the tangent at s~=50 m.
    p=site(-125.436,27.412)
    q=site(-135.156,31.558)
    origin=[*p,q[0]-p[0],q[1]-p[1]]
    stairs=axis(*origin)
    width,run=1.823,10.576
    opening=stairs.rect(-.007,-width-.052,run+1.762,width+.052)
    flight=stairs.rect(-.019,-width-.049,run-.018,width+.049)
    a,b=court['outerOpen'][10:12]
    def lerp(t):
        return tuple(x+t*(y-x) for x,y in zip(a,b))
    start,end=.478,.792
    mouth=LineString([lerp(start),lerp(end)])
    x,z=lerp(.5*(start+end))
    edge=axis(x,z,b[0]-a[0],b[1]-a[1])
    w=mouth.length/2
    gate=edge.rect(-w-.049,-.14,w+.049,.331)
    # The line runs along the inside of the retail facade, turns
    # around the stair foot and meets the north wall of the curved court.
    trail=[entry,site(-124.171,32.825),site(-135.234,37.339),
           site(-145.338,42.352),site(-153.473,47.209),site(-159.267,53.863),
           site(-166.747,60.924),site(-172.413,69.359),edge(0,-6.329),edge(0,.102)]
    line=LineString(trail)
    assert flight.distance(line)>1.28
    floor=union_all([LineString(trail[:-1]).buffer(4.176,join_style=1),
                     edge.rect(-w,-6.709,w,.097),
                     stairs.rect(-.411,-5.281,run+6.41,width+.754)])
    floor=floor.simplify(.059,preserve_topology=True)
    foot=stairs(run+3.124,0)
    assert floor.contains(opening) and floor.contains(flight) and floor.buffer(.002).covers(mouth)
    def points(data):
        return [[round(x,4),round(z,4)] for x,z in data]
    record=dict(origin=origin,width=width,run=run,foot=foot,
                link=points(trail),gate=points(mouth.coords),cut=points(list(opening.exterior.coords)[:-1]))
    return record,floor,gate,flight,opening
