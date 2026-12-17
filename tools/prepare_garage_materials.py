"""Prepare the two CC0, measured surfaces used by build_north_bund_garage.py.

Run with Python + Pillow:
    python prepare_garage_materials.py MATERIAL_DIR [--source-dir ORIGINAL_JPGS]
The optional source directory accepts the original Poly Haven filenames.
By default verified originals are downloaded into a temporary directory.
"""

import argparse
import hashlib
import tempfile
from pathlib import Path
from urllib.request import Request, urlopen

from PIL import Image

# Preserve the exact inputs used for the mobile GLB if the asset libraries change.
SURFACES = (
    (
        "terrazzo_tiles",
        "2k",
        "floor",
        {
            "diff": ("color", "b4bfb01525c22e611d9a0651f372ae91"),
            "nor_gl": ("normal-gl", "6fdd6cc116b9018108b91f3d5ddf1cff"),
            "rough": ("roughness", "f75be6541a4fa5c8197408224946efb3"),
        },
    ),
    (
        "concrete",
        "1k",
        "wall",
        {
            "diff": ("color", "795b1fbb460fb38d29c5859ff2c4b5d4"),
            "nor_gl": ("normal-gl", "17d4bd534e153db3ff469fdfc4484355"),
            "rough": ("roughness", "2e491629157a6d2a2c915d2b2753798c"),
        },
    ),
)


def remove_scanned_joints(image):
    # The showroom has real slab joints. Fill each of the scan's 8x8 source
    # squares from its own interior aggregate, preserving registered channels.
    width, height = image.size
    result = Image.new(image.mode, image.size)
    sx, sy = width // 8, height // 8
    for row in range(8):
        for col in range(8):
            x, y = col * sx, row * sy
            chunk = image.crop((x + 4, y + 4, x + sx - 4, y + sy - 4))
            result.paste(chunk.resize((sx, sy), Image.Resampling.LANCZOS), (x, y))
    return result


def prepare(prefix, channel, image, output):
    if prefix == "floor":
        result = remove_scanned_joints(
            image.convert("L" if channel == "roughness" else "RGB")
        )
        if channel == "roughness":
            result = result.point(lambda x: int(0.91 * x + 28))
        width = 512 if channel == "roughness" else 1024
        result = result.resize((width, width), Image.Resampling.LANCZOS)
        result.save(output, lossless=channel == "normal-gl", quality=94, method=6)
    elif channel == "color":
        image.save(output, quality=85, method=6)
    elif channel == "roughness":
        image.convert("L").resize((512, 512), Image.Resampling.BOX).save(
            output, quality=88, method=6
        )
    else:
        image.resize((512, 512), Image.Resampling.BOX).save(
            output, lossless=True, method=6
        )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    parser.add_argument("--source-dir", type=Path)
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="showroom-scans-") as temp:
        for slug, resolution, prefix, channels in SURFACES:
            for suffix, (channel, md5) in channels.items():
                name = f"{slug}_{suffix}_{resolution}.jpg"
                source = (
                    args.source_dir / name if args.source_dir else Path(temp) / name
                )
                if not args.source_dir:
                    url = f"https://dl.polyhaven.org/file/ph-assets/Textures/jpg/{resolution}/{slug}/{name}"
                    request = Request(
                        url, headers={"User-Agent": "NorthBundShowroom/1.0"}
                    )
                    with urlopen(request, timeout=90) as response:
                        source.write_bytes(response.read())
                if hashlib.md5(source.read_bytes()).hexdigest() != md5:
                    raise ValueError("Unexpected source checksum: " + source.name)
                target = args.output / f"{prefix}-{channel}.webp"
                with Image.open(source) as image:
                    prepare(prefix, channel, image, target)


if __name__ == "__main__":
    main()
