"""Build KPF's Jing An Kerry Centre II from its road-registered podiums and tower plans."""

import gzip
import hashlib
import io
import json
import math
import random
import subprocess
from pathlib import Path

from build_pudong_residences import ResidentialMesh
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parents[1] / "dist/assets/shanghai/yanan"
SLUG = "yanan-jingan-kerry-centre"
KPF = "https://www.kpf.com/project/jing-an-kerry-centre"
ARCH = "https://www.wongouyang.com/projects/jing-an-kerry-centre-2/"
SOUTH = "https://www.skyscrapercenter.com/building/jing-an-kerry-centre/8771"
NORTH = "https://www.skyscrapercenter.com/building/jing-an-kerry-centre-tower-3/8772"
HOTEL = "https://www.shangri-la.com/en/shanghai/jinganshangrila/rooms-suites/"
PLAN = "https://pure.tudelft.nl/ws/portalfiles/portal/147289228/1_s2.0_S0197397522000984_main.pdf#page=5"
GUIDE = "https://lhsr.sh.gov.cn/cmsres/47/47d40e75dc9f43afb9fc8fa1a5bdf488/c0450514c2a40f3bd24b3c89fb948ce3.pdf#page=64"


def encoded(im):
    f = io.BytesIO()
    im.save(f, "PNG", optimize=True)
    return f.getvalue()


def plate(n, floors, hotel):
    """One full elevation per orientation, with physical storeys and contiguous office suites."""
    w, h = 28, 15
    image = Image.new("RGB", (n * w, floors * h), "#51626a")
    light = Image.new("RGB", image.size, "black")
    a = ImageDraw.Draw(image)
    b = ImageDraw.Draw(light)
    rng = random.Random(718 + n + floors * 37 + hotel * 91)
    for k in range(floors):
        room = hotel and k >= floors - 29
        y = (floors - k - 1) * h
        if k % 2 == 0 or room:
            suites = []
            while len(suites) < n:
                lit = rng.random() < (0.27 if room else 0.25)
                lum = rng.uniform(0.52, 0.93) if lit else 0.008
                suites.extend(
                    [(lum, rng.uniform(0.92, 1.03))]
                    * rng.randrange(1 if room else 3, 4 if room else 9)
                )
        for c, (lamps, white) in enumerate(suites[:n]):
            x = c * w
            # Coated units share one colour. Floor spandrels are backed and opaque.
            v = int(3 * math.sin(c * 0.45) + rng.uniform(-3, 3))
            shade = (98 + v, 125 + v, 131 + v) if room else (79 + v, 107 + v, 120 + v)
            a.rectangle((x, y, x + w - 1, y + h - 1), fill=shade)
            a.rectangle(
                (x, y + h - 4, x + w - 1, y + h - 1), fill=(75 + v, 88 + v, 94 + v)
            )
            a.line((x, y, x + w - 1, y), fill=(132, 144, 144))
            for f in (x, x + w // 2):
                a.line((f, y, f, y + h - 1), fill=(57, 74, 80))
                a.line((f + 1, y, f + 1, y + h - 2), fill=(133 + v, 148 + v, 149 + v))
            if k in (0, 1) or k in ((24, 25) if hotel else (19,)):
                a.rectangle((x + 2, y + 2, x + w - 1, y + h - 5), fill=(58, 72, 77))
                for q in range(3, h - 4, 2):
                    a.line((x + 3, y + q, x + w - 2, y + q), fill=(95, 106, 106))
                continue
            for f in (x + 2, x + w // 2 + 2):
                curtain = rng.uniform(0.40, 1)
                val = lamps * curtain
                rgb = (251, 206, 155) if room else (229, 231, 221)
                for q in range(1, h - 4):
                    grad = (0.64 + 0.32 * (1 - q / h)) * (0.52 if room and q < 3 else 1)
                    b.line(
                        (f, y + q, f + w // 2 - 4, y + q),
                        fill=tuple(int(min(255, v * val * grad * white)) for v in rgb),
                    )
                b.line((f + w // 3, y + 4, f + w // 3, y + h - 5), fill=(0, 0, 0))
                if not room and val > 0.45:
                    b.line((f + 1, y + 2, f + 6, y + 2), fill=(142, 146, 139))
    return encoded(image), encoded(light)


def transform(ring, sx=1, sz=1, dx=0, dz=0):
    x0 = sum(p[0] for p in ring) / len(ring)
    z0 = sum(p[1] for p in ring) / len(ring)
    return [[x0 + (x - x0) * sx + dx, z0 + (z - z0) * sz + dz] for x, z in ring]


def rectangle(x, z, w, d):
    return [
        [x + 0.948 * u + 0.318 * v, z - 0.318 * u + 0.948 * v]
        for u, v in ((-w / 2, -d / 2), (-w / 2, d / 2), (w / 2, d / 2), (w / 2, -d / 2))
    ]


def outer_quad(mesh, mat, a, b, low, high, uv=None):
    mesh.quad(
        mat,
        (a[0], low, a[1]),
        (b[0], low, b[1]),
        (b[0], high, b[1]),
        (a[0], high, a[1]),
        uv,
    )


def build():
    with gzip.open(OUT / "corridor.json.gz") as stream:
        rows = {r[5]: r[1] for r in json.load(stream)["rows"]}
    south, north, west, main = (
        rows[i] for i in [255637433, 255636963, 834746226, 834746227]
    )
    spec = {
        "id": SLUG,
        "name": "静安嘉里中心二期 · 香格里拉与办公双塔",
        "district": "静安 · 延安中路",
        "origin": [-4840, 64],
        "replaceIds": [255637433, 255636963, 834746226, 834746227],
        "walls": [],
    }
    mesh = ResidentialMesh(spec)
    metal = mesh.material("嘉里 · 阳极氧化铝合金竖梃", "#a3b1af", 0.67, 0.28)
    roof = mesh.material("嘉里 · 平屋面与设备区", "#797c75", 0.15, 0.68)
    screen = mesh.material("嘉里 · 幕墙冠冕遮蔽百叶", "#53646b", 0.52, 0.35)
    glow = mesh.material(
        "延安泛光 · 嘉里常态灯笼冠", "#949b93", 0.4, 0.32, emissive="#8d8f7d"
    )
    glass = mesh.material("嘉里 · 首层通透商铺", "#52696e", 0.52, 0.26)
    stone = mesh.material("嘉里 · 商场浅石材", "#b7aa94", 0.12, 0.67)
    bronze = mesh.material("嘉里 · 活动厅香槟金金属格栅", "#a58a61", 0.62, 0.37)
    timber = mesh.material("嘉里 · 下沉广场铺石", "#8a8d84", 0.08, 0.76)
    door = mesh.material(
        "延安室内 · 酒店入口与零售门厅", "#6e6c5b", 0.3, 0.39, emissive="#a48860"
    )

    def wall_record(ring, lo, hi):
        spec["walls"].append(
            [
                round(lo, 2),
                round(hi, 2),
                [[round(x, 2), round(z, 2)] for x, z in ring],
                [],
            ]
        )

    def podium(ring, h, events=False, base=0):
        mesh.walls(glass, ring, base, h)
        mesh.cap(roof, ring, h)
        wall_record(ring, base, h)
        faces = transform(ring, 1.0018, 1.0018)
        for i, a in enumerate(faces):
            b = faces[(i + 1) % len(faces)]
            length = math.dist(a, b)
            count = max(1, round(length / 4.5))

            def lerp(t, a=a, b=b):
                return [a[j] + (b[j] - a[j]) * t for j in (0, 1)]

            if length > 10:
                for k in range(count):
                    p = lerp((k + 0.1) / count)
                    q = lerp((k + 0.9) / count)
                    for y in range(max(6, math.ceil(base)), int(h), 5):
                        outer_quad(
                            mesh,
                            metal,
                            lerp(k / count),
                            lerp((k + 1) / count),
                            y,
                            y + 0.28,
                        )
                    if base == 0 and k % 6 in (0, 1) and i % 3 != 1:
                        outer_quad(mesh, door, p, q, 0.25, 4.35)
                    outer_quad(
                        mesh, stone, lerp(k / count), lerp((k + 0.09) / count), base, h
                    )
            if events:
                # Shift the outer screen slightly forward off the curtain wall.
                outer = transform(ring, 1.004, 1.004)
                for y in range(max(11, math.ceil(base)), int(h), 1):
                    outer_quad(
                        mesh, bronze, outer[i], outer[(i + 1) % len(ring)], y, y + 0.62
                    )

    podium(south, 12.4)
    podium(west, 26.7, True, base=12.4)
    podium(north, 21.3)
    mesh.prism(timber, transform(west, 0.81, 0.77), 26.7, 26.95)
    for q in range(3):
        strip = transform(west, 0.53, 0.105, 0, (q - 1) * 19)
        mesh.prism(glass, strip, 27, 27.8)
    for site, ring, top, floors, hotel in [
        ("南塔", main, 260, 58, True),
        ("北塔", rectangle(-4885, 31, 48, 49), 197.8, 43, False),
    ]:
        occupied = top - (12.7 if hotel else 10.6)
        storey = occupied / floors
        # Vertical volumes rise unequal distances, including a narrower, recessed
        # plane and an expressed corner blade above the mechanical roof.
        bands = [
            (0, round(floors * 0.53), ring),
            (round(floors * 0.53), floors, transform(ring, 0.88, 0.935, 1.9, -0.7)),
        ]
        skins = []
        for j in range(4):
            bays = max(16, round(math.dist(ring[j], ring[(j + 1) % 4]) / 2.55))
            day, night = plate(bays + (j % 2), floors, hotel)
            skins.append(
                mesh.material(
                    "延安室内 · 嘉里" + site + str(j + 1) + "面房间与楼板",
                    "#ffffff",
                    0.52,
                    0.27,
                    emissive="#cabfae",
                    texture=day,
                    emissive_texture=night,
                )
            )
        for lo, hi, contour in bands:
            low = max(lo * storey, 12.4 if hotel else 21.3)
            for j, a in enumerate(contour):
                b = contour[(j + 1) % 4]
                # glTF UV origin is top-left.
                uv = [
                    (0, 1 - low / occupied),
                    (1, 1 - low / occupied),
                    (1, 1 - hi / floors),
                    (0, 1 - hi / floors),
                ]
                outer_quad(mesh, skins[j], a, b, low, hi * storey, uv)
            mesh.cap(roof, contour, hi * storey)
            wall_record(contour, low, hi * storey)
        outer = bands[-1][2]
        core = transform(outer, 0.73, 0.70)
        mesh.prism(screen, core, occupied, top - 5)
        for j, a in enumerate(outer):
            b = outer[(j + 1) % 4]
            # One side ends as a tall fin, the other reveals the mechanical enclosure.
            ra = top - [0, 2.1, 7.5, 5.7][j]
            rb = top - [0, 2.1, 7.5, 5.7][(j + 1) % 4]
            mesh.quad(
                glow,
                (a[0], occupied, a[1]),
                (b[0], occupied, b[1]),
                (b[0], rb, b[1]),
                (a[0], ra, a[1]),
            )
            for k in range(1, 10):
                f = k / 10
                u = [a[m] + (b[m] - a[m]) * f for m in (0, 1)]
                v = [u[m] + (b[m] - a[m]) * 0.0038 for m in (0, 1)]
                outer_quad(mesh, metal, u, v, occupied, ra + (rb - ra) * f)
        wall_record(core, occupied, top - 5)
    spec["bounds"] = [
        round(f(v), 2)
        for v, f in [
            ([x for w in spec["walls"] for x, z in w[2]], min),
            ([z for w in spec["walls"] for x, z in w[2]], min),
            ([x for w in spec["walls"] for x, z in w[2]], max),
            ([z for w in spec["walls"] for x, z in w[2]], max),
        ]
    ]
    spec.update(
        floors=[
            {
                "name": "二座 · 南塔",
                "floorsAboveGround": 58,
                "height": 260,
                "source": SOUTH,
                "operatingLabel": "酒店客房为30–59楼，业主与执行建筑师使用60层的项目描述。",
            },
            {
                "name": "三座 · 北塔",
                "floorsAboveGround": 43,
                "height": 197.8,
                "source": NORTH,
            },
        ],
        arrival={"point": [-4789, 240], "street": "延安中路"},
        sources=[
            {
                "name": "KPF · Jing An Kerry Centre",
                "url": KPF,
                "use": "竣工图与照片，玻璃、金属及石材，越过设备层的灯笼状冠部。",
            },
            {
                "name": "Wong & Ouyang · Jing An Kerry Centre",
                "url": ARCH,
                "use": "施工建筑师公布的塔楼、酒店办公分区及裙房功能。",
            },
            {"name": "CVU · 二座", "url": SOUTH, "use": "主塔建筑高度与地上实体层数。"},
            {
                "name": "CVU · 三座",
                "url": NORTH,
                "use": "办公塔建筑高度与地上实体层数。",
            },
            {
                "name": "香格里拉 · 客房",
                "url": HOTEL,
                "use": "30–59营业楼层、508间客房。",
            },
            {
                "name": "Hartog 与 González Martínez · 图2",
                "url": PLAN,
                "use": "建筑塔座与商业、会展、旧居相对位置。",
            },
            {
                "name": "上海市测绘院 · 天地图上海",
                "url": "https://shanghai.tianditu.gov.cn/theme-image/index.html",
                "use": "2026正射影像复核塔座方向与屋面。",
            },
            {
                "name": "市绿化市容局 · 延安高架景观照明方案",
                "url": GUIDE,
                "use": "玻璃冠部常态效果。",
            },
        ],
        accuracy="塔高及层数取建筑登记口径。标准层标高、窗格、商业基座高度和夜间开灯房间由竣工照片、总平面及酒店功能重建。",
    )
    path = OUT / (SLUG + ".glb")
    mesh.write(path)
    subprocess.run(["node", "tools/compress_circuit_models.mjs", str(path)], check=True)
    spec["sha256"] = hashlib.sha256(path.read_bytes()).hexdigest()
    (OUT / (SLUG + ".json")).write_text(
        json.dumps(spec, ensure_ascii=False, indent=2) + "\n"
    )


if __name__ == "__main__":
    build()
