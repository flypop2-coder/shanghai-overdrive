"""Generate the two recessed galleries on the west shopping street.

Run build_magnolia_station.py to update the shared record. Distances below
are local metres along and across the storefront. HMA and SOM show the
terraces, two stair flights, intermediate link bridge and central round end.
Hidden edges and the connection to the LG1 passage are interpolated.
"""
from shapely import Polygon, LineString, box, union_all, get_parts, constrained_delaunay_triangles
from shapely.ops import transform


def fillet(points, rounds=2):
    for _ in range(rounds):
        points = [points[0]] + [
            (x*(1-u)+a*u, y*(1-u)+b*u)
            for (x,y),(a,b) in zip(points, points[1:])
            for u in (.25,.75)
        ] + [points[-1]]
    return list(LineString(points).simplify(.074).coords)


def convex_pieces(ring):
    """Use the same vertices for clipping the street, park and ground meshes."""
    parts = list(get_parts(constrained_delaunay_triangles(Polygon(ring))))
    index = {tuple(point): i for i, point in enumerate(ring)}
    for i in range(len(parts)-1, 0, -1):
        best, size = None, 0
        for j in range(i):
            length = parts[j].intersection(parts[i]).length
            if length <= size:
                continue
            merged = parts[j].union(parts[i])
            if merged.geom_type == 'Polygon' and abs(merged.convex_hull.area-merged.area) < 1e-9:
                size, best = length, (j, merged)
        if best:
            j, parts_j = best
            parts[j] = parts_j
            parts.pop(i)
    return [[index[x, y] for x, y in list(p.exterior.coords)[:-1]] for p in parts]


def court_plan(axis):
    origin = [-275.6, -2734, .877, -.48]
    project = axis(*origin)
    def world(g):
        return transform(project, g)
    def path(line):
        return [[round(x,4),round(z,4)] for x,z in (project(*p) for p in line)]
    def shapes(g):
        return [[path(list(r.coords)[:-1]) for r in [p.exterior,*p.interiors]]
                for p in get_parts(g) if p.area>.01]
    def stair(x,d,c,s,half,steps,run,landing):
        at = axis(x,d,c,s)
        length = run*steps+landing
        base = at(length,0)
        rim = [at(0,-half),at(0,half),at(length,half),at(length,-half)]
        v,w = project(*base)
        p,q = project(x,d)
        record = dict(origin=[p,q,(v-p)/length,(w-q)/length],half=half,steps=steps,
                      run=run,landing=landing,length=length,rim=path(rim))
        return record,at,rim
    first,a,rt = stair(31.65,12.22,-.932,-.362,4.19,32,.314,1.914)
    second,b,rb = stair(5.739,.392,-.298,-.956,3.12,30,.322,1.68)
    # Street-level opening. Only the short edge across the stair head is open.
    arc = fillet([(21.152,2.29),(18.838,1.57),(17.32,.12),(17.38,-2.31),
                  (19.49,-4.38),(21.314,-5.018)])
    edge = fillet([arc[-1],(20.86,-8.462),(17.661,-9.469),(9.73,-10.19),(5.257,-15.72),
                   (4.593,-23.51),(.368,-24.31),(-4.008,-22.15),(-4.7,-14.6),
                   (-3.318,-6.817),(-.433,4.883),(3.983,11.393),(10.394,14.277),
                   (15.08,13.16),rt[3]])
    rim = [rt[1],rt[2]] + arc + edge[1:] + [rt[0]]
    opening = Polygon(rim)
    # A second, narrower void leaves a continuous LG1 balcony on each side
    # and a bridge from the west stair landing into the covered passage.
    lower_rim = [rb[1],rb[2]] + fillet([
        (8.438,-14.916),(6.39,-21.44),(4.676,-25.2),
        (.051,-26.584),(-5.886,-26.451),(-8.133,-23.03),
        (-8.255,-14.464),(-6.658,-8.629),(-4.38,-5.976),rb[3]
    ]) + [rb[0]]
    lower = Polygon(lower_rim)
    fall_edge = fillet([(21.83,2.731),(16.807,2.713),(13.602,2.194),
                        (12.352,.539),(12.752,-1.433),(15.96,-4.54),
                        (20.95,-5.876),(22.34,-5.393)])
    fall = Polygon(fall_edge+[(22.67,-1.336),(22.152,2.5)])
    back = fillet([(8.753,-33.134),(9.19,-24.19),(9.707,-17.75),
                   (12.954,-14.52),(17.028,-13.243),(22.02,-14.112),(24.45,-16.32)])
    boundary = [*back,(24.45,-11.824),(24.45,-6.064),(26.28,-4.032),(33.61,7.41),
                (33.6,19.4),(11.12,19.442),(1.435,17.696),(-5.571,11.945),
                (-10.261,.57),(-14.877,-14.56),(-14.94,-32.118),(-11.19,-35.372),
                (6.754,-35.606)]
    outer=Polygon(boundary)
    for g in [outer,opening,lower,fall]:
        assert g.is_valid
    assert outer.contains(opening) and outer.contains(lower) and outer.contains(fall)
    # Screen the area below each stair. Keep the full width of the toe open.
    def inset(at,e):
        return at.rect(-.18,-e['half'],e['length']-.045,e['half'])
    upper_stair,lower_stair=inset(a,first),inset(b,second)
    mid=outer.difference(union_all([upper_stair,lower,fall]))
    bottom=outer.difference(lower_stair)
    assert mid.is_valid and bottom.is_valid
    floor_open=outer.difference(opening)
    low_ceiling=outer.difference(union_all([lower,fall]))
    # Separate shopfront from the corridors so both sets of walls have
    # a matching aperture. No door plane spans the 5.76 m LG1 opening.
    left_end=boundary.index((24.45,-11.824))
    gate=box(24.13,-11.84,24.71,-6.048)
    route=[(24.45,-8.944),(32.06,-8.944),(47.98,-24.088),(56.934,-35.22)]
    pieces = LineString(route).buffer(2.88,cap_style=2,join_style=2)
    assert outer.intersection(pieces).area<.01
    data=dict(origin=origin,cut=path(rim),lowerRim=path(lower_rim),
              feature=path(arc),cascade=path(fall_edge),outer=path(boundary),
              cascadeBack=path([(22.34,-5.393),(22.67,-1.336),(22.152,2.5),(21.83,2.731)]),
              outerOpen=path(boundary[left_end+1:]+boundary[:left_end+1]),
              sides=path(back),mid=shapes(mid),bottom=shapes(bottom),
              upperSoffit=shapes(floor_open),lowerSoffit=shapes(low_ceiling),
              stairs=[first,second],link=path(route))
    data['parts']=convex_pieces(data['cut'])
    return data,world(pieces),world(gate)
