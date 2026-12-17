"""Bake the North Bund showroom's daylight waterfront from the game's local survey.

Usage: python build_garage_waterfront.py DIST_ASSETS OUTPUT_DIRECTORY

The original seven landmarks and city surveys are read from DIST_ASSETS. The
cropped, attributed waterfront survey is read from DIST_ASSETS/models/day-waterfront.json
(or a manifest supplied via --survey). To refresh the canopy and ground strip
instead, pass --canopy-tile CHMv2.tif --database shanghai.sqlite.
Requires numpy, shapely >= 2.1 (GEOS >= 3.10), Pillow and vtk >= 9.
Only a survey refresh also requires opencv-python, rasterio and the GIS database.
No network access or proprietary skyline imagery is needed. Geometry is in metres.
"""

from __future__ import annotations

import argparse
import hashlib
import io
import itertools
import json
import math
import struct
from collections import defaultdict
from pathlib import Path

import numpy as np
import shapely
from PIL import Image, ImageDraw
from shapely.geometry import LineString, Point, Polygon, box
from vtkmodules.util.numpy_support import (
    numpy_to_vtk,
    numpy_to_vtkIdTypeArray,
    vtk_to_numpy,
)
from vtkmodules.vtkCommonCore import vtkPoints
from vtkmodules.vtkCommonDataModel import vtkCellArray, vtkPolyData
from vtkmodules.vtkFiltersCore import vtkQuadricDecimation

ANCHOR = np.array([335.0, -2757.9])
BEARING = math.radians(-5.16)  # angle from map south towards map east
EAST, SOUTH = math.sin(BEARING), math.cos(BEARING)
ROTATION = np.array([[-SOUTH, 0.0, EAST], [0.0, 1.0, 0.0], [-EAST, 0.0, -SOUTH]])
CAMERA = np.array([-0.8, 1.0, -0.55])
WINDOW_Z = -9.57
WATER_LEVEL = -1.16
# Local light faces the southwest elevation. Glass includes a broad, softer sky reflection.
SUN = np.array([-0.45, 0.68, -0.58])
SUN /= np.linalg.norm(SUN)
HAZE = np.array([186.0, 204.0, 213.0])
SOURCE_LINK = "https://www.shhk.gov.cn/qyfwy/030002/030002002004/20211018/4f43fa55-e88c-46e8-bad0-aa764b651e98.html"
OSM = "https://www.openstreetmap.org/copyright"
ODBL = "https://opendatacommons.org/licenses/odbl/1-0/"


def read_json(file):
    return json.loads(file.read_text("utf-8"))


def local(points):
    pts = np.asarray(points, dtype=float).copy()
    pts[..., 0] -= ANCHOR[0]
    pts[..., 2] -= ANCHOR[1]
    return pts @ ROTATION.T


def as3(xz, y=0.0):
    xz = np.asarray(xz)
    return np.stack(
        (xz[..., 0], np.broadcast_to(y, xz[..., 0].shape), xz[..., 1]), axis=-1
    )


def in_frame(xz, margin=0.57):
    x, _, z = local(as3(xz))
    return -3900 < z < -290 and abs(x) < margin * -z


def directions(a):
    return a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1.0e-10)


def srgb_to_linear(color):
    v = np.clip(color / 255.0, 0.0, 1.0)
    return np.where(v <= 0.04045, v / 12.92, ((v + 0.055) / 1.055) ** 2.4)


def polygon_parts(shape):
    for part in shapely.get_parts(shape):
        if part.geom_type == "Polygon" and not part.is_empty:
            yield part


def unpack_glb(file):
    buf = file.read_bytes()
    length = struct.unpack_from("<I", buf, 12)[0]
    doc = json.loads(buf[20 : 20 + length])
    return doc, memoryview(buf)[28 + length :]


def accessor(doc, body, index):
    field = doc["accessors"][index]
    view = doc["bufferViews"][field["bufferView"]]
    dto = np.dtype(
        {5121: "u1", 5123: "<u2", 5125: "<u4", 5126: "<f4"}[field["componentType"]]
    )
    dim = {"VEC2": 2, "VEC3": 3, "VEC4": 4, "SCALAR": 1}[field["type"]]
    return np.ndarray(
        shape=(field["count"], dim),
        dtype=dto,
        buffer=body,
        offset=view.get("byteOffset", 0) + field.get("byteOffset", 0),
        strides=(view.get("byteStride", dim * dto.itemsize), dto.itemsize),
    )


def simplify_mesh(points, triangles, fraction):
    # Imported seams duplicate positions. Weld before quadric reduction so
    # adjacent glass facets and handrails simplify as continuous surfaces.
    pts, key = np.unique(points.round(5), axis=0, return_inverse=True)
    tri = np.asarray(key[triangles], dtype=np.int64)
    nz = (
        np.linalg.norm(
            np.cross(pts[tri[:, 1]] - pts[tri[:, 0]], pts[tri[:, 2]] - pts[tri[:, 0]]),
            axis=1,
        )
        > 0.0003
    )
    tri = tri[nz]
    if len(tri) < 180:
        return pts, tri
    vertices = vtkPoints()
    vertices.SetData(
        numpy_to_vtk(np.ascontiguousarray(pts, dtype=np.float64), deep=True)
    )
    cells = vtkCellArray()
    cells.SetData(
        numpy_to_vtkIdTypeArray(
            np.arange(0, tri.size + 1, 3, dtype=np.int64), deep=True
        ),
        numpy_to_vtkIdTypeArray(np.ascontiguousarray(tri.ravel()), deep=True),
    )
    source = vtkPolyData()
    source.SetPoints(vertices)
    source.SetPolys(cells)
    reducer = vtkQuadricDecimation()
    reducer.SetInputData(source)
    reducer.VolumePreservationOn()
    reducer.SetTargetReduction(1 - fraction)
    reducer.Update()
    dest = reducer.GetOutput()
    return (
        vtk_to_numpy(dest.GetPoints().GetData()).copy(),
        vtk_to_numpy(dest.GetPolys().GetConnectivityArray()).reshape((-1, 3)).copy(),
    )


def corner_normals(points, tri, smooth):
    faces = points[tri]
    normals = directions(np.cross(faces[:, 1] - faces[:, 0], faces[:, 2] - faces[:, 0]))
    if not smooth:
        return np.broadcast_to(normals[:, None], faces.shape).copy()
    avg = np.zeros_like(points)
    for ind in tri.T:
        np.add.at(avg, ind, normals)
    nearby = directions(avg)[tri]
    return np.where(
        (nearby * normals[:, None]).sum(axis=-1, keepdims=True) > 0.83,
        directions(nearby + 0.12 * normals[:, None]),
        normals[:, None],
    )


def tone(base, normals, points, kind):
    # For static exterior light, bake orientation, sky fill and distance haze
    # into the true three-dimensional facades; indoor spotlights stay indoors.
    n = normals
    rgb = np.asarray(base, dtype=float)
    daylight = np.maximum(0.0, n @ SUN)
    vertical = np.clip(n[..., 1], 0.0, 1.0)
    shade = 0.70 + 0.29 * daylight + 0.09 * vertical
    if kind in ("glass", "pearl"):
        towards = directions(CAMERA - points)
        reflected = 2 * (towards * n).sum(axis=-1, keepdims=True) * n - towards
        broad = 0.5 + 0.5 * np.sin(reflected[..., 0] * 2.8 + reflected[..., 2] * 2.1)
        shade += 0.18 * broad + 0.10 * np.clip(reflected[..., 1], 0, 1)
        shade += 0.085 * np.clip(points[..., 1] / 550, 0, 1)
    shaded = rgb * shade[..., None]
    # Blue skylight shows in shaded stone and in the inward-facing glazing.
    shaded += (1 - daylight[..., None]) * np.array([-2, 3, 7])
    haze = np.clip(np.linalg.norm(points[..., [0, 2]], axis=-1) / 9300.0, 0.045, 0.34)[
        ..., None
    ]
    return srgb_to_linear(shaded * (1 - haze) + HAZE * haze)


class Geometry:
    def __init__(self):
        self.parts = defaultdict(lambda: defaultdict(list))

    def faces(self, part, kind, pts, normals, base, uv=None):
        pts = np.asarray(pts, dtype=float)
        if not len(pts):
            return
        p = local(pts)
        n = np.asarray(normals) @ ROTATION.T
        color = tone(base, n, p, kind)
        self.parts[part][kind].append(
            (
                p.reshape(-1, 3),
                color.reshape(-1, 3),
                None if uv is None else np.asarray(uv).reshape(-1, 2),
            )
        )

    def flat(self, part, poly, y, c):
        if poly.area < 0.65:
            return
        tris = [
            as3(list(t.exterior.coords)[:3], y)
            for t in polygon_parts(shapely.constrained_delaunay_triangles(poly))
        ]
        if not tris:
            return
        verts = np.asarray(tris)
        down = np.cross(verts[:, 1] - verts[:, 0], verts[:, 2] - verts[:, 0])[:, 1] < 0
        verts[down] = verts[down][:, [0, 2, 1]]
        self.faces(part, "solid", verts, np.broadcast_to([0, 1, 0], verts.shape), c)

    def side_faces(
        self, part, kind, ring, lower, upper, base, top_ring=None, repeat=(20, 14.4)
    ):
        ring = np.asarray(ring)
        top_ring = ring if top_ring is None else np.asarray(top_ring)
        n = len(ring)
        lows = np.broadcast_to(lower, n)
        highs = np.broadcast_to(upper, n)
        a, d = as3(ring, lows), as3(top_ring, highs)
        b, c = np.roll(a, -1, axis=0), np.roll(d, -1, axis=0)
        # The 2D outer ring is CCW in X/Z. Its left is interior, so the
        # out-facing normal points right, which is vertical-cross-edge in 3D.
        quad = np.stack((a, d, c, b), axis=1)
        order = [0, 1, 2, 0, 2, 3]
        triangles = quad[:, order].reshape(-1, 3, 3)
        flat = directions(
            np.cross(
                triangles[:, 1] - triangles[:, 0], triangles[:, 2] - triangles[:, 0]
            )
        )
        uv = None
        if kind != "solid":
            length = np.linalg.norm(b - a, axis=1)
            uv = np.stack(
                (
                    np.stack((np.zeros(n), a[:, 1] / repeat[1]), axis=-1),
                    np.stack((np.zeros(n), d[:, 1] / repeat[1]), axis=-1),
                    np.stack((length / repeat[0], c[:, 1] / repeat[1]), axis=-1),
                    np.stack((length / repeat[0], b[:, 1] / repeat[1]), axis=-1),
                ),
                axis=1,
            )
            uv = uv[:, order].reshape(-1, 3, 2)
        self.faces(
            part,
            kind,
            triangles,
            np.broadcast_to(flat[:, None], triangles.shape),
            base,
            uv,
        )


SHARED_LANDMARKS = {"oriental-pearl", "shanghai-tower"}

PALETTES = {
    "jin-mao": [
        ("glass", (150, 162, 160)),
        ("glass", (94, 119, 130)),
        ("solid", (194, 189, 169)),
        ("solid", (171, 177, 174)),
    ],
    "world-financial-center": [
        ("glass", (108, 145, 165)),
        ("glass", (102, 139, 160)),
        ("solid", (131, 157, 168)),
        ("solid", (144, 168, 180)),
    ],
    "convention-center": [
        ("pearl", (117, 157, 174)),
        ("glass", (131, 158, 167)),
        ("solid", (176, 180, 172)),
        ("solid", (185, 182, 170)),
        ("solid", (184, 191, 188)),
    ],
    "super-brand-mall": [
        ("masonry", (164, 151, 142)),
        ("glass", (133, 157, 167)),
        ("glass", (141, 135, 122)),
        ("solid", (176, 176, 166)),
        ("solid", (154, 148, 134)),
        ("solid", (181, 177, 165)),
        ("solid", (162, 164, 160)),
        ("solid", (157, 149, 129)),
    ],
    "bank-of-china": [
        ("glass", (125, 164, 177)),
        ("glass", (134, 150, 153)),
        ("glass", (158, 166, 157)),
        ("solid", (176, 181, 183)),
        ("solid", (185, 192, 190)),
    ],
}
# Keep narrow architectural framing, the finial and the SWFC roof opening.
KEEP = {
    "jin-mao": 0.43,
    "world-financial-center": 1.0,
    "convention-center": 0.46,
    "super-brand-mall": 0.44,
    "bank-of-china": 0.67,
}


def add_landmarks(g, assets, catalog):
    results = []
    for mark in catalog["landmarks"]:
        slug = mark["id"]
        # Two skyline landmarks use their city's exact geometry and materials.
        # Their markers in this GLB contain only the survey-to-showroom transform.
        count = 0
        if slug not in SHARED_LANDMARKS:
            doc, data = unpack_glb(assets / "shanghai" / mark["file"])
            for piece in doc["meshes"][0]["primitives"]:
                m = piece["material"]
                pts = accessor(doc, data, piece["attributes"]["POSITION"])
                tri = accessor(doc, data, piece["indices"]).ravel().reshape((-1, 3))
                pts, tri = simplify_mesh(pts, tri, KEEP[slug])
                if not len(tri):
                    continue
                count += len(tri)
                kind, color = PALETTES[slug][m]
                normals = corner_normals(
                    pts,
                    tri,
                    smooth=slug == "convention-center",
                )
                verts = pts[tri]
                uv = None
                if kind != "solid":
                    phi = np.arctan2(verts[..., 0], verts[..., 2])
                    phi = phi[:, :1] + (
                        (phi - phi[:, :1] + math.pi) % (2 * math.pi) - math.pi
                    )
                    cycles = {
                        "jin-mao": 12,
                        "world-financial-center": 14,
                        "convention-center": 18,
                        "super-brand-mall": 25,
                        "bank-of-china": 12,
                    }[slug]
                    uv = np.stack(
                        (
                            phi * cycles / (2 * math.pi),
                            verts[..., 1] / (17.5 if kind == "pearl" else 15.1),
                        ),
                        axis=-1,
                    )
                off = np.array([mark["projectXZ"][0], 0, mark["projectXZ"][1]])
                g.faces(slug, kind, verts + off, normals, color, uv)
        topology = local(as3(mark["projectXZ"], mark["heightMeters"]))
        window = CAMERA + (topology - CAMERA) * (WINDOW_Z - CAMERA[2]) / (
            topology[2] - CAMERA[2]
        )
        results.append(
            {
                "id": slug,
                "name": mark["name"],
                "sourceFile": "../shanghai/" + mark["file"],
                **(
                    {"geometryFromCity": True}
                    if slug in SHARED_LANDMARKS
                    else {"triangles": count}
                ),
                "surveyXZ": mark["projectXZ"],
                "heightMetres": mark["heightMeters"],
                "localBaseXYZ": local(as3(mark["projectXZ"])).round(3).tolist(),
                "tipThroughWindowXY": window[:2].round(3).tolist(),
                "osmid": mark["osmid"],
                "author": mark["author"],
                "original": mark["sourceModel"],
                "source": mark["source"],
                "license": mark["license"],
                "licenseUrl": mark["licenseUrl"],
                "adaptation": "Uses the current shared city model and its daylight materials at the surveyed position."
                if slug in SHARED_LANDMARKS
                else "Daylight facade materials, geometrical simplification, coordinate transform and mobile vertex packing.",
            }
        )
    return results


def city_shape(city):
    # The legacy bundled map is tiled. Merge the Huangpu across the few metres
    # of coordinate rounding at tile joins, retaining both surveyed river banks.
    bounds = box(-1250, -3450, 2800, 300)
    water = [shapely.make_valid(Polygon(r)) for r in city["water"]]
    broad = shapely.union_all([w for w in water if w.area > 150000])
    broad = broad.buffer(5, quad_segs=2).buffer(-4.98, quad_segs=2)
    land = next(
        p
        for p in polygon_parts(bounds.difference(broad))
        if p.contains(Point(500, -1062))
    )
    return land, broad, bounds


def shore_survey(assets, land, river, dsm, database):
    """Extract vegetation and plazas within the actual far-shore strip."""
    import sqlite3

    import cv2
    import rasterio
    from rasterio.features import rasterize
    from rasterio.transform import Affine, from_bounds
    from rasterio.warp import Resampling, reproject

    mx = 111195 * math.cos(math.radians(31.226))
    eye = ANCHOR
    # Near the frame edges keep additional context for the reflected waterfront.
    view = [eye]
    for u in [-0.72, 0.72]:
        v = ROTATION.T @ np.array([u, 0.0, -1])
        view.append(eye + v[[0, 2]] * 2800)
    strip = shapely.intersection(land, river.buffer(142)).intersection(Polygon(view))
    left, top, right, bottom = strip.bounds
    left, top = math.floor(left) - 8, math.floor(top) - 8
    px = 1.6
    nx = math.ceil((right - left + 8) / px)
    ny = math.ceil((bottom - top + 8) / px)
    dst = from_bounds(
        121.496 + left / mx,
        31.226 - (top + ny * px) / 111195,
        121.496 + (left + nx * px) / mx,
        31.226 - top / 111195,
        nx,
        ny,
    )
    heights = np.zeros((ny, nx), "u1")
    with rasterio.open(dsm) as image:
        reproject(
            rasterio.band(image, 1),
            heights,
            src_nodata=255,
            dst_nodata=0,
            dst_crs="EPSG:4326",
            dst_transform=dst,
            resampling=Resampling.bilinear,
        )
    affine = Affine(px, 0, left, 0, px, top)
    mask = [(strip, 1)]
    grounds = []
    walks = []
    trunks = []
    with sqlite3.connect(database) as db:
        for kind, buf, data in db.execute(
            'SELECT kind,geom,data FROM boxes JOIN features USING(id) WHERE hi>=? AND lo<=? AND bottom>=? AND top<=? AND kind IN ("building","road","park","tree")',
            (left, right, top, bottom),
        ):
            val = json.loads(data)
            geom = shapely.from_wkb(buf)
            if not strip.intersects(geom):
                continue
            if kind == "building" and val[1] < 2.5:
                mask.append((geom.buffer(0.6), 0))
            elif kind == "road" and val[2] == 0:
                if val[3] != 4:
                    mask.append((geom.buffer(val[1] * 0.5 + 0.3), 0))
                elif val[3] == 4:
                    lines = shapely.get_parts(geom.intersection(strip))
                    for l in lines:
                        if l.geom_type == "LineString" and l.length > 7:
                            walks.append(
                                [
                                    np.round(l.simplify(0.8).coords, 1).tolist(),
                                    round(val[1], 1),
                                ]
                            )
            elif kind == "park":
                for p in polygon_parts(geom.intersection(strip)):
                    if p.area > 30:
                        p = p.simplify(0.85)
                        grounds.append(np.round(p.exterior.coords[:-1], 1).tolist())
            elif kind == "tree" and geom.geom_type == "Point":
                trunks.append([geom.x, geom.y])
    allowed = rasterize(
        mask, out_shape=heights.shape, transform=affine, dtype="uint8"
    ).astype(bool)
    smooth = cv2.GaussianBlur(heights.astype("f4"), (7, 7), 1.1)
    closed = np.where(allowed, smooth, 0).astype("f4")
    peaks = cv2.dilate(closed, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7)))
    _, _, _, centers = cv2.connectedComponentsWithStats(
        ((closed > 3.7) & (closed >= peaks - 0.035)).astype("u1"), 8
    )
    distance = cv2.distanceTransform((smooth > 2.5).astype("u1"), cv2.DIST_L2, 3) * px
    points = []
    for flag, series in [
        (1, trunks),
        (
            0,
            [(left + (ix + 0.5) * px, top + (iy + 0.5) * px) for ix, iy in centers[1:]],
        ),
    ]:
        for x, z in series:
            i, j = int((x - left) / px), int((z - top) / px)
            if not (0 <= i < nx and 0 <= j < ny) or not allowed[j, i]:
                continue
            h = max(4.5, float(heights[j, i])) if flag else float(heights[j, i])
            if h < 3.7:
                continue
            h = min(24, h)
            w = max(2.8, min(h * 0.91, 2 + 1.85 * distance[j, i], 13.5))
            points.append(
                [round(x, 1), round(z, 1), round(h, 1), round(float(w), 1), flag]
            )
    order = sorted(points, key=lambda a: (-a[4], -a[2], a[0], a[1]))
    keep = []
    for p in order:
        if all(
            (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 > (0.42 * (p[3] + q[3])) ** 2
            for q in keep
        ):
            keep.append(p)
    return {
        "sample": "WRI/Meta CHMv2 and Shanghai OSM 2026-11-29: real shore corridor, 1.6m working pixels",
        "crowns": keep,
        "greenPolygons": grounds,
        "pavedPaths": walks,
    }


def add_shore_trees(g, crowns, land):
    trees = 0
    for x, z, h, dia, *_ in crowns:
        if not in_frame((x, z)) or not land.covers(Point(x, z)):
            continue
        r = dia * 0.5
        side = 6
        phi = math.sin(x * 0.13 + z * 1.16) * math.pi
        angle = np.arange(side) * 2 * math.pi / side + phi
        rr = np.column_stack((np.cos(angle), np.sin(angle)))
        b1 = h * (0.22 + 0.06 * math.sin(phi))
        b2 = h * 0.65
        shape = np.array([x, z])
        low = as3(shape + rr * r * 0.70, b1)
        mid = as3(shape + rr * r, b2)
        top = np.array([x + r * 0.13 * math.cos(phi), h, z + r * 0.13 * math.sin(phi)])
        v = []
        for a in range(side):
            b = (a + 1) % side
            v.extend(
                [
                    [low[a], mid[a], mid[b]],
                    [low[a], mid[b], low[b]],
                    [mid[a], top, mid[b]],
                ]
            )
        v = np.array(v)
        norm = v - [x, h * 0.49, z]
        norm[..., 1] *= dia / h
        tint = np.array([74, 113, 83]) + np.sin(x + z) * np.array([10, 8, 6])
        g.faces("waterfront-trees", "solid", v, directions(norm), tint)
        # A narrow tapered trunk visible below the foliage at the closest quay.
        if h > 8:
            dirs = rr[::2]
            stem = shape + dirs * max(0.14, dia * 0.035)
            g.side_faces(
                "waterfront-trees",
                "solid",
                stem,
                0.12,
                b1 * 1.14,
                (95, 89, 75),
                shape + dirs * 0.14,
            )
        trees += 1
    return trees


def add_ground(g, assets, districts, land, river, region, extra):
    g.flat("pudong-quay", land.simplify(0.75), -0.03, (143, 151, 144))
    shoreline = land.exterior.intersection(river.buffer(0.10)).difference(
        region.boundary.buffer(2)
    )
    # A stone revetment follows the mapped, curved water/land interface.
    for line in shapely.get_parts(shoreline):
        if line.geom_type != "LineString" or line.length < 3:
            continue
        coordinates = np.asarray(line.simplify(0.6).coords)
        for a, b in itertools.pairwise(coordinates):
            q = np.array([as3(a, -2), as3(b, -2), as3(b, 0.1), as3(a, 0.1)])
            v = q[[0, 1, 2, 0, 2, 3]].reshape(2, 3, 3)
            n = directions(np.cross(v[:, 1] - v[:, 0], v[:, 2] - v[:, 0]))
            g.faces(
                "pudong-quay",
                "solid",
                v,
                np.broadcast_to(n[:, None], v.shape),
                (152, 151, 139),
            )
    promenade = shapely.buffer(shoreline, 5.8, quad_segs=3).intersection(land)
    for poly in polygon_parts(promenade):
        if poly.area > 8:
            g.flat("pudong-quay", poly.simplify(0.45), 0.12, (172, 171, 159))
    for kind, ring, elevation, *_ in districts["streets"]["areas"]:
        if kind not in ("green", "walk", "pier") or elevation > 1:
            continue
        p = shapely.make_valid(Polygon(ring))
        if not land.covers(p.representative_point()) or not in_frame(
            p.representative_point().coords[0]
        ):
            continue
        for clipped in polygon_parts(shapely.intersection(p, land)):
            g.flat(
                "pudong-quay",
                clipped.simplify(0.6),
                0.22,
                (117, 140, 111) if kind == "green" else (168, 171, 162),
            )
    for ring in extra.get("greenPolygons", []):
        for grass in polygon_parts(shapely.make_valid(Polygon(ring))):
            g.flat("pudong-quay", grass, 0.29, (103, 133, 94))
    paths = shapely.union_all(
        [
            LineString(line).buffer(width / 2, cap_style="flat", quad_segs=2)
            for line, width in extra.get("pavedPaths", [])
        ]
    )
    for pad in polygon_parts(paths.intersection(land)):
        g.flat("pudong-quay", pad.simplify(0.5), 0.34, (175, 177, 169))
    trees = add_shore_trees(g, extra["crowns"], land)
    axis = LineString([ANCHOR, ANCHOR + np.array([EAST, SOUTH]) * 3000])
    intersection = axis.intersection(land.boundary)
    crossings = [
        Point(ANCHOR).distance(p)
        for p in shapely.get_parts(intersection)
        if p.geom_type == "Point"
    ]
    return trees, min(crossings) if crossings else None


class ReflectedSkyline:
    """Apparent heights of surveyed neighbours seen in planar curtain walls."""

    def __init__(self, buildings, skipped):
        geoms, heights = [], []
        for b in buildings:
            if b.get("covered") or b["id"] in skipped:
                continue
            h = b.get("apex", b["h"])
            if h < 17:
                continue
            for rings in b["poly"]:
                p = shapely.make_valid(Polygon(rings[0], rings[1:]))
                if p.is_empty:
                    continue
                geoms.append(p)
                heights.append(230.0 if b["id"] == "w166602811" else h)
        self.tree = shapely.STRtree(geoms)
        self.heights = np.array(heights)
        self.eye = (ROTATION.T @ CAMERA)[[0, 2]] + ANCHOR

    def height(self, pt, norm):
        aim = self.eye - pt
        dist = np.linalg.norm(aim)
        aim /= dist
        ray = norm * (2 * np.dot(aim, norm)) - aim
        if np.dot(ray, norm) < 0.04:
            return 0.0
        start = pt + norm * 0.75
        line = LineString([start, start + ray * 1100])
        idx = self.tree.query(line, predicate="intersects")
        if not len(idx):
            return 0.0
        origin = Point(start)
        d = shapely.distance(
            origin, shapely.intersection(line, self.tree.geometries[idx])
        )
        valid = d > 1.9
        if not any(valid):
            return 0.0
        return max(
            (self.heights[idx[valid]] * dist + CAMERA[1] * d[valid]) / (dist + d[valid])
        )


BLOCKS = "pudong-buildings"


def reflected_facade(g, ring, base, top, tint, mirrors, repeat=(19.2, 15.3)):
    """Bake the sky and occluding architecture into large real glazed elevations."""
    ring = np.asarray(ring)
    for a, b in zip(ring, np.roll(ring, -1, axis=0)):
        vec = b - a
        length = np.linalg.norm(vec)
        if length < 0.1:
            continue
        norm = np.array([vec[1], -vec[0]]) / length
        count = max(1, min(12, math.ceil(length / 7)))
        stations = np.linspace(0, 1, count + 1)
        points = a + stations[:, None] * vec
        horizon = np.array([mirrors.height(pt, norm) for pt in points])
        heights = np.maximum(
            base,
            np.minimum(
                top,
                np.column_stack(
                    (
                        np.full(len(points), base),
                        horizon * 0.64,
                        horizon * 0.965,
                        horizon + 1.5,
                        np.maximum(horizon + 3.0, base + (top - base) * 0.72),
                        np.full(len(points), top),
                    )
                ),
            ),
        )
        # Branches and pavement read darker in the low glass. Upper glazing
        # reflects the open river sky. The horizon is cast from actual footprints.
        factors = np.array(
            [
                [0.71, 0.79, 0.82],
                [0.81, 0.86, 0.87],
                [0.84, 0.89, 0.90],
                [0.98, 1.02, 1.04],
                [1.04, 1.055, 1.07],
                [1.065, 1.075, 1.075],
            ]
        )
        xyz = np.empty((*heights.shape, 3))
        xyz[..., 0] = points[:, 0, None]
        xyz[..., 1] = heights
        xyz[..., 2] = points[:, 1, None]
        u = np.broadcast_to(stations[:, None] * length / repeat[0], heights.shape)
        coords = np.stack((u, heights / repeat[1]), axis=-1)
        ids = np.arange(heights.size).reshape(heights.shape)
        quads = np.stack(
            (ids[:-1, :-1], ids[:-1, 1:], ids[1:, 1:], ids[1:, :-1]), axis=-1
        )
        ix = quads[:, :, [0, 1, 2, 0, 2, 3]].reshape(-1, 3)
        verts = xyz.reshape(-1, 3)[ix]
        colors = np.broadcast_to(np.array(tint) * factors, (*heights.shape, 3)).reshape(
            -1, 3
        )[ix]
        g.faces(
            BLOCKS,
            "glass",
            verts,
            np.broadcast_to([norm[0], 0, norm[1]], verts.shape),
            colors,
            coords.reshape(-1, 2)[ix],
        )


def raised_band(g, ring, y, rise, tint, overhang=0.4):
    poly = Polygon(ring)
    offset = shapely.orient_polygons(poly.buffer(overhang, join_style="mitre"))
    lip = np.asarray(offset.exterior.coords[:-1])
    g.side_faces(BLOCKS, "solid", lip, y, y + rise, tint)
    # Rim inclinations read as daylight edges at the garage viewing distance.
    for region in polygon_parts(offset.difference(poly)):
        g.flat(BLOCKS, region, y + rise, tint)


def mast(g, center, y, top, radius, tint):
    angles = np.arange(8) * math.pi / 4
    rays = np.column_stack((np.cos(angles), np.sin(angles)))
    rings = [center + rays * r for r in [radius, radius * 0.60, 0.17]]
    middle = y + 0.32 * (top - y)
    g.side_faces(BLOCKS, "solid", rings[0], y, middle, tint, rings[1])
    g.side_faces(BLOCKS, "solid", rings[1], middle, top, tint, rings[2])


def metallic_fins(g, ring, base, top, spacing, width, tint):
    for a, b in zip(ring, np.roll(ring, -1, axis=0)):
        vec = b - a
        length = np.linalg.norm(vec)
        if length < spacing * 0.85:
            continue
        tang = vec / length
        normal = np.array([tang[1], -tang[0]])
        bays = max(1, round(length / spacing))
        for s in np.linspace(0.5 / bays, 1 - 0.5 / bays, bays):
            axis = a + vec * s
            p = np.array(
                [
                    axis - tang * width * 0.5,
                    axis + tang * width * 0.5,
                    axis + tang * width * 0.5 + normal * 0.43,
                    axis - tang * width * 0.5 + normal * 0.43,
                ]
            )
            outline = shapely.orient_polygons(Polygon(p))
            g.side_faces(
                BLOCKS,
                "solid",
                np.asarray(outline.exterior.coords[:-1]),
                base,
                top,
                tint,
            )


def signature_frontage(g, b, original, mirrors):
    """Recognisable roof profiles, tower/podium separation and primary facade systems."""
    key = b["id"]
    raw = np.array(original[0])
    if key not in (
        "r12981053",
        "w965004738",
        "w166602811",
        "w165985305",
        "w164905211",
        "w164903482",
        "w164971463",
        "w447130387",
        "w447130389",
    ):
        return False
    ring = np.asarray(shapely.orient_polygons(Polygon(raw)).exterior.coords[:-1])
    base = b.get("base", 0.14)
    h = b["h"]
    poly = Polygon(ring)

    def skin(p, lo, hi, tint, repeat=(19.2, 15.3)):
        reflected_facade(g, p, lo, hi, tint, mirrors, repeat)

    def roof(p, y, tint):
        g.flat(BLOCKS, Polygon(p), y, tint)

    if key in ("r12981053", "w965004738"):
        blue = key == "w965004738"
        podium = (101, 140, 167) if blue else (154, 166, 167)
        g.side_faces(BLOCKS, "glass", ring, base, h, podium)
        roof(ring, h, (149, 159, 159))
        tower = raw[1:18] if blue else raw[[3, 4, 9, 11]]
        if not blue:
            tower = (tower - np.mean(tower, axis=0)) * 0.8 + np.mean(tower, axis=0)
        tower = np.asarray(shapely.orient_polygons(Polygon(tower)).exterior.coords[:-1])
        center = tower.mean(axis=0)
        apex = b["apex"]
        shoulder = apex - (3.3 if blue else 38.0)
        top = apex if blue else apex - 16
        tint = (66, 115, 154) if blue else (133, 156, 167)
        skin(tower, h, shoulder, tint, (23, 15.2))
        if blue:  # Chinese Financial Information Center's ledged stacks of books.
            bands = np.linspace(h + 3, shoulder - 1, 10)
            for i, y in enumerate(bands):
                raised_band(
                    g, tower, y, 1.02 if i % 3 == 0 else 0.66, (169, 185, 192), 0.76
                )
        else:
            metallic_fins(g, tower, h, shoulder, 11.0, 0.85, (179, 188, 189))
            for y in [56.5, 104.8, 151.7, 198.1, shoulder - 4.1]:
                raised_band(g, tower, y, 0.96, (96, 118, 128), 0.35)
        cap = (tower - center) * (0.96 if blue else 0.82) + center
        g.side_faces(BLOCKS, "solid", tower, shoulder, top, (157, 181, 190), cap)
        roof(cap, top, (169, 181, 184))
        if top < apex:
            mast(g, center, top, apex, 1.7, (178, 188, 194))
    elif key == "w166602811":  # Shanghai Bank: 230m main volume, twin light pylons.
        boxring = np.asarray(poly.minimum_rotated_rectangle.exterior.coords[:-1])
        center = np.array(poly.centroid.coords[0])
        edges = np.roll(boxring, -1, axis=0) - boxring
        long = edges[np.argmax(np.linalg.norm(edges, axis=1))]
        axis = long / np.linalg.norm(long)
        transverse = np.array([-axis[1], axis[0]])
        axial = (ring - center) @ axis
        body_top = 230.0
        shoulder = 222.5
        # The stone pylons replace the end bays of the glazing. Splitting the
        # footprints also removes nearly coplanar skins at kilometre view distances.
        left = center + axis * (axial.min() + 8.1)
        right = center + axis * (axial.max() - 8.1)
        rectangle = Polygon(
            [
                left - transverse * 90,
                left + transverse * 90,
                right + transverse * 90,
                right - transverse * 90,
            ]
        )
        core = shapely.orient_polygons(poly.intersection(rectangle))
        skin(np.asarray(core.exterior.coords[:-1]), base, shoulder, (103, 134, 146))
        inset = (ring - center) * 0.951 + center
        g.side_faces(BLOCKS, "glass", inset, shoulder, body_top - 1, (109, 145, 156))
        roof(inset, body_top - 1, (148, 163, 167))
        for end in [-1, 1]:
            # The pale paired blades run from street to roof along the tower ends.
            o = center + axis * (axial.max() if end > 0 else axial.min())
            border = np.array(
                [
                    o - transverse * 80 - end * axis * 8.1,
                    o + transverse * 80 - end * axis * 8.1,
                    o + transverse * 80 + end * axis * 2,
                    o - transverse * 80 + end * axis * 2,
                ]
            )
            segment = shapely.orient_polygons(
                poly.buffer(0.24, join_style="mitre").intersection(Polygon(border))
            )
            blades = np.asarray(segment.exterior.coords[:-1])
            g.side_faces(
                BLOCKS,
                "solid",
                blades,
                base,
                body_top,
                (196, 199, 189),
                repeat=(22, 16.4),
            )
            metallic_fins(g, blades, 1.8, body_top - 0.55, 3.6, 0.28, (161, 169, 166))
            raised_band(g, blades, body_top - 0.55, 0.58, (191, 195, 190), 0.29)
            roof(blades, body_top, (186, 189, 185))
            # A narrow pale fin finishes in the separate 22 m architectural mast.
            p = center + axis * (0.5 * (axial.max() - axial.min()) - 4) * end
            mast(g, p, body_top, h, 1.14, (199, 204, 201))
        for y in [48.1, 94.5, 141.0, 187.5, 218.0]:
            raised_band(g, ring, y, 0.65, (139, 153, 153), 0.32)
    elif key == "w165985305":  # Kris Yao's four independent light glazed volumes.
        corner = ring

        def at(u, v):
            return (
                (1 - u) * (1 - v) * corner[0]
                + u * (1 - v) * corner[1]
                + u * v * corner[2]
                + (1 - u) * v * corner[3]
            )

        g.side_faces(BLOCKS, "glass", ring, base, 9.5, (114, 139, 143))
        roof(ring, 9.5, (153, 160, 155))
        for u0, u1 in [(0, 0.483), (0.517, 1)]:
            for v0, v1 in [(0, 0.48), (0.52, 1)]:
                section = np.array([at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)])
                top = h - (0 if u0 == v0 else 2.4)
                # Projecting alternate bays form the folded double facade.
                skin(section, 9.51, top - 1.1, (133, 162, 166), (18, 16.3))
                metallic_fins(g, section, 11.2, top - 1.1, 4.8, 0.48, (181, 193, 185))
                for y in [31.7, 55.8, 79.6]:
                    raised_band(g, section, y, 0.62, (141, 158, 157), 0.32)
                raised_band(g, section, top - 1.1, 1.1, (175, 187, 183), 0.33)
                roof(section, top, (154, 168, 168))
    else:
        glass, fins, spacing, width, belts = {
            "w164905211": (
                (106, 145, 149),
                (172, 186, 177),
                7.5,
                0.65,
                [19.3, 43.5, 67.8, 87.2],
            ),
            "w164903482": (
                (130, 145, 143),
                (182, 179, 160),
                10,
                0.85,
                [42.3, 79.2, 113.8, 145.8],
            ),
            "w164971463": (
                (131, 162, 175),
                (185, 192, 191),
                9.0,
                0.74,
                [54.4, 105.7, 154.3, 205.0, 226.3],
            ),
            "w447130387": (
                (111, 146, 155),
                (174, 181, 176),
                8.7,
                0.58,
                [64.4, 124.0, 188.1, 253.4],
            ),
            "w447130389": (
                (120, 151, 156),
                (174, 181, 176),
                8.7,
                0.58,
                [62.2, 127.1, 187.1],
            ),
        }[key]
        skin(ring, base, h - 1.15, glass)
        metallic_fins(g, ring, base + 2, h - 1.15, spacing, width, fins)
        for y in belts:
            raised_band(g, ring, y, 0.85, fins, 0.40)
        raised_band(g, ring, h - 1.15, 1.15, fins, 0.30)
        roof(ring, h, (154, 167, 163))
    return True


def visible_frontages(districts, skip, land):
    """Drop facades completely hidden from all five points around the showroom.

    A conservative angular and elevation bound leaves the skyline silhouettes
    and foreground setbacks intact. Dedicated landmarks are always included.
    """
    survey = []
    for b in districts["buildings"]:
        if (
            b.get("covered")
            or b["id"] in skip
            or b.get("parent") in skip
            or b["h"] < 2.3
        ):
            continue
        for i, group in enumerate(b["poly"]):
            shape = Polygon(group[0], group[1:])
            pt = shape.representative_point()
            if not land.covers(pt) or not in_frame(pt.coords[0]):
                continue
            ring = local(as3(group[0]))[:, [0, 2]]
            survey.append((b, i, ring, Polygon(ring)))
    visible = set()
    step = 0.000225
    for dx, y, dz in [(0, 1, 0), (-15, 2, -8), (15, 2, -8), (-12, 8, 9), (12, 8, 9)]:
        origin = Point(dx, dz)
        events = []
        for b, i, ring, poly in survey:
            rays = ring - [dx, dz]
            theta = np.arctan2(rays[:, 0], -rays[:, 1])
            lo = math.floor((theta.min() + 0.85) / step)
            hi = math.ceil((theta.max() + 0.85) / step)
            near = max(1.0, origin.distance(poly))
            far = np.linalg.norm(rays, axis=1).max()
            # Only a solid occupied volume may mask another exterior. Towers
            # with separated crowns contribute the guaranteed lower silhouette.
            high = b.get("apex", b["h"])
            solid = b["h"] - 0.8
            if b.get("parts") or b.get("base", 0) > 1:
                solid = 0.0
            if b["id"] in ("w166602811", "w165985305", "w164968674", "w423304682"):
                solid = 0.0
            events.append((near, 0, b["id"], i, lo, hi, (high + 0.5 - y) / near))
            if solid > y:
                events.append((far, 1, b["id"], i, lo, hi, (solid - y) / far))
        horizon = np.full(math.ceil(1.7 / step) + 10, -1.0)
        for _, ev, identity, i, lo, hi, slope in sorted(events):
            lo = max(0, lo)
            hi = min(len(horizon) - 1, hi)
            if lo > hi:
                visible.add((identity, i))
            elif ev == 0:
                if np.any(horizon[max(0, lo - 1) : hi + 2] <= slope):
                    visible.add((identity, i))
            elif hi - lo > 4:
                portion = horizon[lo + 2 : hi - 1]
                np.maximum(portion, slope, out=portion)
    return visible


def add_surrounding(g, districts, marks, land):
    source = Path(__file__).resolve().parents[1] / "src" / "lujiazui-survey.json"
    finish_survey = read_json(source)
    skip = {
        mark[key].replace("way/", "w").replace("relation/", "r")
        for mark in marks
        for key in ("osmid", "anchorOSM")
    }
    grouped = {b["id"]: b for b in districts["buildings"]}
    mirrors = ReflectedSkyline(districts["buildings"], skip)
    visible = visible_frontages(districts, skip, land)
    records = 0
    for b in districts["buildings"]:
        id = b["id"]
        h = b["h"]
        base = b.get("base", 0.14)
        if id in skip or b.get("parent") in skip or b.get("covered") or h - base < 2.3:
            continue
        for ix, original in enumerate(b["poly"]):
            if (id, ix) not in visible:
                continue
            raw = Polygon(original[0], original[1:])
            center = raw.representative_point()
            if not land.covers(center) or not in_frame(center.coords[0]):
                continue
            if h < 10 and raw.area < 100:
                continue
            if signature_frontage(g, b, original, mirrors):
                records += 1
                continue
            layer = shapely.make_valid(raw)
            if b.get("parts"):
                # A parent envelope often repeats the full summit of its tallest
                # child even when it includes a low podium and large setbacks.
                children = [grouped[v] for v in b["parts"] if v in grouped]
                ground = [
                    Polygon(r[0], r[1:])
                    for ch in children
                    if ch.get("base", 0) < 1
                    for r in ch["poly"]
                ]
                if ground:
                    layer = layer.difference(shapely.union_all(ground))
                if children and h >= max(ch["h"] for ch in children) - 0.15:
                    h = min(h, min(ch["h"] for ch in children))
            for poly in polygon_parts(layer.simplify(0.75)):
                if poly.area < 24:
                    continue
                poly = shapely.orient_polygons(poly)
                skin = b.get("skin", "urban")
                glass = h > 48 or skin in ("glass", "gold", "ifc")
                kind = "glass" if glass else "masonry"
                n = int(id[1:])
                palette = (
                    [
                        (128, 158, 171),
                        (141, 165, 173),
                        (147, 167, 172),
                        (128, 156, 162),
                        (139, 164, 179),
                    ]
                    if glass
                    else [
                        (172, 173, 157),
                        (174, 179, 171),
                        (164, 171, 170),
                        (160, 157, 147),
                    ]
                )
                c = palette[n % len(palette)]
                if skin == "brick":
                    c = (170, 141, 128)
                if (
                    skin == "gold"
                    or id == "w164970992"
                    or b.get("parent") == "w164970992"
                ):
                    c = (178, 150, 105)
                if id in ("w164968674", "w423304682"):
                    c = (137, 164, 175)
                key = finish_survey["ids"].get(
                    id, finish_survey["ids"].get(b.get("parent"))
                )
                if key:
                    profile = finish_survey["profiles"][key]
                    family = profile["family"]
                    spec = {**finish_survey["families"][family], **profile}
                    kind = (
                        "masonry" if family in ("hotel", "stone", "museum") else "glass"
                    )
                    c = tuple(bytes.fromhex(spec["color"][1:]))
                ring = np.asarray(poly.exterior.coords[:-1])
                if len(ring) < 3:
                    continue
                if "roofBearing" in b:
                    theta = math.radians(b["roofBearing"])
                    ramp = ring @ np.array([-math.sin(theta), math.cos(theta)])
                    top = base + (ramp - ramp.min()) / max(0.01, np.ptp(ramp)) * (
                        h - base
                    )
                    g.side_faces(BLOCKS, "glass", ring, base, top, c)
                    for tri in shapely.constrained_delaunay_triangles(poly).geoms:
                        coords = np.asarray(tri.exterior.coords[:3])
                        projected = coords @ np.array(
                            [-math.sin(theta), math.cos(theta)]
                        )
                        level = base + (projected - ramp.min()) / max(
                            0.01, np.ptp(ramp)
                        ) * (h - base)
                        points = as3(coords, level)[None]
                        g.faces(
                            BLOCKS,
                            "solid",
                            points,
                            np.broadcast_to([0, 1, 0], points.shape),
                            (129, 148, 154),
                        )
                    continue
                eave = h
                if id in ("w164968674", "w423304682"):
                    eave = h - 10
                for contour in [poly.exterior, *poly.interiors]:
                    shell = contour.coords[:-1]
                    if (
                        kind == "glass"
                        and eave > 65
                        and raw.area > 350
                        and -local(as3(raw.centroid.coords[0]))[2] < 1730
                        and len(shell) <= 20
                    ):
                        reflected_facade(g, shell, base, eave, c, mirrors)
                    else:
                        g.side_faces("pudong-buildings", kind, shell, base, eave, c)
                g.flat("pudong-buildings", poly, eave, (157, 164, 161))
                center = np.array(poly.centroid.coords[0])
                if eave < h:
                    cap = (ring - center) * 0.93 + center
                    position = (ring[:, 0] - center[0]) * 0.65 + (
                        ring[:, 1] - center[1]
                    ) * 0.35
                    cornice = (
                        h
                        - 8
                        + 8 * (position - position.min()) / (np.ptp(position) or 1)
                    )
                    g.side_faces(
                        "pudong-buildings", "glass", ring, eave, cornice, c, cap
                    )
                    g.side_faces(
                        "pudong-buildings",
                        "solid",
                        cap,
                        cornice,
                        cornice + 0.7,
                        (172, 183, 187),
                    )
                    top = np.stack(
                        (
                            as3(cap, cornice + 0.7),
                            as3(np.roll(cap, -1, axis=0), np.roll(cornice, -1) + 0.7),
                            np.tile(as3(center, h - 3.3), (len(ring), 1)),
                        ),
                        axis=1,
                    )
                    g.faces(
                        "pudong-buildings",
                        "solid",
                        top,
                        np.broadcast_to([0, 1, 0], top.shape),
                        (151, 166, 173),
                    )
                records += 1
    return records


def tile(kind):
    # Repeating window and stone joints on 3D buildings. No landscape picture.
    n = 256
    img = Image.new("RGB", (n, n))
    draw = ImageDraw.Draw(img)
    rng = np.random.default_rng({"glass": 173, "masonry": 307, "pearl": 821}[kind])
    if kind == "glass":
        for x in range(0, n, 32):
            for y in range(0, n, 64):
                k = int(rng.integers(231, 242))
                draw.rectangle((x, y, x + 31, y + 63), fill=(k - 2, k, k + 1))
                draw.rectangle(
                    (x, y + 49, x + 31, y + 60), fill=(k - 15, k - 12, k - 10)
                )
                draw.rectangle((x, y + 60, x + 31, y + 62), fill=(244, 245, 245))
                draw.line((x, y, x, y + 63), fill=(180, 187, 188), width=2)
                draw.line((x + 2, y, x + 2, y + 63), fill=(247, 247, 247))
    elif kind == "pearl":
        draw.rectangle((0, 0, n, n), fill=(244, 239, 242))
        for x in range(-n, n * 2, 32):
            for direction in [-1, 1]:
                draw.line(
                    (x, 0, x + direction * 128, 256), fill=(163, 168, 172), width=3
                )
                draw.line(
                    (x + 2, 0, x + 2 + direction * 128, 256), fill=(247, 246, 246)
                )
        for y in range(0, n, 64):
            draw.line((0, y, n, y), fill=(163, 171, 173), width=3)
    else:
        draw.rectangle((0, 0, n, n), fill=(243, 242, 236))
        for x in range(0, n, 32):
            for y in range(0, n, 64):
                k = int(rng.integers(150, 188))
                draw.rectangle(
                    (x + 4, y + 13, x + 26, y + 46), fill=(k - 7, k + 2, k + 9)
                )
                draw.line((x + 15, y + 14, x + 15, y + 46), fill=(204, 206, 203))
                draw.rectangle((x + 3, y + 48, x + 29, y + 51), fill=(203, 204, 198))
                draw.line((x, y + 58, x + 32, y + 58), fill=(222, 222, 214), width=2)
    out = io.BytesIO()
    img.save(out, format="PNG", optimize=True)
    return out.getvalue()


def pack(geometry, output, landmarks):
    doc = {
        "asset": {
            "version": "2.0",
            "generator": "Shanghai Overdrive survey and glTF daylight LOD packer",
            "copyright": "Adapted landmark meshes and survey. See day-waterfront.json for authors and licences.",
        },
        "extensionsUsed": [
            "KHR_mesh_quantization",
            "KHR_materials_unlit",
            "KHR_texture_transform",
        ],
        "extensionsRequired": ["KHR_mesh_quantization"],
        "scenes": [{"name": "Shanghai · North Bund waterfront", "nodes": []}],
        "scene": 0,
        "nodes": [],
        "meshes": [],
        "materials": [],
        "accessors": [],
        "bufferViews": [],
        "textures": [],
        "samplers": [
            {"magFilter": 9729, "minFilter": 9987, "wrapS": 10497, "wrapT": 10497}
        ],
        "images": [],
        "buffers": [],
    }
    raw = bytearray()

    def append(data, target=None, stride=None):
        raw.extend(bytes((-len(raw)) % 4))
        start = len(raw)
        raw.extend(data)
        vd = {"buffer": 0, "byteOffset": start, "byteLength": len(data)}
        if target:
            vd["target"] = target
        if stride:
            vd["byteStride"] = stride
        doc["bufferViews"].append(vd)
        return len(doc["bufferViews"]) - 1

    def field(array, component, typ, target, normalize=False, bounds=False):
        # Vertex attributes have 4-byte-aligned strides, including quantized positions.
        stride = None
        values = array
        if target == 34962 and array.shape[1] * array.dtype.itemsize % 4:
            columns = (
                math.ceil(array.shape[1] * array.dtype.itemsize / 4)
                * 4
                // array.dtype.itemsize
            )
            values = np.pad(array, ((0, 0), (0, columns - array.shape[1])))
            stride = columns * array.dtype.itemsize
        record = {
            "bufferView": append(
                np.ascontiguousarray(values).tobytes(), target, stride
            ),
            "componentType": component,
            "count": len(array),
            "type": typ,
        }
        if normalize:
            record["normalized"] = True
        if bounds:
            record.update(
                min=array.min(axis=0).tolist(), max=array.max(axis=0).tolist()
            )
        doc["accessors"].append(record)
        return len(doc["accessors"]) - 1

    material_index = {}
    for k in ("solid", "glass", "masonry", "pearl"):
        material_index[k] = len(doc["materials"])
        pbr = {
            "baseColorFactor": [1, 1, 1, 1],
            "roughnessFactor": 0.82,
            "metallicFactor": 0,
        }
        if k != "solid":
            image = append(tile(k))
            doc["images"].append(
                {
                    "name": "Daylight " + k + " joints",
                    "bufferView": image,
                    "mimeType": "image/png",
                }
            )
            ti = len(doc["textures"])
            doc["textures"].append({"sampler": 0, "source": len(doc["images"]) - 1})
            pbr["baseColorTexture"] = {
                "index": ti,
                "extensions": {"KHR_texture_transform": {"scale": [128, 128]}},
            }
        doc["materials"].append(
            {
                "name": "Daylight " + k,
                "extensions": {"KHR_materials_unlit": {}},
                "pbrMetallicRoughness": pbr,
                "doubleSided": True,
            }
        )
    stats = {}
    for name, materials in geometry.parts.items():
        pts = [p for polys in materials.values() for p, _, _ in polys]
        lo = np.min([p.min(axis=0) for p in pts], axis=0)
        hi = np.max([p.max(axis=0) for p in pts], axis=0)
        center = (hi + lo) / 2
        scale = np.maximum((hi - lo) / 2, 1.0)
        mesh = {"name": name, "primitives": []}
        n = 0
        for kind, polys in materials.items():
            points = np.concatenate([p for p, _, _ in polys])
            colors = np.concatenate([c for _, c, _ in polys])
            coord = np.rint((points - center) / scale * 32766).astype("<i2")
            color = np.clip(np.rint(colors * 255.0), 0, 255).astype("u1")
            matrix = [coord.astype(np.int32), color.astype(np.int32)]
            if kind != "solid":
                uv = np.concatenate([t for _, _, t in polys]).reshape(-1, 3, 2)
                # A shared positive period keeps UVs identical across joined triangles.
                # The material expands normalized integer UVs back to their 128 repeats.
                uv += 32
                if uv.min() < 0 or uv.max() > 128:
                    low = np.floor(np.min(uv, axis=1, keepdims=True))
                    uv = np.where((low < 0) | (low > 64), uv - low + 8, uv)
                assert uv.min() >= 0 and uv.max() <= 128
                matrix.append(np.rint(uv.reshape(-1, 2) * (65535 / 128)).astype("i4"))
            vertices, links = np.unique(
                np.column_stack(matrix), axis=0, return_inverse=True
            )
            links = links.reshape(-1, 3)
            keep = np.all(np.diff(np.sort(links), axis=1) > 0, axis=1)
            links = links[keep].ravel()
            if not len(links):
                continue
            # Remove degeneracies created by shore simplification and low-foliage crowns.
            atlas_pos = vertices[:, :3].astype(float)
            faces = atlas_pos[links.reshape(-1, 3)]
            good = (
                np.linalg.norm(
                    np.cross(faces[:, 1] - faces[:, 0], faces[:, 2] - faces[:, 0]),
                    axis=1,
                )
                > 0
            )
            links = links.reshape(-1, 3)[good].ravel()
            used, links = np.unique(links, return_inverse=True)
            vertices = vertices[used]
            attrs = {
                "POSITION": field(
                    vertices[:, :3].astype("<i2"), 5122, "VEC3", 34962, True, True
                ),
                "COLOR_0": field(
                    np.column_stack(
                        (vertices[:, 3:6], np.full(len(vertices), 255))
                    ).astype("u1"),
                    5121,
                    "VEC4",
                    34962,
                    True,
                ),
            }
            if kind != "solid":
                attrs["TEXCOORD_0"] = field(
                    vertices[:, 6:8].astype("<u2"), 5123, "VEC2", 34962, True
                )
            short = len(vertices) < 65536
            ix = field(
                links.astype("<u2" if short else "<u4").reshape(-1, 1),
                5123 if short else 5125,
                "SCALAR",
                34963,
            )
            mesh["primitives"].append(
                {
                    "attributes": attrs,
                    "indices": ix,
                    "material": material_index[kind],
                    "mode": 4,
                }
            )
            n += len(links) // 3
        idx = len(doc["meshes"])
        doc["meshes"].append(mesh)
        doc["scenes"][0]["nodes"].append(len(doc["nodes"]))
        doc["nodes"].append(
            {
                "name": name,
                "mesh": idx,
                "translation": center.round(7).tolist(),
                "scale": (scale * 32767 / 32766).round(7).tolist(),
            }
        )
        stats[name] = n
    for mark in landmarks:
        if not mark.get("geometryFromCity"):
            continue
        half_yaw = math.atan2(EAST, -SOUTH) / 2
        doc["scenes"][0]["nodes"].append(len(doc["nodes"]))
        doc["nodes"].append(
            {
                "name": mark["id"],
                "translation": mark["localBaseXYZ"],
                "rotation": [0, math.sin(half_yaw), 0, math.cos(half_yaw)],
                "extras": {"cityLandmark": mark["id"]},
            }
        )
    raw.extend(bytes((-len(raw)) % 4))
    doc["buffers"] = [{"byteLength": len(raw)}]
    packed = json.dumps(doc, separators=(",", ":")).encode()
    packed += b" " * ((-len(packed)) % 4)
    glb = (
        struct.pack("<4sII", b"glTF", 2, 28 + len(packed) + len(raw))
        + struct.pack("<I4s", len(packed), b"JSON")
        + packed
    )
    glb += struct.pack("<I4s", len(raw), b"BIN\0") + raw
    output.write_bytes(glb)
    return stats, sum(len(m["primitives"]) for m in doc["meshes"])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("assets", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument(
        "--survey",
        type=Path,
        help="previously exported day-waterfront.json with cropped, attributed shore survey",
    )
    parser.add_argument(
        "--canopy-tile",
        type=Path,
        help="CHMv2 GeoTIFF covering the project; use with --database to refresh the shore survey",
    )
    parser.add_argument(
        "--database",
        type=Path,
        help="Shanghai GIS index made by build_course_scenery.py",
    )

    args = parser.parse_args()
    assets = args.assets
    output = args.output
    output.mkdir(parents=True, exist_ok=True)
    source = assets / "shanghai"
    catalog = read_json(source / "pudong-landmarks.json")
    districts = read_json(source / "districts.json")
    elevations = read_json(
        Path(__file__).resolve().parents[1] / "src" / "lujiazui-elevations.json"
    )
    for b in districts["buildings"]:
        b.update(elevations.get(b["id"], {}))
    city = read_json(assets / "city.json")
    g = Geometry()
    land, river, bounds = city_shape(city)
    if args.canopy_tile and args.database:
        extra = shore_survey(assets, land, river, args.canopy_tile, args.database)
    else:
        survey = args.survey or assets / "models" / "day-waterfront.json"
        if not survey.is_file():
            parser.error(
                "Supply --survey day-waterfront.json or --canopy-tile TIFF --database SQLite"
            )
        extra = read_json(survey)["shoreSurvey"]
    trees, to_shore = add_ground(g, assets, districts, land, river, bounds, extra)
    surrounding = add_surrounding(g, districts, catalog["landmarks"], land)
    entries = add_landmarks(g, assets, catalog)
    dest = output / "day-waterfront.glb"
    counts, draws = pack(g, dest, entries)
    metre_x = 111195 * math.cos(math.radians(31.226))
    metadata = {
        "name": "北外滩高阳路滨江眺望陆家嘴 · 三维日景",
        "file": dest.name,
        "originDescription": "Representative garage at the river end of Gaoyang Road, near the eastern boundary of the Shanghai Port International Cruise Terminal on the North Bund. The showroom itself is fictional.",
        "viewpointReference": SOURCE_LINK,
        "nearbyQuay": "https://www.openstreetmap.org/way/156750260",
        "nearbyStreet": "https://www.openstreetmap.org/way/39688963",
        "originSurveyXZ": ANCHOR.tolist(),
        "originWGS84LonLat": [
            round(121.496 + ANCHOR[0] / metre_x, 8),
            round(31.226 - ANCHOR[1] / 111195, 8),
        ],
        "coordinates": "Metres, +Y up, garage window looks along -Z. -Z bearing is 185.16 degrees clockwise from geographic north. Scene nodes contain the transforms. Rotation, translation and scale at load are identity.",
        "windowPlaneZMetres": WINDOW_Z,
        "windowOpeningXRange": [-5.6, 4.0],
        "windowOpeningYRange": [0.62, 5.24],
        "windowCheckCameraXYZ": CAMERA.tolist(),
        "waterHeight": WATER_LEVEL,
        "oppositeQuayTopY": 0.12,
        "oppositeBankOnCenterlineMetres": round(to_shore, 1),
        "geometry": "Five baked landmark exteriors, two survey-positioned references to the active city models, skyline buildings from their surveyed footprints, clipped parks and measured shoreline.",
        "buildingFootprints": surrounding,
        "canopyRecords": trees,
        "triangleTotal": sum(counts.values()),
        "primitives": draws,
        "triangleCounts": counts,
        "bytes": dest.stat().st_size,
        "sha256": hashlib.sha256(dest.read_bytes()).hexdigest(),
        "landmarks": entries,
        "shoreSurvey": extra,
        "facadeReferences": [
            {
                "building": "上海银行大厦",
                "source": "https://www.fujitec.com/project/448",
                "architecturalHeightSource": "https://www.skyscrapercenter.com/shanghai/bank-of-shanghai-headquarters-building/836",
                "features": "230 m main volume, 252 m architectural summit, twin slender masts and pale end pylons. Six-storey podium is separate.",
            },
            {
                "building": "富士康大厦",
                "source": "https://krisyaoartech.com/en/projects/corporate/Foxconn-Headquarters-Shanghai",
                "features": "Four glazed volumes with recessed vertical joints and projecting sunshade fins.",
            },
            {
                "building": "中国金融信息中心",
                "source": "https://news.dichan.sina.com.cn/news/dff95c64-ff94-4cac-80ea-13c48e1c1004",
                "features": "Mapped curved tower plan, blue facades and silver horizontal bands over the podium.",
            },
            {
                "building": "时代金融中心",
                "source": "https://www.skyscrapercenter.com/shanghai/one-lujiazui/689",
                "features": "269.1 m apex including separate tapered crown and mast, over an 18 m surveyed podium.",
            },
        ],
        "dataSources": [
            {
                "data": "Mapped buildings, river geometry, positions and parks",
                "credit": "© OpenStreetMap contributors",
                "source": OSM,
                "license": "ODbL 1.0",
                "licenseUrl": ODBL,
                "localFiles": [
                    "../shanghai/districts.json",
                    "../city.json",
                    "../shanghai/pudong-landmarks.json",
                ],
                "shoreSurvey": "Cropped shoreline paths, vegetation and mapped point trees extracted from the Shanghai OSM cache.",
            },
            {
                "data": "Supplementary heights on untagged building footprints",
                "credit": "Wanben Wu, CNBH-10 m 2020",
                "source": "https://doi.org/10.5281/zenodo.7923866",
                "license": "CC BY 4.0",
                "licenseUrl": "https://creativecommons.org/licenses/by/4.0/",
            },
            {
                "data": "Supplementary tree crowns beside the Huangpu waterfront",
                "credit": "WRI and Meta, High Resolution Canopy Height Maps v2",
                "source": "https://datasets.wri.org/datasets/meta-tree-canopy-height",
                "license": "CC BY 4.0",
                "licenseUrl": "https://creativecommons.org/licenses/by/4.0/",
                "sample": "The cropped surveyed tree centres, heights, approximate crown widths, lawns and footpaths used for this mesh are embedded in shoreSurvey.",
            },
        ],
        "materials": "Original daylight colours and repeating window/joint detail. Fixed directional daylight and distance haze are baked into vertex colours so indoor spotlights do not illuminate the far shore.",
        "accuracy": "Survey-derived placements, coastline and recorded building heights retain metre scale. Where photographic, survey or design documentation is incomplete, cladding detail, glazing, street furniture, missing heights, crown geometry and lighting are approximations.",
    }
    # Keep the human-facing credits indented and the GIS arrays compact.
    shore = metadata.pop("shoreSurvey")
    header = json.dumps(metadata, ensure_ascii=False, indent=2)[:-2]
    packed = (
        header
        + ',\n  "shoreSurvey": '
        + json.dumps(shore, ensure_ascii=False, separators=(",", ":"))
        + "\n}\n"
    )
    (output / "day-waterfront.json").write_text(packed, "utf-8")
    print(
        dest,
        dest.stat().st_size,
        "bytes;",
        sum(counts.values()),
        "triangles;",
        draws,
        "batches;",
        surrounding,
        "building polygons;",
        trees,
        "crowns;",
        round(to_shore, 1),
        "m to far bank",
        flush=True,
    )


if __name__ == "__main__":
    main()
