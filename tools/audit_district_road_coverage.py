"""Compare each district's motor-way centreline in the source PBF to the shipped pavement and navigation."""

import argparse
import hashlib
from collections import Counter, defaultdict
from pathlib import Path

import shapely
from shapely.geometry import LineString, Point
from build_district_road_sections import (
    ROOT,
    REGIONS,
    RoadSurvey,
    district_polygons,
    read,
)
from build_local_street_network import ground_way, corridors
from build_street_atlas import road_layer
from update_gaohang_access import retained_alignment


def field_alignments(survey):
    """Reconstruct the measured wall-side passage independently of the game tiles."""
    info=read(ROOT/'tools/surveys/gaohang-parcel-access.json')
    way=info['retainedWay']
    if way not in survey.ways or info['resumeAtNode'] not in survey.ways[way][1]:
        return {}
    _,refs,source=survey.ways[way]
    prefix=LineString([info['originalStart'],info['originalEnd']])
    path=retained_alignment(prefix,source,Point(info['originalEnd']),info['facadeAlignment'],refs.index(info['resumeAtNode']))
    entry=survey.ways[info['entryRoad']][2]
    mouth=entry.interpolate(entry.project(Point(source.coords[0])))
    points=[mouth.coords[0],prefix.interpolate(14).coords[0]]
    points.extend(p for p in path.coords if prefix.project(Point(p))>14.1)
    return {way:LineString(points)}


def compare_revision(assets,survey,boundary):
    """Compare actual rendered linework by height layer even when OSM split or renumbered a way."""
    folder=assets/"city-world/tiles"
    layers=defaultdict(list)
    for x,z in read(folder/"index.json")["tiles"]:
        for _,_,pts,layer,style,way,*_ in read(folder/f"{x}_{z}.json")["r"]:
            if style==0:
                layers[layer].append((way,LineString(pts)))
    trees={level:shapely.STRtree([line for _,line in rows]) for level,rows in layers.items()}
    residual={}
    observed_residual={}
    differences={}
    motor_ways=0
    def uncovered(axis,level):
        tree=trees.get(max(-5,min(5,level)))
        if tree is not None:
            nearby=tree.query(axis,predicate="dwithin",distance=1.35)
            if len(nearby):
                drawn=shapely.union_all(tree.geometries.take(nearby)).buffer(1.35)
                return axis.difference(drawn).length
        return axis.length
    for way,(tags,_,line) in survey.ways.items():
        axis=line.intersection(boundary)
        if axis.length<=0:
            continue
        motor_ways+=1
        level=road_layer(tags)
        gap=uncovered(axis,level)
        if gap>.1:
            residual[str(way)]=round(gap,2)
        registered=road_layer(tags,way)
        if registered!=level:
            differences[str(way)]=[level,registered]
            gap=uncovered(axis,registered)
        if gap>.1:
            observed_residual[str(way)]=round(gap,2)
    def counts(gaps):
        return {"wholeCentrelinesAtSameLayer":motor_ways-len(gaps),
                "unmatchedKm":round(sum(gaps.values())/1000,3),"unmatchedMetresByWay":gaps}
    return {"motorWays":motor_ways,**counts(residual),
            "usingSurveyedPhysicalLayers":{**counts(observed_residual),"sourceAndModelLayers":differences,
                                          "register":"road-level-observations.json"},
            "method":"Source and scene centrelines are compared within the six-area union, on the same height layer and within 1.35 m, including previously drawn geometry retained after an OSM way split. A whole-way match allows up to 0.1 m at the ends. This checks geometry only."}


def coverage(assets, survey, boundaries, stages=None):
    rendered = defaultdict(list)
    folder = assets / "city-world/tiles"
    index = read(folder / "index.json")
    for x, z in index["tiles"]:
        for rank, width, pts, level, style, way, *_ in read(folder / f"{x}_{z}.json")["r"]:
            if style == 0 and way in survey.ways:
                rendered[way].append(LineString(pts))
    for alias, canonical in index.get("sourceWayAliases", {}).items():
        if int(alias) in survey.ways and canonical in rendered:
            rendered[int(alias)] = rendered[canonical]
    routes = read(assets / "local-streets/network.json")
    navigable = {routes["ways"][edge[2]][0] for edge in routes["edges"]}
    for link in read(assets/"city-world/network.json")["links"]:
        if link.get("suzhouBridge"):
            navigable.update(link["sourceWayIds"])
    for road in corridors(assets).values():
        navigable.update(road["ways"])
        if not road.get("navigationOneway"):
            navigable.update(road.get("opposingWayIds", []))
    envelopes = {
        way: shapely.union_all(pieces).buffer(1.35)
        for way, pieces in rendered.items()
    }

    registered=field_alignments(survey)
    def compare_axes(ways, boundary):
        total, matched = 0.0, 0.0
        full = 0
        alternatives={}
        for way in ways:
            axis = survey.ways[way][2].intersection(boundary)
            length = axis.length
            if length <= 0:
                continue
            covered = axis.intersection(envelopes[way]).length if way in envelopes else 0.0
            total += length
            matched += covered
            full += length - covered <= 0.1
            if length-covered>.1 and way in registered and way in envelopes:
                checked=registered[way].intersection(boundary)
                if checked.difference(envelopes[way]).length<=.1:
                    alternatives[str(way)]={"unmatchedSourceMetres":round(length-covered,2),
                                           "surveyedMetres":round(checked.length,2),"register":"gaohang-parcel-access.json"}
        return {
            "sourceCentrelineKm": round(total / 1000, 3),
            "matchingPaintedCentrelineKm": round(matched / 1000, 3),
            "waysWithWholeCentrelineMatched": full,
            "verifiedFieldAlignments":alternatives,
        }

    output = {}
    for region, poly in boundaries.items():
        mapped = {
            w for w, districts in survey.membership.items() if region in districts
        }
        public = {w for w in mapped if ground_way(survey.ways[w][0], w)}
        def reason(w):
            if w in stages["ambiguousVia"]:
                return "unresolvedViaWayOrNativeRouteRestriction"
            if w in stages["opposing"]:
                return "oppositeCarriagewayOwnedByRegisteredCourse"
            for key, issue in (
                ("paint", "noMotorPavementWithUsableWidth"),
                ("candidate", "noEligiblePairsAfterBarrierAccessAndSurfaceChecks"),
                ("clear", "insufficientVehicleClearance"),
                ("reached", "noCheckedConnectionToAnExistingGate"),
                ("signed", "noSignedEntranceAndReturnThroughCheckedRoads"),
            ):
                if w not in stages[key]:
                    return issue
            return "noNavigableSectionAfterFinalGateAndTurnChecks"

        missing = public - navigable
        output[REGIONS[region]] = {
            "motorWays": len(mapped),
            "motorWaysWithPaintedGeometry": len(mapped & rendered.keys()),
            **compare_axes(mapped, poly),
            "eligiblePublicGroundWays": len(public),
            "publicGroundWaysWithNavigableSection": len(public & navigable),
            "remainingPublicGroundWaysByReason": dict(
                Counter(reason(w) for w in missing)
            )
            if stages
            else None,
        }
    # Additional approach sections just outside the survey boundary retain
    # real widths at a joint without becoming roads inside the district count.
    mapped_all = {way for way,members in survey.membership.items() if members}
    public_all = {way for way in mapped_all if ground_way(survey.ways[way][0], way)}
    return {
        "uniqueWaysAcrossDistricts": {
            **compare_axes(mapped_all, shapely.union_all(list(boundaries.values()))),
            "motorWays": len(mapped_all),
            "motorWaysWithPaintedGeometry": len(mapped_all & rendered.keys()),
            "eligiblePublicGroundWays": len(public_all),
            "publicGroundWaysWithNavigableSection": len(public_all & navigable),
        },
        "snapshot": routes["source"]["snapshot"],
        "method": "Way counts include highways and service roads. Lengths are clipped to district polygons. Painted coverage requires a city tile motor ribbon with the same OSM ID or a recorded identical same-grade axis and a centreline within 1.35 m; race-course geometry has its own registration. The eligible public ground-way counts also include the verified road bridges and approach ramps. Navigable coverage counts a way when at least one section is in the local or main graph. Lengths and unique IDs use the union of the six boundaries, including Lujiazui only once. A whole centreline match allows up to 0.1 m of quantisation at its ends. Pavement data includes separately rendered bridge and tunnel alignments. A way can cross two district rows.",
        "districts": output,
    }


if __name__ == "__main__":
    import json

    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--pbf", required=True, type=Path)
    p.add_argument("--assets", type=Path, default=ROOT / "dist/assets")
    p.add_argument("--compare-update",type=Path,help="Also check a newer OSM extract against the actual same-layer geometry")
    p.add_argument("--review",type=Path,help="Provenance of geographically reviewed revisions applied to the base extract")
    p.add_argument(
        "--out", type=Path, default=ROOT / "tools/surveys/central-road-coverage.json"
    )
    p.add_argument(
        "--stages",
        type=Path,
        help="Stage report from build_local_street_network.py --audit-stages",
    )
    args = p.parse_args()
    boundaries = district_polygons()
    survey = RoadSurvey(boundaries)
    survey.apply_file(str(args.pbf), locations=True, idx="flex_mem")
    decision_stages=None
    if args.stages:
        stages=read(args.stages)
        decision_stages={k:set(stages[k]) for k in ("paint","candidate","clear","reached","signed","opposing","ambiguousVia")}
    report = coverage(
        args.assets,
        survey,
        boundaries,
        decision_stages,
    )
    import osmium
    with osmium.io.Reader(str(args.pbf)) as reader:
        timestamp=reader.header().get("osmosis_replication_timestamp")
    report["checkedExtract"]={"timestamp":timestamp,
                            "sha256":hashlib.sha256(args.pbf.read_bytes()).hexdigest()}
    if args.review:
        review=read(args.review)
        report["checkedExtract"]["reviewedOverlay"]={
            "baseTimestamp":review["originalSnapshot"],"baseSHA256":review["baseline"],
            "revisionTimestamp":review["reviewedSnapshot"],"revisionSHA256":review["latest"],
            "wayRecords":len(review["roads"]),"parcelWays":len(review["parcel"]),
            "register":args.review.name,
        }
    if args.compare_update:
        latest=RoadSurvey(boundaries)
        latest.apply_file(str(args.compare_update),locations=True,idx="flex_mem")
        update=compare_revision(args.assets,latest,shapely.union_all(list(boundaries.values())))
        with osmium.io.Reader(str(args.compare_update)) as reader:
            update["timestamp"]=reader.header().get("osmosis_replication_timestamp")
        update["sha256"]=hashlib.sha256(args.compare_update.read_bytes()).hexdigest()
        report["updatedExtract"]=update
    args.out.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n")
