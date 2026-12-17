"""Fit the car boundary at three existing corner façades against the final quantized meshes.

The street bed, sidewalk, opposite kerb, display width and address stay in place.
An older reader of the single-width edge receives a conservative guaranteed width.
The normal driving runtime reads the higher-resolution per-side limits in metres.
"""
import argparse
import math
from pathlib import Path

import numpy as np
import shapely
from shapely.geometry import LineString, Point
from shapely.ops import nearest_points
from shapely.strtree import STRtree
from build_local_street_network import ROOT, read, read_tiles
from local_carriageway_clearance import edge_points, swept_ribbons
from pudong_road_revisions import save

# Identified physical corners in the rendered Hengfu/city shells, in the same
# east/south metres as the road. The fixture must match a current shell corner.
CORNERS = {
    10683634: (-5314.6,1513.8),   # West Fuxing Road, building way 586076750
    47451506: (-5140.1,1454.1),   # Middle Wulumuqi Road, building way 582939603
    1520590645: (-6647.6,2523.2), # residential access, building way 864485682
}


def fit_limits(graph, buildings):
    tree=STRtree(buildings)
    profiles=graph.setdefault('clearances',{})
    result=[]
    for index,edge in enumerate(graph['edges']):
        way=graph['ways'][edge[2]][0]
        if way not in CORNERS: continue
        coords=edge_points(graph,edge)
        line=LineString(coords)
        corner=Point(CORNERS[way])
        half=edge[3]/20
        if line.distance(corner)>half+.05: continue
        shells=[buildings[j] for j in tree.query(corner,predicate='dwithin',distance=.10)]
        if not shells: continue
        closest=min(shells,key=lambda shell: line.distance(shell))
        before=line.distance(closest)-half
        # Only the centimetric rounding conflict is registered here. A
        # multipurpose building or a later road reconstruction needs a survey.
        if not -.025<before<0: continue
        if str(index) in profiles or str(index) in graph.get('registeredWidths',{}):
            raise ValueError(f'Conflicting independent lane clearance on OSM way {way}')
        center,wall=nearest_points(line,closest)
        station=line.project(center)
        a=line.interpolate(max(0.,station-1.5))
        b=line.interpolate(min(line.length,station+1.5))
        is_left=(b.x-a.x)*(wall.y-center.y)-(b.y-a.y)*(wall.x-center.x)<0
        band=line.intersection(closest.buffer(half+.05))
        overlap=shapely.get_parts(band)
        stations=[line.project(Point(p))for part in overlap if part.geom_type=='LineString' for p in part.coords]
        if not stations: raise ValueError(f'Missing façade interval at {way}')
        # Match the small tangent window used by the vehicle's lateral sweep.
        start=max(0,min(stations)-1.5)
        end=min(line.length,max(stations)+1.5)
        limit=math.floor((line.distance(closest)-.026)*100)/100
        old_dm=round(half*10,2)
        new_dm=round(limit*10,2)
        reduced=[-new_dm,old_dm] if is_left else [-old_dm,new_dm]
        normal=[-old_dm,old_dm]
        knots={0.:normal,line.length:normal,max(0.,start-1.5):normal,
               min(line.length,end+1.5):normal,start:reduced,end:reduced}
        rows=[[round(s,3),*knots[s]] for s in sorted(knots)]
        _,ribbons=swept_ribbons(coords,rows)
        neighbors=tree.query(line,predicate='dwithin',distance=half+.08)
        nearby=STRtree([buildings[i] for i in neighbors])
        if nearby.query(ribbons,predicate='intersects').size:
            raise ValueError(f'Quantized car sweep still enters a building at {way}')
        _,clear=nearby.query_nearest(ribbons,all_matches=False,return_distance=True)
        if min(clear)<.012: raise ValueError(f'Approach taper too close to façade {way}: {min(clear)}')
        # The network's scalar is the half-width that is safe everywhere on
        # either side, rounded inward to its existing whole-decimetre format.
        edge[3]=math.floor(2*limit*10+1e-7)
        profiles[str(index)]=rows
        result.append({'edge':index,'way':way,'side':'left' if is_left else 'right',
            'centreStation':round(station,3),'retainedFullWidth':2*half,'localSideInset':round(half-limit,3),
            'profileFrom':rows[1][0],'profileTo':rows[-2][0],
            'minimumRenderedSweepClearance':round(float(np.min(clear)),5)})
    return result


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--current',type=Path,required=True)
    p.add_argument('--out',type=Path,required=True)
    p.add_argument('--assets',type=Path,default=ROOT/'dist/assets')
    p.add_argument('--report',type=Path)
    args=p.parse_args()
    data=read(args.current)
    hits=fit_limits(data,read_tiles(args.assets)[2])
    save(args.out,data)
    if args.report:save(args.report,hits)
    print(hits)
