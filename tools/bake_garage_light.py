"""Bake the static interior in Cycles into its own second UV channel.

The neutral diffuse receivers measure incident light, independent of the
metallic paint and scanned materials that the game shades at display time.
The same actual wall, sill, cabinet and lamp meshes participate in every
shadow and diffuse bounce; glass transmits light through the real aperture.
"""

import json
import math
import struct

import bpy
import numpy as np
from mathutils import Vector


def _pack_rectangles(rectangles, size):
    """Pack from longest side first, keeping the full row or column split."""
    remaining = [(0, 0, size, size)]
    placed = {}
    for key, w, h in sorted(
        rectangles, key=lambda r: (max(r[1:]), r[1] * r[2]), reverse=True
    ):
        fits = [
            (min(fw - w, fh - h), max(fw - w, fh - h), x, y)
            for x, y, fw, fh in remaining
            if w <= fw and h <= fh
        ]
        if not fits:
            return None
        _, _, px, py = min(fits)
        placed[key] = (px, py, w, h)
        next_free = []
        for x, y, fw, fh in remaining:
            if px + w <= x or x + fw <= px or py + h <= y or y + fh <= py:
                next_free.append((x, y, fw, fh))
                continue
            if x < px:
                next_free.append((x, y, px - x, fh))
            if px + w < x + fw:
                next_free.append((px + w, y, x + fw - px - w, fh))
            if y < py:
                next_free.append((x, y, fw, py - y))
            if py + h < y + fh:
                next_free.append((x, py + h, fw, y + fh - py - h))
        next_free = list(dict.fromkeys(next_free))
        remaining = [
            r
            for r in next_free
            if not any(
                other != r
                and other[0] <= r[0]
                and other[1] <= r[1]
                and other[0] + other[2] >= r[0] + r[2]
                and other[1] + other[3] >= r[1] + r[3]
                for other in next_free
            )
        ]
    return placed


def architectural_charts(ranges, utility_uv, size):
    """Keep the photographed floor continuous, even across its curved tile cuts.

    Large visible planes get their own metre-projected uncropped faces. The
    original disjoint UV unwrap is reserved for small fittings and bevels.
    """
    chart_points = {}
    # Relative texel densities. Small, prominent banked-tool surfaces warrant
    # more texels per metre than the roof and the distant side walls.
    fronts = {
        "Window panels": 1.32,
        "Window masonry": 0.66,
        "Tool board": 1.76,
        "Upper doors": 1.92,
        "Upper cabinets": 1.30,
        "Cabinet doors": 1.71,
        "Workshop units": 1.30,
        "Rolling tool chest": 1.52,
        "Trolley drawers": 1.85,
        "Workbench plinths": 1.30,
        "Window cove": 0.85,
        "Fluted window pilasters": 0.85,
        "Window sill": 1.18,
        "Plaster plinths": 0.95,
        "Window frame": 1.4,
    }
    for obj, lo, _ in ranges:
        name = obj.name.split(" | ")[0]
        mesh = obj.data
        for face in mesh.polygons:
            n = face.normal
            center = face.center
            key = None
            if (
                name in ("Floor slabs", "Display joint", "Display rim", "Display table")
                and n.z > 0.99
            ):
                key = ("floor",)
                axes = (0, 1)
                density = 1.0
            elif name in fronts and n.y < -0.995:
                group = round(center.y, 2)
                section = (
                    int(center.x > 0)
                    if name in ("Window panels", "Fluted window pilasters")
                    else 0
                )
                key = (name, "front", group, section)
                axes = (0, 2)
                density = fronts[name]
            elif (
                name
                in ("Workbench tops", "Trolley lid", "Window sill", "Workshop units")
                and n.z > 0.995
            ):
                key = (name, "top", round(center.z, 2))
                axes = (0, 1)
                density = 1.55
            elif name == "Ceiling leaves" and n.z < -0.995:
                key = (name, "below", round(center.z, 2))
                axes = (0, 1)
                density = 0.42
            elif name == "Wall infill" and abs(n.x) > 0.995 and center.x * n.x < 0:
                key = (name, "inside", round(center.x, 2))
                axes = (1, 2)
                density = 0.48
            if key is None:
                continue
            values = chart_points.setdefault(key, [[], [], density])
            for loop in face.loop_indices:
                co = mesh.vertices[mesh.loops[loop].vertex_index].co
                values[0].append(lo + loop)
                values[1].append((co[axes[0]], co[axes[1]]))
    charts = {}
    for key, (indices, xy, density) in chart_points.items():
        xy = np.array(xy, dtype="f4")
        lo = xy.min(axis=0)
        length = xy.max(axis=0) - lo
        if np.min(length) < 0.001:
            continue
        charts[key] = (np.array(indices), xy - lo, length, density)
    # Keep chart borders separate through the first several mobile mip levels.
    pad = max(3, round(size / 300))
    utility = max(100, round(size * 0.40))
    scale = 79 * size / 2048
    while scale > 9 * size / 2048:
        rectangles = [("utility", utility, utility)]
        for key, (_, _, length, density) in charts.items():
            w, h = np.ceil(length * scale * density).astype("i")
            rectangles.append((key, max(1, w) + pad * 2, max(1, h) + pad * 2))
        placed = _pack_rectangles(rectangles, size)
        if placed:
            break
        scale *= 0.94
    else:
        raise RuntimeError("Cannot allocate stratified architectural charts")
    out = np.empty_like(utility_uv)
    x, y, w, h = placed["utility"]
    out[:] = (
        np.array((x + pad, y + pad)) + utility_uv * np.array((w - 2 * pad, h - 2 * pad))
    ) / size
    for key, (indices, xy, _, density) in charts.items():
        x, y, _, _ = placed[key]
        out[indices] = (xy * scale * density + np.array((x + pad, y + pad))) / size
    print(
        "ARCHITECTURAL CHARTS",
        len(charts),
        "floor pixels/m",
        round(scale, 2),
        "window pixels/m",
        round(scale * 1.32, 2),
        "utility pixels",
        utility,
        flush=True,
    )
    return out


def planar_mesh(root, size):
    verts, faces, mat_indices, ranges = [], [], [], []
    first_loop = 0
    materials, material_index = [], {}
    objects = [
        o
        for o in root.children
        if o.type == "MESH" and o.data.materials[0].name != "Low-iron window glass"
    ]
    for obj in objects:
        mesh = obj.data
        if not mesh.uv_layers:
            mesh.uv_layers.new(name="Metre UV")
        mat = mesh.materials[0]
        if mat not in material_index:
            material_index[mat] = len(materials)
            materials.append(mat)
        off = len(verts)
        lo = first_loop
        verts.extend(tuple(v.co) for v in mesh.vertices)
        for face in mesh.polygons:
            faces.append(tuple(off + i for i in face.vertices))
            mat_indices.append(material_index[mat])
        first_loop += len(mesh.loops)
        ranges.append((obj, lo, first_loop))
    joined = bpy.data.meshes.new("Baking surfaces")
    joined.from_pydata(verts, [], faces)
    joined.update()
    join = bpy.data.objects.new("Static GI bake", joined)
    bpy.context.scene.collection.objects.link(join)
    for mat in materials:
        copy = mat.copy()
        nodes = copy.node_tree.nodes
        bsdf = nodes.get("Principled BSDF")
        # Use the measured average reflectance for indirect bounce colour.
        # Fine image detail belongs to the original runtime PBR materials.
        for inp in bsdf.inputs:
            for link in list(inp.links):
                copy.node_tree.links.remove(link)
        color = list(mat.diffuse_color)
        if mat.name == "Honed pearl-grey mineral floor":
            color = [0.60, 0.62, 0.60, 1]
        if mat.name == "Warm white mineral plaster":
            color = [0.77, 0.76, 0.72, 1]
        bsdf.inputs["Base Color"].default_value = color
        bsdf.inputs["Metallic"].default_value = 0
        bsdf.inputs["Roughness"].default_value = 0.85
        bsdf.inputs["Specular IOR Level"].default_value = 0
        joined.materials.append(copy)
    for face, material in zip(joined.polygons, mat_indices):
        face.material_index = material
    # A single chart pack guarantees no overlap between the different GLB nodes.
    joined.uv_layers.new(name="Incident light")
    bpy.ops.object.select_all(action="DESELECT")
    join.select_set(True)
    bpy.context.view_layer.objects.active = join
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(
        angle_limit=math.radians(70),
        island_margin=0.0013,
        area_weight=0.15,
        correct_aspect=False,
        scale_to_bounds=False,
    )
    bpy.ops.object.mode_set(mode="OBJECT")
    # Going through Edit mode invalidates the original RNA collection handles.
    # Reacquire the active chart after the unwrap and copy its actual float2
    # values; otherwise a stale handle can alias the original metre-scale UV.
    chart_values = np.empty(2 * len(joined.loops), dtype="f4")
    joined.uv_layers["Incident light"].uv.foreach_get("vector", chart_values)
    if chart_values.min() < 0 or chart_values.max() > 1.00001:
        raise RuntimeError("Lighting charts lie outside their atlas")
    chart_values = architectural_charts(
        ranges, chart_values.reshape(-1, 2), size
    ).ravel()
    joined.uv_layers["Incident light"].uv.foreach_set("vector", chart_values)
    for obj, lo, hi in ranges:
        mesh = obj.data
        if hi - lo != len(mesh.loops):
            raise ValueError(obj.name)
        mesh.uv_layers.new(name="Incident light", do_init=False)
        layer = mesh.uv_layers["Incident light"]
        layer.uv.foreach_set("vector", chart_values[2 * lo : 2 * hi])
        mesh.uv_layers.active_index = 0
        mesh.uv_layers[0].active_render = True
        verify = np.empty(2 * len(mesh.loops), dtype="f4")
        layer.uv.foreach_get("vector", verify)
        if not np.array_equal(verify, chart_values[2 * lo : 2 * hi]):
            raise RuntimeError("Cannot copy lighting UVs for " + obj.name)
    return join, objects


def bake_sources(scene):
    world = bpy.data.worlds.new("North Bund daylight")
    scene.world = world
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs["Color"].default_value = (
        0.66,
        0.82,
        1.0,
        1,
    )
    world.node_tree.nodes["Background"].inputs["Strength"].default_value = 1.24
    lights = []

    def area(name, position, target, sx, sy, energy, color):
        data = bpy.data.lights.new(name, type="AREA")
        data.shape = "RECTANGLE"
        data.size = sx
        data.size_y = sy
        data.energy = energy
        data.color = color
        obj = bpy.data.objects.new(name, data)
        scene.collection.objects.link(obj)
        obj.location = position
        obj.rotation_euler = (
            (Vector(target) - obj.location).to_track_quat("-Z", "Y").to_euler()
        )
        lights.append(obj)

    # A broad patch of sky immediately beyond the actual opening. Mullions,
    # jambs, cabinetry and the sill themselves mask this source.
    area(
        "Cloud sky through glazing",
        (-0.7, 10.22, 3.20),
        (-0.7, 0, 2.6),
        9.2,
        4.3,
        290,
        (0.83, 0.91, 1),
    )
    # Additional soft directional light projects from the same side as the
    # live sun. A broad angular diameter simulates the hazy riverside daylight.
    sun = bpy.data.lights.new("Diffuse daylight sun", type="SUN")
    sun.energy = 2.40
    sun.angle = math.radians(13)
    sun.color = (1, 0.94, 0.81)
    obj = bpy.data.objects.new("Diffuse daylight sun", sun)
    scene.collection.objects.link(obj)
    obj.rotation_euler = Vector((18, -26, -28)).to_track_quat("-Z", "Y").to_euler()
    lights.append(obj)
    # The original emissive opal ceiling faces already radiate in Cycles.
    # The area lights describe their diffuse field at mobile-friendly samples.
    for x in [-2.8, 2.8]:
        for y in [-5.7, 0.15, 6.0]:
            area(
                "Opal broad wash",
                (x, y, 5.095),
                (x, y, 0),
                1.55,
                4.13,
                42,
                (1, 0.965, 0.91) if x > 0 else (0.91, 0.955, 1),
            )
    for x in [4.90, 6.53, 8.16]:
        area(
            "Counter task strip",
            (x, 8.65, 2.53),
            (x, 8.75, 1.10),
            1.38,
            0.08,
            9,
            (1, 0.91, 0.77),
        )
    return lights


def radiance_texture(scene, root, size, samples, debug_directory=None):
    objects = list(root.children)
    for o in objects:
        o.hide_render = True
    join, _ = planar_mesh(root, size)
    lights = bake_sources(scene)
    scene.render.engine = "CYCLES"
    # CPU and Metal generate the same UV atlas. Small target sample counts are
    # for development views; the release build traces multiple diffuse bounces.
    devs = bpy.context.preferences.addons["cycles"].preferences
    try:
        devs.compute_device_type = "METAL"
        devs.get_devices()
        metal = False
        for dev in devs.devices:
            dev.use = dev.type == "METAL"
            metal = metal or dev.use
        scene.cycles.device = "GPU" if metal else "CPU"
    except (AttributeError, TypeError, RuntimeError):
        scene.cycles.device = "CPU"
    scene.cycles.samples = samples
    scene.cycles.diffuse_bounces = 3
    scene.cycles.max_bounces = 5
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.018
    scene.render.bake.margin = max(3, round(size / 400))
    scene.render.bake.margin_type = "EXTEND"
    scene.render.bake.use_clear = True
    image = bpy.data.images.new(
        "Static diffuse transfer", size, size, alpha=True, float_buffer=True
    )
    image.colorspace_settings.name = "Non-Color"
    for mat in join.data.materials:
        nodes = mat.node_tree.nodes
        tex = nodes.new("ShaderNodeTexImage")
        tex.image = image
        nodes.active = tex
    print("LIGHT BAKE BEGIN", scene.cycles.device, size, samples, flush=True)
    bpy.ops.object.bake(
        type="DIFFUSE",
        pass_filter={"DIRECT", "INDIRECT"},
        uv_layer="Incident light",
        margin=scene.render.bake.margin,
        use_clear=True,
    )
    print("LIGHT BAKE FINISHED", flush=True)
    raw = np.empty(size * size * 4, dtype="f4")
    image.pixels.foreach_get(raw)
    rgb = raw.reshape(size, size, 4)[:, :, :3]
    if debug_directory:
        np.save(debug_directory / "irradiance.npy", rgb)
    # Sample the true geometry up to 1.45 m away, useful at cabinet and wheel
    # rack feet, between tools and their back panel, and along window reveals.
    scene.world.light_settings.distance = 1.45
    scene.cycles.samples = max(48, samples)
    print("CONTACT BAKE BEGIN", flush=True)
    bpy.ops.object.bake(
        type="AO",
        uv_layer="Incident light",
        margin=scene.render.bake.margin,
        use_clear=True,
    )
    visibility = np.empty(size * size * 4, dtype="f4")
    image.pixels.foreach_get(visibility)
    occlusion = np.clip(visibility.reshape(size, size, 4)[:, :, 0], 0, 1)
    if debug_directory:
        np.save(debug_directory / "occlusion.npy", occlusion)
    print("CONTACT BAKE FINISHED", flush=True)
    # Keep source attrs in source files, with Blender render state cleaned up.
    bpy.data.objects.remove(join, do_unlink=True)
    for light in lights:
        bpy.data.objects.remove(light, do_unlink=True)
    for o in objects:
        o.hide_render = False
    return rgb, occlusion


def encode_transfer(rgb):
    # Map the reference daylight level smoothly to display transfer. The base
    # floor and cabinet values still come from the scan/finish itself.
    lum = np.einsum("ijk,k->ij", rgb, np.array([0.2126, 0.7152, 0.0722], dtype="f4"))
    valid = lum[np.isfinite(lum) & (lum > 0.01)]
    if not valid.size:
        raise RuntimeError("The lighting atlas is empty")
    print(
        "LIGHT PERCENTILES",
        np.percentile(valid, [1, 10, 25, 50, 70, 90, 97, 99, 100]),
        flush=True,
    )
    scale = 1.48
    linear = np.clip(lum / scale, 0.0, 1.45)
    factor = np.clip(0.39 + 0.61 * linear**0.45, 0.39, 1.0)
    chroma = rgb / np.maximum(lum[:, :, None], 0.025)
    tone = np.clip(
        factor[:, :, None] * (0.80 + 0.20 * np.clip(chroma, 0.69, 1.35)), 0.17, 1.0
    )
    # R offers physically based ambient attenuation to unmodified glTF viewers.
    # Green, blue and alpha carry the RGB transfer used by the runtime shader.
    return tone


def encode_png(filename, pixels):
    import zlib

    def chunk(tag, data):
        return (
            struct.pack(">I", len(data))
            + tag
            + data
            + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)
        )

    pixels = np.asarray(pixels, dtype="u1")[::-1]
    h, w, c = pixels.shape
    raw = b"".join(b"\0" + row.tobytes() for row in pixels)
    filename.write_bytes(
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 6 if c == 4 else 2, 0, 0, 0))
        + chunk(b"IDAT", zlib.compress(raw, 7))
        + chunk(b"IEND", b"")
    )


def vertex_fallback(root, tone):
    # glTF's COLOR_0 is linear. Sampling each UV seam separately avoids light
    # leaking around jambs and cabinet corners in generic glTF viewers.
    h, w, _ = tone.shape
    for obj in root.children:
        mesh = obj.data if obj.type == "MESH" else None
        if mesh is None or len(mesh.uv_layers) < 2:
            continue
        mat = mesh.materials[0]
        node = mat.node_tree.nodes.get("Principled BSDF")
        if node.inputs["Emission Strength"].default_value > 0:
            continue
        uv = np.empty(len(mesh.loops) * 2, dtype="f")
        mesh.uv_layers[1].uv.foreach_get("vector", uv)
        xy = uv.reshape(-1, 2) * [w, h] - 0.5
        x0 = np.clip(np.floor(xy[:, 0]).astype(int), 0, w - 1)
        y0 = np.clip(np.floor(xy[:, 1]).astype(int), 0, h - 1)
        x1 = np.minimum(w - 1, x0 + 1)
        y1 = np.minimum(h - 1, y0 + 1)
        tx = np.clip(xy[:, 0] - x0, 0, 1)[:, None]
        ty = np.clip(xy[:, 1] - y0, 0, 1)[:, None]
        c = (tone[y0, x0] * (1 - tx) + tone[y0, x1] * tx) * (1 - ty) + (
            tone[y1, x0] * (1 - tx) + tone[y1, x1] * tx
        ) * ty
        rgba = np.ones((len(c), 4), dtype="f4")
        rgba[:, :3] = c
        attr = mesh.color_attributes.new(
            name="Incident diffuse", type="BYTE_COLOR", domain="CORNER"
        )
        attr.data.foreach_set("color", rgba.ravel())
        mesh.color_attributes.active_color = attr
        mat["garageIncidentLight"] = True


def compact_static_geometry(j, binary):
    """Strip unused attributes and pack mobile normals, light UVs and colors.

    POSITION stays float and scan UVs stay unbounded, preserving ray tests and
    material scale. These rooms contain only indexed, static triangle meshes.
    """
    attrs, old_views = j["accessors"], j["bufferViews"]
    result = bytearray()
    views = []
    accessors = []
    by_accessor, by_view = {}, {}
    type_sizes = {"VEC4": 4, "VEC3": 3, "VEC2": 2, "SCALAR": 1}
    types = {5120: "i1", 5121: "u1", 5122: "<i2", 5123: "<u2", 5125: "<u4", 5126: "<f4"}

    def add_view(payload, target=None, stride=None):
        key = (payload, target, stride)
        if key in by_view:
            return by_view[key]
        index = len(views)
        while len(result) % 4:
            result.append(0)
        view = {"buffer": 0, "byteOffset": len(result), "byteLength": len(payload)}
        if target:
            view["target"] = target
        if stride:
            view["byteStride"] = stride
        result.extend(payload)
        views.append(view)
        by_view[key] = index
        return index

    def add_accessor(index, kind):
        key = (index, kind)
        if key in by_accessor:
            return by_accessor[key]
        old = attrs[index]
        view = old_views[old["bufferView"]]
        dtype = np.dtype(types[old["componentType"]])
        components = type_sizes[old["type"]]
        stride = view.get("byteStride", dtype.itemsize * components)
        offset = view.get("byteOffset", 0) + old.get("byteOffset", 0)
        array = np.ndarray(
            (old["count"], components),
            dtype,
            buffer=binary,
            offset=offset,
            strides=(stride, dtype.itemsize),
        )
        new = {k: v for k, v in old.items() if k not in ("bufferView", "byteOffset")}
        out_stride = None
        if kind in ("NORMAL", "TANGENT"):
            quant = np.rint(np.clip(array, -1, 1) * 127).astype("i1")
            out = np.zeros((old["count"], 4), dtype="i1")
            out[:, :components] = quant
            payload = out.tobytes()
            if components < 4:
                out_stride = 4
            new.update(componentType=5120, normalized=True)
        elif kind == "LIGHT_UV":
            if array.min() < -0.00001 or array.max() > 1.00001:
                raise ValueError("Lighting UV escaped its texture")
            payload = np.rint(np.clip(array, 0, 1) * 65535).astype("<u2").tobytes()
            new.update(componentType=5123, normalized=True)
        elif kind == "COLOR_0":
            colors = array.astype("f4")
            if old.get("normalized"):
                colors /= np.iinfo(dtype).max
            out = np.full((old["count"], 4), 255, dtype="u1")
            out[:, :components] = np.rint(np.clip(colors, 0, 1) * 255).astype("u1")
            payload = out.tobytes()
            new.update(type="VEC4", componentType=5121, normalized=True)
        else:
            payload = array.tobytes()
        if kind in ("NORMAL", "TANGENT", "LIGHT_UV", "COLOR_0"):
            new.pop("min", None)
            new.pop("max", None)
        if view.get("target") == 34962 and out_stride is None:
            out_stride = len(payload) // old["count"]
        new["bufferView"] = add_view(payload, view.get("target"), out_stride)
        target = len(accessors)
        accessors.append(new)
        by_accessor[key] = target
        return target

    for mesh in j["meshes"]:
        for prim in mesh["primitives"]:
            mat = j["materials"][prim["material"]]
            maps = mat["pbrMetallicRoughness"]
            has_scan = bool(
                maps.get("baseColorTexture")
                or maps.get("metallicRoughnessTexture")
                or mat.get("normalTexture")
            )
            lighting = mat.get("occlusionTexture")
            out = {}
            for semantic, index in prim["attributes"].items():
                if semantic == "TEXCOORD_0" and not has_scan:
                    continue
                if semantic == "TEXCOORD_1":
                    if not lighting:
                        continue
                    out["TEXCOORD_1" if has_scan else "TEXCOORD_0"] = add_accessor(
                        index, "LIGHT_UV"
                    )
                elif semantic == "TANGENT" and not mat.get("normalTexture"):
                    continue
                else:
                    out[semantic] = add_accessor(index, semantic)
            if lighting and not has_scan:
                lighting.pop("texCoord", None)
            prim["attributes"] = out
            prim["indices"] = add_accessor(prim["indices"], "indices")
    for im in j["images"]:
        old = old_views[im["bufferView"]]
        s = old.get("byteOffset", 0)
        im["bufferView"] = add_view(bytes(binary[s : s + old["byteLength"]]))
    while len(result) % 4:
        result.append(0)
    j["buffers"][0]["byteLength"] = len(result)
    j["bufferViews"] = views
    j["accessors"] = accessors
    for key in ("extensionsUsed", "extensionsRequired"):
        j.setdefault(key, []).append("KHR_mesh_quantization")
    return result


def embed_atlas(glb, data):
    # Red is standard glTF ambient occlusion, requiring no extension. The
    # other channels carry irradiance for the direct/indirect diffuse terms.
    blob = glb.read_bytes()
    jsize = struct.unpack_from("<I", blob, 12)[0]
    j = json.loads(blob[20 : 20 + jsize])
    binary = bytearray(blob[28 + jsize :])
    pad = lambda b: b + b"\0" * ((-len(b)) % 4)
    binary = bytearray(pad(bytes(binary)))
    views = j["bufferViews"]
    view = len(views)
    views.append({"buffer": 0, "byteOffset": len(binary), "byteLength": len(data)})
    binary.extend(data)
    binary = pad(bytes(binary))
    j["buffers"][0]["byteLength"] = len(binary)
    images = j.setdefault("images", [])
    images.append(
        {
            "name": "Static room visibility and daylight",
            "bufferView": view,
            "mimeType": "image/webp" if data[:4] == b"RIFF" else "image/png",
        }
    )
    samplers = j.setdefault("samplers", [])
    samplers.append(
        {"magFilter": 9729, "minFilter": 9987, "wrapS": 33071, "wrapT": 33071}
    )
    texts = j.setdefault("textures", [])
    texture = {"sampler": len(samplers) - 1}
    if data[:4] == b"RIFF":
        texture["extensions"] = {"EXT_texture_webp": {"source": len(images) - 1}}
    else:
        texture["source"] = len(images) - 1
    texts.append(texture)
    by_index = {
        p["material"]
        for mesh in j["meshes"]
        for p in mesh["primitives"]
        if "TEXCOORD_1" in p["attributes"] and "COLOR_0" in p["attributes"]
    }
    for index in by_index:
        m = j["materials"][index]
        if not m.get("extras", {}).get("garageIncidentLight"):
            continue
        m["occlusionTexture"] = {
            "index": len(texts) - 1,
            "texCoord": 1,
            "strength": 0.46,
        }
    # Tangents and duplicate first UVs only serve the original scanned normal
    # maps. Free their references on the many untextured fittings.
    for mesh in j["meshes"]:
        for prim in mesh["primitives"]:
            material = j["materials"][prim["material"]]
            attrs = prim["attributes"]
            if not material.get("normalTexture"):
                attrs.pop("TANGENT", None)
    binary = compact_static_geometry(j, binary)
    raw = json.dumps(j, separators=(",", ":"), ensure_ascii=False).encode()
    raw += b" " * ((-len(raw)) % 4)
    glb.write_bytes(
        struct.pack("<4sII", b"glTF", 2, len(raw) + len(binary) + 28)
        + struct.pack("<I4s", len(raw), b"JSON")
        + raw
        + struct.pack("<I4s", len(binary), b"BIN\0")
        + binary
    )
