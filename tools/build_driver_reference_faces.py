"""Fit photographic reference faces to the four driver's photographed bind meshes.

Run with Python 3.12, NumPy 1.26, SciPy, OpenCV, Pillow and MediaPipe 0.10.21.
  python tools/build_driver_reference_faces.py --cache /path/to/portrait-build

The cache can contain the four credited source images named irene.jpg, sehun.jpg,
yifei.jpg and karina.jpg. Original images are not part of the game. The source
manifest records the exact downloaded renditions. Only the feathered front of
each face is used. The exported vector grids are in 0.1 mm bind-space units.
"""

import argparse
import hashlib
import json
import subprocess
from pathlib import Path

import cv2
import mediapipe as mp
import numpy as np
from PIL import Image, ImageOps
from scipy.interpolate import LinearNDInterpolator, RBFInterpolator
from scipy.ndimage import distance_transform_edt

ROOT = Path(__file__).resolve().parents[1]
MODELS = ROOT / "dist/assets/models"
SOURCE = ROOT / "tools/surveys/driver-reference-faces.json"
LANDMARKS = ROOT / "tools/surveys/driver-bind-face-landmarks.npz"
SCANS = {"male": ("male-tee", "male-vest"), "female": ("cropped-trousers", "tied-knit")}
EYE_R = [33, 133, 159, 145]
EYE_L = [263, 362, 386, 374]
# Bind reference captures are 720 px, orthographic with 0.28 m field width
# centred at the nose. These four scan-local nose centres must agree with
# src/driver-sculpt.js; the face projection's XY crop is shared by all heads.
FRAME = 720
METRES_PER_PX = 0.28 / FRAME
CROP = (95, 65, 625, 655)
SIDE = 29
YS, XS = np.mgrid[:FRAME, :FRAME]


def capture_reference(cache, item, detector):
    path = cache / (item["id"] + ".jpg")
    if not path.exists():
        subprocess.run(
            [
                "curl",
                "--fail",
                "--location",
                "--retry",
                "2",
                "--output",
                str(path),
                item["image"],
            ],
            check=True,
        )
    if hashlib.sha256(path.read_bytes()).hexdigest() != item["sha256"]:
        raise ValueError(f"{path.name} differs from the registered source rendition")
    image = np.asarray(ImageOps.exif_transpose(Image.open(path)).convert("RGB"))
    h, w = image.shape[:2]
    scale = min(1.0, 1400 / max(w, h))
    small = (
        cv2.resize(image, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA)
        if scale < 1
        else image
    )
    result = detector.process(np.ascontiguousarray(small))
    if not result.multi_face_landmarks:
        raise ValueError("No full face visible in " + path.name)
    points = np.array(
        [(p.x * w, p.y * h, p.z * w) for p in result.multi_face_landmarks[0].landmark]
    )
    return image, points


def head_axes(points):
    lateral = points[263] - points[33]
    lateral /= np.linalg.norm(lateral)
    down = points[152] - 0.38 * points[10] - 0.62 * points[168]
    down -= np.dot(down, lateral) * lateral
    down /= np.linalg.norm(down)
    return np.stack([lateral, down, np.cross(lateral, down)], axis=1)


def geometry_field(scan, ref):
    scan_axes, ref_axes = head_axes(scan), head_axes(ref)
    local_scan = (scan - scan[168]) @ scan_axes
    local_ref = (ref - ref[168]) @ ref_axes
    height_ratio = (local_scan[152, 1] - local_scan[10, 1]) / (
        local_ref[152, 1] - local_ref[10, 1]
    )
    aligned = (local_ref * height_ratio) @ scan_axes.T + scan[168]
    # Depth from a single image is an estimate. Preserve much more of the measured
    # depth than of the photograph's frontal proportions, and leave the skull seam.
    delta = (aligned - scan) * [METRES_PER_PX, -METRES_PER_PX, -METRES_PER_PX]
    delta = np.clip(delta, -0.018, 0.018) * [0.82, 0.82, 0.38]
    xy = (scan[:, :2] - FRAME / 2) * [METRES_PER_PX, -METRES_PER_PX]
    # The inner eyelids and lips contain pairs that coincide on a closed eye or mouth.
    # A 3 mm merge avoids unstable extrapolation there.
    _, ix = np.unique(np.rint(xy / 0.003).astype(int), axis=0, return_index=True)
    ix.sort()
    fit = RBFInterpolator(xy[ix] / 0.1, delta[ix], smoothing=0.025)
    x, y = np.meshgrid(
        np.linspace(-0.105, 0.105, SIDE), np.linspace(-0.105, 0.115, SIDE)
    )
    field = fit(np.stack([x, y], axis=-1).reshape(-1, 2) / 0.1).reshape(SIDE, SIDE, 3)
    edge = np.clip((1 - (x / 0.107) ** 2 - (y / 0.122) ** 2) * 2.5, 0, 1)
    return (
        np.rint(np.clip(field, -0.018, 0.018) * edge[..., None] * 10000)
        .astype(int)
        .ravel()
        .tolist()
    )


def ellipse(center, rx, ry):
    cx, cy = center
    return ((XS - cx) / rx) ** 2 + ((YS - cy) / ry) ** 2 <= 1


def bake_photo(rgb, source, scan, right_edge_occlusion=None):
    # Register both eyelid loops, both lips, brows, bridge and jaw on the *original*
    # bind surface. The shader continues to look up colour at that surface when
    # the geometry is subsequently sculpted, lit, skinned or put in the cockpit.
    reg = LinearNDInterpolator(scan[:, :2], source[:, :2], fill_value=-1)
    remap = reg(XS, YS).astype("float32")
    valid = remap[:, :, 0] >= 0
    cloth = np.zeros(valid.shape, dtype="float32")
    if right_edge_occlusion:
        # The edge of an occluding garment is marked on the source photograph
        # in fractional facial bounds. Exclude it from the skin light estimate.
        photo_uv = (remap - source[:, :2].min(0)) / np.ptp(source[:, :2], axis=0)
        edges = np.asarray(right_edge_occlusion)
        edge_u = np.interp(photo_uv[:, :, 1], edges[:, 0], edges[:, 1])
        cloth = np.clip((photo_uv[:, :, 0] - edge_u + 0.025) / 0.032, 0, 1)
    tex = cv2.remap(rgb, remap, None, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    # Estimate incident lighting from the cheeks and forehead; exclude lashes,
    # brows, lip colour, nostrils and hair. Use the same estimate through these
    # regions so an eye never dissolves into skin during relighting.
    face_width = np.ptp(scan[[33, 263], 0]) * 1.75
    left_eye, right_eye = scan[EYE_R, :2].mean(0), scan[EYE_L, :2].mean(0)
    lab = cv2.cvtColor(tex, cv2.COLOR_RGB2LAB).astype("float32")
    lum = lab[:, :, 0]
    samples = valid & (lum > 85) & (cloth < 0.05)
    for eye in [left_eye, right_eye]:
        samples &= ~ellipse(
            eye - [0, face_width * 0.034], face_width * 0.19, face_width * 0.118
        )
    samples &= ~ellipse(
        scan[[13, 14], :2].mean(0), face_width * 0.23, face_width * 0.09
    )
    samples &= ~ellipse(scan[2, :2], face_width * 0.118, face_width * 0.052)
    cheek = np.zeros_like(valid)
    for side in ([123, 205], [352, 425]):
        cheek |= ellipse(scan[side, :2].mean(0), face_width * 0.079, face_width * 0.090)
    cheek &= samples & (distance_transform_edt(valid) > 6)
    cheek_l = np.median(lum[cheek])
    samples &= lum > cheek_l * 0.61
    samples = samples.astype("float32")
    blur = max(15.0, face_width * 0.13)
    density = cv2.GaussianBlur(samples, (0, 0), blur)
    illum = cv2.GaussianBlur(lum * samples, (0, 0), blur) / np.maximum(density, 1e-5)
    local_delta = np.clip(cheek_l - illum, -22, 22) * np.clip(density / 0.10, 0, 1)
    # Preserve the sitter's midtones whilst bringing flash and stage exposure into
    # the neutral range used by the studio lights. Diffuse colour contains no hair.
    lab[:, :, 0] = (lum + 0.72 * local_delta) * 0.92 + np.clip(
        187.0 - cheek_l * 0.92, -13.0, 15.0
    )
    # Estimate a broad colour cast from skin only. The excluded lips and lids
    # retain their own colour under the studio's neutral lighting.
    for channel, target in [(1, 138.0), (2, 137.0)]:
        median = np.median(lab[:, :, channel][cheek])
        incident = cv2.GaussianBlur(
            lab[:, :, channel] * samples, (0, 0), blur
        ) / np.maximum(density, 1e-5)
        lab[:, :, channel] += (
            np.clip(median - incident, -26, 26) * np.clip(density / 0.11, 0, 1) * 0.88
        )
        lab[:, :, channel] += np.clip((target - median) * 0.63, -9.0, 9.0)
    corrected = cv2.cvtColor(
        np.rint(lab).clip(0, 255).astype("uint8"), cv2.COLOR_LAB2RGB
    )
    feather = np.clip(distance_transform_edt(valid) / 48, 0, 1)
    ytop = scan[10, 1]
    ybrow = scan[[105, 334], 1].mean()
    forehead = np.clip((YS - ytop) / max(1.0, 0.92 * (ybrow - ytop)), 0, 1)
    feather *= forehead * forehead * (3 - 2 * forehead)
    # At the bottom of the chin the head turns away from the front projection.
    # Start the fade immediately below the lower lip so the face joins the
    # chin, beard line and neck continuously as the head is viewed from below.
    chin = scan[152, 1]
    jaw = np.clip((chin - YS) / max(1.0, 0.89 * (chin - scan[17, 1])), 0, 1)
    feather *= jaw * jaw * (3 - 2 * jaw)
    # A lock of hair can cover one temple. Recover the obscured colour from the
    # same person's other temple so the underlying scan's eyebrow never shows.
    eye_region = np.zeros_like(valid)
    for eye in [left_eye, right_eye]:
        eye_region |= ellipse(
            eye - [0, face_width * 0.034], face_width * 0.127, face_width * 0.087
        )
    left, right = sorted([scan[33, 0], scan[263, 0]])
    near_temples = (XS < left + face_width * 0.07) | (XS > right - face_width * 0.07)
    middle = scan[[10, 9, 168, 4, 2, 13, 14, 152], :2]
    middle = middle[np.argsort(middle[:, 1])]
    centre = np.interp(np.arange(FRAME), middle[:, 1], middle[:, 0])[:, None]
    reflected = np.dstack([2.0 * centre - XS, YS]).astype("float32")
    mirror = cv2.remap(corrected, reflected, None, cv2.INTER_LINEAR)
    mirror_lum = cv2.remap(lum, reflected, None, cv2.INTER_LINEAR)
    mirror_inside = cv2.remap(
        valid.astype("uint8"), reflected, None, cv2.INTER_NEAREST
    ).astype(bool)
    hair = (
        (lum < cheek_l * 0.67)
        & (mirror_lum - lum > 20)
        & (YS < scan[4, 1])
        & near_temples
        & ~eye_region
        & valid
        & mirror_inside
    )
    repair = cv2.GaussianBlur(hair.astype("float32"), (0, 0), 3.0)[..., None]
    repair = np.minimum(1.0, repair * 1.3)
    repair = np.maximum(repair, (cloth * valid * mirror_inside)[..., None])
    corrected = np.rint(corrected * (1 - repair) + mirror * repair).astype("uint8")
    # A softstep taper retains an unbroken seam at the ears, temples and chin.
    feather = feather**2 * (3 - 2 * feather)
    return Image.fromarray(
        np.dstack([corrected, np.rint(255 * feather).astype("uint8")])
    ), np.median(corrected[cheek], axis=0)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, required=True)
    parser.add_argument(
        "--preview",
        type=Path,
        help="Optional folder for contact sheets and calibration readback",
    )
    args = parser.parse_args()
    args.cache.mkdir(parents=True, exist_ok=True)
    if args.preview:
        args.preview.mkdir(parents=True, exist_ok=True)
    with np.load(LANDMARKS) as capture:
        scans = {key: capture[key].astype("float64") for key in capture.files}
    result = {}
    detector = mp.solutions.face_mesh.FaceMesh(
        static_image_mode=True,
        max_num_faces=1,
        refine_landmarks=True,
        min_detection_confidence=0.25,
    )
    try:
        for item in json.loads(SOURCE.read_text())["portraits"]:
            id = item["id"]
            image, ref = capture_reference(args.cache, item, detector)
            result[id] = {}
            for name in SCANS[item["gender"]]:
                scan = scans[name]
                result[id][name] = geometry_field(scan, ref)
                tex, skin = bake_photo(image, ref, scan, item.get("rightEdgeOcclusion"))
                cropped = tex.crop(CROP).resize((396, 441), Image.Resampling.LANCZOS)
                target = MODELS / f"driver-portrait-{id}-{name}.webp"
                cropped.save(target, format="WEBP", quality=86, method=6)
                if args.preview:
                    tex.save(args.preview / f"{id}-{name}.png")
                print(
                    id, name, target.stat().st_size, "cheek", skin.astype(int).tolist()
                )
    finally:
        detector.close()
    (ROOT / "src/driver-reference-fields.json").write_text(
        json.dumps(result, separators=(",", ":")) + "\n"
    )


if __name__ == "__main__":
    main()
