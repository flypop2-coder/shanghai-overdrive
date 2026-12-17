"""Compile locally surveyed, single-carriageway widths for the city connectors.

Keep vehicle lanes, paved shoulders and the independently modelled opposite road
separate. Longitudinal controls refer to this project's OSM centreline, in metres.
Source imagery stays on the survey provider. Only the numeric readings travel.
"""
from bisect import bisect_right
from math import ceil
from functools import cache
from pathlib import Path
import json

ORTHO = "https://map4.shanghai-map.net/arcgis/rest/services/shyx2024/MapServer"
MAINT = "https://jpg.zfcg.sh.gov.cn/sh-gov-open-doc/1108QZ/8d363cbd-6745-4540-8f30-2003dcb26e07.pdf#page=25"
S6 = "https://www.shanghai.gov.cn/nw45144/20200916/0001-45144_61275.html"
VIADUCT = "https://www.suog.cn/site/service_business/4"
YANGGUANG = "https://jtw.sh.gov.cn/zxzfxx/20250318/841d57cb7b8442a2ba43e34f81811d02.html"
POLICE = "https://travel.cnr.cn/list/20160615/t20160615_522403008.shtml"

# Each tuple contains the limits of the local survey, lanes in this direction,
# two fallback taper lengths, then (distance, paved width, left and right
# margins). A margin is asphalt beyond the motor-lane edge stripe. Alignment on
# viaducts is kept centred: oblique-image parallax shifts the deck laterally.
DATA = {
    "jiading-pit": (
        296367041, [S6, ORTHO],
        "沪翔高速单幅三车道。扣除两侧桥栏，右侧应急路肩单独划线。航片桥面有视差，保留既有道路中心线。",
        [(2440, 9235, 3, 45, 65, [
            (2510, 15.6, .85, 3.5), (2700, 15.8, .9, 3.65),
            (3100, 15.7, .85, 3.6), (3750, 16.0, 1.0, 3.75),
            (4400, 15.5, .8, 3.45), (5100, 15.9, .95, 3.7),
            (6700, 15.8, .9, 3.65), (8500, 15.7, .85, 3.6),
        ])]),
    "disney-resort": (
        295357852, [MAINT, ORTHO],
        "沪芦高速康桥段单幅。主线四条通行道；分流后的外侧独立枝路按两道建模，内侧平行枝路和两幅间的隔离区另计。",
        [(1308, 2380, 4, 65, 45, [
            (1400, 16.0, .55, .85), (1450, 16.3, .6, 1.1),
            (1780, 16.1, .6, .9), (2190, 16.5, .65, 1.25),
            (2320, 16.2, .6, 1.0),
        ]),
         (2480, 3175, 2, 45, 45, [
             (2590, 8.65, .45, .8), (3060, 8.8, .45, .95),
         ])]),
    "shendi-pudong": (
        411063505, [YANGGUANG, ORTHO, POLICE],
        "阳光大道东入口，中间绿化实体分幅；单向三条车道。路口、桥头和中央绿带分别核对。",
        [(1646, 2190, 3, 25, 28, [
            (1680, 10.8, .3, .45), (1780, 11.55, .4, .65),
            (1890, 10.85, .35, .45), (2020, 10.8, .3, .45),
            (2105, 11.55, .4, .65),
        ])]),
    "hongqiao-hub": (
        1290456014, [VIADUCT, ORTHO],
        "虹桥段延安高架单幅三车道。以桥栏内侧为宽度边界，退出主线之前回接匝道原断面。",
        [(630, 2260, 3, 36, 40, [
            (750, 12.15, .6, .9), (950, 12.35, .65, 1.05),
            (1300, 12.15, .6, .9), (1750, 12.2, .6, .95),
            (2050, 11.9, .5, .75),
        ])]),
    "yingbin-s1": (
        369866104, [MAINT, ORTHO],
        "迎宾高速四车道路段，原图均标明无应急路肩。短跨线桥保留两侧铺装余宽，同一主线不随高架分类骤缩。",
        [(3100, 3650, 4, 30, 30, [
            (3200, 15.55, .4, .55), (3500, 15.65, .45, .6),
         ]),
         (5950, 6550, 4, 30, 30, [
             (6053, 15.9, .5, .8), (6250, 16.05, .55, .9), (6487, 15.9, .5, .8),
         ]),
         (7850, 8435, 4, 30, 18, [
             (7982, 15.65, .45, .6), (8050, 15.65, .45, .6), (8360, 15.7, .45, .65),
         ]),
         (10025, 10570, 4, 30, 26, [
             (10120, 15.55, .4, .55), (10300, 15.55, .4, .55), (10470, 15.6, .4, .6),
         ])]),
}


@cache
def _elevated_registry():
    file = Path(__file__).parent / 'surveys/elevated-road-sections.json'
    return json.loads(file.read_text())


def _registered_edge(link, station):
    """Sample the same paved bed as the adjoining directional OSM segment."""
    for a, b, way, lo, hi in link.get('elevatedWayRuns', []):
        if not a <= station <= b:
            continue
        survey = _elevated_registry()
        entry = survey['ways'][str(way)]
        start = end = survey['profiles'][entry[0]]
        t = 0
        if len(entry) > 2:
            controls = entry[2]
            along = 10 * (lo + (hi-lo) * (station-a)/(b-a))
            i = 2 * max(0, bisect_right(controls[::2], along) - 1)
            start = end = survey['profiles'][controls[i+1]]
            if i+2 < len(controls):
                end = survey['profiles'][controls[i+3]]
                t = max(0, min(1, (along-controls[i])/(controls[i+2]-controls[i])))
        def dims(row):
            return (sum(row[5:])+row[2]+row[3],row[2],row[3])
        width, left, right = [(v+(w-v)*t)/100 for v,w in zip(dims(start),dims(end))]
        if hi < lo:
            left, right = right, left
        return width, sum(start[:2]), left, right
    return None


def refresh_registered_profiles(network_path):
    # Network construction initially precedes the OSM way registry. Once the
    # ways are registered, anchor both ends of each local survey to that deck.
    _elevated_registry.cache_clear()
    network = json.loads(network_path.read_text())
    changed = False
    for link in network['links']:
        if not link.get('elevatedWayRuns') or link['id'] not in DATA:
            continue
        measured = make_connector_survey(link)
        if measured and measured != link.get('carriageway'):
            link['carriageway'] = measured
            changed = True
    if changed:
        network_path.write_text(json.dumps(network, separators=(',', ':'), ensure_ascii=False) + '\n')


def make_connector_survey(link):
    entry = DATA.get(link['id'])
    if not entry:
        return None
    anchor, sources, note, spans = entry
    # A regenerated network may follow a different motorway than this survey.
    if anchor not in link['sourceWayIds']:
        return None
    sections = link['sections']
    starts = [section[0] for section in sections]

    def original(s):
        registered = _registered_edge(link,s)
        if registered:
            return registered
        i = max(0, bisect_right(starts, s) - 1)
        current = sections[i]
        width = 2 * current[2]
        if i + 1 < len(sections):
            next_s, _, next_half, _ = sections[i + 1]
            taper = min(32, (next_s - current[0]) * .45, abs(next_half - current[2]) * 5.5)
            if taper and s > next_s - taper:
                t = max(0, min(1, (s - next_s + taper) / taper))
                width += (2 * next_half - width) * t * t * (3 - 2 * t)
        return width, current[3], 0, 0

    rows, ranges, tapers = [], [], []
    for start, end, lanes, ramp_in, ramp_out, samples in spans:
        if not (0 <= start < end <= link['length']):
            raise ValueError(f"Length changed for surveyed connector {link['id']}")
        start_width, in_lanes, in_left, in_right = original(start)
        end_width, out_lanes, out_left, out_right = original(end)
        inner_start, inner_end = start + ramp_in, end - ramp_out
        inside = [row for row in samples if inner_start < row[0] < inner_end]
        control = [(start, start_width, in_left, in_right), (inner_start, *samples[0][1:]),
                   *inside, (inner_end, *samples[-1][1:]), (end, end_width, out_left, out_right)]
        stations = {x[0] for x in control}
        # The renderer interpolates pavement edges. Subdivide the overlap with the
        # legacy width and its shoulders to make their position continuous as well.
        for a, b in zip(control, control[1:]):
            delta = b[0] - a[0]
            needs_sampling = a[0] == start or b[0] == end
            parts = ceil(delta / (3 if needs_sampling else 72))
            stations.update(round(a[0] + delta * step / parts, 3) for step in range(1, parts))
        ranges.append([start, end])
        for a, b, before, after in [(start, inner_start, in_lanes, lanes),
                                    (inner_end, end, lanes, out_lanes)]:
            if before != after:
                tapers.append([a, b, 'right', int(before > after), int(after > before), max(before, after)])
        control_s = [row[0] for row in control]
        for s in sorted(stations):
            i = max(0, bisect_right(control_s, s) - 1)
            a, b = control[i], control[min(i+1, len(control)-1)]
            t = (s - a[0]) / (b[0] - a[0]) if b[0] != a[0] else 0
            if a[0] == start or b[0] == end:
                t = t * t * (3 - 2 * t)
            width, lm, rm = [a[j] + (b[j] - a[j]) * t for j in range(1, 4)]
            count = max(in_lanes, lanes) if s < inner_start else max(out_lanes, lanes) if s >= inner_end else lanes
            rows.append([s, round(-width/2, 4), round(width/2, 4), count, 0, round(lm, 3), round(rm, 3), 0])
    return {'ranges': ranges, 'rows': rows, 'laneTapers': tapers, 'sources': sources, 'accuracy': note}


if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('network', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    links = json.loads(args.network.read_text())['links']
    profiles = {link['id']: profile for link in links if (profile := make_connector_survey(link))}
    args.output.write_text(json.dumps(profiles, separators=(',', ':'), ensure_ascii=False) + '\n')
