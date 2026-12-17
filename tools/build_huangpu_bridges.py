"""Reconstruct Yangpu, Lupu and Xupu in the city's east/south metre frame.
The surveyed OSM carriageways and dimensions are in src/huangpu-bridge-roads.json;
the photo and engineering references are in assets/shanghai/bridges/huangpu.html.
Run from the project root with the standard model-building Python dependencies.
"""

from bisect import bisect_right
import hashlib
import io
import json
import math
import os
from pathlib import Path
import subprocess
from shapely import STRtree
from shapely.geometry import LineString, Point, Polygon
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from build_pudong_residences import ResidentialMesh
from bridge_cross_section import approach_edges, normal_fraction
from build_huangpu_bridge_links import add_crossings
from functools import cache

ASSETS = Path("dist/assets")
DATA = json.loads(Path("src/huangpu-bridge-roads.json").read_text())
DEST = ASSETS / "shanghai/bridges"


def register(assets, entries):
    by_id = {entry["id"]: entry for entry in entries}
    file = assets / "shanghai/bridges/huangpu.json"
    for entry in json.loads(file.read_text())["entries"]:
        if entry["id"] in by_id:
            by_id[entry["id"]].clear()
            by_id[entry["id"]].update(entry)
        else:
            entries.append(entry)


@cache
def wheel_paths():
    generated = add_crossings({"links": []})
    output = subprocess.check_output(["node", "tools/huangpu-bridge-wheel-paths.mjs"],
                                     input=json.dumps(generated).encode())
    return {key: np.array(rows).T for key, rows in json.loads(output).items()}


class Bridge:
    def __init__(self, key, data):
        self.key, self.data = key, data
        self.origin = np.array(data["center"])
        self.u = np.array(data["direction"])
        self.n = np.array([-self.u[1], self.u[0]])
        self.half = data["mainLength"] / 2
        self.width = data["width"]
        self.span = data["mainSpan"]
        self.name = data["name"]
        self.m = ResidentialMesh(
            dict(name=self.name, origin=self.origin, id=key, district="黄浦江跨江大桥")
        )
        self.lamp_heads = []
        self.road_axis = None
        self.axes = []
        self.bounds = []
        for road in data["carriageways"]:
            p = np.array(road["points"])
            st = (p - self.origin) @ self.u
            offset = (p - self.origin) @ self.n
            lanes = [
                road["lanes"][max(0, bisect_right(road["starts"], i) - 1)]
                for i in range(len(p))
            ]
            assert all((np.diff(st) > 0)) or all((np.diff(st) < 0)), (
                "nonmonotonic approach"
            )
            if st[-1] < st[0]:
                st, offset, lanes = st[::-1], offset[::-1], lanes[::-1]
            self.axes.append((st, offset, lanes))
            self.bounds.extend(road["points"])
        self.mat("沥青桥面", "#484748", rough=0.97, walk="asphalt")
        self.mat("防撞墙", "#aaa99f")
        self.mat("桥面标线", "#bdbab0")
        self.mat("钢箱梁", "#707c7e")
        self.mat("桥墩", "#a69f93")
        self.mat("灰钢护栏", "#a6aaab")
        self.mat("检修道", "#b0aca2", walk="stone")
        self.mat("灯罩", "#e3d9b7", em="#ffe7bc")
        self.mat("钢索", "#c7c9c6", em="#807e72")
        self.mat("锚具", "#717575")
        self.mat("平台", "#858b8b")
        self.mat(
            "桥塔",
            "#a8302f" if key == "yangpu" else "#d2d3cf",
            em="#c44b42" if key == "yangpu" else "#8ca3ba",
        )
        self.mat(
            "梁侧洗墙",
            "#a9453a" if key == "yangpu" else "#7d8492",
            em="#e35a39" if key == "yangpu" else "#779abf",
        )
        self.mat("拱肋", "#dfdcd2", em="#b9afa0")

    def mat(self, name, color, em=None, rough=0.62, walk=None):
        self.m.material(name, color, rough=rough, emissive=em)
        if walk:
            self.m.materials[name]["extras"] = {"walkSurface": walk}

    def grade(self, s):
        p = self.data["profile"]
        return float(np.interp(s, [v[0] for v in p], [v[1] for v in p]))

    def center_offset(self, s):
        if not self.axes:
            return 0
        return sum(np.interp(s, st, off) for st, off, _ in self.axes) * 0.5

    def pos(self, s, t, h):
        x, z = self.origin + self.u * s + self.n * t
        if self.road_axis is not None and abs(s) > self.half:
            st, off, _ = self.axes[self.road_axis]
            cosine = normal_fraction(st, off, s)
            # At a bend the GLB slice must follow the game's wheel paths.
            # The especially tight eastern Lupu approach turns almost 80°.
            blend = max(0, min(1, (.98 - cosine) / .1))
            if blend:
                stations, lx, lz, rx, rz = self.wheel_frame
                inside, outside, _ = self.carriageway_section(self.road_axis, s)
                across = (t - inside) / (outside - inside)
                left = np.array([np.interp(s, stations, lx), np.interp(s, stations, lz)])
                right = np.array([np.interp(s, stations, rx), np.interp(s, stations, rz)])
                corrected = left + (right - left) * across
                x += (corrected[0] - x) * blend
                z += (corrected[1] - z) * blend
        return (x, h, z)

    def quad(self, mat, *pts):
        self.m.quad(mat, *(self.pos(*p) for p in pts))

    def ring(self, mat, station, t, h, dx, dz, dx2, dz2, h2, t2=None):
        def level(t, y, a, b):
            return [
                (station + i * a / 2, t + j * b / 2, y)
                for i, j in [(-1, -1), (1, -1), (1, 1), (-1, 1)]
            ]

        a, b = level(t, h, dx, dz), level(t if t2 is None else t2, h2, dx2, dz2)
        self.quad(mat, *a[::-1])
        self.quad(mat, *b)
        for i in range(4):
            self.quad(mat, a[i - 1], a[i], b[i], b[i - 1])

    def beam(self, mat, a, b, width, height=None, rounds=4):
        # In local (s,t,y), define an orthogonal section even on inclined stays.
        a = np.array(a)
        b = np.array(b)
        v = b - a
        v = v / np.linalg.norm(v)
        w = np.cross(v, [0, 0, 1])
        if np.linalg.norm(w) < 0.001:
            w = np.array([0.0, 1.0, 0.0])
        else:
            w = w / np.linalg.norm(w)
        up = np.cross(w, v)
        height = width if height is None else height
        if rounds == 4:
            corners = [
                w * x * width / 2 + up * y * height / 2
                for x, y in [(-1, -1), (1, -1), (1, 1), (-1, 1)]
            ]
        else:
            corners = [
                w * math.cos(i * math.tau / rounds) * width / 2
                + up * math.sin(i * math.tau / rounds) * height / 2
                for i in range(rounds)
            ]
        for i, q in enumerate(corners):
            p = corners[i - 1]
            self.quad(mat, a + p, a + q, b + q, b + p)

    def ribbon(self, mat, s, t, left, right, next_left, next_right, dh):
        self.quad(
            mat,
            (s, right, self.grade(s) + dh),
            (t, next_right, self.grade(t) + dh),
            (t, next_left, self.grade(t) + dh),
            (s, left, self.grade(s) + dh),
        )

    def carriageway_section(self, index, s):
        st, off, lanes = self.axes[index]
        side = 1 if index == 0 else -1
        t = np.interp(s, st, off)
        n = lanes[min(len(lanes) - 1, max(0, bisect_right(st, s) - 1))]
        middle = self.center_offset(s)
        # A paired bridge merges at the central concrete separator. On
        # diverging ramps the edges follow their own surveyed lane groups.
        if abs(s) <= self.half:
            edge = middle + side * (12.25 if self.key == "lupu" else 12.2)
            inner = middle
        else:
            edge = t + side * (n * 1.77 + 0.45)
            inner = t - side * (n * 1.77 + 0.3)
            blend = max(0, 1 - (abs(s) - self.half) / 100)
            edge += blend * (middle + side * 12.2 - edge)
            inner += blend * (middle - inner)
            if (inner - middle) * side < 0:
                inner = middle
            cosine = normal_fraction(st, off, s)
            inner, edge = approach_edges(inner, edge, middle, side, n, cosine, blend)
        return inner, edge, n

    def roadway(self):
        for index, (st, _, _) in enumerate(self.axes):
            side = 1 if index == 0 else -1
            self.road_axis = index
            direction = "eastbound" if index == 0 else "westbound"
            self.wheel_frame = wheel_paths()[self.key + "-" + direction]

            def section(s):
                return self.carriageway_section(index, s)

            # Force a cut at every horizontal bend and vertical grade change.
            cuts = sorted(
                {
                    *st,
                    *(s + delta for s in st[1:-1] if abs(s) > self.half
                      and normal_fraction(st, self.axes[index][1], s) < .85
                      for delta in (-1, 1) if st[0] < s + delta < st[-1]),
                    *(s for s, h in self.data["profile"] if st[0] < s < st[-1]),
                    *np.arange(math.ceil(st[0] / 24) * 24, st[-1], 24),
                }
            )
            for s, t in zip(cuts, cuts[1:]):
                if t - s < 0.005:
                    continue
                inner, edge, n = section(s)
                end_inner, end_edge, _ = section(t)
                self.ribbon("沥青桥面", s, t, inner, edge, end_inner, end_edge, 0)

                def stripe(l, r, dh=0.021):
                    self.ribbon(
                        "桥面标线", s, t, l - 0.075, l + 0.075, r - 0.075, r + 0.075, dh
                    )

                stripe(edge - side * 0.32, end_edge - side * 0.32)
                stripe(inner + side * 0.32, end_inner + side * 0.32)
                for start in range(math.floor(s / 12) * 12, math.ceil(t / 12) * 12, 12):
                    a, b = max(s, start), min(t, start + 5)
                    if b - a < 0.01:
                        continue
                    ia, ea, _ = section(a)
                    ib, eb, _ = section(b)
                    for j in range(1, n):
                        u = ia + (ea - ia) * j / n
                        v = ib + (eb - ib) * j / n
                        self.ribbon(
                            "桥面标线",
                            a,
                            b,
                            u - 0.075,
                            u + 0.075,
                            v - 0.075,
                            v + 0.075,
                            0.028,
                        )
                if index == 0 or (inner - self.center_offset(s)) * side > 1:
                    self.beam(
                        "防撞墙",
                        (s, inner, self.grade(s) + 0.49),
                        (t, end_inner, self.grade(t) + 0.49),
                        0.46,
                        0.98,
                    )
                extra = max(
                    0,
                    (self.width / 2 - 12.2)
                    * min(1, max(0, (self.half + 45 - abs((s + t) / 2)) / 45)),
                )
                if extra > 0.05:
                    self.ribbon(
                        "检修道",
                        s,
                        t,
                        edge,
                        edge + side * extra,
                        end_edge,
                        end_edge + side * extra,
                        0.15,
                    )
                l = edge + side * extra
                r = end_edge + side * extra
                # Build the girder from the same four deck corners so its upper
                # face stays below the pavement on a banked or curved approach.
                for depth in (-.16, -2.40):
                    self.ribbon("钢箱梁", s, t, inner, l, end_inner, r, depth)
                for a, b in ((inner, end_inner), (l, r)):
                    self.quad("钢箱梁", (s, a, self.grade(s) - .16),
                              (t, b, self.grade(t) - .16), (t, b, self.grade(t) - 2.40),
                              (s, a, self.grade(s) - 2.40))
                self.beam(
                    "防撞墙",
                    (s, edge, self.grade(s) + 0.39),
                    (t, end_edge, self.grade(t) + 0.39),
                    0.34,
                    0.78,
                )
                if extra > 1:
                    self.beam(
                        "灰钢护栏",
                        (s, l - side * 0.14, self.grade(s) + 1.18),
                        (t, r - side * 0.14, self.grade(t) + 1.18),
                        0.10,
                        0.13,
                    )
                if abs((s + t) / 2) < self.half:
                    self.beam(
                        "梁侧洗墙",
                        (s, l, self.grade(s) - 0.24),
                        (t, r, self.grade(t) - 0.24),
                        0.13,
                        0.16,
                    )
                if (
                    math.floor((t + 0.0001) / 8) > math.floor((s + 0.0001) / 8)
                    and extra > 1
                ):
                    self.beam(
                        "灰钢护栏",
                        (t, r - side * 0.14, self.grade(t) + 0.1),
                        (t, r - side * 0.14, self.grade(t) + 1.18),
                        0.1,
                    )
            if index == 0:
                for s in np.arange(math.ceil(st[0] / 40) * 40, st[-1], 40):
                    inner, _, _ = section(s)
                    h = self.grade(s)
                    self.beam(
                        "灰钢护栏",
                        (s, inner, h + 0.8),
                        (s, inner, h + 10),
                        0.16,
                        0.16,
                        6,
                    )
                    for sign in [-1, 1]:
                        self.beam(
                            "灰钢护栏",
                            (s, inner, h + 9.7),
                            (s, inner + sign * 2.55, h + 10.45),
                            0.095,
                        )
                        lateral = inner + sign * 2.55
                        half_inner, half_outer, _ = self.carriageway_section(
                            0 if sign > 0 else 1, s
                        )
                        a = self.pos(s - .44, lateral, h + 10.4)
                        b = self.pos(s + .44, lateral, h + 10.4)
                        x, z = (a[0] + b[0]) / 2, (a[2] + b[2]) / 2
                        aim = self.n * (
                            1 if (half_outer + half_inner) / 2 >= lateral else -1
                        )
                        self.lamp_heads.append(
                            [
                                round(x, 3),
                                round(z, 3),
                                round(h, 3),
                                round(aim[0], 6),
                                round(aim[1], 6),
                                round(abs(half_outer - half_inner) * normal_fraction(*self.axes[0 if sign > 0 else 1][:2], s), 3),
                            ]
                        )
                        self.beam(
                            "灯罩",
                            (s - 0.44, lateral, h + 10.4),
                            (s + 0.44, lateral, h + 10.4),
                            0.31,
                            0.13,
                        )

        self.road_axis = None

    def approach_piers(self):
        # Piers are grouped by deck instead of placing columns under every lane.
        # Survey polygons leave intersecting streets, waterways and buildings open.
        x0, z0 = np.min(self.bounds, axis=0) - 55
        x1, z1 = np.max(self.bounds, axis=0) + 55
        exclusions = []
        own = {way for lane in self.data["carriageways"] for way in lane["ways"]}
        for x in range(math.floor(x0 / 1024), math.floor(x1 / 1024) + 1):
            for z in range(math.floor(z0 / 1024), math.floor(z1 / 1024) + 1):
                file = ASSETS / f"city-world/tiles/{x}_{z}.json"
                if not file.exists():
                    continue
                tile = json.loads(file.read_text())
                for _, width, points, layer, _, way in tile["r"]:
                    if way not in own and layer >= 0 and len(points) > 1:
                        exclusions.append(LineString(points).buffer(width / 2 + 0.65))
                for _, ring, _, _, holes, *_ in tile["b"]:
                    exclusions.append(Polygon(ring, holes).buffer(0.5))
                for ring, holes in tile["w"]:
                    exclusions.append(Polygon(ring, holes))
        avoid = STRtree(exclusions)
        number = 0
        for side in [-1, 1]:
            extent = max(abs(st[0] if side < 0 else st[-1]) for st, _, _ in self.axes)
            for distance in np.arange(self.half + 37, extent, 41):
                for shift in [0, -5, 5, -10, 10]:
                    s = (distance + shift) * side
                    y = self.grade(s)
                    if y < 9:
                        continue
                    ts = [
                        np.interp(s, st, off)
                        for st, off, _ in self.axes
                        if st[0] < s < st[-1]
                    ]
                    if not ts:
                        continue
                    groups = (
                        [ts]
                        if len(ts) == 2 and abs(ts[0] - ts[1]) < 24
                        else [[t] for t in ts]
                    )
                    added = 0
                    for group in groups:
                        mid = sum(group) / len(group)
                        cap = min(25, max(9, max(group) - min(group) + 7))
                        for delta in [0, -2.2, 2.2, -4.2, 4.2]:
                            x, z = self.origin + self.u * s + self.n * (mid + delta)
                            if len(
                                avoid.query(
                                    Point(x, z).buffer(2.65), predicate="intersects"
                                )
                            ):
                                continue
                            self.ring(
                                "桥墩", s, mid + delta, 0, 2.8, 3.1, 2.8, 3.1, y - 6.6
                            )
                            self.ring(
                                "桥墩",
                                s,
                                mid + delta,
                                y - 6.6,
                                2.8,
                                3.1,
                                3.0,
                                cap,
                                y - 3.7,
                                mid,
                            )
                            self.ring(
                                "桥墩", s, mid, y - 3.7, 3.0, cap, 3.0, cap, y - 2.4
                            )
                            added += 1
                            break
                    if added:
                        number += added
                        break
        print(self.name, "ground-clear approach bents:", number)

    def caption(self, s, cy, h, width, height, color):
        # The name plates are original lettering rendered on the beam faces.
        name = "桥名 · " + self.name
        if name not in self.m.materials:
            vertical = self.key == "yangpu"
            img = Image.new(
                "RGBA", (128, 512) if vertical else (512, 128), (255, 255, 255, 0)
            )
            font = None
            for path in [
                "/System/Library/Fonts/Hiragino Sans GB.ttc",
                "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc",
            ]:
                if Path(path).is_file():
                    font = ImageFont.truetype(path, 105)
                    break
            if not font:
                raise RuntimeError(
                    "Place a CJK font at one of the model builder font paths"
                )
            pen = ImageDraw.Draw(img)
            if vertical:
                for i, char in enumerate(self.name):
                    pen.text(
                        (64, 64 + 128 * i), char, font=font, anchor="mm", fill=color
                    )
            else:
                pen.text((256, 61), self.name, font=font, anchor="mm", fill=color)
            f = io.BytesIO()
            img.save(f, format="PNG")
            self.m.material(name, texture=f.getvalue())
            self.m.materials[name]["alphaMode"] = "MASK"
            self.m.materials[name]["alphaCutoff"] = 0.43
        for sign in [-1, 1]:
            x = s + sign * (3.47 if self.key == "yangpu" else 2.72)
            pts = [
                self.pos(x, cy + t * sign, h + y)
                for t, y in [
                    (-width / 2, -height / 2),
                    (width / 2, -height / 2),
                    (width / 2, height / 2),
                    (-width / 2, height / 2),
                ]
            ]
            self.m.face(name, pts, [0, 1, 2, 0, 2, 3], [(0, 1), (1, 1), (1, 0), (0, 0)])

    def stayed(self):
        red = self.key == "yangpu"
        count = 32 if red else 30
        for s in [-self.span / 2, self.span / 2]:
            cy = self.center_offset(s)
            deck = self.grade(s)
            width = self.width / 2
            for sign in [-1, 1]:
                # Yangpu opens from a shared footing into the lower diamond,
                # then merges into the red anchor head. Xupu has a through-slot.
                profile = (
                    [
                        (0, 8, 10, 6),
                        (deck - 3, 18.8, 7.4, 5.1),
                        (deck + 3, 18.8, 7.4, 5.1),
                        (130, 3.7, 6.1, 4.7),
                        (145, 2.2, 5.7, 4.4),
                    ]
                    if red
                    else [
                        (0, 26.8, 9.5, 6.6),
                        (deck - 3, 22.8, 7.8, 5.3),
                        (131, 10.6, 6.3, 4.5),
                        (210, 5.0, 5.9, 4.0),
                        (217, 4.9, 6.1, 4.0),
                    ]
                )
                self.ring("桥墩", s, cy + sign * profile[0][1], -0.7, 16, 12, 15, 11, 5)
                for a, b in zip(profile, profile[1:]):
                    self.ring(
                        "桥塔",
                        s,
                        cy + sign * a[1],
                        a[0],
                        a[2],
                        a[3],
                        b[2],
                        b[3],
                        b[0],
                        cy + sign * b[1],
                    )
                for j in range(1, count + 1):
                    f = (j - 1) / (count - 1)
                    h = (135 + 70 * f) if red else (125 + 85 * f)
                    anchor = cy + sign * (
                        2.4 if red else np.interp(h, [131, 210], [10.6, 4.95])
                    )
                    for direction in [-1, 1]:
                        river = direction * s < 0
                        length = self.span / 2 - 4 if river else (247 if red else 200)
                        ss = s + direction * (22 + (length - 22) * f)
                        foot = (
                            ss,
                            self.center_offset(ss) + sign * (width - 0.85),
                            self.grade(ss) + 0.53,
                        )
                        head = (s + direction * 2.5, anchor, h)
                        mid = tuple((a + b) / 2 for a, b in zip(head, foot))
                        mid = (mid[0], mid[1], mid[2] - 0.12 - 0.68 * f * f)
                        self.beam("钢索", head, mid, 0.235 if red else 0.228, rounds=5)
                        self.beam("钢索", mid, foot, 0.235 if red else 0.228, rounds=5)
                        self.beam(
                            "锚具",
                            foot,
                            tuple(a + (b - a) * 0.015 for a, b in zip(foot, head)),
                            0.40,
                            rounds=5,
                        )
            self.beam(
                "桥塔", (s, cy - width, deck - 4.4), (s, cy + width, deck - 4.4), 8, 5
            )
            if red:
                self.ring("桥塔", s, cy, 138, 6.6, 9.1, 5.6, 7.4, 208)
                self.ring("桥塔", s, cy, 208, 5.6, 7.4, 5.25, 6.9, 216.5)
                self.ring("平台", s, cy, 216.5, 6.9, 8.4, 6.9, 8.4, 219.5)
                self.beam("锚具", (s, cy, 219), (s, cy, 220), 0.13)
                self.caption(s, cy, 143, 4, 9, (242, 193, 91, 255))
            else:
                self.beam("桥塔", (s, cy - 11, 130), (s, cy + 11, 130), 5.4, 8.6)
                self.beam("桥塔", (s, cy - 5, 215), (s, cy + 5, 215), 6.1, 5.4)
                self.ring("平台", s, cy, 217.7, 8.5, 14.4, 0.65, 0.65, 220.8)
                self.caption(s, cy, 130, 17.2, 4.6, (133, 59, 40, 255))
        if self.key == "xupu":
            # S20 is already the single owner of the asphalt and lane lines.
            for s, t in zip(
                np.linspace(-self.half, self.half, 109),
                np.linspace(-self.half, self.half, 109)[1:],
            ):
                for sign in [-1, 1]:
                    near = sign * (self.width / 2 - 1.4)
                    far = sign * (self.width / 2)
                    self.ribbon("检修道", s, t, near, far, near, far, 0.13)
                    self.beam(
                        "钢箱梁",
                        (s, sign * 8.96, self.grade(s) - 1.62),
                        (t, sign * 8.96, self.grade(t) - 1.62),
                        17.92,
                        3.15,
                    )
                    self.beam(
                        "梁侧洗墙",
                        (s, far, self.grade(s) - 0.31),
                        (t, far, self.grade(t) - 0.31),
                        0.18,
                        0.23,
                    )
                    self.beam(
                        "灰钢护栏",
                        (s, far, self.grade(s) + 1.1),
                        (t, far, self.grade(t) + 1.1),
                        0.11,
                    )
                    self.beam(
                        "灰钢护栏",
                        (t, far, self.grade(t) + 0.1),
                        (t, far, self.grade(t) + 1.1),
                        0.11,
                    )
        for sign in [-1, 1]:
            distances = (
                [self.span / 2 + 144, self.half - 40, self.half]
                if red
                else [295 + 45, 295 + 84, 295 + 123, 295 + 162, 295 + 202, self.half]
            )
            for d in distances:
                s = d * sign
                cy = self.center_offset(s)
                for side in [-1, 1]:
                    self.ring(
                        "桥墩",
                        s,
                        cy + side * 8,
                        0,
                        3.4,
                        3.75,
                        3.4,
                        4.8,
                        self.grade(s) - 3.1,
                    )

    def arch(self):
        width = self.width / 2

        def rib(s, sign):
            f = (s / 275) ** 2
            return (
                s,
                self.center_offset(s) + sign * (12.4 + 14.5 * f),
                105.3 - 100 * f,
            )

        for sign in [-1, 1]:
            cuts = np.linspace(-275, 275, 111)
            for a, b in zip(cuts, cuts[1:]):
                self.beam("拱肋", rib(a, sign), rib(b, sign), 4.7, 7.8)
                p, q = rib(a, sign), rib(b, sign)
                if abs(a) < 205:
                    self.beam(
                        "灰钢护栏",
                        (p[0], p[1] + 1.7 * sign, p[2] + 4.9),
                        (q[0], q[1] + 1.7 * sign, q[2] + 4.9),
                        0.11,
                    )
            # 28 stations x two hangers on each rib = 56 pairs of hangers.
            for i in range(28):
                s = (i - 13.5) * 13.5
                for d in [-0.58, 0.58]:
                    p = rib(s + d, sign)
                    self.beam(
                        "钢索",
                        (
                            s + d,
                            self.center_offset(s + d) + sign * 17.0,
                            self.grade(s + d) + 0.15,
                        ),
                        (p[0], p[1], p[2] - 3.0),
                        0.185,
                        rounds=6,
                    )
            for side in [-1, 1]:
                end = 275 * side
                o = rib(end, sign)
                tip = (
                    375 * side,
                    self.center_offset(375 * side) + sign * 18.6,
                    self.grade(375 * side) - 3.4,
                )
                self.beam("拱肋", o, tip, 4.7, 7.6)
                self.ring("桥墩", end, o[1], -0.3, 16, 12, 11, 9, 6)
                for f in [0, 0.24, 0.48, 0.72]:
                    foot = tuple(a + (b - a) * f for a, b in zip(o, tip))
                    self.beam(
                        "拱肋",
                        foot,
                        (
                            foot[0],
                            self.center_offset(foot[0]) + sign * 17.8,
                            self.grade(foot[0]) - 2.4,
                        ),
                        2.8,
                        3.4,
                    )
        # Photo-matched transverse box diaphragms sit above the traffic; paired
        # arch ribs are independent at the roadway portals and at the footings.
        for s in np.arange(-168.75, 169, 13.5):
            self.beam("拱肋", rib(s, -1), rib(s, 1), 2.05, 2.7)
        p = rib(0, -1)
        self.ring("平台", 0, self.center_offset(0), 109.1, 17, 26, 17, 26, 110.1)
        for sign in [-1, 1]:
            self.beam(
                "灰钢护栏",
                (-8.4, sign * 12.8 + p[1] + 12.4, 111.2),
                (8.4, sign * 12.8 + p[1] + 12.4, 111.2),
                0.14,
            )

    def build(self):
        self.roadway()
        if self.axes:
            self.approach_piers()
        if self.key == "lupu":
            self.arch()
        else:
            self.stayed()
        path = DEST / (self.key + "-huangpu.glb")
        self.m.write(path)
        # Floating point positions preserve the clearance between paint and asphalt.
        packed = path.with_suffix(".packed.glb")
        subprocess.run(
            [
                os.getenv("GLTFPACK", "gltfpack"),
                "-i",
                str(path),
                "-o",
                str(packed),
                "-cc",
                "-vpf",
                "-vp",
                "20",
                "-kn",
                "-km",
                "-ke",
            ],
            check=True,
        )
        packed.replace(path)
        bounds = self.bounds + [
            self.pos(s, t, 0)[::2] for s in [-self.half, self.half] for t in [-34, 34]
        ]
        entry = dict(
            id="outer-ring-site-0" if self.key == "xupu" else self.key + "-bridge",
            name=self.name,
            geoId="osm/way/"
            + str(
                {"xupu": 729895036, "lupu": 729895037, "yangpu": 729895039}[self.key]
            ),
            url="assets/shanghai/bridges/" + path.name,
            position=[self.origin[0], 0, self.origin[1]],
            bounds=[
                round(f(v[k] for v in bounds) + padding, 2)
                for f, padding, k in [
                    (min, -20, 0),
                    (min, -20, 1),
                    (max, 20, 0),
                    (max, 20, 1),
                ]
            ],
            center=list(self.origin),
            radius=6500,
            replaceIds=[],
            role="bridge",
            district="黄浦江越江大桥",
            credit="assets/shanghai/bridges/huangpu.html",
            revision=hashlib.sha256(path.read_bytes()).hexdigest()[:12],
        )
        if self.key == "xupu":
            entry.update(
                replacesNative={
                    "url": "assets/routes/outer-ring/site.glb",
                    "roots": [0],
                },
                arrival={
                    "course": "outer-ring",
                    "way": 47045391,
                    "point": [-2998, 10733],
                    "y": 51,
                    "street": "徐浦大桥",
                },
            )
        else:
            st, offset, _ = self.axes[0]
            pt = self.origin + self.n * np.interp(0, st, offset)
            entry["arrival"] = {
                "course": self.key + "-eastbound",
                "way": 8886548 if self.key == "yangpu" else 10590745,
                "point": [round(v, 2) for v in pt],
                "y": self.grade(0),
                "street": self.name,
            }
        return entry


if __name__ == "__main__":
    bridges = [Bridge(k, v) for k, v in DATA.items()]
    entries = [bridge.build() for bridge in bridges]
    lamps = [head for bridge in bridges for head in bridge.lamp_heads]
    Path("src/huangpu-bridge-lamps.json").write_text(
        json.dumps(lamps, separators=(",", ":")) + "\n"
    )
    (DEST / "huangpu.json").write_text(
        json.dumps(dict(entries=entries), ensure_ascii=False, indent=2) + "\n"
    )
    catalog = ASSETS / "city-world/landmarks/catalog.json"
    doc = json.loads(catalog.read_text())
    register(ASSETS, doc["entries"])
    catalog.write_text(
        json.dumps(doc, ensure_ascii=False, separators=(",", ":")) + "\n"
    )
