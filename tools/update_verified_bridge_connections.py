"""Append just the verified bridge approaches to a copy of a published graph.

First run build_district_bridge_decks.py with the matched PBF. Generate a fresh
candidate using build_local_street_network.py --pbf INPUT --out TEMP_CANDIDATE.
Then run this program with --pbf INPUT --validated TEMP_CANDIDATE --network
PREVIOUS_NETWORK --out OUTPUT. Edge identifiers and unrelated roads are retained.
"""
import argparse
import hashlib
import json
from pathlib import Path

from shapely import union_all

from build_district_road_sections import district_polygons, read, write
from extend_district_network import ROOT, extend


def merge(pbf, candidate, previous, output):
    grades=read(ROOT/"tools/surveys/district-bridge-decks.json")
    sites=read(ROOT/"tools/surveys/district-bridge-approaches.json")["bridges"]
    with pbf.open("rb") as source:
        digest=hashlib.file_digest(source,"sha256").hexdigest()
    data,validated=read(previous),read(candidate)
    if digest!=grades["source"]["sha256"] or digest!=validated["source"].get("extractSHA256"):
        raise ValueError("Bridge registration and navigation candidate use different OSM extracts")
    active={int(w) for w in sites if int(w) not in grades["navigationExcluded"]}
    allowed=active|{way for w in active for way,node,limit in sites[str(w)]["approaches"]}
    before=len(data["edges"])
    region=union_all(list(district_polygons().values()))
    stats=extend(data,validated,region,pbf,append_in=region,only_ways=allowed)
    additions={data["ways"][e[2]][0] for e in data["edges"][before:]}
    if not additions<=allowed:
        raise ValueError(f"Unexpected ways in scoped bridge merge: {additions-allowed}")
    drivable={data["ways"][e[2]][0] for e in data["edges"]}
    output.parent.mkdir(parents=True,exist_ok=True)
    temp=output.with_suffix(".bridge-merge.tmp")
    write(temp,data)
    temp.replace(output)
    print(json.dumps({**stats,"addedWays":sorted(additions),"verifiedBridgeWaysInGraph":sorted(active&drivable),
                      "bridgesMissingFromGraph":sorted(active-drivable)},ensure_ascii=False))


if __name__=="__main__":
    ap=argparse.ArgumentParser(description=__doc__)
    for arg in ("pbf","validated","network","out"):
        ap.add_argument("--"+arg,type=Path,required=True)
    args=ap.parse_args()
    merge(args.pbf,args.validated,args.network,args.out)
