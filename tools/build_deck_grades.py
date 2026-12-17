"""Rebuild the shared expressway longitudinal profiles from the Shanghai OSM PBF.

python tools/build_deck_grades.py shanghai-20261129.osm.pbf
Uses pyosmium, Shapely and NumPy. Heights are game-datum estimates. OSM layer
specifies vertical order, not metres. Only actual shared node IDs join decks.
"""
import argparse
from bisect import bisect_left, bisect_right
from collections import defaultdict
import heapq
import json
import math
import subprocess
from pathlib import Path
from statistics import median

import numpy as np
import osmium
from shapely.geometry import LineString, Point

from build_city_network import project
from fengxian_school_approach import GRADED_BRIDGES

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / 'dist/assets'
SURVEYS = ROOT / 'tools/surveys'
GRADE = .07


def read(path):
    return json.loads(path.read_text())


def limit_grade(graph, anchors):
    """Upper and lower Lipschitz envelopes on distances along connected pavement."""
    def envelope(sign):
        values = [math.inf] * len(graph)
        queue = []
        for node, y in anchors.items():
            values[node] = sign*y
            queue.append((sign*y, node))
        heapq.heapify(queue)
        while queue:
            y, node = heapq.heappop(queue)
            if y > values[node]:
                continue
            for other, length in graph[node]:
                cost = y + length*GRADE
                if cost < values[other]:
                    values[other] = cost
                    heapq.heappush(queue, (cost, other))
        return values
    return [-v for v in envelope(-1)], envelope(1)


def simplify(stations, levels):
    # Compress in the vertical direction, preserving every endpoint.
    keep = {0, len(stations)-1}
    stack = [(0, len(stations)-1)]
    while stack:
        a, b = stack.pop()
        if b <= a+1:
            continue
        grade = (levels[b]-levels[a])/(stations[b]-stations[a])
        error, k = max((abs(levels[i]-levels[a]-grade*(stations[i]-stations[a])), i)
                       for i in range(a+1, b))
        if error > .022:
            keep.add(k)
            stack.extend([(a, k), (k, b)])
    return sorted(keep)


class Source(osmium.SimpleHandler):
    def __init__(self, ways):
        super().__init__()
        self.registry = ways
        self.lines = {}
        self.ground = set()

    def way(self, w):
        t = w.tags
        if w.id not in self.registry:
            if t.get('highway') in {'motorway','trunk','primary','secondary','tertiary','residential','unclassified',
                                     'motorway_link','trunk_link','primary_link','secondary_link','tertiary_link'} and (
                t.get('layer','0') == '0' and t.get('bridge','no') == 'no' and t.get('tunnel','no') == 'no'
            ):
                self.ground.update(n.ref for n in w.nodes)
            return
        points = [(n.ref, *project(n.lon, n.lat)) for n in w.nodes if n.location.valid()]
        if len(points) > 1:
            self.lines[w.id] = (int(t.get('layer','0')), points)


def prepare(pbf):
    registry = read(SURVEYS/'elevated-road-sections.json')['ways']
    src = Source(set(map(int, registry)))
    src.apply_file(str(pbf), locations=True, idx='flex_mem')
    controls = defaultdict(list)
    paired = defaultdict(list)
    courses = [read(ASSETS/'track.json'), *(read(p) for p in (ASSETS/'routes').glob('*/track.json')),
               *read(ASSETS/'city-world/network.json')['links']]
    courses[0]['id']='bund-lujiazui'
    runtime = json.loads(subprocess.check_output(
        ['node', str(ROOT/'tools/sample_deck_heights.mjs'), str(ASSETS)]))
    traces = {k:(v['start']+np.arange(len(v['heights']))*v['step'], np.array(v['heights']))
              for k,v in runtime.items()}
    def road_height(road_id, station):
        return float(np.interp(station, *traces[road_id]))
    for course in courses:
        for a,b,w,u,v in course.get('elevatedWayRuns',[]):
            if abs(v-u) > .1:
                controls[w].append((u,v,a,b,course))
        # The Bund's original surveyed opposite curbs predate per-row way IDs.
        # Their upper spiral sits directly above a different ramp on the aerial.
        # Attach only the identified carriageways at the same level of that loop.
        opposite = {way:LineString([(x,z) for _,x,z in src.lines[way][1]])
                    for way in course.get('bridgeSurvey',{}).get('opposingGradeWays',[])
                    if way in src.lines}
        for run in course.get('parallelRuns',[]):
            if not run or (len(run[0]) < 6 and not opposite):
                continue
            axis = LineString(course['points'])
            for row in run:
                s,l,r = row[:3]
                p = axis.interpolate(s)
                q = axis.interpolate(min(axis.length,s+1))
                dx,dz = q.x-p.x,q.y-p.y
                length = math.hypot(dx,dz)
                if not length:
                    continue
                offset = (l+r)/2/length
                curb_axis = Point(p.x-dz*offset,p.y+dx*offset)
                way = row[5] if len(row)>=6 else min(opposite,key=lambda w: opposite[w].distance(curb_axis))
                if len(row)<6 and opposite[way].distance(curb_axis)>5:
                    continue
                paired[way].append((curb_axis,road_height(course['id'],s)))

    graph, ids, levels, streets = [], {}, defaultdict(list), {}
    main_levels, opposing_levels = defaultdict(list), defaultdict(list)
    def add_node(key=None):
        if key is not None and key in ids:
            return ids[key]
        i=len(graph)
        graph.append([])
        if key is not None:
            ids[key]=i
        return i

    for w,(layer,points) in src.lines.items():
        pairs=paired[w]
        axis=LineString([p[1:] for p in points])
        if not axis.length:
            continue
        raw=np.array(registry[str(w)][1],dtype=float).reshape(-1,2)/5
        canonical=sum(np.hypot(raw[1:,0],raw[1:,1]))
        if canonical < .1:
            continue
        scale=canonical/axis.length
        nominal=layer*5.45+.05 if layer else .075
        paired_rows=sorted((axis.project(p)*scale,y) for p,y in pairs if axis.distance(p)<2.5)
        breaks=set()
        if w in GRADED_BRIDGES:
            # A two-node OSM span still needs intermediate deck stations
            # above the water and both lower bank passages.
            breaks.update(np.arange(5, canonical, 5))
        for u,v,a,b,c in controls[w]:
            breaks.update([u,v])
            knots = [s for s,_ in c.get('heights',[])]
            knots.extend(s for portal in c.get('underpasses',[]) for s,_ in portal['levels'])
            if 'from' in c and 'to' in c:
                end = c['heights'][-1][0]
                knots.extend(v for offset in (0,9,18,27,36) for v in (offset,end-offset))
            for s in knots:
                if a<s<b:
                    breaks.add(u+(s-a)*(v-u)/(b-a))
        breaks=sorted(breaks)
        stations=[]
        nodes=[]
        previous=None
        road_s=0
        def push(node,s):
            if nodes:
                span=s-stations[-1]
                if span<=1e-6:
                    return
                graph[nodes[-1]].append((node,span))
                graph[node].append((nodes[-1],span))
            levels[node].append(nominal)
            nodes.append(node)
            stations.append(s)
            for u,v,a,b,c in controls[w]:
                if min(u,v)-.6<=s<=max(u,v)+.6:
                    f=max(0,min(1,(s-u)/(v-u)))
                    main_levels[node].append(road_height(c['id'],a+(b-a)*f))
                    return
            if len(paired_rows) >= 2 and paired_rows[0][0]<=s<=paired_rows[-1][0]:
                opposing_levels[node].append(float(np.interp(s,*zip(*paired_rows))))
        for key,x,z in points:
            if previous:
                span=math.dist(previous,(x,z))*scale
                if span<.001:
                    continue
                pieces=math.ceil(span/20)
                cuts=set(road_s+span*j/pieces for j in range(1,pieces))
                cuts.update(breaks[bisect_right(breaks,road_s+.03):
                                   bisect_left(breaks,road_s+span-.03)])
                for s in sorted(cuts):
                    push(add_node(),s)
                road_s+=span
            push(add_node(key),road_s)
            previous=(x,z)
        streets[w]=(stations,nodes,nominal)

    # First blend the nominal layers, then fit their admissible heights to the
    # race/connector surfaces and to real connections to ordinary ground roads.
    low,high=limit_grade(graph,{i:median(ys) for i,ys in levels.items()})
    anchors={ids[key]:.075 for key in src.ground if key in ids}
    anchors.update({i:median(ys) for i,ys in opposing_levels.items()})
    wants={i:(a+b)/2 for i,(a,b) in enumerate(zip(low,high))}
    solved=wants
    for observations in (anchors,{i:median(ys) for i,ys in main_levels.items()}):
        lower,upper=limit_grade(graph,observations)
        solved=[(a+b)/2 if a>b else min(b,max(a,solved[i]))
                for i,(a,b) in enumerate(zip(lower,upper))]
    output={}
    for w,(stations,nodes,nominal) in sorted(streets.items()):
        ys=[solved[i] for i in nodes]
        # Constant heights are stored too: some of the legacy scene formats
        # dropped the layer tag, and races must agree with the city-wide scene.
        ix=simplify(stations,ys)
        if max(ys)-min(ys)<.012 and round(ys[0]*100)==round(ys[-1]*100):
            output[w]=round(ys[0]*100)
        else:
            output[w]=[n for i in ix for n in (round(stations[i]*10),round(ys[i]*100))]
    target=SURVEYS/'elevated-road-grades.json'
    target.write_text(json.dumps(output,separators=(',',':'))+'\n')
    steps=sum(max(v)-min(v)>1 for v in levels.values())
    print(f'{len(output)} carriageways; {steps} shared OSM nodes with conflicting nominal layer heights')
    print('generated',target.stat().st_size,'bytes')


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('pbf',type=Path)
    prepare(parser.parse_args().pbf)
