"""Join both carriageways of Century Avenue at the Jin Mao fork, Ring
Road and Pudong South. Old edge and node addresses stay unchanged.

Run from shanghai-overdrive with the same OSM extract as the street survey:
    python tools/connect_century_avenue.py path/to/shanghai.osm.pbf
"""
import argparse
import hashlib
import json
import math
from itertools import pairwise
from pathlib import Path
import osmium

ROOT = Path(__file__).resolve().parents[1]
FILE = ROOT / 'dist/assets/local-streets/network.json'
SECTIONS = ROOT / 'tools/surveys/district-road-sections.json'
# Order is also the stable append order. No link across the island to the
# parallel two-lane street or to the elevated walk over the right-hand side.
FAN = {761409911: (1765485334, 476912576),
       1192417730: (476912576, 63298507),
       1232879431: (476912576, 11438167319)}
EXISTING = (964451985, 964451993, 40784645)
# The Bund course carries the opposite (westbound) carriageway. The
# eastbound one continues on the far side of the split routing node at
# 8836021696. The northbound slip must leave BEFORE that node. OSM
# 16529759 allows only a straight crossing for 666886089 at the junction.
EAST = {
    1217052981: (8836021696, 476913933),
    1123874586: (476913933, 87739322),
    10689621: (87739322, 115547773),
    167052883: (476913931, 8836021698, 476913933),
    166602809: (8836021698, 85654851),
    1232943988: (87739322, 85654851),
    1262056991: (85654851, 495771172),
    1262056992: (85654851, 115547719),
    1262056994: (115547719, 8836021665),
    1217052983: (10235757611, 476914699),
    967985514: (476914699, 87739322),
}
# The race course runs north and curves west, leaving the westbound
# approach past Rushan Road, the north exit and the turning movements out
# of the *street* graph. Use the actual one-way nodes for those turns.
WEST = {
    1192417724: (602360427, 476914724),
    666886090: (476914724, 476914699),
    10632127: (476914724, 8836021688),
    1119184728: (476914724, 10235757611),
    1217052986: (115547773, 476914724),
    1262056993: (115547719, 115547773),
    1217052982: (476914699, 1784595703),
    167052885: (1784595703, 10235748330),
    1196008694: (10235748330, 8836021694),
    1123874582: (8836021694, 476913948),
    1123874581: (476913948, 476913949),
    666886091: (495771173, 115547719),
}
ALL = FAN | EAST | WEST
RANK = {'primary': 2, 'secondary': 1, 'tertiary_link': 1, 'secondary_link': 1, 'unclassified': 0}


def connect(source, data):
    coords, roads, restrictions = {}, {}, []
    mx = 1111950 * math.cos(math.radians(31.226))

    class Survey(osmium.SimpleHandler):
        def way(self, w):
            if w.id not in ALL and w.id not in EXISTING:
                return
            assert w.tags.get('oneway') == 'yes'
            assert w.tags.get('highway') in RANK
            assert not any(w.tags.get(s) in ('private', 'no') for s in ('access', 'motor_vehicle', 'motorcar'))
            assert not w.tags.get('tunnel') and not w.tags.get('bridge')
            roads[w.id] = (dict(w.tags), [n.ref for n in w.nodes])
            for n in w.nodes:
                coords[n.ref] = [round((n.lon - 121.496) * mx), round((31.226 - n.lat) * 1111950), n.ref]

        def relation(self, r):
            if r.tags.get('type') != 'restriction':
                return
            chain = [(m.role, m.ref) for m in r.members if m.type == 'w']
            if any(ref in ALL for _, ref in chain):
                via = [m.ref for m in r.members if m.type == 'n' and m.role == 'via']
                restrictions.append((r.id, r.tags.get('restriction'), via, chain))

    Survey().apply_file(str(source), locations=True)
    assert set(roads) == set(EXISTING).union(ALL)
    # 16390719 starts at the tunnel exit 964451986. Never transfer that
    # restriction to the different surface slip 964451985. A future update
    # that supplies the tunnel approach must evaluate that via-way as well.
    survey = json.loads(SECTIONS.read_text())
    nodes = {p[2]: i for i, p in enumerate(data['nodes'])}
    ways = {row[0]: i for i, row in enumerate(data['ways'])}
    for ref in EXISTING:
        assert ref in ways
        assert any(e[2] == ways[ref] for e in data['edges'])
    for ref, breaks in ALL.items():
        tags, route = roads[ref]
        assert (route[0], route[-1]) == (breaks[0], breaks[-1])
        section = survey['profiles'][survey['ways'][str(ref)]]
        width, lanes, opposing = section[:3]
        if ref == 1123874581:
            # Short single-lane throat before the split to 10211715 and
            # 10639397. The profile includes the adjacent race carriageway.
            width, lanes = 40, 1
        assert not opposing and int(tags.get('lanes', lanes)) == lanes
        for index in breaks:
            if index not in nodes:
                nodes[index] = len(data['nodes'])
                data['nodes'].append(coords[index])
            assert data['nodes'][nodes[index]] == coords[index]
        info = [ref, data['names'].index(tags['name']), 1 | RANK[tags['highway']] << 2, lanes, 0]
        if ref not in ways:
            ways[ref] = len(data['ways'])
            data['ways'].append(info)
        assert data['ways'][ways[ref]] == info
        edges = []
        for first, last in pairwise(breaks):
            points = [coords[n] for n in route[route.index(first):route.index(last)+1]]
            assert len(points) >= 2
            edge = [nodes[first], nodes[last], ways[ref], width]
            for p, q in pairwise(points[:-1]):
                edge.extend((q[0] - p[0], q[1] - p[1]))
            edges.append(edge)
        existing = [e for e in data['edges'] if e[2] == ways[ref]]
        if existing:
            assert existing == edges
        else:
            data['edges'].extend(edges)
    ends = {ref: (p[0], p[-1]) for ref, p in ALL.items()}
    ends[1262056996] = (8836021688, 10235757611)
    a, b = ends[1262056996]
    assert any(e[:3] == [nodes[a], nodes[b], ways[1262056996]] for e in data['edges'])
    turns = []
    for rid, kind, via, chain in restrictions:
        if any(ref not in ways for _, ref in chain):
            continue
        refs = dict(chain)
        if via:
            assert kind == 'no_left_turn' and len(via) == 1 and len(chain) == 2, rid
            turn = [nodes[via[0]], ways[refs['from']], ways[refs['to']], 1]
            if turn not in data['turns']:
                data['turns'].append(turn)
        else:
            # Each restriction is conditional on the arrival and the
            # ordered sequence of exits, including overlapping U-turns.
            assert kind in ('no_u_turn', 'only_left_turn'), rid
            route = [refs['from'], *(w for role, w in chain if role == 'via'), refs['to']]
            assert len(route) >= 3 and all(w in ends for w in route), rid
            joins = []
            for a, b in pairwise(route):
                assert ends[a][1] == ends[b][0], rid
                joins.append(ends[b][0])
            row = [rid, kind.startswith('only_'), route, joins]
            existing = [r for r in data['viaTurns'] if r[0] == rid]
            if not existing:
                data['viaTurns'].append(row)
            else:
                assert existing == [row]
        turns.append(rid)
    assert sorted(turns) == [16529758, *range(16529761, 16529768), *range(17340673, 17340678), 17340679, 17340694]
    # A local driver must not be able to bypass a signed turn by changing
    # from the OSM name to the race-course name of the same lane.
    gates = data['directedTails']['bund-lujiazui']['approaches']
    for node, enter, leave in [(115547773, 1262056993, 1217052986),
                               (495771173, 1232943989, 666886091),
                               (476913949, 1123874581, 10639397)]:
        gate = [nodes[node], enter, leave]
        if gate not in gates:
            gates.append(gate)
    # Match the median edge of the smoothed race pavement. The two
    # centrelines agree to within 0.4 m but do not have identical tapers.
    north = next(i for i, e in enumerate(data['edges']) if e[2] == ways[666886091])
    data['clearances'][str(north)] = [
        [0, -58, 58], [9, -58, 58], [20, -54, 58], [30, -52, 58],
        [49, -51, 58], [55, -51, 58], [65, -55, 58], [72, -58, 58], [75.53, -58, 58],
    ]
    data['source']['centuryAvenue'] = dict(
        license='ODbL 1.0', url='https://www.openstreetmap.org/copyright',
        sha256=hashlib.sha256(source.read_bytes()).hexdigest(),
        ways=list(FAN), fork=476912576, entry=964451985, east=list(EAST), west=list(WEST), restrictions=sorted(turns),
    )
    return data


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('pbf', type=Path)
    cli.add_argument('--out', type=Path, default=FILE)
    args = cli.parse_args()
    data = connect(args.pbf, json.loads(FILE.read_text()))
    output = json.dumps(data, ensure_ascii=False, separators=(',', ':')) + '\n'
    args.out.write_text(output)
    print('nodes', len(data['nodes']), 'edges', len(data['edges']))
