"""Rebuild the CC BY 4.0 Chiron Super Sport L’Ultime asset and its metadata.

Run from the game checkout:

    python tools/build_chiron_ultime.py --source /models/digious-chiron.glb \
        --gltfpack /path/to/gltfpack --output /tmp/ultime

The default exterior is the Digious Solutions Chiron. Omitting --source
downloads the original, 5.6-million-triangle GLB from the Objaverse mirror.
The cabin donor is the complete previously published syn-based vehicle
(GLB + JSON), retrieved from this checkout's pinned Git revision. For a
source export without Git history, pass that same donor through --cabin
and its matching --cabin-meta. The output directory holds chiron.glb and
chiron.json. Neither source model nor intermediate meshes are shipped.

Reference environment: Python 3.13, NumPy, Pillow, native gltfpack 1.3,
Node.js and the repository's installed three package (earcut). Fonts are used
only to rasterize inscriptions: SnellRoundhand.ttc, Didot.ttc, Arial Bold.ttf,
Arial Italic.ttf and Arial Bold Italic.ttf, from macOS Supplemental fonts or
an explicit --font-dir. Factory reference photographs are linked in the
metadata; the baked artwork is generated here.

Geometry sources:
https://sketchfab.com/3d-models/bugatti-chiron-2017-sports-car-3d-model-e32199afbe6b47ff98a695495e450bf8
https://sketchfab.com/3d-models/bugatti-chiron-sport-1d1da07ee9dd4324a3b3f1572153a3ab
"""

import argparse
import hashlib
from pathlib import Path
import shutil
import subprocess
import tempfile
from urllib.request import urlopen

from chiron_ultime.coachwork import ChironModel, assemble
from chiron_ultime.pack import finish


ROOT = Path(__file__).resolve().parent.parent
EXTERIOR_URL = "https://huggingface.co/datasets/allenai/objaverse/resolve/main/glbs/000-002/e32199afbe6b47ff98a695495e450bf8.glb"
CABIN_REVISION = "79bdab81b60f6db921400d34b59b1948c1ae750e"
EXTERIOR_SHA = "7cb7726fb4c1755672fc9097a2431e4a2ad455a1a67056b40b08776dfa7aa1d8"
CABIN_SHA = "54519a59abc387bf069e492276a6cca00e4f072e611450d4a3eda747fb5e5c55"


def arguments():
    parser = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    parser.add_argument(
        "--source", type=Path, help="original Digious Solutions exterior GLB"
    )
    parser.add_argument(
        "--cabin", type=Path, help="published syn-based Chiron Sport cabin donor GLB"
    )
    parser.add_argument(
        "--cabin-meta",
        type=Path,
        help="donor JSON, defaults to the GLB's .json sibling",
    )
    parser.add_argument(
        "--gltfpack",
        default=shutil.which("gltfpack"),
        help="native gltfpack 1.3 binary",
    )
    parser.add_argument(
        "--font-dir", type=Path, default=Path("/System/Library/Fonts/Supplemental")
    )
    parser.add_argument("--output", type=Path, default=ROOT / "dist/assets/models")
    args = parser.parse_args()
    if not args.gltfpack:
        parser.error("gltfpack 1.3 is required; use --gltfpack or put it on PATH")
    if args.cabin_meta and not args.cabin:
        parser.error("--cabin-meta needs its corresponding --cabin GLB")
    return args


def check_hash(path, expected):
    with path.open("rb") as handle:
        digest = hashlib.file_digest(handle, "sha256").hexdigest()
    if digest != expected:
        raise ValueError(
            f"Unexpected source version for {path.name}: {digest}. Expected {expected}."
        )


def get_inputs(args, work):
    ext = args.source
    if ext is None:
        ext = work / "original-exterior.glb"
        with urlopen(EXTERIOR_URL, timeout=180) as response, ext.open("wb") as out:
            shutil.copyfileobj(response, out)
    check_hash(ext, EXTERIOR_SHA)
    if args.cabin:
        shutil.copyfile(args.cabin, work / "old.glb")
        shutil.copyfile(
            args.cabin_meta or args.cabin.with_suffix(".json"), work / "old.json"
        )
    else:
        for extension in ("glb", "json"):
            name = f"dist/assets/models/chiron.{extension}"
            with (work / f"old.{extension}").open("wb") as out:
                subprocess.run(
                    ["git", "-C", str(ROOT), "show", f"{CABIN_REVISION}:{name}"],
                    stdout=out,
                    check=True,
                )
    check_hash(work / "old.glb", CABIN_SHA)
    return ext.resolve()


def main():
    args = arguments()
    earcut = ROOT / "node_modules/three/src/extras/lib/earcut.js"
    if not earcut.is_file():
        raise FileNotFoundError(
            f"Missing {earcut}. Install this game's npm dependencies first."
        )
    with tempfile.TemporaryDirectory(prefix="chiron-ultime-") as temp:
        work = Path(temp)
        source = get_inputs(args, work)
        # Preserve full resolution on the exterior and transparent light optics.
        # The intermediate mesh supplies stable hub landmarks. Duct backing and
        # internal grilles need fewer triangles and get a separate reduction.
        for name, ratio, error in (
            ("opt", "0.037", "0.003"),
            ("high", "0.21", "0.002"),
            ("light", "0.010", "0.008"),
        ):
            subprocess.run(
                [
                    args.gltfpack,
                    "-i",
                    str(source),
                    "-o",
                    str(work / f"digious-{name}.glb"),
                    "-si",
                    ratio,
                    "-sp",
                    "-se",
                    error,
                    "-noq",
                    "-kn",
                    "-km",
                ],
                check=True,
            )
        car = ChironModel(
            work, args.gltfpack, args.font_dir.resolve(), earcut.resolve().as_uri()
        )
        assemble(car)
        finish(work)
        args.output.mkdir(parents=True, exist_ok=True)
        for ext in ("glb", "json"):
            destination = args.output / f"chiron.{ext}"
            # The output may be served by the game during a local rebuild.
            with tempfile.NamedTemporaryFile(dir=args.output, delete=False) as updating:
                with (work / f"release.{ext}").open("rb") as data:
                    shutil.copyfileobj(data, updating)
            stage = Path(updating.name)
            stage.chmod(
                destination.stat().st_mode & 0o777 if destination.exists() else 0o644
            )
            stage.replace(destination)


if __name__ == "__main__":
    main()
