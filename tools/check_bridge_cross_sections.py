"""Check each registered bridge and approach pavement against map obstacles."""
import json
from pathlib import Path
import subprocess

from shapely import STRtree, Polygon
from build_local_street_network import ROOT, Survey, read_tiles


def check(assets,pbf):
    # Read actual game tessellation, including the orientation of split tiles.
    program = """
import {elevatedDeck} from './src/elevated-road-paint.js';
import {elevatedWayNormal} from './src/elevated-road-sections.js';
import reg from './tools/surveys/district-bridge-approaches.json' with {type:'json'};
import decks from './tools/surveys/district-bridge-decks.json' with {type:'json'};
const all=[...Object.keys(reg.crossSections).map(Number),...Object.values(reg.crossSections).flatMap(r=>r.approaches.map(a=>a[0]))];
const results={};
for(const way of all) {
  const a=decks.ways[way]?.[1]??reg.flatApproachAxes[way],line=[[a[0]/5,a[1]/5]];
  for(let i=2;i<a.length;i+=2)line.push([line.at(-1)[0]+a[i]/5,line.at(-1)[1]+a[i+1]/5]);
  const rows=elevatedDeck(way,line);
  results[way]=rows.map(({p,s,section})=>{
    const [nx,nz]=elevatedWayNormal(way,s);
    const at=d=>[p[0]+d*nx,p[1]+d*nz];
    const l=section.left,r=section.right;
    return [s,at(l),at(r),at(l-(section.sideWalk?.[0]??0)-(section.sideCycle?.[0]??0)),
      at(r+(section.sideWalk?.[1]??0)+(section.sideCycle?.[1]??0)),Boolean(section.verifiedBed)];
  });
}
console.log(JSON.stringify(results));
"""
    sections=json.loads(subprocess.check_output(["node","--input-type=module","-e",program],cwd=ROOT))
    sites=json.loads((ROOT/"tools/surveys/district-bridge-approaches.json").read_bytes())["crossSections"]
    _,water,buildings=read_tiles(assets)
    built=STRtree(buildings)
    banks=STRtree(water)
    source=Survey(set())
    source.apply_file(str(pbf),locations=True)
    fences=STRtree(source.fences)
    failures=[]
    samples=0
    for way,rows in sections.items():
        for a,b in zip(rows,rows[1:]):
            if not (a[5] or b[5]):
                continue
            samples+=1
            for name,l,r in [("vehicle",1,2),("walk",3,4)]:
                ribbon=Polygon([a[l],b[l],b[r],a[r]])
                trees=[("building",built)]
                if way not in sites:
                    trees.append(("water",banks))
                if name=="vehicle":
                    trees.append(("mappedBarrier",fences))
                for kind,tree in trees:
                    for ix in tree.query(ribbon,predicate="intersects"):
                        inter=tree.geometries[ix].intersection(ribbon)
                        if inter.area>.01 or kind=="mappedBarrier" and inter.length>.1:
                            failures.append((way,round(a[0],1),round(b[0],1),name,kind,round(inter.area,2)))
    return dict(ways=len(sections),roadAndSidewalkIntervals=samples,intersections=failures)


if __name__=="__main__":
    import argparse
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--assets",type=Path,default=ROOT/"dist/assets")
    parser.add_argument("--pbf",type=Path,required=True)
    args=parser.parse_args()
    report=check(args.assets,args.pbf)
    print(json.dumps(report))
    if report["intersections"]:
        raise SystemExit(1)
