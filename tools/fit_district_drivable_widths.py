"""Fit published local edge limits to the rendered district carriageways after a street survey."""
import argparse
import math
from pathlib import Path

import numpy as np
import shapely
from shapely.geometry import LineString

from build_local_street_network import ROOT, WATER_SPANS, Survey, exposed_water, read, read_tiles, write
from local_carriageway_clearance import edge_points, measure_clearances, swept_ribbons
from survey_width_ranges import street_intervals, width_at


def rendered_width(axis, roads, frontage):
    """Find the narrowest cross section on this edge, including changes within one OSM way."""
    widths = [width for _, width, _ in roads]
    if min(widths) == max(widths) and frontage is None:
        return widths[0]
    shapes = [geom for _, _, geom in roads]
    # Split at painted boundaries and sample inside each piece. Endpoint ties
    # can belong to an adjacent narrower street outside this edge.
    stops = {0.0, axis.length}
    for shape in shapes:
        for xy in (shape.coords[0], shape.coords[-1]):
            point = shapely.Point(xy)
            if point.distance(axis) < 1.35:
                stops.add(axis.project(point))
    for station in np.arange(0, axis.length, 2):
        stops.add(station)
    ordered = np.array(sorted(stops))
    stations = (ordered[:-1] + ordered[1:]) / 2
    stations = stations[np.diff(ordered) > .15]
    points = shapely.line_interpolate_point(axis, stations if len(stations) else [axis.length/2])
    distances = shapely.distance(np.asarray(shapes, dtype=object)[:,None], points)
    local = np.take(widths,np.argmin(distances,axis=0))
    if frontage is not None:
        z = shapely.get_y(points)
        local = np.where((z >= frontage["north"][2]-.3) & (z <= frontage["south"][2]+.3),
                         frontage["pavementWidth"], local)
    return float(local.min())


def municipal_edge(graph, edge, section, spec, obstacles):
    coords = edge_points(graph, edge)
    line = LineString(coords)
    half = section[0] / 20
    stops = {0., line.length}
    if spec:
        for part, _ in street_intervals(line,spec):
            stops.add(line.project(shapely.Point(part.coords[-1])))
        widths = [width_at(spec,line.interpolate(s).coords[0]) / 2 for s in stops]
        minimum, maximum = min(widths), max(widths)
    else:
        minimum = maximum = half
    # The obstacle solver rounds each side down to a decimetre. Ask for the
    # outer decimetre, then clip to measured half-widths such as 4.25 m.
    solver_half = math.ceil(maximum*10 - 1e-6)/10
    hits = obstacles.query(line,predicate='dwithin',distance=solver_half+.33)
    solids = obstacles.geometries.take(hits)
    distance = min(shapely.distance(line,solids),default=maximum+1)
    guaranteed = max(0, math.floor(min(minimum, distance-.32) * 20 + 1e-6))
    if maximum - guaranteed / 20 < .05:
        return guaranteed, None
    # The general profile measures asymmetric pinch points against the final
    # facades, water and fences. Intersect it with the actual block width at
    # every change of road segment or source measurement.
    way = graph['ways'][edge[2]][0]
    subset = {'edges':[[*edge[:3],0,*edge[4:]]],'nodes':graph['nodes'],'ways':graph['ways']}
    limits = measure_clearances(subset,{way:[(0,solver_half*2,line)]},solids).get('0')
    if not limits:
        return guaranteed, None
    limits = np.asarray(limits)
    runs = np.r_[0, np.cumsum(np.linalg.norm(np.diff(coords,axis=0),axis=1))]
    stations = sorted(stops | set(limits[:,0]) | set(runs))
    knots = []
    for s in stations:
        xy = line.interpolate(s).coords[0]
        cap = math.floor((width_at(spec,xy)/2 if spec else half)*1000+1e-5)/100
        left = max(-cap,math.ceil(np.interp(s,limits[:,0],limits[:,1])-1e-6))
        right = min(cap,math.floor(np.interp(s,limits[:,0],limits[:,2])+1e-6))
        station = round(float(s),2)
        if knots and knots[-1][0] == station:
            knots[-1][1] = max(knots[-1][1],left)
            knots[-1][2] = min(knots[-1][2],right)
            continue
        if len(knots)>1 and knots[-2][1:] == knots[-1][1:] == [left,right]:
            knots.pop()
        knots.append([station,left,right])
    return guaranteed, knots


def fit_municipal(assets, path, pbf, obstacles=None, way_ids=None):
    data = read(path)
    sections = read(ROOT/'tools/surveys/district-road-sections.json')
    evidence = read(ROOT/'tools/surveys/district-road-observations.json')['ways']
    wanted = {int(k) for k,v in evidence.items() if v.get('maintenanceRows') or v.get('ranges') or v.get('edgeTransects') or
              any(q in v.get('source',[]) for q in ('jaPingluSection','hkDongshahonggangAsBuilt','pdGuangcanMaintenance','jaGuangyanAsBuilt',
                                                    'xhSouthTianyaoqiao','hpFengyangPolice','hkChifengAsBuilt'))}
    if way_ids:
        wanted.intersection_update(way_ids)
    if obstacles is None:
        painted, water, buildings = read_tiles(assets)
        source = Survey(set())
        source.apply_file(str(pbf),locations=True)
        fences=source.fences
        if way_ids:
            axes=[line for way in wanted for _,_,line in painted.get(way,())]
            if not axes:
                raise ValueError('No rendered surface for the requested ways')
            extent=shapely.envelope(shapely.union_all(axes)).buffer(40)
            def nearby(shapes):
                tree=shapely.STRtree(shapes)
                return tree.geometries.take(tree.query(extent,predicate='intersects'))
            water=shapely.intersection(nearby(water),extent)
            buildings,fences=nearby(buildings),nearby(fences)
            painted={w:[r for r in painted.get(w,()) if r[2].distance(extent)<r[1]/2+2] for w in WATER_SPANS}
        obstacles = shapely.STRtree([*buildings,*fences,*exposed_water(water,painted)])
    updates, margins = {}, {}
    for i,edge in enumerate(data['edges']):
        key = str(i)
        way = data['ways'][edge[2]][0]
        if way not in wanted or key in data.get('registeredWidths',{}):
            continue
        section = sections['profiles'][sections['ways'][str(way)]]
        spec = sections.get('widthRanges',{}).get(str(way))
        width, knots = municipal_edge(data,edge,section,spec,obstacles)
        if width < 26:
            raise ValueError(f'Surveyed street {way} cannot pass a vehicle at edge {key}')
        if knots:
            _, faces = swept_ribbons(edge_points(data,edge),knots)
            if obstacles.query(faces,predicate='intersects').size:
                raise ValueError(f'Usable profile meets obstruction at {way}/{key}')
        if width != edge[3] or knots != data.get('clearances',{}).get(key):
            updates[i] = (width,knots)
        if 'margins' in evidence[str(way)] and data.get('cycleMargins',{}).get(str(way)) != section[3:5]:
            margins[str(way)] = section[3:5]
    # GIS processing can run alongside additions to the local graph. Preserve
    # new rows, stationing and everything outside the fitted sections.
    current = read(path)
    for i,(width,knots) in updates.items():
        if current['edges'][i][:3] != data['edges'][i][:3]:
            raise ValueError(f'Source routing changed during fitting at edge {i}')
        current['edges'][i][3] = width
        if knots:
            current['clearances'][str(i)] = knots
        else:
            current['clearances'].pop(str(i),None)
    if margins:
        current.setdefault('cycleMargins',{}).update(margins)
    lane_changes=0
    for road in current['ways']:
        way = road[0]
        if way not in wanted:
            continue
        observation=evidence[str(way)]
        lanes=observation.get('lanes')
        if not lanes:
            continue
        if observation.get('motorDirection') == 'both':
            flags=road[2] | 3
        else:
            flags=road[2]
        signed_lanes=[lanes[0] if flags & 1 else 0,lanes[1] if flags & 2 else 0]
        if flags != road[2] or road[3:5] != signed_lanes:
            road[2:5] = [flags,*signed_lanes]
            lane_changes+=1
    if updates or margins or lane_changes:
        write(path,current)
    print(f'{len(updates)} updated driving edges, {lane_changes} lane/direction records and {len(margins)} edge margins across {len(wanted)} surveyed ways')


def fit(assets, path, pbf):
    data = read(path)
    painted, water, buildings = read_tiles(assets)
    frontage = read(ROOT/'tools/surveys/huashan-frontages.json')
    ranged = read(ROOT/'tools/surveys/district-road-sections.json').get('widthRanges',{})
    registered = data.get('registeredWidths', {})
    profiles = data.get('clearances', {})
    changed = set()
    for index, edge in enumerate(data['edges']):
        key = str(index)
        if key in registered:
            continue  # independently registered polygon verified in verify_local_street_geometry.py
        way = data['ways'][edge[2]][0]
        if str(way) in ranged:
            continue  # fitted station by station below
        roads = painted[way]
        profile = profiles.get(key, [])
        max_dm = max([edge[3], *[2*max(-l,r) for _,l,r in profile]])
        if way != frontage['way'] and max_dm <= 10 * min(width for _,width,_ in roads) + .001:
            continue
        width = rendered_width(LineString(edge_points(data,edge)), roads, frontage if way == frontage['way'] else None)
        full = round(10*width)
        half = full//2
        if edge[3] > full:
            edge[3] = full
            changed.add(key)
        for knot in profile:
            if knot[1] < -half or knot[2] > half:
                knot[1] = max(-half,knot[1])
                knot[2] = min(half,knot[2])
                changed.add(key)

    # A wider surveyed bed can reach a recently loaded corner wall on just
    # one side. Refit only curves whose current metre-by-metre sweep meets a solid.
    source = Survey(set())
    source.apply_file(str(pbf), locations=True)
    solids = [*buildings, *source.fences, *exposed_water(water,painted)]
    obstacles = shapely.STRtree(solids)
    for key, profile in profiles.items():
        if key in registered:
            continue
        edge = data["edges"][int(key)]
        if str(data['ways'][edge[2]][0]) in ranged:
            continue
        _, ribbons = swept_ribbons(edge_points(data,edge), profile)
        if obstacles.query(ribbons,predicate="intersects").size:
            way = data['ways'][edge[2]][0]
            line = LineString(edge_points(data,edge))
            width = rendered_width(line,painted[way],None)
            subset = {'edges':[edge], 'nodes':data['nodes'], 'ways':data['ways']}
            result = measure_clearances(subset,{way:[(0,width,line)]},solids).get('0')
            if result is None:
                # The guaranteed corridor may be the only usable one here.
                width = edge[3] // 2
                end = float(line.length)
                result = [[0, -width, width], [end, -width, width]]
            # Retain every previously narrower limit, including survey stations
            # between the obstacle solver's samples.
            old, fresh = np.asarray(profiles[key]), np.asarray(result)
            knots = np.unique(np.r_[old[:,0],fresh[:,0]])
            sides = [np.interp(knots,v[:,0],v[:,1]) for v in (old,fresh)]
            left = np.ceil(np.maximum(*sides)-1e-7).astype(int)
            sides = [np.interp(knots,v[:,0],v[:,2]) for v in (old,fresh)]
            right = np.floor(np.minimum(*sides)+1e-7).astype(int)
            rows = [[float(s),int(l),int(r)] for s,l,r in zip(knots,left,right)]
            if rows != profiles[key]:
                profiles[key] = rows
                changed.add(key)
    if changed:
        write(path,data)
    print(f'{len(changed)} updated local street edges')
    fit_municipal(assets,path,pbf,obstacles)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--assets',type=Path,default=ROOT/'dist/assets')
    parser.add_argument('--pbf',type=Path,required=True)
    parser.add_argument('--municipal',action='store_true',help='refit both sides of published municipal street sections')
    parser.add_argument('--way',action='append',type=int,help='restrict municipal updates to this OSM way; repeat as needed')
    parser.add_argument('--way-list',type=Path,help='restrict municipal updates to the OSM way IDs in a JSON array')
    args = parser.parse_args()
    selected = set(args.way or [])
    if args.way_list:
        ids=read(args.way_list)
        if not isinstance(ids,list) or not ids or not all(type(w) is int and w>0 for w in ids):
            parser.error('--way-list requires a nonempty JSON array of positive integer OSM IDs')
        selected.update(ids)
    path = args.assets/'local-streets/network.json'
    if args.municipal:
        fit_municipal(args.assets,path,args.pbf,way_ids=selected)
    elif selected:
        parser.error('--way and --way-list require --municipal')
    else:
        fit(args.assets,path,args.pbf)
