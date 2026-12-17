"""Fit the reviewed Pudong carriageways to the already published local-N addresses.

Each candidate segment must come from the regular audited street compiler and
keeps its OSM direction. One saved road may now cross several numbered bridge
pieces. Store those pieces on its actual navigation arcs while retaining the
continuous road, its old station zero and its address.
"""
import argparse
import json
import subprocess
from collections import defaultdict, deque
from itertools import pairwise
from pathlib import Path

from shapely.geometry import LineString, Point
from build_district_road_sections import read, way_sections
from build_local_street_network import ROOT
from local_carriageway_clearance import edge_points
from pudong_road_revisions import SURVEY, save

# The mapper redrew the ends of the short Gaojian North Road bridge with
# different node IDs. Each pair is the SAME end of the SAME physical bridge.
BRIDGEHEADS = {12265667559:12265667531, 12265667532:12265667522}


def path_in_family(arcs, start, end):
    queue, predecessor = deque([start]), {start:None}
    while queue:
        node = queue.popleft()
        if node == end:
            path = []
            while predecessor[node]:
                node, edge = predecessor[node]
                path.append(edge)
            return path[::-1]
        for other, edge in arcs.get(node,()):
            if other not in predecessor:
                predecessor[other] = node,edge
                queue.append(other)
    raise ValueError(f'The reviewed carriageway cannot join OSM nodes {start} and {end}')


def delta_record(a,b,w,width,pts):
    return [a,b,w,width,*[v for p,q in pairwise(pts[:-1]) for v in (q[0]-p[0],q[1]-p[1])]]


def revise(net, candidate, *, legal=True):
    survey=read(SURVEY)
    if net['source'].get('pudongRoadRevision',{}).get('reviewedSnapshot')==survey['reviewedSnapshot']:
        return {'applied':False}
    families={int(k):v['owner'] for k,v in survey['roads'].items()}
    by_owner=defaultdict(lambda:defaultdict(list))
    candidate_nodes={r[2]:r for r in candidate['nodes']}
    selected={}
    for i,e in enumerate(candidate['edges']):
        oid=candidate['ways'][e[2]][0]
        if oid not in families:
            continue
        a,b=(candidate['nodes'][n][2] for n in e[:2])
        by_owner[families[oid]][a].append((b,i))
        selected[i]=oid
    nids_before = [n[2] for n in net['nodes']]
    for row in net['nodes']:
        if row[2] in BRIDGEHEADS:
            assert BRIDGEHEADS[row[2]] not in nids_before
            row[2]=BRIDGEHEADS[row[2]]
    nodes = {row[2]:i for i,row in enumerate(net['nodes'])}
    ways = {row[0]:i for i,row in enumerate(net['ways'])}
    names = {name:i for i,name in enumerate(net['names'])}
    profiles = way_sections()
    spans=net.setdefault('sourceSpans',{})
    cuts=net.setdefault('interiorJunctions',{})
    limits=net.setdefault('clearances',{})
    used=set()
    touched=set()
    updated=[]
    additions=[]
    joins=[]
    initial=len(net['edges'])

    def node(ref):
        new = candidate_nodes[ref]
        if ref not in nodes:
            nodes[ref]=len(net['nodes'])
            net['nodes'].append(new.copy())
        else:
            net['nodes'][nodes[ref]][:2]=new[:2]
        touched.add(ref)
        return nodes[ref]

    def heading(i):
        oid,label,*attrs=candidate['ways'][candidate['edges'][i][2]]
        title=candidate['names'][label]
        if title not in names:
            names[title]=len(net['names'])
            net['names'].append(title)
        if oid in profiles and str(oid) in survey['roads'] and survey['roads'][str(oid)].get('widthOwner'):
            attrs[1:3]=profiles[oid][1:3]
        row=[oid,names[title],*attrs]
        if oid not in ways:
            ways[oid]=len(net['ways'])
            net['ways'].append(row)
        else:
            net['ways'][ways[oid]]=row
        return ways[oid]

    def register(index, ids, prior=None):
        points, sections, widths=[],[],[]
        previous_stops=cuts.get(str(index),[])
        for i in ids:
            e=candidate['edges'][i]
            a,b=(node(candidate['nodes'][n][2]) for n in e[:2])
            coords=[tuple(round(v*10) for v in p) for p in edge_points(candidate,e)]
            if points and points[-1]!=coords[0]:
                raise ValueError(f'Open junction before candidate {i}')
            points.extend(coords if not points else coords[1:])
            w=heading(i)
            oid=net['ways'][w][0]
            widths.append(min(e[3],profiles[oid][0]) if oid in profiles else e[3])
            sections.append([a,b,w])
            used.add(i)
        width=min(widths)
        key=str(index)
        covered={w for _,_,w in sections}
        main=prior if prior in covered else sections[0][2]
        # No accepted composite crosses a change in travel direction, motor
        # lanes, surveyed width or grade. New IDs mark the bridge abutments.
        if len(covered)>1 and (len(set(widths))>1 or
            len({tuple(net['ways'][w][2:]) for w in covered})>1):
            raise ValueError(f'A saved road needs station-dependent lane widths at {index}')
        record=delta_record(sections[0][0],sections[-1][1],main,width,points)
        if index<len(net['edges']):
            net['edges'][index]=record
        else:
            net['edges'].append(record)
        line=LineString([(x/10,z/10) for x,z in points])
        intermediate={a for a,b,w in sections[1:]} | {n for n,s in previous_stops}
        if intermediate:
            cuts[key]=sorted(([n,round(line.project(Point([v/10 for v in net['nodes'][n][:2]])),3)]
                              for n in intermediate),key=lambda r:r[1])
        if len(covered)>1:
            spans[key]=sections
        if len(ids)==1:
            profile=candidate.get('clearances',{}).get(str(ids[0]))
            if profile: limits[key]=profile
            else: limits.pop(key,None)
        elif any(str(i) in candidate.get('clearances',{}) for i in ids):
            raise ValueError(f'Register directional clearance intervals before combining edge {index}')
        return [net['ways'][w][0] for _,_,w in sections]

    for i in range(initial):
        e=net['edges'][i]
        oid=net['ways'][e[2]][0]
        if oid not in families: continue
        a,b=(net['nodes'][k][2] for k in e[:2])
        ids=path_in_family(by_owner[families[oid]],a,b)
        if not used.isdisjoint(ids):
            raise ValueError(f'Published edge {i} duplicates an earlier carriageway')
        history=register(i,ids,e[2])
        updated.append([i,oid,history,a,b])
        if len(ids)>1: joins.append([i,*history])

    # The mall driveway is a published destination off Jinjing Road. Its old
    # endpoint remains in the parking frontage, ahead of the private extension.
    # A moved OSM construction vertex 48 m further east is not a new exit.
    parcel=read(ROOT/'tools/surveys/gaohang-parcel-access.json')
    legacy=parcel['retainedWay']
    for i,e in enumerate(net['edges'][:initial]):
        if net['ways'][e[2]][0]!=legacy:continue
        a,b=e[:2]
        assert net['nodes'][a][2]==9855931917 and net['nodes'][b][2]==9855931918
        prefix=LineString([parcel['originalStart'],parcel['originalEnd']])
        mid=prefix.interpolate(14)
        xy=[tuple(net['nodes'][a][:2]),(round(mid.x*10),round(mid.y*10)),tuple(net['nodes'][b][:2])]
        net['edges'][i]=delta_record(a,b,e[2],e[3],xy)
        title='高行停车场通道'
        if title not in names:
            names[title]=len(net['names'])
            net['names'].append(title)
        net['ways'][e[2]][1]=names[title]
        updated.append([i,legacy,[legacy],net['nodes'][a][2],net['nodes'][b][2]])

    for i,oid in selected.items():
        if i in used:continue
        out=len(net['edges'])
        register(out,[i])
        additions.append([out,oid])

    for field in ('ports','lanePorts'):
        existing=set(tuple(r) for r in net[field])
        for ci,mi,*rest in candidate[field]:
            ref=candidate['nodes'][ci][2]
            if ref in touched:
                existing.add((nodes[ref],net['main'].index(candidate['main'][mi]),*rest))
        net[field]=[list(r) for r in sorted(existing)]
    turns={tuple(row) for row in net['turns']}
    for ni,fr,to,mode in candidate['turns']:
        ref=candidate['nodes'][ni][2]
        before=candidate['ways'][fr][0]
        after=candidate['ways'][to][0] if to>=0 else -1
        if ref in touched and before in ways and (after in ways or after==-1):
            turns.add((nodes[ref],ways[before],ways.get(after,-1),mode))
    net['turns']=[list(r) for r in sorted(turns)]
    rule_by_id={r[0]:r for r in net.get('viaTurns',[])}
    for rule in candidate.get('viaTurns',[]):
        if not set(rule[2]).isdisjoint(families):
            rule_by_id[rule[0]]=rule
    net['viaTurns']=[rule_by_id[k]for k in sorted(rule_by_id)]
    rejected=[]
    if legal:
        while True:
            rejected_now=set(json.loads(subprocess.check_output(
              ['node',str(ROOT/'tools/audit_local_street_network.mjs'),'--unreachable',str(ROOT/'dist/assets')],
              input=json.dumps(net).encode())))
            if not rejected_now:break
            if min(rejected_now)<initial:raise ValueError(f'Existing roads lost gate access: {sorted(rejected_now)[:12]}')
            rejected.extend([net['ways'][net['edges'][i][2]][0] for i in sorted(rejected_now)])
            keep=[i for i in range(len(net['edges'])) if i not in rejected_now]
            ix={old:new for new,old in enumerate(keep)}
            net['edges']=[net['edges'][i] for i in keep]
            additions=[[ix[i],w]for i,w in additions if i in ix]
            for field in ('clearances','interiorJunctions','registeredWidths','sourceSpans'):
                net[field]={str(ix[int(i)]):row for i,row in net.get(field,{}).items()if int(i)in ix}
    net['source']['pudongRoadRevision']={k:survey[k] for k in ('baseline','latest','originalSnapshot','reviewedSnapshot','source')}
    return {'applied':True,'retainedCount':initial,'updated':updated,'appended':additions,
            'interiorJoins':joins,'inaccessibleWayIds':rejected,'affectedNodeIds':sorted(touched)}


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    for arg in ('current','candidate','out','report'):p.add_argument('--'+arg,type=Path,required=True)
    args=p.parse_args()
    net=read(args.current)
    report=revise(net,read(args.candidate))
    save(args.out,net)
    save(args.report,report)
    print(f"Adjusted {len(report.get('updated',[]))} roads, appended {len(report.get('appended',[]))}, excluded {len(report.get('inaccessibleWayIds',[]))}.")
