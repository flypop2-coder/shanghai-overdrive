"""Refresh asset records after rebuilding the Pearl and Shanghai Tower GLBs."""

from pathlib import Path
import hashlib
import json

import numpy as np
from build_lujiazui_finishes import read_glb, accessor


ASSETS = Path(__file__).resolve().parents[1] / "dist/assets"
STUDIES = {
    "oriental-pearl": (
        "oriental-pearl-glazing-media-3",
        "Retained the registered entrance. Reconstructed the three concrete shafts and inclined struts, silver-clad spheres, separately glazed observation decks, suspended pods and aerial.",
        "Silver weather skin, rose-coated lower observation belts and separately faceted upper dome. Independently addressable lamps, architectural washes and original show artwork follow the cladding.",
    ),
    "shanghai-tower": (
        "shanghai-tower-crown-media-3",
        "Reconstructed the continuous tapering double envelope and its recessed V-shaped strike from mapped geometry and Gensler's design study.",
        "Double skin with separate daytime and nighttime glazing response, recessed rooms, a 16.4-metre V-strike and a 49.4-metre crown display with original artwork.",
    ),
}


def main():
    buildings = ASSETS / "shanghai/pudong-landmarks.json"
    shared = ASSETS / "city-world/landmarks/catalog.json"
    catalog = json.loads(buildings.read_bytes())
    world = json.loads(shared.read_bytes())
    entries = {record["id"]: record for record in world["entries"]}
    for model in catalog["landmarks"]:
        slug = model["id"]
        if slug in STUDIES:
            raw = (buildings.parent / model["file"]).read_bytes()
            doc, buffer = read_glb(raw)
            extras = doc["asset"]["extras"]
            geom_hash = hashlib.sha256()
            xyz = []
            triangles = 0
            for mesh in doc["meshes"]:
                for prim in mesh["primitives"]:
                    pts = accessor(doc, buffer, prim["attributes"]["POSITION"])
                    indices = accessor(doc, buffer, prim["indices"]).ravel()
                    triangles += len(indices) // 3
                    geom_hash.update(pts[indices].tobytes())
                    xyz.append(pts)
            pos = np.concatenate(xyz)
            edition, changes, finish = STUDIES[slug]
            roles = {
                str(i): m["extras"]["lujiazui"]["role"]
                for i, m in enumerate(doc["materials"])
            }
            model.update(
                sha256=hashlib.sha256(raw).hexdigest(),
                bytes=len(raw),
                boundsMeters=np.round([pos.min(axis=0), pos.max(axis=0)], 3)
                .astype(float)
                .round(3)
                .tolist(),
                materialDraws=sum(len(m["primitives"]) for m in doc["meshes"]),
                triangles=triangles,
                geometryAttributeSHA256=geom_hash.hexdigest(),
                finishEdition=edition,
                geometryType="Registered architectural reconstruction",
                changes=changes,
                finishDescription=finish,
                finishEvidence="Engineering dimensions and published photographs; cladding, exact colour and the in-game night programme are visual estimates.",
                finishMaterialRoles=roles,
            )
            if slug == "oriental-pearl":
                model["finishSourceSHA256"] = "93101fa5fadf83c09e03c1d1182cc3e0e3ef19e87212f490ccfa04697effd010"
            else:
                model.pop("finishSourceSHA256", None)  # Reconstructed mesh uses survey dimensions.
            refs = extras.get("finishReferences", [])
            if not refs:
                titles = [
                    "Gensler facade design study",
                    "Gensler finished project and photographs",
                    "Traxon facade and crown lighting",
                    "Mapped footprint",
                    "Mapped crown",
                ]
                refs = [
                    dict(credit=title, url=url)
                    for title, url in zip(titles, extras["referenceURLs"])
                ]
            model["finishReferences"] = refs
            model["architectureReferences"] = list(
                dict.fromkeys(
                    model["architectureReferences"] + [ref["url"] for ref in refs]
                )
            )
            center = model["projectXZ"]
            lo, hi = model["boundsMeters"]
            bounds = [
                round(center[0] + lo[0], 2),
                round(center[1] + lo[2], 2),
                round(center[0] + hi[0], 2),
                round(center[1] + hi[2], 2),
            ]
            entries[slug].update(
                bounds=bounds,
                center=[
                    round((bounds[0] + bounds[2]) / 2, 2),
                    round((bounds[1] + bounds[3]) / 2, 2),
                ],
            )
        entries[slug]["revision"] = model["sha256"][:12]
    buildings.write_text(json.dumps(catalog, ensure_ascii=False, indent=2) + "\n")
    shared.write_text(
        json.dumps(world, ensure_ascii=False, separators=(",", ":")) + "\n"
    )


if __name__ == "__main__":
    main()
