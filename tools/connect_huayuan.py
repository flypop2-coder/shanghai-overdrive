"""Recover both carriageways of Huayuan Shiqiao and the Ring around IFC.

The Bund route owns part of the asphalt of w40784707, but the original
network excluded even the part east of the finish line. The two carriageways
use separate OSM nodes. Preserve all existing edge IDs and junction stations.
Run with a Shanghai PBF, then regenerate the local network audit.
"""
from pathlib import Path
from itertools import pairwise
import argparse
import hashlib
import json
import math

import osmium

ROOT = Path(__file__).resolve().parents[1]
FILE = ROOT/'dist/assets/local-streets/network.json'
# The first five edges were registered separately. Retain their order
# when updating a network already used by a saved game.
WAYS = {40784707: (90, 2), 289722806: (94, 3), 1192341090: (70, 2), 1211164733: (96, 3),
        40784697: (125, 4), 168949174: (70, 2), 1192417721: (99, 3), 1211164734: (98, 3),
        1211164735: (96, 3), 1192341094: (98, 3), 1192341083: (99, 3), 1126658978: (99, 3),
        1192341095: (115, 3), 1211164736: (114, 3), 1192341089: (112, 3),
        1126658977: (124, 2), 803292726: (83, 2)}
JUNCTION = 495771117
LINK = 1192341082
FUCHENG = 1211164737
FINISH = 8920858655


def recover(source, data):
    nodes = {p[2]: i for i, p in enumerate(data['nodes'])}
    ways = {p[0]: i for i, p in enumerate(data['ways'])}
    roads, coords, rules = {}, {}, []
    mx = 111195 * math.cos(math.radians(31.226))

    class Read(osmium.SimpleHandler):
        def way(self, w):
            if w.id not in WAYS and w.id not in (FUCHENG, LINK, 40779134, 1211164730):
                return
            if w.id in WAYS:
                assert (w.tags.get('oneway') == 'yes') == (w.id != 1126658977)
                assert w.tags.get('highway') in ('secondary', 'tertiary', 'residential')
                assert 'access' not in w.tags and 'motor_vehicle' not in w.tags and 'construction' not in w.tags
            roads[w.id] = (w.tags['name'], [n.ref for n in w.nodes])
            for n in w.nodes:
                coords[n.ref] = [round((n.lon-121.496)*mx*10), round((31.226-n.lat)*1111950), n.ref]

        def relation(self, r):
            if r.tags.get('type') != 'restriction':
                return
            chain = [(m.role, m.ref) for m in r.members]
            if any(ref in WAYS for _, ref in chain):
                rules.append((r.id, r.tags.get('restriction'), chain))

    Read().apply_file(str(source), locations=True)
    assert JUNCTION in roads[LINK][1] and JUNCTION in roads[40784707][1]
    for ref in WAYS:
        name, ns = roads[ref]
        if ref == 803292726:
            ns = ns[:ns.index(FINISH)+1]  # first part only, local-2124 owns the rest
        width, lanes = WAYS[ref]
        flags = 3 if ref == 1126658977 else 1 if ref == 40784697 else 5
        info = [ref, data['names'].index(name), flags, lanes, lanes if flags == 3 else 0]
        if ref not in ways:
            ways[ref] = len(data['ways'])
            data['ways'].append(info)
        assert info == data['ways'][ways[ref]]
        for n in (ns[0], ns[-1], JUNCTION):
            if n not in nodes:
                nodes[n] = len(data['nodes'])
                data['nodes'].append(coords[n])
            assert coords[n] == data['nodes'][nodes[n]]

        # Preserve shared junctions as open end nodes on both sides of the
        # intersection. The southbound lane keeps its original edge number.
        cuts = [0, ns.index(JUNCTION), len(ns)-1] if ref == 40784707 else [0, len(ns)-1]
        for lo, hi in pairwise(cuts):
            a, b = nodes[ns[lo]], nodes[ns[hi]]
            xy = [coords[n][:2] for n in ns[lo:hi]]
            edge = [a, b, ways[ref], width, *[v-u for p, q in pairwise(xy) for u, v in zip(p, q)]]
            old = [e for e in data['edges'] if e[:3] == edge[:3]]
            if old:
                assert old == [edge]
            else:
                data['edges'].append(edge)
            if ref == 803292726:
                # The surveyed carriageway tapers at the end of the curve.
                data['clearances'][str(data['edges'].index(edge))] = [
                    [0,-39,44],[40,-39,44],[52,-35,47],[57,-29,53],
                    [63,-35,47],[70,-39,44],[126,-41,46]]
            if ref == 40784707 and lo:
                # This part of the OSM way uses the rendered counterflow
                # section of the Bund course. Follow its measured 6.7–7.1 m
                # opening through the bend instead of crossing the divider.
                data['clearances'][str(data['edges'].index(edge))] = [
                    [0, -45, 45], [83, -45, 45], [100, -35, 35],
                    [144, -35, 35], [158, -33, 35], [164, -33, 34],
                    [172, -30, 35], [180, -33, 36], [188, -37, 33],
                    [196, -35, 35], [205, -31, 38], [211, -32, 42], [220, -45, 45]]

    axis = roads[LINK][1]
    lo, joint, hi = axis[:3]
    assert joint == JUNCTION
    west = nodes[joint]
    ix, = [i for i, e in enumerate(data['edges']) if e[:3] == [nodes[lo], nodes[hi], ways[LINK]]]
    delta = [v-u for u, v in zip(coords[lo][:2], coords[joint][:2])]
    assert data['edges'][ix][4:6] == delta
    gates = data['interiorJunctions'].setdefault(str(ix), [])
    position = [west, round(math.hypot(*delta)/10, 3)]
    if position not in gates:
        assert not gates
        gates.append(position)

    # The simplified Fucheng centreline skipped n602360669, the start of
    # the eastbound street. Restore this vertex on the existing edge.
    ix, = [i for i, e in enumerate(data['edges'])
           if e[:3] == [nodes[84488206], nodes[84488167], ways[FUCHENG]]]
    joint = roads[40784697][1][0]
    axis = roads[FUCHENG][1]
    previous, current, following = axis[axis.index(joint)-1:axis.index(joint)+2]
    assert current == joint and previous == 84488206
    p, q, r = [coords[n][:2] for n in (previous,current,following)]
    delta = [v-u for a,b in ((p,q),(q,r)) for u,v in zip(a,b)]
    edge = data['edges'][ix]
    if edge[4:6] == [v-u for u,v in zip(p,r)]:
        edge[4:6] = delta
    assert edge[4:8] == delta
    position = [nodes[joint], round(math.hypot(*delta[:2])/10,3)]
    gates = data['interiorJunctions'].setdefault(str(ix), [])
    if position not in gates:
        assert not gates
        gates.append(position)

    # The race line rounds both corners. Its tangent is not the node.
    # The projected stations include signed lateral distances in decimetres.
    for node,s,d in ((602360670,121091,-52),(84488166,118859,-36)):
        gate = [nodes[node],data['main'].index('bund-lujiazui'),s,45,d]
        if gate not in data['lanePorts']:
            data['lanePorts'].append(gate)
    # After the Yincheng junction the reverse movement has its own graph,
    # including its own junctions. The original race axis turns at a tangent
    # to both crossings, so carry the real incoming way at each transfer.
    data.setdefault('directedTails', {})['bund-lujiazui'] = {
        'start': 117773, 'approaches': [[nodes[602360670],1192341089,803292726],
                                      [nodes[84488166],1211164736,1192341089]]}

    # Keep all four corner restrictions and the two opposing movements
    # through Shibu St as ordered way chains, plus the two node reversals.
    for rid, rule, chain in rules:
        first, = [ref for role, ref in chain if role == 'from']
        last, = [ref for role, ref in chain if role == 'to']
        via = [ref for role, ref in chain if role == 'via']
        if first not in ways or last not in ways:
            continue
        if len(via) == 1 and via[0] in nodes:
            assert rule in ('no_left_turn', 'no_u_turn')
            turn = [nodes[via[0]], ways[first], ways[last], 3 if rule=='no_u_turn' else 1]
            if turn not in data['turns']:
                data['turns'].append(turn)
        elif all(v in ways for v in via):
            assert rule == 'no_u_turn'
            ids = [first, *via, last]
            vertices = []
            for a,b in pairwise(ids):
                common, = set(roads[a][1]).intersection(roads[b][1])
                assert common in nodes
                vertices.append(common)
            turn = [rid, False, ids, vertices]
            if turn not in data['viaTurns']:
                data['viaTurns'].append(turn)
    assert [nodes[495635912], ways[1211164733], ways[40779134], 1] in data['turns']
    data['source']['huayuanShiqiao'] = dict(sha256=hashlib.sha256(source.read_bytes()).hexdigest(),
        url='https://www.openstreetmap.org/copyright', license='ODbL 1.0', ways=sorted(WAYS),
        intersection=JUNCTION)
    return data


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('pbf', type=Path)
    cli.add_argument('--out', type=Path, default=FILE)
    args = cli.parse_args()
    data = recover(args.pbf, json.loads(FILE.read_text()))
    print('nodes', len(data['nodes']), 'edges', len(data['edges']))
    args.out.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':'))+'\n')
