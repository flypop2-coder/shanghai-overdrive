"""Verify the final, decimetre-quantized streets against the source OSM nodes and the game's existing painted surfaces."""

import argparse
import gzip
from pathlib import Path
import math
import json

import numpy as np
import shapely
from shapely.geometry import LineString, Point
from shapely.ops import substring
from shapely.strtree import STRtree
from local_carriageway_clearance import edge_points, swept_ribbons
from fit_district_drivable_widths import rendered_width
from survey_width_ranges import street_intervals, width_at

from build_local_street_network import (
    ROOT,
    Survey,
    corridors,
    direction,
    exposed_water,
    ground_way,
    main_ports,
    nearest_distances,
    read,
    read_tiles,
    resolve_via_rules,
)


def verify(pbf, assets, data):
    painted, water, buildings = read_tiles(assets)
    width_ranges = read(ROOT/'tools/surveys/district-road-sections.json').get('widthRanges',{})
    courses = corridors(assets)
    decks = [r for r in read(assets/'city-world/network.json')['links'] if r.get('suzhouBridge') or r.get('modelDeck')]
    requested = set(painted) | {w[0] for w in data["ways"]} | set.union(
        *(c["ways"] for c in courses.values())
    ) | {w for r in decks for w in r['sourceWayIds']}
    source = Survey(requested)
    source.apply_file(str(pbf), locations=True)
    _, possible, _ = main_ports(courses, source, assets)
    resolve_via_rules(source,set.union(*(c["ways"] for c in courses.values())),possible)
    lane_access = {}
    for road in decks:
        source_nodes = {n for w in road['sourceWayIds'] for n in source.ways[w][0]}
        for field, station, point in (('from', 0, road['points'][0]), ('to', road['length'], road['points'][-1])):
            ref = road[field]['streetNode']
            assert ref in source_nodes and math.dist(source.coords[ref],point)<.11, (road['id'], ref)
            possible[ref][road['id']] = station
        for gate in road.get('laneAccess',[]):
            ref = gate['node']
            assert ref in source_nodes, (road['id'],ref)
            lane_access[road['id'],ref] = (road,gate)
    seen = set()
    for n, m, dm, cm, lateral in data.get('lanePorts',[]):
        ref = data['nodes'][n][2]
        key = (data['main'][m],ref)
        road, gate = lane_access[key]
        axis = LineString(road['points'])
        s = gate['s']
        center = np.asarray(axis.interpolate(s).coords[0])
        tangent = np.asarray(axis.interpolate(min(axis.length,s+1)).coords[0])-np.asarray(axis.interpolate(max(0,s-1)).coords[0])
        tangent /= np.linalg.norm(tangent)
        contact = center + np.array([-tangent[1],tangent[0]])*(lateral/10)
        y = np.interp(s,*zip(*road['heights']))
        widths = np.array(road['carriageway']['rows'])
        left,right = [np.interp(s,widths[:,0],widths[:,j]) for j in (1,2)]
        assert abs(dm/10-s)<.051 and abs(cm/100-y)<.006 and left<=lateral/10<=right, key
        assert np.linalg.norm(contact-source.coords[ref])<2.75, key
        seen.add(key)
    assert seen == lane_access.keys()
    parcel = read(ROOT/'tools/surveys/gaohang-parcel-access.json')
    retained_drive = parcel['retainedWay'] if data['source'].get('pudongRoadRevision') else None
    for x, z, osm in data["nodes"]:
        # The original public parking arrival point is 48 m west of the
        # vertex later reused for the corner of the extended private aisle.
        original = parcel['originalEnd'] if retained_drive and osm==parcel['resumeAtNode'] else source.coords[osm]
        assert (
            math.dist((x * 0.1, z * 0.1), original) <= 0.071
            and osm not in source.blocked
        ), (osm, "unsupported vertex or physical gate")
    for n, m, dm, cm, fit in data["ports"]:
        node = data["nodes"][n][2]
        name = data["main"][m]
        assert name in possible.get(node, {}), (
            node,
            name,
            "no shared main-road OSM node",
        )
        assert (
            abs(dm / 10 - possible[node][name]) < 18.2
            and -0.22 <= cm / 100 <= 1.12
            and fit <= 275
        )
    for osm, title, flags, *_ in data["ways"]:
        _, tags = source.ways[osm]
        registered_arrival = (osm==retained_drive and tags.get('highway')=='service'
            and tags.get('service')=='driveway' and not tags.get('access'))
        assert (
            (ground_way(tags, osm) or registered_arrival)
            and direction(tags) == (flags & 3)
            and osm not in source.viaways
        ), (osm, 'unverified motor access, direction or turn restriction', flags, direction(tags), osm in source.viaways)
    reference = {
        w: shapely.union_all([geom for _, _, geom in painted[w]])
        for w, *_ in data["ways"]
    }
    registered = data.get("registeredWidths", {})
    surfaces = []
    if registered:
        paving = json.loads(gzip.decompress((assets/"streets/hengfu/pavements.json.gz").read_bytes()))
        for tx, tz, *layers in paving["cells"]:
            for layer in layers[6:8]:
                for polygon in layer:
                    rings = [[(tx*paving["size"]+x/10, tz*paving["size"]+z/10)
                              for x,z in zip(r[::2],r[1::2])] for r in polygon]
                    surfaces.append(shapely.make_valid(shapely.Polygon(rings[0],rings[1:])))
    # Pavement boundaries and car paths are independently rounded to decimetres.
    # The published polygon rings also use a 7.5 cm simplification tolerance.
    as_built = shapely.union_all(surfaces).buffer(.25)
    frontage = read(ROOT/"tools/surveys/huashan-frontages.json")
    widths = []
    lines = []
    halves = []
    worst = 0
    for index, row in enumerate(data["edges"]):
        a, b, way, width, *delta = row
        ref = data["ways"][way][0]
        ax, az, an = data["nodes"][a]
        bx, bz, bn = data["nodes"][b]
        nodes = source.ways[ref][0]
        spans = data.get('sourceSpans',{}).get(str(index))
        if not spans:
            assert an in nodes and bn in nodes
        if ref==retained_drive:
            assert an==9855931917 and bn==parcel['resumeAtNode'] and not data.get('interiorJunctions',{}).get(str(index))
            assert sum(b in e[:2] for e in data['edges'])==1, 'retained parking entrance opened a through route'
        points = [(ax / 10, az / 10)]
        for dx, dz in zip(delta[::2], delta[1::2]):
            ax += dx
            az += dz
            points.append((ax / 10, az / 10))
        points.append((bx / 10, bz / 10))
        line = LineString(points)
        tape = reference[ref]
        if spans:
            assert (spans[0][0], spans[-1][1])==(a,b)
            assert all(p[1]==q[0] for p,q in zip(spans,spans[1:]))
            tapes=[]
            for u,v,w in spans:
                way=data['ways'][w][0]
                src=source.ways[way][0]
                lo,hi=(src.index(data['nodes'][node][2]) for node in (u,v))
                assert lo<hi and data['ways'][w][2:]==data['ways'][row[2]][2:]
                stations=[line.project(Point([val/10 for val in data['nodes'][node][:2]]))for node in (u,v)]
                part=substring(line,*stations)
                assert reference[way].buffer(1.32).covers(part), (index,way,'wrong bridge support span')
                tapes.append(reference[way])
            tape=shapely.union_all(tapes)
        assert tape.buffer(1.32).covers(line), (
            ref,
            "outside rendered centreline corridor",
        )
        samples = shapely.get_coordinates(line.segmentize(1.2))
        gap = shapely.distance(shapely.points(samples), tape).max()
        worst = max(worst, float(gap))
        effective = min(r[1] for r in painted[ref])
        key = str(index)
        knots = data.get("clearances", {}).get(key, [])
        maximum = max([width, *[2*max(-l,r) for _,l,r in knots]])
        spec = width_ranges.get(str(ref))
        if spec:
            effective = min(width_at(spec,xy) for part,_ in street_intervals(line,spec)
                            for xy in (part.coords[0],part.coords[-1]))
        elif key not in registered and (maximum > effective*10+.001 or ref==frontage["way"]):
            effective = rendered_width(line,painted[ref],frontage if ref==frontage["way"] else None)
        if key not in registered:
            assert width <= effective*10+.001, (index,ref,width,effective,"carriageway width")
        widths.append(effective)
        lines.append(line)
        halves.append(width / 20)
    array = np.array(lines, dtype=object)
    halves = np.array(halves)
    clear = {}
    for kind, footprints in [
        ("exposedWater", exposed_water(water, painted)),
        ("renderedGroundBuildings", buildings),
        ("mappedSolidFences", source.fences),
    ]:
        dist = nearest_distances(array, footprints)
        assert np.all(dist - halves >= -1e-6), (kind, float(np.min(dist - halves)))
        clear[kind] = [
            round(float(np.min(dist)), 3),
            round(float(np.min(dist - halves)), 3),
        ]
    obstacles = STRtree([*buildings, *source.fences, *exposed_water(water, painted)])
    tested = 0
    for index, profile in data.get("clearances", {}).items():
        row = data["edges"][int(index)]
        way = data["ways"][row[2]][0]
        coords = edge_points(data, row)
        knots = np.array(profile)
        assert np.all(np.diff(knots[:, 0]) > 0)
        spec = width_ranges.get(str(way))
        if not spec and index not in registered:
            assert np.max(np.abs(knots[:, 1:])) / 10 <= widths[int(index)] / 2 + .001, (index,way)
        stations, ribbons = swept_ribbons(coords,profile)
        if spec and index not in registered:
            line = lines[int(index)]
            limits = np.array([width_at(spec,line.interpolate(s).coords[0])/2 for s in stations])
            for side in (1,2):
                edges = np.abs(np.interp(stations,knots[:,0],knots[:,side])) / 10
                assert np.all(edges<=limits+.006), (index,way,"outside variable pavement")
        if index in registered:
            assert shapely.covers(as_built,ribbons).all(), (index,way,"registered pavement exterior")
        # Check swept polygons, including the space between the original samples.
        hits = obstacles.query(ribbons, predicate="intersects")
        assert not hits.size, (
            index,
            way,
            stations[hits[0, 0]] if hits.size else None,
            "directional boundary meets solid",
        )
        tested += len(ribbons)
    return {
        "registeredPolygonProfilesChecked": len(registered),
        "directionalProfilesChecked": len(data.get("clearances", {})),
        "directionalSweptPolygonsChecked": tested,
        "finalStreetSegments": len(lines),
        "sharedGatewaysChecked": len(data["ports"])+len(seen),
        "laneOffsetGatewaysChecked": len(seen),
        "maxSampledDifferenceFromOriginalPaintedCenterMetres": round(worst, 3),
        "wholeSegmentPaintedCentrelineEnvelopeMetres": 1.32,
        "clearanceColumnsMetres": [
            "minimum centreline distance",
            "minimum distance beyond usable road half-width",
        ],
        "minimumClearances": clear,
        "samplesUseActualTiles": True,
        "groundBuildingLayers": ["city-world/tiles", *(
            ["streets/hengfu/blocks.json.gz"] if
            (assets / "streets/hengfu/blocks.json.gz").exists() else []
        )],
    }


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--pbf", required=True, type=Path)
    p.add_argument("--assets", default=ROOT / "dist/assets", type=Path)
    p.add_argument("--report", type=Path)
    args = p.parse_args()
    result = verify(
        args.pbf, args.assets, read(args.assets / "local-streets/network.json")
    )
    if args.report:
        existing = read(args.report) if args.report.exists() else {}
        existing["geometryVerification"] = result
        args.report.write_text(
            json.dumps(existing, ensure_ascii=False, indent=2) + "\n"
        )
    print(json.dumps(result, ensure_ascii=False))
