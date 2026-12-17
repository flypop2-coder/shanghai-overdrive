"""Apply the reviewed December field corrections to the city and prepare their OSM input.

The checked-in review records are in the game's east/south metre projection.
The two original extracts remain separate. The combined PBF is an offline
input for rebuilding junctions, navigation and the multi-scale street atlas.
"""
import argparse
import hashlib
import json
import math
import tempfile
from collections import Counter, defaultdict
from pathlib import Path

import osmium
import shapely
from shapely.geometry import LineString

from build_city_network import project
from build_street_atlas import LEVELS, ROAD_RANK, OBSERVED_LEVELS, cells as atlas_cells, local, road_layer, street_name, tile_roads
from build_shared_city_tiles import cell, cells, parts, rectangle, xy

ROOT = Path(__file__).resolve().parents[1]
SURVEY = ROOT/'tools/surveys/pudong-road-revisions.json'


def read(path):
    return json.loads(path.read_bytes())


def save(path, value):
    with tempfile.NamedTemporaryFile('w', dir=path.parent, delete=False) as staged:
        json.dump(value, staged, separators=(',', ':'), ensure_ascii=False)
        staged.write('\n')
        temp = Path(staged.name)
    temp.chmod(0o644)
    temp.replace(path)


def city_fragments(survey):
    result = defaultdict(list)
    for feature in survey['roads'].values():
        rank, width, points, layer, style, way = feature['row']
        axis = LineString(points).simplify(.18)
        for key in cells(axis.bounds):
            for line in parts(axis.intersection(rectangle(key)), 'LineString'):
                if line.length < .15 or cell(*line.interpolate(.5, normalized=True).coords[0]) != key:
                    continue
                points = xy(line.coords)
                if len(points) >= 2:
                    result[key].append([rank, width, points, layer, style, way])
    return result


def patch_sections(path, survey):
    from build_district_road_sections import carry_split_sections, district_polygons
    current = read(path)
    indices = {int(key): value for key, value in current['ways'].items()}
    before = indices.copy()
    carry_split_sections(indices, survey['roads'])
    regions = district_polygons()
    updates = {key for key in indices if indices[key] != before.get(key)}
    for way in updates:
        current['ways'][str(way)] = indices[way]
        if way in before:
            raise ValueError(f'Review a subsequent cross-section change at {way}')
        axis = LineString(survey['roads'][str(way)]['row'][2])
        profile = current['profiles'][indices[way]]
        for district, polygon in regions.items():
            if not polygon.intersects(axis):
                continue
            entry = current['districts'][str(district)]
            entry['ways'] += 1
            for metric, index in (('widthBasis',7), ('lanesBasis',8)):
                label = current['basis'][profile[index]]
                entry[metric][label] = entry[metric].get(label,0) + 1
    if updates:
        save(path,current)
    return len(updates)


def patch_tiles(folder, survey):
    index = read(folder/'index.json')
    keys = [tuple(p) for p in index['tiles']]
    added = city_fragments(survey)
    if not set(added).issubset(keys):
        raise ValueError('A revised street has left the published footprint')
    changed, delta = 0, 0
    for x,z in keys:
        path = folder/f'{x}_{z}.json'
        sources = read(path)
        result = revise_tile((x,z),sources['r'],survey,added)
        if result != sources['r']:
            delta += len(result)-len(sources['r'])
            sources['r'] = result
            save(path,sources)
            changed += 1
    if delta:
        index = read(folder/'index.json')
        index['counts']['r'] += delta
        save(folder/'index.json',index)
    return changed, delta


def revise_tile(key, roads, survey, additions):
    roads=[[*row[:3],OBSERVED_LEVELS[row[5]]['level'],*row[4:]]
           if not row[4] and row[5] in OBSERVED_LEVELS and row[3]!=OBSERVED_LEVELS[row[5]]['level']
           else row for row in roads]
    replacement=additions.get(key,[])
    if [row for row in roads if str(row[5]) in survey['roads']]==replacement:
        return roads
    return [row for row in roads if str(row[5]) not in survey['roads']] + replacement


def patch_junctions(original, merged, folder, survey):
    from build_district_junctions import Junctions, Survey, write_streamed_survey
    from shapely.geometry import Point
    observations = read(ROOT/'tools/surveys/district-crosswalk-observations.json')['sites']
    output = ROOT/'tools/surveys/district-junctions.json'
    current = read(output)
    tag = survey['reviewedSnapshot']
    if tag in current.get('roadRevisions',()):
        return 0
    street = read(ROOT/'tools/surveys/gaohang-parcel-access.json')['retainedWay']

    def build(source, revised):
        data = Survey()
        data.apply_file(str(source),locations=True,idx='flex_mem')
        if revised:
            axes = [LineString(row[2]) for f in folder.glob('*_*.json') for row in read(f)['r'] if row[5]==street]
            physical = shapely.line_merge(shapely.union_all(axes))
            way = data.ways[street]
            if physical.project(Point(way.xy[0]))>physical.length/2:
                physical = shapely.reverse(physical)
            way.xy = [physical.interpolate(physical.project(Point(p))).coords[0] for p in way.xy]
            way.axis = physical
        return Junctions(data,observations).result()

    old = build(original,False)
    new = build(merged,True)
    changed = 0
    for k in old['roads'].keys() | new['roads'].keys():
        a,b = old['roads'].get(k),new['roads'].get(k)
        if a==b: continue
        if current['roads'].get(str(k)) not in (a,b):
            raise ValueError(f'Independent registered crossings overlap revised way {k}')
        if b is None: current['roads'].pop(str(k),None)
        else: current['roads'][str(k)] = b
        changed += 1
    for key,value in new['counts'].items():
        current['counts'][key] += value-old['counts'].get(key,0)
    for key in ('crossingWays','junctionSignalNodes'):
        cast = tuple if key=='junctionSignalNodes' else int
        before, after = set(map(cast,old[key])), set(map(cast,new[key]))
        if before!=after:
            current[key] = sorted((set(map(cast,current[key]))-(before-after)) | (after-before))
    if old['stripeRepeats'] != new['stripeRepeats']:
        raise ValueError('New or moved surveyed zebra striping requires review')
    current.setdefault('roadRevisions',[]).append(tag)
    save(output,current)
    write_streamed_survey(current)
    return changed


def patch_grades(merged, survey):
    from build_elevated_sections import quant_axis
    import build_deck_grades
    sections = ROOT/'tools/surveys/elevated-road-sections.json'
    grades = ROOT/'tools/surveys/elevated-road-grades.json'
    data = read(sections)
    wanted = data['ways'].keys() & survey['roads'].keys()
    with tempfile.TemporaryDirectory() as temp:
        temp = Path(temp)
        for way in wanted:
            data['ways'][way][1] = quant_axis(LineString(survey['roads'][way]['row'][2]))[0]
        save(temp/sections.name,data)
        original_folder = build_deck_grades.SURVEYS
        try:
            build_deck_grades.SURVEYS = temp
            build_deck_grades.prepare(merged)
        finally:
            build_deck_grades.SURVEYS = original_folder
        profile = read(temp/grades.name)
        current = read(grades)
        for way in wanted:
            current[way] = profile[way]
        if current!=read(grades): save(grades,current)
        if data!=read(sections): save(sections,data)
    decks=ROOT/'tools/surveys/district-bridge-decks.json'
    local=read(decks)
    district_wanted=align_district_decks(local,survey)
    if local!=read(decks): save(decks,local)
    return sorted(wanted | district_wanted)


def align_district_decks(decks,survey):
    from build_elevated_sections import quant_axis
    changes=set()
    for key,row in decks['ways'].items():
        key=str(key)
        if key not in survey['roads']: continue
        ge=survey['roads'][key]
        encoded,axis=quant_axis(LineString(ge['row'][2]))
        changes.add(key)
        if encoded==row[1]:continue
        old=[]
        x=z=0
        for dx,dz in zip(row[1][::2],row[1][1::2]):
            x+=dx; z+=dz; old.append((x/5,z/5))
        old=LineString(old)
        grade=row[0]
        if isinstance(grade,list):
            # Keep interior levels over their original photographed waterway.
            # Both ends now meet the updated ground-street abutments.
            stations=[(round(axis.project(old.interpolate(s/10))*10),y)
                      for s,y in zip(grade[2:-2:2],grade[3:-2:2])]
            length=round(axis.length*10)
            knots=[(0,grade[1]),*((s,y)for s,y in stations if 0<s<length),(length,grade[-1])]
            if any(abs(v-y)>(b-a)*.8+.1 for (a,y),(b,v) in zip(knots,knots[1:])):
                raise ValueError(f'New abutment would make bridge {key} too steep')
            row[0]=[v for pair in knots for v in pair]
        row[1]=encoded
    if changes: decks['source']['reviewedPudongAxes'] = {
        'ways':sorted(map(int,changes)),'snapshot':survey['reviewedSnapshot'],'sha256':survey['latest']}
    return changes


def cartographic_road(way, observed=True):
    t = way.tags
    rank = ROAD_RANK.get(t.get('highway'))
    if rank is None or t.get('area')=='yes' or t.get('indoor')=='yes':
        return None
    return rank,street_name(t,rank,way.id),road_layer(t,way.id if observed else None)


def patch_atlas(original, combined, atlas, survey, parcel_shapes):
    # A map stroke may join several OSM ways. Rebuild the complete affected
    # name/class/layer group in its tile so no old tail is left behind.
    wanted = set(map(int,survey['roads'])) | set(survey['parcel']) | OBSERVED_LEVELS.keys()
    target = defaultdict(lambda:defaultdict(set))
    def record(attributes, axis):
        if attributes:
            rank,name,_=attributes
            for level in LEVELS:
                if rank>level.max_rank or (level.id=='district' and rank==4 and not name): continue
                for key,_ in atlas_cells(axis, level.size):
                    target[level.id][key].add(tuple(attributes))

    class Affected(osmium.SimpleHandler):
        def __init__(self, observed):
            super().__init__()
            self.observed=observed
            self.raw = Counter()
            self.labels = set()
        def way(self,obj):
            tag=cartographic_road(obj,self.observed)
            if tag and tag[1]: self.labels.add(tag[1])
            if obj.id in wanted and tag:
                axis=LineString([project(n.lon,n.lat) for n in obj.nodes])
                record(tag,axis)
                if obj.id not in survey['parcel']: self.raw[tag]+=1

    prior=Affected(False); prior.apply_file(str(original),locations=True,idx='flex_mem')
    newer=Affected(True); newer.apply_file(str(combined),locations=True,idx='flex_mem')
    for way,axis in parcel_shapes.items():
        rank=ROAD_RANK['footway'] if str(way) in read(ROOT/'tools/surveys/gaohang-parcel-access.json')['pathWidths'] else ROAD_RANK['service']
        record((rank,'',0),axis)
    attributes={tag for packs in target.values() for tags in packs.values() for tag in tags}
    groups=defaultdict(lambda:defaultdict(list))
    class Neighbours(osmium.SimpleHandler):
        factory=osmium.geom.WKBFactory()
        def way(self,obj):
            tag=cartographic_road(obj)
            if tag not in attributes: return
            axis=parcel_shapes.get(obj.id)
            if axis is None:
                try: axis=local(self.factory.create_linestring(obj))
                except (RuntimeError,osmium.InvalidLocationError): return
            for level in LEVELS:
                if tag[0]>level.max_rank: continue
                for key,arc in atlas_cells(axis,level.size):
                    if tag in target[level.id].get(key,()):
                        groups[level.id,key][tag].extend(parts(arc,'LineString'))
    Neighbours().apply_file(str(combined),locations=True,idx='flex_mem')
    changes={}
    for level in LEVELS:
        changed=0
        for (x,z),tags in target[level.id].items():
            path=atlas/level.id/f'{x}_{z}.json'
            data=read(path); kept=[r for r in data['r'] if tuple(r[:3]) not in tags]
            mapped=[[*r[:3],[list(p)for p in r[3]]] for r in tile_roads(groups[level.id,(x,z)],level)]
            rows=sorted(kept+mapped,key=lambda r:(r[2],-r[0],r[1],r[3]))
            if rows!=data['r']:
                data['r']=rows; save(path,data);changed+=1
        changes[level.id]=changed
    index=read(atlas/'index.json')
    if not any(r.get('id')=='pudong-20261204' for r in index['supplements']):
        counts=index['counts']; delta=newer.raw.copy();delta.subtract(prior.raw)
        counts['roadWays']+=sum(delta.values())
        counts['namedWays']+=sum(v for k,v in delta.items() if k[1])
        counts['streetLabels']+=len(newer.labels)-len(prior.labels)
        for (rank,name,layer),n in delta.items(): counts['roadsByRank'][rank]+=n
        index['supplements'].append({'id':'pudong-20261204','name':'浦东已核实的道路改线和分跨',
          'ways': sorted(map(int,survey['roads'])),'sources':[survey['source'],survey['ortho'],survey['independentImage']]})
        save(atlas/'index.json',index)
    else:
        registration = next(r for r in index['supplements'] if r.get('id')=='pudong-20261204')
        ways = sorted(map(int,survey['roads']))
        if registration['ways']!=ways:
            registration['ways']=ways
            save(atlas/'index.json',index)
    return changes


def combined_pbf(original, updated, out, survey):
    for path,key in ((original,'baseline'),(updated,'latest')):
        if hashlib.sha256(path.read_bytes()).hexdigest() != survey[key]:
            raise ValueError(f'Use the dated Shanghai {key} extract')
    wanted = set(map(int,survey['roads'])) | set(survey['parcel'])
    refs, selected_relations = set(),set()

    class Members(osmium.SimpleHandler):
        def way(self, obj):
            if obj.id in wanted:
                refs.update(n.ref for n in obj.nodes)

        def relation(self, obj):
            if obj.tags.get('type','').startswith('restriction') and any(
                    m.type=='w' and m.ref in wanted for m in obj.members):
                selected_relations.add(obj.id)

    Members().apply_file(str(updated))
    with tempfile.TemporaryDirectory(dir=out.parent) as tmp:
        diff = Path(tmp)/'changed.osm.pbf'
        with osmium.SimpleWriter(str(diff)) as writer:
            class Changes(osmium.SimpleHandler):
                def node(self,obj):
                    if obj.id in refs: writer.add_node(obj)
                def way(self,obj):
                    if obj.id in wanted: writer.add_way(obj)
                def relation(self,obj):
                    if obj.id in selected_relations: writer.add_relation(obj)
            Changes().apply_file(str(updated))
        merge = osmium.MergeInputReader()
        merge.add_file(str(diff))
        staged = Path(tmp)/'reviewed.osm.pbf'
        with osmium.io.Reader(str(original)) as reader:
            writer=osmium.io.Writer(str(staged),reader.header(),overwrite=True)
            try:
                merge.apply_to_reader(reader,writer)
            finally:
                writer.close()
        staged.replace(out)
    return len(wanted),len(refs)


def source_ledger(original,updated,survey):
    """Record node revisions too. A way's timestamp does not change when its existing node moves."""
    required={int(k) for k in survey['roads']}
    parents={v['owner'] for v in survey['roads'].values()}
    class Ways(osmium.SimpleHandler):
        def __init__(self,wanted):
            super().__init__()
            self.wanted=wanted
            self.rows={}
        def way(self,obj):
            if obj.id in self.wanted:
                self.rows[obj.id]=([n.ref for n in obj.nodes],obj.version,str(obj.timestamp))
    before=Ways(parents); before.apply_file(str(original))
    after=Ways(required); after.apply_file(str(updated))
    original_refs={n for ns,_,_ in before.rows.values() for n in ns}
    active_refs={n for ns,_,_ in after.rows.values() for n in ns}
    refs=original_refs|active_refs
    class Nodes(osmium.SimpleHandler):
        def __init__(self):
            super().__init__()
            self.rows={}
        def node(self,obj):
            if obj.id in refs:
                x,z=project(obj.location.lon,obj.location.lat)
                self.rows[obj.id]=[obj.version,str(obj.timestamp),round(x,2),round(z,2)]
    old=Nodes();old.apply_file(str(original))
    new=Nodes();new.apply_file(str(updated))
    changes={i:[old.rows.get(i),new.rows.get(i)] for i in sorted(refs)
             if (old.rows.get(i) or [0,0])[2:]!=(new.rows.get(i) or [0,0])[2:]}
    roads={}
    for k in sorted(required):
        bound=survey['roads'][str(k)]
        old_nodes,old_version,_=before.rows[bound['owner']]
        current_nodes,current_version,edited=after.rows[k]
        assert bound['originalVersion']==old_version and bound['reviewedVersion']==current_version,(k,'OSM versions')
        points=bound['row'][2]
        assert bound['lastEdited']==edited and len(points)==len(current_nodes),(k,'version or shape')
        assert all(math.dist(new.rows[n][2:],p)<=.015 for n,p in zip(current_nodes,points)),(k,'coordinates')
        relevant=[n for n in current_nodes if n in changes]
        dates=[edited,*[new.rows[n][1]for n in relevant]]
        roads[k]=[bound['owner'],old_version,current_version,max(dates),relevant]
    return {'columns':['previousOwningWay','previousVersion','currentVersion','latestWayOrMovedNodeEditUTC','geometryNodesChanged'],
        'nodeColumns':['osmVersion','editedUTC','eastMetres','southMetres'],
        'baseline':survey['baseline'],'reviewed':survey['latest'],'roads':roads,'nodes':changes}


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--original',type=Path)
    parser.add_argument('--updated',type=Path)
    parser.add_argument('--combined',type=Path,help='Write a reviewed source PBF for the dependent compilers')
    parser.add_argument('--tiles',type=Path,help='Update the normal city scenery tiles')
    parser.add_argument('--sections',type=Path,help='Preserve registered pavement and lane counts across the OSM bridge cuts')
    parser.add_argument('--atlas',type=Path,help='Update the detail, district and overview street-map layers')
    parser.add_argument('--map-source',type=Path,help='The previously generated combined OSM extract')
    parser.add_argument('--junctions',action='store_true',help='Rebuild crossing/stop/turn features only around the revised streets')
    parser.add_argument('--grades',action='store_true',help='Re-fit existing graded bridge profiles to their updated abutments')
    parser.add_argument('--source-ledger',type=Path,help='Audit geometry against both original PBFs and record moved-node dates')
    args=parser.parse_args(); survey=read(SURVEY)
    if args.source_ledger: save(args.source_ledger,source_ledger(args.original,args.updated,survey))
    if args.sections: print('Split carriageway profiles',patch_sections(args.sections,survey))
    if args.junctions: print('Refitted junction rows',patch_junctions(args.original,args.map_source,args.tiles,survey))
    if args.grades: print('Refitted graded ways',patch_grades(args.map_source,survey))
    if args.combined:
        if not args.original or not args.updated: parser.error('--combined needs both extracts')
        print('Combined ways / referenced nodes',combined_pbf(args.original,args.updated,args.combined,survey))
    if args.tiles: print('Changed city tiles / net fragments',patch_tiles(args.tiles,survey))
    if args.atlas:
        if not all((args.original,args.updated,args.tiles,args.map_source or args.combined)):
            parser.error('--atlas needs --original, --updated, --tiles and the combined --map-source')
        from update_gaohang_access import update
        shapes={}
        update(args.updated,args.tiles,None,True,map_geometry=shapes)
        print('Changed atlas tiles',patch_atlas(args.original,args.map_source or args.combined,args.atlas,survey,shapes))
