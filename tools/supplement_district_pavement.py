"""Fill missing parts of OSM road axes in existing Shanghai district scenery tiles.

Run with --pbf shanghai-20261129.osm.pbf. Use --apply to save the audited additions.
Detailed historic-district pavement and independently mapped grade changes stay in place.
"""
import argparse
from collections import Counter, defaultdict
from pathlib import Path

import osmium
from shapely import union_all
from shapely.geometry import LineString, Point
from shapely.ops import substring

from build_city_network import project
from build_district_road_sections import ROOT
from build_shared_city_tiles import SIDE, City, empty_runs, load, write, xy
from build_street_atlas import road_layer


class DistrictPavement(osmium.SimpleHandler):
    def __init__(self, city):
        super().__init__()
        self.city = city

    def way(self, way):
        if way.id not in self.city.district_sections:
            return
        tags = way.tags
        kind = tags['highway'].removesuffix('_link')
        rank = 2 if kind in ('motorway', 'trunk', 'primary') else int(kind in ('secondary', 'tertiary'))
        layer = road_layer(tags, way.id)
        axis = LineString([project(node.lon, node.lat) for node in way.nodes])
        self.city.road(axis, [rank, 0, max(-5, min(5, layer)), 0, way.id])


def geometry_key(row):
    points = tuple(map(tuple, row[2]))
    return row[3], row[4], min(points, points[::-1])


def missing_intervals(points, existing):
    """Project retained fragments onto this tile piece, including its exact join vertices."""
    if not existing:
        return [points]
    line = LineString(points)
    spans = []
    for fragment in existing:
        other = LineString(fragment)
        # Source may be clipped differently or tightly follow surveyed kerbs.
        if line.hausdorff_distance(other) <= 1.4 and abs(line.length-other.length) <= max(1.5, line.length * .015):
            return []
        first, last = fragment[0], fragment[-1]
        start, end = line.project(Point(first)), line.project(Point(last))
        if end < start:
            start, end, first, last = end, start, last, first
        if end-start < .35:
            continue
        subline = substring(line, start, end)
        if subline.hausdorff_distance(other) <= 2 and abs(subline.length-other.length) <= max(2, other.length * .03):
            spans.append((start, end, first, last))
    # A single source tile piece can be part of a longer, more detailed survey
    # or be split across several retained pieces, including closed service loops.
    if line.difference(union_all([LineString(f) for f in existing]).buffer(1.4)).is_empty:
        return []
    result = []
    tail, anchor = 0, points[0]
    for start, end, first, last in sorted(spans):
        if start > tail + .35:
            part = list(substring(line, tail, start).coords)
            part[0], part[-1] = anchor, first
            result.append(xy(part))
        if end > tail:
            tail, anchor = end, last
    if line.length-tail > .35:
        part = list(substring(line, tail, line.length).coords)
        part[0] = anchor
        result.append(xy(part))
    return [part for part in result if len(part) >= 2]


def supplement(folder, pbf, apply, seams_only=False):
    index = load(folder/'index.json')
    published = set(map(tuple, index['tiles']))
    empty = {(x,z) for z, a, b in index.get('emptyDistrictRuns', []) for x in range(a,b+1)}
    city = City([], coverage=published | empty)
    border_ends = defaultdict(set)
    if seams_only:
        # The old tile cutter dropped pieces below 35 cm. Restore a short
        # source ribbon only when it meets the same road in the next tile.
        for x,z in published:
            for row in load(folder/f'{x}_{z}.json')['r']:
                if row[4] != 0:
                    continue
                for px,pz in (row[2][0],row[2][-1]):
                    if px % SIDE == 0 or pz % SIDE == 0:
                        border_ends[row[5],row[3],px,pz].add((x,z))
        ways = {w for w,*_ in border_ends}
        city.district_sections = {w:v for w,v in city.district_sections.items() if w in ways}
    survey = DistrictPavement(city)
    survey.apply_file(str(pbf), locations=True, idx='flex_mem')

    stats, new_ways, changed_cells = Counter(), set(), set()
    aliases = defaultdict(set)
    represented = set()
    for key, expected in city.roads.items():
        path = folder/f'{key[0]}_{key[1]}.json'
        data = load(path) if key in published else {tag: [] for tag in 'brwgat'}
        by_way = defaultdict(list)
        known_shapes = {}
        for row in data['r']:
            if row[4] == 0:
                by_way[row[5]].append(row[2])
                known_shapes[geometry_key(row)] = row[5]
                represented.add(row[5])
        for row in expected:
            if seams_only and (LineString(row[2]).length > .45 or not any(
                border_ends.get((row[5],row[3],*pt),set()) - {key} for pt in (row[2][0],row[2][-1])
            )):
                continue
            canonical = known_shapes.get(geometry_key(row))
            if canonical is not None:
                aliases[row[5]].add(canonical)
                continue
            for part in missing_intervals(row[2], by_way[row[5]]):
                addition = [*row[:2], part, *row[3:]]
                shape = geometry_key(addition)
                if shape in known_shapes:
                    continue
                known_shapes[shape] = row[5]
                represented.add(row[5])
                data['r'].append(addition)
                by_way[row[5]].append(part)
                new_ways.add(row[5])
                stats['fragments'] += 1
                stats['metres'] += LineString(part).length
                changed_cells.add(key)
        if key in changed_cells and apply:
            write(path, data)
    # A completely coincident OSM way shares one physical ribbon with its
    # canonical ID. Record it only when every tile agrees on the same owner.
    aliases = {str(way): next(iter(owners)) for way, owners in sorted(aliases.items())
               if way not in represented and len(owners) == 1}
    if apply and (changed_cells or not seams_only and index.get('sourceWayAliases', {}) != aliases):
        if not seams_only:
            index['sourceWayAliases'] = aliases
        index['tiles'] = sorted(published | changed_cells)
        index['emptyDistrictRuns'] = empty_runs(empty - changed_cells)
        index['counts']['r'] += stats['fragments']
        write(folder/'index.json', index)
    print(f"{stats['fragments']} missing fragments, {len(new_ways)} ways, "
          f"{stats['metres']/1000:.3f} km in {len(changed_cells)} cells")
    return changed_cells


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--pbf', type=Path, required=True)
    parser.add_argument('--tiles', type=Path, default=ROOT/'dist/assets/city-world/tiles')
    parser.add_argument('--apply', action='store_true')
    parser.add_argument('--seams-only', action='store_true', help='Repair quantized road ends which meet an existing adjacent tile')
    args = parser.parse_args()
    supplement(args.tiles, args.pbf, args.apply, args.seams_only)
