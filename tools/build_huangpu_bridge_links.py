"""Register actual Huangpu crossing carriageways and the signed OSM ways linking
both banks to the existing local graph. Run after rebuilding the local network.
No XY intersection is a junction unless the source ways share the same node.
"""

from bisect import bisect_right
from math import dist, ceil
from pathlib import Path
import json
from bridge_cross_section import approach_edges, normal_fraction, paired_median

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "dist/assets"
ROADS = ROOT / "src/huangpu-bridge-roads.json"
SURVEY = ROOT / "tools/surveys/huangpu-bridge-links.json"


def dump(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n")


def interpolate(rows, x):
    i = max(0, min(len(rows) - 2, bisect_right(rows, (x, float("inf"))) - 1))
    a, y = rows[i]
    b, z = rows[i + 1]
    return y + (z - y) * max(0, min(1, (x - a) / (b - a)))


def street(tag):
    cls = tag["highway"]
    one = tag.get("oneway", "yes" if cls == "motorway" else "no") in (
        "yes",
        "1",
        "true",
        "-1",
    )
    fallback = 3 if cls in ("trunk", "motorway", "primary") else 2
    try:
        total = int(tag.get("lanes", 1 if cls.endswith("_link") else fallback))
    except ValueError:
        total = fallback
    f = total if one else max(1, (total + 1) // 2)
    r = 0 if one else max(1, total - f)
    try:
        width = float(tag.get("width", "").removesuffix(" m"))
    except ValueError:
        width = 0
    if not 3 <= width <= 46:
        width = max(
            5.6 if not one else 4.1,
            total * (3.55 if cls in ("trunk", "motorway") else 3.25) + 0.65,
        )
    y = (
        float(tag.get("layer", 0) or 0) * 5.45 + 0.1
        if tag.get("bridge") or tag.get("tunnel")
        else 0.1
    )
    return f, r, width, y


def make_link(identity, name, trace, survey, bridge, bank):
    coords = survey["nodes"]
    tags = survey["ways"]
    points = []
    widths = []
    node_heights = []
    stages = []
    way_ids = []
    own = set(bridge["carriageways"][bank]["ways"]) if bridge else set()
    profile = [tuple(row) for row in bridge["profile"]] if own else []
    if own:
        dx, dz = bridge["direction"]
        cx, cz = bridge["center"]
        half = bridge["mainLength"] * 0.5

        def project(p):
            x, z = p[0] - cx, p[1] - cz
            return x * dx + z * dz, z * dx - x * dz

        axes = [
            sorted(project(p) for p in lane["points"])
            for lane in bridge["carriageways"]
        ]
        station_axes = [tuple(zip(*axis)) for axis in axes]
    covered = []
    length = 0
    last_title = None
    last_road = None
    for i, (a, b, way) in enumerate(trace):
        p = coords[str(a)]
        q = coords[str(b)]
        tag = tags[str(way)]
        lanes, opposing, width, y = street(tag)
        title = tag.get(
            "name", name + "连接匝道" if not own else bridge["name"] + "匝道"
        )
        model = way in own
        cuts = [0, 1]
        road_length = dist(p, q)
        if model:
            p0, _ = project(p)
            p1, _ = project(q)
            side = 1 if bank == 0 else -1
            knots = [x for x, _ in profile] + [half, -half, half + 100, -half - 100]
            cuts = sorted(
                {
                    0,
                    1,
                    *[
                        (x - p0) / (p1 - p0)
                        for x in knots
                        if min(p0, p1) < x < max(p0, p1)
                    ],
                    *[
                        j / ceil(road_length / 12)
                        for j in range(1, ceil(road_length / 12))
                    ],
                }
            )
        for j, t in enumerate(cuts):
            x, z = [u + (v - u) * t for u, v in zip(p, q)]
            h = y
            left, right = -width / 2, width / 2
            f = lanes
            r = opposing
            if model:
                s, offset = project((x, z))
                # At a name boundary, choose the section that starts there in
                # the actual direction of travel, including westbound.
                ahead = s + (1e-5 if bank == 0 else -1e-5)
                title = (
                    bridge["name"]
                    if abs(ahead) <= half
                    else bridge["name"]
                    + (" · 浦西引桥" if ahead < 0 else " · 浦东引桥")
                )
                middle = (interpolate(axes[0], s) + interpolate(axes[1], s)) * 0.5
                edge = offset + side * (lanes * 1.77 + 0.45)
                inner = offset - side * (lanes * 1.77 + 0.30)
                mix = max(0, min(1, 1 - (abs(s) - half) / 100))
                outer = (
                    12.25 if bridge["name"] == "卢浦大桥" and abs(s) <= half else 12.2
                )
                edge += mix * (middle + side * outer - edge)
                inner += mix * (middle - inner)
                if (inner - middle) * side < 0:
                    inner = middle
                center = (inner + edge) * 0.5
                x, z = cx + dx * s - dz * center, cz + dz * s + dx * center
                cosine = normal_fraction(*station_axes[bank], s)
                if abs(s) > half:
                    inner, edge = approach_edges(inner, edge, middle, side, lanes, cosine, mix)
                left = (inner - center) * side * cosine
                right = (edge - center) * side * cosine
                if cosine < .96 and abs(s) > half:
                    median = paired_median(axes[1 - bank], s, offset, center, side, cosine)
                    outward = max(0, median - left) * min(1, (.96 - cosine) / .1)
                    left += outward
                    right += outward
                h = interpolate(profile, s)
                r = 0
            point = [round(x, 2), round(z, 2)]
            if i and j == 0:
                # Same OSM node, at the model's subtly offset carriageway centre.
                # Make both parts own the same seam. There is no lateral stub.
                if model and last_road not in own:
                    length += dist(points[-2], point) - dist(points[-2], points[-1])
                    points[-1] = point
                    node_heights[-1] = [length, h, True]
                    widths[-1][0] = length
                if last_road in own and not model:
                    h = node_heights[-1][1]
            elif not points or points[-1] != point:
                length += dist(points[-1], point) if points else 0
                points.append(point)
                node_heights.append([length, h, model])
                widths.append([length, left, right, f, r, 0.24, 0.24, 0])
            else:
                continue
            if j == 0:
                widths[-1] = [length, left, right, f, r, 0.24, 0.24, 0]
            if title != last_title:
                if stages and stages[-1][0] == round(length, 3):
                    stages.pop()
                stages.append([round(length, 3), title])
                last_title = title
            if model:
                covered.append(length)
        last_road = way
        way_ids.append(way)
    # Grade successive non-model ramp nodes towards the measured approach. The
    # layer value is an ordering tag, not a vertical cliff at the next OSM node.
    node_heights[0][1] = node_heights[-1][1] = 0.1
    heights = [r[1] for r in node_heights]
    max_grade = 0.057
    for seq in [range(1, len(heights)), range(len(heights) - 2, -1, -1)] * 2:
        step = seq.step
        for i in seq:
            j = i - step
            s, h, fixed = node_heights[i]
            limit = abs(s - node_heights[j][0]) * max_grade
            if fixed or i in (0, len(heights) - 1):
                continue
            heights[i] = min(heights[j] + limit, max(heights[j] - limit, heights[i]))
    # A long straight urban bridge over a creek uses an inferred short crest;
    # carriageways surveyed for the city GLBs use their actual profile knots.
    rows = [[round(s, 3), round(h, 3)] for (s, _, _), h in zip(node_heights, heights)]
    sections = []
    previous = None
    for row, (_, h) in zip(widths, rows):
        s, l, r, f, op, *_ = row
        kind = "elevated" if h > 2.5 else "street"
        key = (kind, f + op)
        if key != previous:
            sections.append([round(s, 3), kind, round((r - l) * 0.5, 3), f + op])
            previous = key
        row[:3] = [round(v, 3) for v in row[:3]]
    # A five-lane arterial feeding one exit retains all its lanes up to
    # the fork. Restrict the width transition to the side with fewer lanes.
    # Otherwise interpolation pinches a full link into a single lane.
    knots = []
    for i, (a, b) in enumerate(zip(widths, widths[1:])):
        knots.append(a)
        an, bn = a[3] + a[4], b[3] + b[4]
        if an == bn or b[0] - a[0] < .1:
            continue
        if an < bn:
            start = max(a[0], b[0] - 16)
            if start > a[0]:
                knots.append([start, *a[1:]])
        elif b[2] - b[1] < an * 2.8:
            # The wider pavement ends at the split node. Start the narrower
            # lane group there and resolve its width over the first few metres.
            edge = [b[0], *a[1:3], *b[3:]]
            if i + 2 < len(widths):
                end = min(b[0] + 16, (b[0] + widths[i + 2][0]) / 2)
                b[0] = round(end, 3)
                knots.append(edge)
            else:
                knots.append([round(b[0] - .01, 3), *a[1:]])
    widths = knots + [widths[-1]]
    result = dict(
        id=identity,
        name=name,
        **{"from": {"streetNode": trace[0][0]}, "to": {"streetNode": trace[-1][1]}},
        points=points,
        length=round(length, 3),
        heights=rows,
        stages=stages,
        sections=sections,
        carriageway={"rows": widths},
        sourceWayIds=list(dict.fromkeys(way_ids)),
        navigationOneway=True,
        source="https://www.openstreetmap.org/copyright",
    )
    if covered:
        result["modelDeck"] = [round(min(covered), 3), round(max(covered), 3)]
        result["modelLandmark"] = identity.split("-")[0] + "-bridge"
    return result


def add_crossings(world):
    src = json.loads(SURVEY.read_bytes())
    bridges = json.loads(ROADS.read_bytes())
    links = []
    for key in ["yangpu", "lupu"]:
        for bank, (suffix, direction) in enumerate(
            [("eastbound", "浦东"), ("westbound", "浦西")]
        ):
            links.append(
                make_link(
                    key + "-" + suffix,
                    bridges[key]["name"] + " · 往" + direction,
                    src["traces"][key + str(bank)],
                    src,
                    bridges[key],
                    bank,
                )
            )
    ids = {link["id"] for link in links}
    world["links"] = [link for link in world["links"] if link["id"] not in ids] + links
    return world


def add_crossing_ports(local, links):
    crossings = [link for link in links if "modelDeck" in link]
    ids = {v["id"] for v in crossings}
    # Each published bridge route includes several kilometres of city streets
    # on its banks. Keep real intersection gates that the geometry sampler
    # matched to these streets, while keeping the elevated spans isolated.
    survey = json.loads(SURVEY.read_bytes())
    eligible = {}
    for link in crossings:
        k = link["id"]
        name, direction = k.split("-")
        trace = survey["traces"][name + ("0" if direction == "eastbound" else "1")]
        ground = set()
        for left, right in zip(trace,trace[1:]):
            if left[1] != right[0]:
                raise ValueError(f"Broken source trace for {k}")
            tags = [survey["ways"][str(seg[2])] for seg in (left,right)]
            # A street and a slip road may meet at the same surface junction.
            on_ground = all(t.get(key,"") in {"","0","no"}
                            for t in tags for key in ("bridge","tunnel","layer","covered"))
            has_street = any(t.get("highway") in {"primary","secondary","tertiary","residential","unclassified"}
                             for t in tags)
            if on_ground and has_street:
                ground.add(left[1])
        eligible[k] = (ground,link["modelDeck"])
    nodes = {n[2]: i for i, n in enumerate(local["nodes"])}
    def keep(port):
        n, m, dm, cm, error = port
        k = local["main"][m]
        if k not in eligible:
            return True
        ground, (begin,end) = eligible[k]
        return (local["nodes"][n][2] in ground and -.22 <= cm/100 <= .4
                and error <= 275 and not begin-3 <= dm/10 <= end+3)
    local["ports"] = [g for g in local["ports"] if keep(g)]
    local["lanePorts"] = [
        g for g in local.get("lanePorts", []) if local["main"][g[1]] not in ids
    ]
    for link in crossings:
        k = link["id"]
        if k not in local["main"]:
            local["main"].append(k)
        for end, station in [("from", 0), ("to", link["length"])]:
            local["ports"].append(
                [
                    nodes[link[end]["streetNode"]],
                    local["main"].index(k),
                    round(station * 10),
                    10,
                    0,
                ]
            )
    return local


if __name__ == "__main__":
    world_file = ASSETS / "city-world/network.json"
    local_file = ASSETS / "local-streets/network.json"
    world = add_crossings(json.loads(world_file.read_bytes()))
    local = add_crossing_ports(json.loads(local_file.read_bytes()), world["links"])
    dump(world_file, world)
    dump(local_file, local)
