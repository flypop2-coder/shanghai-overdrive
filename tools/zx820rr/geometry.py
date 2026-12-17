"""Geometry kernel and glTF export for the street 820RR.
Design coordinates are (x = rider-right, y = height, z = distance aft of front hub).
"""

from collections import defaultdict
from pathlib import Path
import io, json, struct, math
import numpy as np
import mapbox_earcut as ear
from PIL import Image, ImageDraw, ImageFont

TAU = math.tau
PI = math.pi
D = math.radians
BODY = "Body"
FORK = "Axle_F"
FRONT = "Wheel_F"
REAR = "Wheel_R"


def point(s, h, x=0):
    return np.array([x, h, s], dtype=float)


def unit_vector(v):
    n = np.linalg.norm(v)
    return v / max(1e-12, n)


def round_corners(x, iterations=1):
    out = np.asarray(x, dtype=float)
    for _ in range(iterations):
        nxt = np.roll(out, -1, axis=0)
        out = np.stack((out * 0.82 + nxt * 0.18, out * 0.18 + nxt * 0.82), axis=1).reshape((-1, out.shape[1]))
    return out


def interpolate_sections(points, n=4):
    p = np.asarray(points, dtype=float)
    if len(p) < 3:
        return p
    out = []
    for i in range(len(p) - 1):
        a = p[max(i - 1, 0)]
        b = p[i]
        c = p[i + 1]
        d = p[min(i + 2, len(p) - 1)]
        for t in np.arange(n) / n:
            out.append(
                0.5
                * (
                    (2 * b)
                    + (-a + c) * t
                    + (2 * a - 5 * b + 4 * c - d) * t * t
                    + (-a + 3 * b - 3 * c + d) * t * t * t
                )
            )
    return np.vstack([out, p[-1]])


def linear_rgb(hexcode):
    if isinstance(hexcode, (tuple, list)):
        return list(hexcode)
    s = hexcode.lstrip("#")
    a = [int(s[i : i + 2], 16) / 255 for i in (0, 2, 4)]
    return [v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in a]


def artwork_font(size, bold_italic=False):
    """Resolve the two system fonts used in the independently drawn lettering and dashboard."""
    if bold_italic:
        candidates = [
            "/System/Library/Fonts/Supplemental/Arial Bold Italic.ttf",
            "C:/Windows/Fonts/arialbi.ttf",
            "LiberationSans-BoldItalic.ttf",
            "DejaVuSans-BoldOblique.ttf",
        ]
    else:
        candidates = [
            "/System/Library/Fonts/Supplemental/Arial.ttf",
            "C:/Windows/Fonts/arial.ttf",
            "LiberationSans-Regular.ttf",
            "DejaVuSans.ttf",
        ]
    for candidate in candidates:
        try:
            return ImageFont.truetype(candidate, size)
        except OSError:
            continue
    return ImageFont.load_default(size=size)


class Model:
    def __init__(self, id, rf, rr, wb):
        self.id = id
        self.rf = rf
        self.rr = rr
        self.wb = wb
        self.g = {BODY: point(0, 0), FORK: point(0, rf), FRONT: point(0, rf), REAR: point(wb, rr)}
        self.materials = {}
        self.meshes = defaultdict(list)
        self.info = {}
        self.atlas = None
        self.labels = {}

    def mat(self, name, color, metal=0, rough=0.5, glow=None, alpha=1.0, coat=0):
        pbr = {
            "baseColorFactor": linear_rgb(color) + [alpha],
            "metallicFactor": metal,
            "roughnessFactor": rough,
        }
        m = {"name": name, "pbrMetallicRoughness": pbr, "doubleSided": True}
        if glow:
            m["emissiveFactor"] = list(glow)
        if alpha < 1:
            m["alphaMode"] = "BLEND"
        if coat:
            m["extensions"] = {
                "KHR_materials_clearcoat": {"clearcoatFactor": coat, "clearcoatRoughnessFactor": 0.19}
            }
        self.materials[name] = m
        return name

    def add(self, group, mat, verts, tris, *, outside=None, closed=False, uv=None):
        v = np.asarray(verts, dtype=np.float64)
        t = np.asarray(tris, dtype=np.int64)
        if not len(t):
            return
        va, vb, vc = v[t[:, 0]], v[t[:, 1]], v[t[:, 2]]
        norm = np.cross(vb - va, vc - va)
        flip = False
        if closed:
            flip = float(np.sum(va * norm)) < 0
        elif outside is not None:
            flip = float(np.sum(norm, axis=0) @ outside) < 0
        if flip:
            t = t[:, [0, 2, 1]]
            norm = -norm
        valid = np.linalg.norm(norm, axis=1) > 1.0e-13
        t = t[valid]
        norm = norm[valid]
        if not len(t):
            return
        keep, remap = np.unique(t.reshape(-1), return_inverse=True)
        t = remap.reshape(-1, 3)
        v = v[keep]
        uv = None if uv is None else np.asarray(uv)[keep]
        n = np.zeros_like(v)
        for k in range(3):
            np.add.at(n, t[:, k], norm)
        lengths = np.linalg.norm(n, axis=1)
        # In tiny double-sided laminations two nearly coplanar normals can cancel.
        # Choose an actual incident triangle normal where that happens.
        weak = lengths < 1.0e-13
        if weak.any():
            for k in range(3):
                take = weak[t[:, k]]
                n[t[take, k]] = norm[take]
            lengths = np.linalg.norm(n, axis=1)
        n /= np.maximum(lengths[:, None], 1e-30)
        self.meshes[group, mat].append((v, t, n, uv))

    @staticmethod
    def grid(m, n, looprow=False, loopcol=False):
        t = []
        for i in range(m if looprow else m - 1):
            for j in range(n if loopcol else n - 1):
                a = i * n + j
                b = i * n + (j + 1) % n
                c = ((i + 1) % m) * n + j
                d = ((i + 1) % m) * n + (j + 1) % n
                t.extend(((a, b, d), (a, d, c)))
        return t

    def skin(self, rings, mat, g=BODY, cap=True, *, loop=False, outside=None):
        rings = np.asarray(rings)
        m, n = rings.shape[:2]
        v = list(rings.reshape((-1, 3)))
        ts = self.grid(m, n, loop, True)
        if cap and not loop:
            # Duplication along the caps keeps the cap normals independent of soft outer skin.
            for i in (0, m - 1):
                start = len(v)
                v.extend(rings[i])
                ctr = len(v)
                v.append(rings[i].mean(axis=0))
                for j in range(n):
                    a = start + j
                    b = start + (j + 1) % n
                    ts.append((ctr, b, a) if i == 0 else (ctr, a, b))
            # The grid and end caps use the same geometric edge but distinct shading indices.
        self.add(g, mat, v, ts, closed=cap or loop, outside=outside)

    def patch(self, grid, mat, g=BODY, out=None):
        grid = np.asarray(grid)
        m, n = grid.shape[:2]
        self.add(g, mat, grid.reshape((-1, 3)), self.grid(m, n), outside=out)

    def tube(self, points, r, mat, g=BODY, n=9, curves=0):
        pts = np.asarray(points)
        pts = interpolate_sections(pts, curves) if curves else pts
        if len(pts) < 2:
            return
        radii = np.array(r)
        if radii.ndim == 0:
            radii = np.repeat(r, len(pts))
        elif len(pts) != len(radii):
            radii = np.interp(np.linspace(0, 1, len(pts)), np.linspace(0, 1, len(radii)), radii)
        tang = np.empty_like(pts)
        tang[0] = pts[1] - pts[0]
        tang[-1] = pts[-1] - pts[-2]
        if len(pts) > 2:
            tang[1:-1] = pts[2:] - pts[:-2]
        tang /= np.maximum(np.linalg.norm(tang, axis=1)[:, None], 1e-10)
        axis = np.eye(3)[np.abs(tang[0]).argmin()]
        first = unit_vector(np.cross(tang[0], axis))
        ph = np.arange(n) * TAU / n
        co = np.cos(ph)
        si = np.sin(ph)
        rings = []
        for i, t in enumerate(tang):
            first = unit_vector(first - t * (t @ first))
            other = np.cross(t, first)
            rings.append(pts[i] + radii[i] * (np.outer(co, first) + np.outer(si, other)))
        self.skin(rings, mat, g)

    def rod(self, a, b, r, mat, g=BODY, n=12):
        self.tube([a, b], r, mat, g, n)

    def bolt(self, p, axis, r, mat="Bolt stainless", g=BODY, hex=True):
        axis = unit_vector(np.asarray(axis))
        self.rod(p - axis * 0.0015, p + axis * 0.0014, r, mat, g, 6 if hex else 12)

    def ball(self, p, scale, mat, g=BODY, n=14, m=8):
        angles = np.arange(n) * TAU / n
        rings = []
        for h in np.linspace(-PI / 2 + 0.006, PI / 2 - 0.006, m):
            rings.append(
                p
                + np.column_stack(
                    (np.cos(angles) * math.cos(h), np.zeros(n) + math.sin(h), np.sin(angles) * math.cos(h))
                )
                * np.asarray(scale)
            )
        self.skin(rings, mat, g)

    def ring_around_axle(self, s, h, profile, mat, g, n=48):
        # Revolve a radial/axial cross section around a true wheel axle.
        q = np.arange(n) * TAU / n
        dirY = np.cos(q)
        dirS = np.sin(q)
        rings = [np.column_stack((np.full(n, x), h + rr * dirY, s + rr * dirS)) for x, rr in profile]
        self.skin(rings, mat, g, False, loop=True)

    def loft(self, stations, mat, g=BODY, *, vert=False, power=2.6, n=28, interp=3):
        # Longitudinal (s,left-right radius,bottom,top) or vertical (h,width,front,rear).
        ringlist = []
        q = np.arange(n) * TAU / n
        cos = np.sign(np.cos(q)) * np.abs(np.cos(q)) ** (2 / power)
        sin = np.sign(np.sin(q)) * np.abs(np.sin(q)) ** (2 / power)
        for row in interpolate_sections(stations, interp) if interp > 1 else stations:
            center, w, a, b, *extra = row
            w = max(0.0006, w)
            amp = max(0.0006, (b - a) / 2)
            taper = extra[0] if extra else 0
            widths = w * (1 + taper * sin)
            if vert:
                ringlist.append(np.column_stack((widths * cos, np.full(n, center), (a + b) / 2 + amp * sin)))
            else:
                ringlist.append(np.column_stack((widths * cos, (a + b) / 2 + amp * sin, np.full(n, center))))
        self.skin(ringlist, mat, g)

    def polygon(self, rings, coords, mat, g=BODY, out=None, thick=0):
        # Exact concave contours and through-holes. Coordinates live on a surface
        # supplied by the body author, so the same helper can form a rotor or a fairing.
        rings = [np.asarray(r, dtype=float) for r in rings]
        ends = np.cumsum([len(r) for r in rings]).astype(np.uint32)
        flat = np.vstack(rings)
        inds = ear.triangulate_float64(flat, ends).reshape(-1, 3)
        v = np.array([coords(float(a), float(b)) for a, b in flat])
        self.add(g, mat, v, inds, outside=out)
        if thick and out is not None:
            normal = unit_vector(np.asarray(out))
            back = v - normal * thick
            self.add(g, mat, back, inds, outside=-normal)
            base = 0
            for r in rings:
                count = len(r)
                for j in range(count):
                    k = base + j
                    l = base + (j + 1) % count
                    tv = [v[k], v[l], back[l], back[k]]
                    self.add(g, mat, tv, [(0, 1, 2), (0, 2, 3)])
                base += count

    def side(self, sg, outline, depth, mat, *, g=BODY, holes=None, round=1, thick=0.007):
        if not callable(depth):
            val = depth
            depth = lambda s, h: val
        rings = [round_corners(outline, round)] + [round_corners(r, 1) for r in holes or []]
        self.polygon(rings, lambda s, h: point(s, h, sg * depth(s, h)), mat, g, np.array([sg, 0, 0]), thick)

    def beveled_plate(self, center, norm, side, half1, half2, mat, g=BODY, n=32, power=2.8, depth=0.004):
        normal = unit_vector(np.asarray(norm))
        u = unit_vector(np.asarray(side))
        u = unit_vector(u - normal * (u @ normal))
        v = np.cross(normal, u)
        q = np.arange(n) * TAU / n
        cos = np.sign(np.cos(q)) * np.abs(np.cos(q)) ** (2 / power)
        sin = np.sign(np.sin(q)) * np.abs(np.sin(q)) ** (2 / power)
        rings = []
        for off, rad in [(-depth, 0.89), (-depth * 0.75, 1), (0, 1), (depth * 0.22, 0.95)]:
            rings.append(
                center + off * normal + half1 * rad * np.outer(cos, u) + half2 * rad * np.outer(sin, v)
            )
        self.skin(rings, mat, g)

    def decal(self, center, u, v, width, height, key, g=BODY):
        ux = unit_vector(np.asarray(u)) * width / 2
        vy = unit_vector(np.asarray(v)) * height / 2
        pos = [center - ux - vy, center + ux - vy, center + ux + vy, center - ux + vy]
        x0, y0, x1, y1 = self.labels[key]
        uv = [[x0, y1], [x1, y1], [x1, y0], [x0, y0]]
        self.add(g, "Printed markings", pos, [(0, 1, 2), (0, 2, 3)], uv=uv)

    def atlas_labels(self, labels):
        W = 512
        H = 512
        im = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        d = ImageDraw.Draw(im)
        rows = len(labels)
        ht = H // rows
        for j, (key, word, color, bg) in enumerate(labels):
            y = j * ht
            if bg:
                d.rounded_rectangle((2, y + 2, W - 3, y + ht - 3), radius=10, fill=bg)
            font = artwork_font(max(16, int(ht * 0.69)), True)
            box = d.textbbox((0, 0), word, font=font, stroke_width=0)
            scale = min(1, (W - 22) / max(1, box[2] - box[0]))
            if scale < 1:
                font = artwork_font(int(font.size * scale), True)
                box = d.textbbox((0, 0), word, font=font)
            tw = box[2] - box[0]
            th = box[3] - box[1]
            d.text(((W - tw) / 2 - box[0], y + (ht - th) / 2 - box[1]), word, font=font, fill=color)
            self.labels[key] = (
                max(0, (W - tw - 8) / (2 * W)),
                (y + (ht - th) / 2 - 4) / H,
                min(1, (W + tw + 8) / (2 * W)),
                (y + (ht + th) / 2 + 4) / H,
            )
        mat = self.mat("Printed markings", "#ffffff", 0, 0.51)
        self.materials[mat]["pbrMetallicRoughness"]["baseColorTexture"] = {"index": 0}
        self.materials[mat]["alphaMode"] = "MASK"
        self.materials[mat]["alphaCutoff"] = 0.38
        data = io.BytesIO()
        im.save(data, format="PNG", optimize=True)
        self.atlas = data.getvalue()

    def export(self, dir, metadata, target, rider):
        dir = Path(dir)
        dir.mkdir(exist_ok=True, parents=True)
        verts = np.concatenate([p[0] for l in self.meshes.values() for p in l])
        # Rear plate/fender mounting slots allow a few millimetres of adjustment.
        # Bring their ends to the official overall length without stretching either wheel or the wheelbase.
        tip = float(verts[:, 2].max())
        nose = float(verts[:, 2].min())
        fixed = self.wb + self.rr
        desired = nose + target[0]
        if tip > fixed + 0.006 and desired > fixed and abs(tip - desired) < 0.065:
            factor = (desired - fixed) / (tip - fixed)
            for blocks in self.meshes.values():
                for vv, _, _, _ in blocks:
                    side_panel = vv[:, 2] > fixed
                    vv[side_panel, 2] = fixed + (vv[side_panel, 2] - fixed) * factor
            verts = np.concatenate([p[0] for l in self.meshes.values() for p in l])
        vmin = verts.min(axis=0)
        vmax = verts.max(axis=0)
        center = point((vmin[2] + vmax[2]) / 2, vmin[1], (vmin[0] + vmax[0]) / 2)
        # Wheelbase must remain fixed. Body dimensions bracket the unaltered wheel positions.
        desiredL, desiredW, desiredH = target
        # Width and height align to the homologation sheet. Longitudinal width remains locked to the wheelbase.
        scale = np.array([desiredW / (vmax[0] - vmin[0]), desiredH / (vmax[1] - vmin[1]), 1.0])

        def absolute(p):
            return (p - center) * scale

        usedMaterials = {mat for group, mat in self.meshes}
        names = [name for name in self.materials if name in usedMaterials]
        nodes = []
        meshes = []
        access = []
        views = []
        buf = bytearray()

        def view(data, target=None):
            while len(buf) % 4:
                buf.append(0)
            idx = len(views)
            v = {"buffer": 0, "byteOffset": len(buf), "byteLength": len(data)}
            if target:
                v["target"] = target
            views.append(v)
            buf.extend(data)
            return idx

        def acc(data, typ, ctype, target, mini=False):
            a = np.ascontiguousarray(data)
            v = view(a.tobytes(), target)
            d = {"bufferView": v, "componentType": ctype, "count": len(a), "type": typ}
            if mini:
                d.update(min=a.min(axis=0).tolist(), max=a.max(axis=0).tolist())
            access.append(d)
            return len(access) - 1

        from . import surfaces as finish

        tris = 0
        for group in [BODY, FORK, FRONT, REAR]:
            primitives = []
            for (g, mat), blocks in self.meshes.items():
                if g != group:
                    continue
                offsets = np.cumsum([0] + [len(v[0]) for v in blocks[:-1]])
                pos = np.vstack([p[0] for p in blocks])
                origin = self.g[g] if g != BODY else center
                pos = ((pos - origin) * scale).astype("<f4")
                normals = np.vstack([p[2] for p in blocks]) / scale
                normals = (normals / np.maximum(1e-10, np.linalg.norm(normals, axis=1)[:, None])).astype(
                    "<f4"
                )
                indices = np.vstack([p[1] + k for p, k in zip(blocks, offsets)]).reshape(-1)
                uv = np.vstack([p[3] for p in blocks]).astype("<f4") if blocks[0][3] is not None else None
                if mat in finish.mat_ids:
                    uv = finish.uv(pos, mat).astype("<f4")
                    tex, normalScale = finish.mat_ids[mat]
                    self.materials[mat]["normalTexture"] = {"index": tex, "scale": normalScale}
                # Weld only vertices whose complete attribute domains agree. Hard machined edges stay split.
                combo = np.hstack([pos, normals] + ([uv] if uv is not None else []))
                _, uniq, remap = np.unique(combo, axis=0, return_index=True, return_inverse=True)
                pos = pos[uniq]
                normals = normals[uniq]
                indices = remap[indices]
                dtype = "<u2" if len(pos) < 65536 else "<u4"
                comp = 5123 if len(pos) < 65536 else 5125
                attrs = {"POSITION": acc(pos, "VEC3", 5126, 34962, True)}
                # Position remains full float. The shader normalizes normals after conversion.
                # Paint, glazing and bright optics retain 16-bit normal precision.
                high = mat in (
                    "ZXMOTO Race Red",
                    "Windscreen clear",
                    "Headlamp optical lens",
                    "Reflector chrome",
                    "Mirror silver",
                )
                compN, ndt, nmax = (5122, "<i2", 32767) if high else (5120, "i1", 127)
                vn = np.zeros((len(normals), 4), dtype=ndt)
                vn[:, :3] = np.rint(np.clip(normals, -1, 1) * nmax).astype(ndt)
                ni = acc(vn, "VEC3", compN, 34962)
                access[ni]["normalized"] = True
                views[access[ni]["bufferView"]]["byteStride"] = vn.dtype.itemsize * 4
                attrs["NORMAL"] = ni
                if uv is not None:
                    attrs["TEXCOORD_0"] = acc(uv[uniq], "VEC2", 5126, 34962)
                if mat in finish.mat_ids:
                    frame = finish.tangent_frame(pos, vn[:, :3].astype("<f4"), uv[uniq], indices)
                    ti = acc(np.rint(frame * 32767).astype("<i2"), "VEC4", 5122, 34962)
                    access[ti]["normalized"] = True
                    attrs["TANGENT"] = ti
                primitives.append(
                    {
                        "attributes": attrs,
                        "indices": acc(indices.astype(dtype), "SCALAR", comp, 34963),
                        "mode": 4,
                        "material": names.index(mat),
                    }
                )
                tris += len(indices) // 3
            idx = len(meshes)
            meshes.append({"name": group + " geometry", "primitives": primitives})
            node = {"name": group, "mesh": idx}
            if group in [FORK, REAR]:
                node["translation"] = absolute(self.g[group]).round(6).tolist()
            if group == FORK:
                node["children"] = [2]
            nodes.append(node)
        doc = {
            "asset": {
                "version": "2.0",
                "generator": "Shanghai Overdrive reference mesh authoring",
                "copyright": "Shanghai Overdrive · original game mesh and material artwork",
                "extras": {"modelOrigin": "original", "license": "游戏原创模型"},
            },
            "scene": 0,
            "scenes": [{"nodes": [0, 1, 3]}],
            "nodes": nodes,
            "meshes": meshes,
            "materials": [self.materials[name] for name in names],
            "bufferViews": views,
            "accessors": access,
            "extensionsUsed": ["KHR_materials_clearcoat", "KHR_mesh_quantization"],
            "extensionsRequired": ["KHR_mesh_quantization"],
        }
        if self.atlas:
            doc.update(
                images=[{"name": "Model markings", "bufferView": view(self.atlas), "mimeType": "image/png"}],
                textures=[{"sampler": 0, "source": 0}],
                samplers=[{"magFilter": 9729, "minFilter": 9987, "wrapS": 33071, "wrapT": 33071}],
            )
        doc["samplers"].append({"magFilter": 9729, "minFilter": 9987, "wrapS": 10497, "wrapT": 10497})
        for name, image in finish.surface_maps():
            ix = len(doc["images"])
            doc["images"].append({"name": name, "mimeType": "image/png", "bufferView": view(image)})
            doc["textures"].append({"sampler": 1, "source": ix})
        doc["images"].append(
            {
                "name": "Road-spec TFT interface",
                "mimeType": "image/png",
                "bufferView": view(finish.instrument_art()),
            }
        )
        doc["textures"].append({"sampler": 0, "source": len(doc["images"]) - 1})
        while len(buf) % 4:
            buf.append(0)
        doc["buffers"] = [{"byteLength": len(buf)}]
        v = json.dumps(doc, ensure_ascii=False, separators=(",", ":")).encode()
        v += b" " * ((-len(v)) % 4)
        data = (
            struct.pack("<4sII", b"glTF", 2, 28 + len(v) + len(buf))
            + struct.pack("<I4s", len(v), b"JSON")
            + v
            + struct.pack("<I4s", len(buf), b"BIN\0")
            + buf
        )
        (dir / (self.id + ".glb")).write_bytes(data)
        bounds = (vmax - vmin) * scale
        metadata.update(
            id=self.id,
            front="-Z",
            up="+Y",
            units="meters",
            dimensionsMeters={
                "length": round(bounds[2], 4),
                "widthIncludingMirrors": round(bounds[0], 4),
                "height": round(bounds[1], 4),
            },
            manufacturerDimensionsMeters={"length": desiredL, "width": desiredW, "height": desiredH},
            wheelbaseMeters=self.wb,
            wheelNodes=[FRONT, REAR],
            steeringNodes=[FORK],
            wheelSpinAxis="X",
            wheelRadiusMeters=round(self.rf * scale[1], 4),
            rearWheelRadiusMeters=round(self.rr * scale[1], 4),
            triangles=tris,
            materials=len(names),
            embeddedTextures=len(doc["images"]),
            bytes=len(data),
            riderFit={k: absolute(rider[k]).round(4).tolist() for k in ["seat", "grip", "foot"]},
            driverEye=absolute(rider["eye"]).round(4).tolist(),
        )
        (dir / (self.id + ".json")).write_text(json.dumps(metadata, ensure_ascii=False, indent=2) + "\n")
        print(
            self.id,
            {
                "bounds": bounds.round(3).tolist(),
                "tris": tris,
                "bytes": len(data),
                "rider": metadata["riderFit"],
                "wheel": self.wb,
            },
            flush=True,
        )


def trace(p):
    return ((p[0] - 146) / 376, (433 - p[1]) / 376)


def hull(m, sg, perimeter, depth, mat, holes=(), thick=0.007, corner=1, g=BODY):
    """Subdivided concave body panel with cut vents, pressure-formed thickness and bent normals.
    The paths are measurements from the manufacturer side elevation."""
    paths = [np.asarray([trace(pt) for pt in pts]) for pts in [perimeter, *holes]]
    if corner:
        paths = [round_corners(r, corner) for r in paths]
    ends = np.cumsum([len(r) for r in paths]).astype("uint32")
    xy = np.vstack(paths)
    base = ear.triangulate_float64(xy, ends).reshape(-1, 3)
    xs = []
    ts = []
    keys = {}
    sub = 5

    def pt(v):
        a, b = v
        k = (round(a, 9), round(b, 9))
        if k not in keys:
            keys[k] = len(xs)
            xs.append(point(a, b, sg * depth(a, b)))
        return keys[k]

    for indices in base:
        a, b, c = xy[indices]
        ids = {}
        for j in range(sub + 1):
            for k in range(sub + 1 - j):
                ids[j, k] = pt(a + (b - a) * j / sub + (c - a) * k / sub)
        for j in range(sub):
            for k in range(sub - j):
                ts.append((ids[j, k], ids[j + 1, k], ids[j, k + 1]))
                if j + k < sub - 1:
                    ts.append((ids[j + 1, k], ids[j + 1, k + 1], ids[j, k + 1]))
    surf = np.array(xs)
    m.add(g, mat, surf, ts, outside=np.array([sg, 0, 0]))
    for loop in paths:
        for i, (s, h) in enumerate(loop):
            a, b = loop[(i + 1) % len(loop)]
            p0 = point(s, h, sg * depth(s, h))
            p1 = point(a, b, sg * depth(a, b))
            m.add(
                g,
                mat,
                [p0, p1, p1 + point(0, 0, -sg * thick), p0 + point(0, 0, -sg * thick)],
                [(0, 1, 2), (0, 2, 3)],
            )
    if thick:
        m.add(g, "Body seams", surf - point(0, 0, sg * thick), ts, outside=np.array([-sg, 0, 0]))
