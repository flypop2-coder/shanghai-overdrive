"""Apply the riverside survey to an existing world without renumbering streets.

Run after connect_huayuan.py, using the same Shanghai PBF. Only the original
ten ways are included. The global district builder also reads these records.
Re-run audit_local_street_network.mjs after changing the packed widths.
"""
import argparse
import json
import math
from pathlib import Path

import osmium
from shapely.geometry import LineString

from build_district_road_sections import turn_approaches
from survey_width_ranges import compile_ranges, width_at

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / 'dist/assets'
SURVEY = ROOT / 'tools/surveys'
WAYS = (10639405, 1211164737, 10211620, 1126658977, 1126658976,
        1298335698, 1192341096, 961322851, 1192341097, 961322853)


def read(file):
    return json.loads(file.read_bytes())


def write(file, value):
    file.write_text(json.dumps(value, ensure_ascii=False, separators=(',', ':')) + '\n')


def apply(pbf):
    profiles = SURVEY / 'district-road-sections.json'
    network = ASSETS / 'local-streets/network.json'
    joins = SURVEY / 'ground-road-joins.json'
    sections, graph, ports = map(read, (profiles, network, joins))
    records = read(SURVEY / 'district-road-observations.json')['ways']
    observed = {str(w): records[str(w)] for w in WAYS}
    readings, source = {}, {}
    mx = 111195 * math.cos(math.radians(31.226))

    class Axes(osmium.SimpleHandler):
        def way(self, w):
            if w.id not in WAYS:
                return
            assert (w.tags.get('oneway') == 'yes') == (records[str(w.id)]['lanes'][1] == 0)
            points = [((n.lon - 121.496) * mx, (31.226 - n.lat) * 111195) for n in w.nodes]
            source[w.id] = (dict(w.tags), [n.ref for n in w.nodes], LineString(points))

    Axes().apply_file(str(pbf), locations=True)
    assert len(source) == len(WAYS)
    for key, obs in observed.items():
        old = sections['profiles'][sections['ways'][key]]
        measured = sections['basis'].index('observed')
        row = [round(obs['width']*10), *obs['lanes'], *[round(n*10) for n in obs['margins']],
               0, 2, measured, measured]
        readings[int(key)] = row
        if row not in sections['profiles']:
            sections['profiles'].append(row)
        sections['ways'][key] = sections['profiles'].index(row)
        for region in ('398348', '12867312'):
            for i, basis in enumerate(('widthBasis', 'lanesBasis'), 7):
                counts = sections['districts'][region][basis]
                counts[sections['basis'][old[i]]] -= 1
                counts['observed'] += 1
    sections['widthRanges'].update(compile_ranges(source, observed, readings))
    sections['turnApproaches'].update(turn_approaches(source, observed))

    seen, chains = set(), {}
    for edge in graph['edges']:
        info = graph['ways'][edge[2]]
        ref = info[0]
        if ref in readings:
            info[3:5] = readings[ref][1:3]
            edge[3] = readings[ref][0]
            seen.add(ref)
            if ref in (10639405, 1211164737):
                chain = chains.setdefault(ref, [])
                a, b = [graph['nodes'][i][:2] for i in edge[:2]]
                if not chain:
                    chain.append(a)
                assert chain[-1] == a
                for index in range(4, len(edge), 2):
                    chain.append([chain[-1][j] + edge[index+j] for j in (0, 1)])
                chain.append(b)
    assert seen == set(WAYS)
    # The tile simplifier dropped the bend just north of Huayuan Shiqiao.
    # Keep the actual navigation knots in the street, its paint and the tiles.
    markings = SURVEY / 'district-junction-index.json'
    index = read(markings)
    for ref, coords in chains.items():
        index['roads'][str(ref)][0] = coords[0] + [
            v-u for a, b in zip(coords, coords[1:]) for u, v in zip(a, b)]

    # Both owners of these joins have identical widths and share a miter.
    for left, right, vertex in ((1126658976, 1298335698, '3081,-7136'),
                                (1192341096, 961322853, '3332,-6864'),
                                (1192341097, 961322851, '3484,-7191')):
        assert readings[left][0] == readings[right][0]
        for way in (left, right):
            ports[str(way)][vertex][2] = readings[way][0]
    tiles = {}
    seen.clear()
    for key in ('-1_-1', '-1_-2', '0_-1', '0_-2'):
        path = ASSETS / 'city-world/tiles' / (key + '.json')
        tile = read(path)
        for r in tile['r']:
            if not r[3] and not r[4] and r[5] in readings:
                r[1] = readings[r[5]][0] / 10
                seen.add(r[5])
                if r[5] in chains and key == '-1_-2':
                    p = [[x/10,z/10] for x,z in chains[r[5]] if z < -10240]
                    if r[5] == 1211164737:
                        p.append([-5.5,-1024])
                    assert (r[2][0],r[2][-1]) == (p[0],p[-1])
                    r[2] = p
                spec = sections['widthRanges'].get(str(r[5]))
                if spec:
                    axis, knots = spec
                    start, end = sorted([r[2][0][axis]*10, r[2][-1][axis]*10])
                    r[1] = round(max(width_at(spec, r[2][0]), width_at(spec, r[2][-1]),
                                     *[v/10 for x,v in knots if start<x<end]), 1)
        tiles[path] = tile
    assert seen == set(WAYS)
    for path, data in ((profiles, sections), (network, graph), (joins, ports),
                       (markings, index), *tiles.items()):
        write(path, data)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('pbf', type=Path)
    apply(parser.parse_args().pbf)
