# /// script
# requires-python = ">=3.12"
# dependencies = ["numpy==2.5.5", "pillow==13.0.0", "mapbox-earcut==2.1.0"]
# ///
"""Build the complete ZXMOTO 820RR standard road motorcycle.

From the project root: uv run tools/build_zx820rr_road.py
Use --output-dir /tmp/zx820rr to build a separate copy for comparison. A Python
3.12+ environment with the three pinned dependencies can run the same script.

The source contains all geometry, the riding display, labels and normal maps.
No downloads or input meshes are needed. On macOS, system Arial is used for
the exact released letterforms. Other platforms fall back to Liberation Sans,
DejaVu Sans or Pillow's embedded font.

Bodywork, measured panel sections, mirrors and brakes are in zx820rr/bodywork.py.
The wheel centres, engine, swingarm and articulation are assembled in chassis.py,
wheel and control details in hardware.py, and textures in surfaces.py.
"""

import argparse
import hashlib
import json
from pathlib import Path
import tempfile
import sys

# This is an offline exporter. Keep generated files inside the requested output directory.
sys.dont_write_bytecode = True
from zx820rr.chassis import build_motorcycle

DEFAULT_OUTPUT = Path(__file__).resolve().parents[1] / "dist" / "assets" / "models"
DIMENSIONS = (2.050, 0.745, 1.160)  # length, mirror span, overall height in metres

MODEL_INFO = {
    "vehicle": "张雪机车 820RR",
    "variant": "ZXMOTO 820RR standard road model · factory red, 818.8cc inline-three",
    "title": "张雪机车 820RR · 标准公路版",
    "author": "沪上狂飙 · 三维制作",
    "creator": "Shanghai Overdrive",
    "source": "https://zxmoto.com.py/820rr/",
    "authorUrl": "",
    "modelOrigin": "original",
    "license": "游戏原创模型",
    "licenseUrl": None,
    "attribution": "Original ZXMOTO 820RR standard-road reference reconstruction for Shanghai Overdrive. New "
    "bodywork, mechanical details, dashboard and materials by Shanghai Overdrive. The motorcycle "
    "and its trademarks belong to their respective owners.",
    "assetType": "original-reference-reconstruction",
    "referenceUrls": [
        "https://zxmoto.com.py/820rr/",
        "https://zxmotosg.com/model-detail-820rr.html?model=820rr",
        "https://www.zxmoto.com.my/models/820rr/",
        "https://car.autohome.com.cn/motorbike/pic/10211281",
    ],
    "wheelCount": 2,
    "paintMaterials": ["ZXMOTO Race Red"],
    "headlightMaterials": ["White headlamp LED", "Position cool LED"],
    "taillightMaterials": ["Red tail lens", "Red tail LED"],
    "changes": [
        "按红色 820RR 标准公路版的侧视与斜前方厂家照片重建油箱肩线、前整流罩、分层前灯、中央冲压进气口、折角翼片与成对带深度的侧通风口。",
        "按零件特写制作前灯反光碗、U 形灯带、后视镜内置转向灯、带双镂空的上联板、无钥匙按钮、ABS 齿圈、前制动卡钳、双座缝线，以及副座两侧贯通的尾部风道。",
        "右侧原厂上扬排气采用多面铝合金套筒、碳纤维端盖与排气阀连杆。车架、链传动、后轴调节块、半热熔胎纹、两组轮轴和车手接触点均可用于游戏。",
        "油箱与漆面保留高精度法线，内嵌原创碳纤维及座垫法线图、车身字样、TFT 显示图。照片用于比对轮廓与部件，没有嵌入参考照片。",
    ],
}

ROAD_REFERENCES = {
    "revision": "2026-12-road-bodywork",
    "referenceMeasurements": {
        "wheelbaseRangeMeters": [1.419, 1.423],
        "nominalSeatHeightMeters": 0.825,
        "frontTire": "120/70 ZR17",
        "rearTire": "190/55 ZR17",
        "frontDiscDiameterMeters": 0.32,
        "rearDiscDiameterMeters": 0.22,
    },
    "referenceAssetReview": [
        {
            "url": "https://www.nexprint.com/en/models/G0758954",
            "finding": "Published 119.28 MB STL/3MF print model. The download flow "
            "requires a signed-in account. The preview includes a paddock "
            "stand.",
        },
        {
            "url": "https://metaworldos.com/en/game-assets/deathchase-3d-vermilion_820rr",
            "finding": "The game asset is marked proprietary and its collection depicts "
            "the number 74 WorldSSP competition motorcycle.",
        },
    ],
}


def build(output_dir: Path) -> None:
    model, contact_points = build_motorcycle()
    metadata = dict(MODEL_INFO)
    output_dir.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=output_dir) as stage:
        staging = Path(stage)
        model.export(staging, metadata, DIMENSIONS, contact_points)
        glb = staging / "zx820rr.glb"
        description = staging / "zx820rr.json"
        metadata.update(ROAD_REFERENCES)
        metadata["sha256"] = hashlib.sha256(glb.read_bytes()).hexdigest()
        description.write_text(json.dumps(metadata, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        glb.replace(output_dir / glb.name)
        description.replace(output_dir / description.name)
    print(f"{output_dir / 'zx820rr.glb'}  sha256 {metadata['sha256']}")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument(
        "--output-dir",
        type=Path,
        default=DEFAULT_OUTPUT,
        help="destination directory for zx820rr.glb and zx820rr.json",
    )
    build(parser.parse_args().output_dir)


if __name__ == "__main__":
    main()
