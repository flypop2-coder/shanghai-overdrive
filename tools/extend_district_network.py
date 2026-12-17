"""Append newly validated public district streets without changing previously saved edge IDs.

Run build_local_street_network.py to a fresh temporary --out after building district tiles.
Pass that file, the matching source PBF, and the existing production network to this utility.
Use identical OSM node pairs to exclude overlaps and establish real at-grade connections.
"""

import argparse
import hashlib
import json
import subprocess
from collections import defaultdict
from itertools import pairwise
from pathlib import Path

import osmium
from shapely.geometry import LineString, Point
from shapely.ops import substring
from build_district_road_sections import district_polygons, read, write
from build_local_street_network import ROOT, suzhou_bridge_surfaces
from build_wukang_pavements import AREA as WUKANG
from local_carriageway_clearance import edge_points


def gate_connected(data):
    # Main road registration can replace a candidate bridge gateway after the
    # initial search. Recheck signed reachability against the FINAL gates.
    forward, reverse = defaultdict(list), defaultdict(list)
    for a, b, way, *_ in data["edges"]:
        direction = data["ways"][way][2]
        for u, v, bit in ((a, b, 1), (b, a, 2)):
            if direction & bit:
                forward[u].append(v)
                reverse[v].append(u)
    gates = {r[0] for key in ("ports", "lanePorts") for r in data.get(key, [])}

    def flood(arcs):
        stack = list(gates)
        seen = set(gates)
        while stack:
            for other in arcs[stack.pop()]:
                if other not in seen:
                    seen.add(other)
                    stack.append(other)
        return seen

    return flood(forward) & flood(reverse)


def extend(data, validated, region, pbf, *, append_in=None, only_ways=None):
    ways = {r[0] for r in data["ways"] + validated["ways"]}

    class Refs(osmium.SimpleHandler):
        def way(self, way):
            if way.id in ways:
                paths[way.id] = [n.ref for n in way.nodes]
                for n in way.nodes:
                    coords[n.ref] = project(n.lon, n.lat)

    from build_city_network import project

    paths, coords = {}, {}
    Refs().apply_file(str(pbf), locations=True)
    node_index = {n[2]: i for i, n in enumerate(data["nodes"])}
    way_index = {row[0]: i for i, row in enumerate(data["ways"])}
    name_index = {name: i for i, name in enumerate(data["names"])}

    def ref_span(graph, edge):
        a, b, w = edge[:3]
        oid = graph["ways"][w][0]
        ns = paths[oid]
        start = ns.index(graph["nodes"][a][2])
        end = ns.index(graph["nodes"][b][2], start + 1)
        return oid, ns[start : end + 1]

    prior, used, intersect = {}, set(), defaultdict(list)
    for i, edge in enumerate(data["edges"]):
        sections=data.get('sourceSpans',{}).get(str(i))
        if sections:
            # A stable address can keep its original stations when OSM cuts
            # a bridge out of its middle. Its physical arcs already exist.
            line=LineString(edge_points(data,edge))
            for a,b,w in sections:
                oid=data['ways'][w][0]
                try:
                    _,ns=ref_span(data,[a,b,w])
                except (KeyError,ValueError):
                    if only_ways is None or oid in only_ways: raise
                    continue
                used.update((oid,n,m) for n,m in pairwise(ns))
                for ref in ns[1:-1]: intersect[ref].append((i,line))
            continue
        oid=data["ways"][edge[2]][0]
        try:
            oid, ns = ref_span(data, edge)
        except (KeyError,ValueError):
            # A scoped merge can follow an independently surveyed, newer OSM
            # addition. It retains that road verbatim and never infers joins
            # onto its unverified interior nodes from the older bridge extract.
            if only_ways is None or oid in only_ways:
                raise
            continue
        line = LineString(edge_points(data, edge))
        prior[oid, ns[0], ns[-1]] = i
        used.update((oid, a, b) for a, b in pairwise(ns))
        for node in ns[1:-1]:
            intersect[node].append((i, line))
    junctions = data.setdefault("interiorJunctions", {})

    def register(ref):
        if ref not in node_index:
            node_index[ref] = len(data["nodes"])
            x, z = coords[ref]
            data["nodes"].append([round(x * 10), round(z * 10), ref])
        index = node_index[ref]
        for old, line in intersect.get(ref, ()):
            station = round(line.project(Point(coords[ref])), 3)
            if 0.05 < station < line.length - 0.05:
                rows = junctions.setdefault(str(old), [])
                if all(n != index for n, s in rows):
                    rows.append([index, station])
                    rows.sort(key=lambda p: p[1])
        return index

    def way_id(index):
        oid, name, *attrs = validated["ways"][index]
        label = validated["names"][name]
        if label not in name_index:
            name_index[label] = len(data["names"])
            data["names"].append(label)
        if oid not in way_index:
            way_index[oid] = len(data["ways"])
            data["ways"].append([oid, name_index[label], *attrs])
        return way_index[oid]

    initial = len(data["edges"])
    updated = 0
    widths = data.setdefault("clearances", {})
    usable = gate_connected(validated)
    bridge_surfaces=suzhou_bridge_surfaces(ROOT/'dist/assets')
    scoped_nodes=set()
    for i, edge in enumerate(validated["edges"]):
        if only_ways is not None and validated["ways"][edge[2]][0] not in only_ways:
            continue
        if edge[0] not in usable or edge[1] not in usable:
            continue
        line = LineString(edge_points(validated, edge))
        if append_in is not None and not append_in.intersects(line):
            continue
        oid, ns = ref_span(validated, edge)
        if only_ways is not None:
            scoped_nodes.update(ns)
        if oid in bridge_surfaces and bridge_surfaces[oid].covers(line):
            continue
        profile = validated.get("clearances", {}).get(str(i))
        key = (oid, ns[0], ns[-1])
        if key in prior:
            # Preserve later parcel-level registrations around Wukang Mansion.
            old = prior[key]
            if (
                append_in is not None
                or not region.intersects(line)
                or WUKANG.intersects(line)
                or str(old) in data.get("registeredWidths", {})
            ):
                continue
            target = data["edges"][old]
            if target[3] != edge[3]:
                updated += 1
            target[3] = edge[3]
            if profile:
                widths[str(old)] = profile
            else:
                widths.pop(str(old), None)
            data["ways"][target[2]][3:] = validated["ways"][edge[2]][3:]
            continue
        ranges = []
        start = None
        for k, (a, b) in enumerate(pairwise(ns)):
            if (oid, a, b) not in used and start is None:
                start = k
            if start is not None and (
                (oid, a, b) in used or b in node_index or k + 2 == len(ns)
            ):
                end = k if (oid, a, b) in used else k + 1
                if end > start:
                    ranges.append((start, end))
                start = None
        for a, b in ranges:
            lo = 0 if a == 0 else line.project(Point(coords[ns[a]]))
            hi = line.length if b == len(ns) - 1 else line.project(Point(coords[ns[b]]))
            if hi - lo < 0.17:
                continue
            arc = substring(line, lo, hi)
            pts = [(round(x * 10), round(z * 10)) for x, z in arc.coords]
            ia, ib = register(ns[a]), register(ns[b])
            pts[0] = data["nodes"][ia][:2]
            pts[-1] = data["nodes"][ib][:2]
            if ia == ib:
                continue
            delta = [
                v for p, q in pairwise(pts[:-1]) for v in (q[0] - p[0], q[1] - p[1])
            ]
            new = len(data["edges"])
            data["edges"].append([ia, ib, way_id(edge[2]), edge[3], *delta])
            if profile:
                import numpy as np

                sta, left, right = zip(*profile)
                cuts = [lo] + [s for s in sta if lo + 0.01 < s < hi - 0.01] + [hi]
                widths[str(new)] = [
                    [
                        round(s - lo, 3),
                        round(float(np.interp(s, sta, left))),
                        round(float(np.interp(s, sta, right))),
                    ]
                    for s in cuts
                ]
            used.update((oid, n, m) for n, m in pairwise(ns[a : b + 1]))

    def remap_node(i):
        return node_index.get(validated["nodes"][i][2])

    turns = {tuple(t) for t in data["turns"]}
    for n, frm, to, typ in validated["turns"]:
        if only_ways is not None and validated["nodes"][n][2] not in scoped_nodes:
            continue
        ix = remap_node(n)
        source = way_index.get(validated["ways"][frm][0])
        dest = way_index.get(validated["ways"][to][0]) if to >= 0 else -1
        if ix is not None and source is not None and dest is not None:
            turns.add((ix, source, dest, typ))
    data["turns"] = sorted(turns)
    for field in ("ports", "lanePorts"):
        seen = set(tuple(p) for p in data.get(field, []))
        for n, m, *rest in validated.get(field, []):
            if only_ways is not None and validated["nodes"][n][2] not in scoped_nodes:
                continue
            ix = remap_node(n)
            if ix is not None:
                row = (ix, data["main"].index(validated["main"][m]), *rest)
                if row not in seen:
                    data.setdefault(field, []).append(row)
                    seen.add(row)
    # Via-way restrictions use OSM relation, way and node IDs. Keep the original
    # signed turns if their streets only occur in the previously registered graph.
    via = {rule[0]: rule for rule in data.get("viaTurns", [])}
    via.update({rule[0]:rule for rule in validated.get("viaTurns",[])
                if only_ways is None or not only_ways.isdisjoint(rule[2])})
    data["viaTurns"] = [via[key] for key in sorted(via)]
    # A physical gate at each end does not imply a legal arrival or departure.
    # Use the game's full turn-state graph, including multi-way restrictions,
    # before publishing any new edge as an address. Keep its scenery in the tiles.
    rejected = 0
    while True:
        inaccessible = set(json.loads(subprocess.check_output(
            ["node", str(ROOT / "tools/audit_local_street_network.mjs"), "--unreachable", str(ROOT / "dist/assets")],
            input=json.dumps(data).encode(),
        )))
        if any(index < initial for index in inaccessible):
            raise ValueError("An existing street lost all legal access")
        if not inaccessible:
            break
        rejected += len(inaccessible)
        keep = [index for index in range(len(data["edges"])) if index not in inaccessible]
        indices = {old: new for new, old in enumerate(keep)}
        data["edges"] = [data["edges"][old] for old in keep]
        for field in ("clearances", "registeredWidths", "interiorJunctions"):
            data[field] = {str(indices[int(old)]): row for old, row in data.get(field, {}).items()
                           if int(old) in indices}
    return dict(added=len(data["edges"]) - initial, adjustedWidths=updated,
                failedFinalAccessChecks=rejected)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--pbf", required=True, type=Path)
    parser.add_argument("--validated", required=True, type=Path)
    parser.add_argument(
        "--network", type=Path, default=ROOT / "dist/assets/local-streets/network.json"
    )
    areas = parser.add_mutually_exclusive_group()
    areas.add_argument("--append-only", action="store_true", help="Add newly reachable district streets while preserving existing widths and saved road IDs")
    areas.add_argument("--lianhua-campus", action="store_true", help="Append validated streets connecting the Lianhua campus to the existing network")
    areas.add_argument("--fengxian-campus", action="store_true", help="Append only newly validated campus approach edges, retaining published widths")
    args = parser.parse_args()
    from fengxian_school_approach import school_approach
    from lianhua_campus_access import lianhua_approach
    original = read(args.network)
    from shapely import union_all
    districts=union_all(list(district_polygons().values()))
    print(
        extend(
            original,
            read(args.validated),
            districts,
            args.pbf,
            append_in=school_approach() if args.fengxian_campus else lianhua_approach() if args.lianhua_campus else districts if args.append_only else None,
        )
    )
    if args.append_only:
        deck_source=read(ROOT/"tools/surveys/district-bridge-decks.json")["source"]
        checksum=hashlib.sha256(args.pbf.read_bytes()).hexdigest()
        original["source"]["districtBridgeConnections"]={
            "sha256":checksum, "license":"ODbL 1.0",
        }
        if checksum==deck_source["sha256"]:
            original["source"]["districtBridgeConnections"].update(
                timestamp=deck_source["timestamp"], extract=deck_source["extract"])
    write(args.network, original)
