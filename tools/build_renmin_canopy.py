"""Derive portal crown estimates from WRI/Meta CHMv2 tile 1321211021 (CC BY 4.0).

Use after build_renmin.py. Keep the recovered canopies out of the carriageways,
the daylight shelters, and the four crossings. Shadows obscure some street
trees. Only infer extra positions on continuous visible SHYX tree rows.
"""
import argparse
import json
import math
import rasterio
from shapely import LineString, Polygon, Point, box, union_all
from build_zhiyang_canopy import BASE, SURVEY, sample_area
from build_renmin import dongchang, pucheng, henan, fujian, save


def strip(frame,a,d,b,e):
    return Polygon([frame(a,d),frame(b,d),frame(b,e),frame(a,e)])


def extract(dataset):
    source=BASE.parent/'dist/assets/city-world'
    networks=json.loads((source/'network.json').read_text())['links']
    results={}
    for name,chunks,rows,extra in [
        ('dongchang',[(0,-1),(0,-2)],[
            strip(dongchang,14,22,190,33.8),strip(dongchang,126,21.6,204,64),
            strip(dongchang,40,-38,164,-22.7),strip(dongchang,17,29,78,55),
            strip(pucheng,-31,15.4,82,28.5),strip(pucheng,-31,-31,38,-22),
            strip(pucheng,-34,-2.5,-1,3.93),strip(pucheng,16,-8.3,58,-4.2),
            strip(dongchang,265,-37.3,286,-25.5),
        ],[
            (dongchang,[23.3,34.8,48.2,61.7,77.5,94.1,112.7,130.2,152,162.4,177.1],24.96),
            (dongchang,[71.8,84.2,100.81,157.65,174.3],-26.42),
            (pucheng,[-30.1,-22,-13.5,-5.4],1.2),
        ]),
        ('huangpu',[(-2,-1),(-1,-1)],[
            strip(henan,24,21.9,228,63),strip(henan,2,-57,152,-35),
            strip(henan,205,-39,251,-26),strip(fujian,-42,-41,144,-24.3),
            strip(fujian,155,20,189,42),strip(fujian,-39,28,30,65),
        ],[(henan,[68,83,94,109,124,137,151,163,184,195],23.85),
           (fujian,[114.3,129.4,145.55],-25.74)]),
    ]:
        region=union_all(rows)
        existing=[]
        gaps=[]
        for i,j in chunks:
            data=json.loads((source/f'tiles/{i}_{j}.json').read_text())
            existing.extend(data['t'])
            gaps.extend(Polygon(r).buffer(2.14) for _,r,*_ in data['b'] if len(r)>=3)
            gaps.extend(LineString(line).buffer(w/2+2.19) for _,w,line,level,*_ in data['r']
                        if level>=0 and len(line)>1)
        for r in networks:
            if not (r.get('renmin') or r.get('ringUnderpass')):
                continue
            points=r['points']
            if r['id']=='renmin-pucheng':
                points=points[-11:]
            elif r['id']=='renmin-ring':
                continue
            gaps.append(LineString(points).buffer(4.39 if r['id']=='renmin-pucheng' else 6.4))
        if name=='dongchang':
            existing.extend(json.loads((SURVEY/'ring-approach-crowns.json').read_text()))
            gaps.extend([strip(dongchang,195,-44,263,19),strip(pucheng,-48,-20,-36,24)])
        gaps=[p for p in gaps if region.intersects(p)]
        area=region.difference(union_all(gaps))
        area=area.intersection(box(-1579,-1048,990,-390))
        near=[p for p in existing if area.distance(Point(*p[:2]))<15]
        crowns=sample_area(dataset,area,near)
        inferred=[]
        for frame,stations,d in extra:
            for s in stations:
                x,z=frame(s,d)
                if not area.contains(Point(x,z)):
                    continue
                if any(math.hypot(x-a,z-b)<6.85 for a,b,*_ in near+crowns+inferred):
                    continue
                h=round(9.61+1.38*math.cos(s*.35),1)
                inferred.append([x,z,h,round(h*.73,1)])
        results[name]=dict(peaks=crowns,row=inferred)
        print(name,len(crowns),'canopy peaks,',len(inferred),'inferred')
    return results


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('canopy')
    with rasterio.open(parser.parse_args().canopy) as ds:
        save(SURVEY/'renmin-crowns.json',extract(ds))
