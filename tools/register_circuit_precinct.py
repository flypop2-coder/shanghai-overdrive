"""Register the same trackside surfaces and building roots for racing and city driving."""
import hashlib
import json
from pathlib import Path
import struct
import subprocess

ASSETS = Path(__file__).resolve().parents[1] / 'dist/assets'
VENUE = 'shanghai-circuit'
BASE = 'assets/routes/'+VENUE+'/'
DIRECTORY = ASSETS/'routes'/VENUE


def read(path):
    return json.loads(path.read_bytes())


def save(path, obj):
    path.write_text(json.dumps(obj, ensure_ascii=False, separators=(',',':'))+'\n')


def inspect_glb(path):
    raw=path.read_bytes()
    length=struct.unpack_from('<I',raw,12)[0]
    doc=json.loads(raw[20:20+length])
    return hashlib.sha256(raw).hexdigest()[:12],doc


def centre(b):
    return [round((b[0]+b[2])/2,2),round((b[1]+b[3])/2,2)]


def register():
    subprocess.run(['node', str(Path(__file__).with_name('compress_circuit_models.mjs'))], check=True)
    track=read(DIRECTORY/'track.json')
    x,z=track['siteOrigin']
    revision,doc=inspect_glb(DIRECTORY/'site.glb')
    accessors=[doc['accessors'][p['attributes']['POSITION']] for m in doc['meshes'] for p in m['primitives']]
    b=[round(f(a[key][i] for a in accessors)+v,2) for f,key,i,v in
       ((min,'min',0,x),(min,'min',2,z),(max,'max',0,x),(max,'max',2,z))]
    entries=[{'id':VENUE+'-trackside','name':'上海赛车场 · 发车格、赛道灯板与缓冲区',
              'position':[x,0,z],'venue':VENUE,'nativeSite':True,'bounds':b,'center':centre(b),
              'url':BASE+'site.glb','radius':1200,'revision':revision,'replaceIds':[],
              'credit':'assets/routes/map-survey.html#'+VENUE}]
    track['siteRevision']=revision
    landmarks=[]
    for name in ('core','infield','perimeter'):
        stem='grand-prix-'+name
        spec=read(DIRECTORY/(stem+'.json'))
        revision,doc=inspect_glb(DIRECTORY/(stem+'.glb'))
        assigned=[]
        for row in spec['groups']:
            b=row['bounds']; center=centre(b)
            assert len(b)==4 and b[0]<=b[2] and b[1]<=b[3] and -29000<center[0]<-23000
            assigned+=row['roots']
            entry={'id':VENUE+'-'+row['id'].removeprefix('sic-'),'name':row['name'],'venue':VENUE,
                   'bounds':b,'center':center,'position':[x,0,z],
                   'url':BASE+stem+'.glb','radius':1100 if name=='core' else 950 if name=='infield' else 610,
                   'revision':revision,'credit':BASE+stem+'.json',
                   'roots':row['roots'],'replaceIds':sorted(set(row.get('replaceIds',[])))}
            entries.append(entry)
            landmarks.append({'name':row['name'],'x':center[0],'z':center[1],'kind':'venue'})
        assert sorted(assigned)==list(range(len(doc['scenes'][doc.get('scene',0)]['nodes']))),stem
    assert len({e['id'] for e in entries})==len(entries)
    by_osm={}
    for e in entries:
        for oid in e['replaceIds']:
            if oid in by_osm: raise ValueError(f"{oid} appears in {by_osm[oid]} and {e['id']}")
            by_osm[oid]=e['id']
    # Fallback footprints stay available while each high-detail file is in flight.
    track['excludeBuildings']=[i for i in track.get('excludeBuildings',[]) if i not in by_osm]
    track['landmarks']=landmarks
    track['description']='沿 16 个弯道驶过主看台跨线廊桥、维修楼、围场水榭与荷叶形顶棚。比赛从按 FIA 图定位的主直道发车格起跑。'
    track['accuracy']='赛道边线及园区轮廓取自正射影像与 OpenStreetMap，比赛设施按 2026 年 FIA 图核对。建筑屋面与立面细部参照场馆照片重建。公开资料未覆盖全部室内、临时设施或各处地面高程。'
    urls=[('FIA · 2026 中国大奖赛赛事总监说明与发车格布置','https://www.fia.com/system/files/decision-document/2026_chinese_grand_prix_-_race_directors_competition_notes_.pdf'),
          ('久事集团 · 上海国际赛车场 B、E 看台改建','https://www.gzw.sh.gov.cn/shgzw_zxzx_gqdt/20240322/e33807ff64a14025ac8a02e350ecaa84.html')]
    for title,url in urls:
        if all(row['url']!=url for row in track['sources']):
            track['sources'].append({'title':title,'url':url})
    save(DIRECTORY/'track.json',track)
    route_catalog=ASSETS/'routes/catalog.json'
    routes=read(route_catalog)
    race=next(r for r in routes if r['id']==VENUE)
    race.update({k:track[k] for k in ('description','accuracy','sources')})
    race['landmarks']=[row['name'] for row in landmarks]
    save(route_catalog,routes)
    path=ASSETS/'city-world/landmarks/catalog.json'
    catalog=read(path)
    original=[e for e in catalog['entries'] if e.get('venue')!=VENUE and not e['id'].startswith(VENUE+'-site-')]
    for row in original:
        if row['id'].startswith(VENUE+'-published-'):
            assert not set(row['replaceIds']) & set(by_osm), 'Existing published building overlaps new model'
    catalog['entries']=original+entries
    save(path,catalog)
    print(f"{len(entries)} venue groups; {len(by_osm)} mapped source footprints")


if __name__=='__main__':
    register()
