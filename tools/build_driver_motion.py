"""Retargetable driver motion sampled from Carnegie Mellon subjects/35 at 120 Hz.

Pass a directory containing 35_01.{bvh,c3d} (walk) and 35_17.{bvh,c3d} (run).
Original shoe markers: https://mocap.cs.cmu.edu/subjects/35/
BVH conversion: https://github.com/una-dinosauria/cmu-mocap/tree/09a07f54f3bbb58797325f009282d0b2048a2871/data/035
Requires numpy and c3d. Reuses the BVH reader distributed with the street gait survey.
"""
import argparse
import base64
import hashlib
import importlib.util
import json
import tempfile
import warnings
import zipfile
from pathlib import Path

import c3d
import numpy as np
from driver_hands import hand_targets


ROOT = Path(__file__).resolve().parents[1]
PEOPLE = ROOT / "dist/assets/routes/bund-lujiazui/people"
FRAMES = 48


def row_unit(rows):
    return rows / np.linalg.norm(rows, axis=1)[:, None]


def foot_markers(path):
    # These two optical-only takes declare a nominal analog sampling rate but
    # actually contain zero analog channels. Read and verify their point records.
    with warnings.catch_warnings(), path.open("rb") as source:
        warnings.simplefilter("ignore", UserWarning)
        check = c3d.Reader._check_metadata
        try:
            c3d.Reader._check_metadata = lambda reader: None
            reader = c3d.Reader(source)
        finally:
            c3d.Reader._check_metadata = check
        assert reader.point_rate == 120 and reader.analog_used == 0
        assert reader.get("POINT:UNITS").string_value.strip() == "mm"
        names = [s.split(":")[-1].strip() for s in reader.point_labels]
        frames = np.array([p for _, p, _ in reader.read_frames()])
    markers = {}
    for name in ("LHEE", "LTOE", "RHEE", "RTOE"):
        points = frames[:, names.index(name)]
        valid = np.where(points[:, 3] >= 0)[0]
        markers[name] = np.stack([
            np.interp(np.arange(len(points)), valid, points[valid, axis]) / 1000
            for axis in range(3)
        ], axis=1)
    return markers


def make_clip(read_bvh, directory, take, first, last):
    paths = [directory / (take + suffix) for suffix in (".bvh", ".c3d")]
    dt, bones = read_bvh(paths[0])
    markers = foot_markers(paths[1])
    hips = (bones["LeftUpLeg"] + bones["RightUpLeg"]) / 2
    assert len(hips) == len(markers["LHEE"]) and abs(dt - 1 / 120) < 1e-6
    period = last - first
    phase = (np.arange(len(hips)) - first) / period
    travel = hips[last] - hips[first]
    origin = hips[first] + phase[:, None] * travel
    origin[:, 1] = 0
    raw = hips - origin
    origin[:, 0] += raw[first:last, 0].mean()
    origin[:, 2] += raw[first:last, 2].mean()
    hips_track = hips - origin
    roll = lambda axis: np.arctan2(axis[:, 1], np.hypot(axis[:, 0], axis[:, 2]))
    yaw = lambda axis: np.arctan2(-axis[:, 2], axis[:, 0])
    pelvis_axis = bones["LeftUpLeg"] - bones["RightUpLeg"]
    shoulders = (bones["LeftArm"] + bones["RightArm"]) / 2
    shoulder_axis = bones["LeftArm"] - bones["RightArm"]
    upright = shoulders - hips
    pitch = np.arctan2(upright[:, 2], upright[:, 1])
    # Data are in actor coordinates, +X left, +Z forward. Subtract the overall
    # heading of this straight take so independent routes can supply their yaw.
    def centered(signal):
        return signal - signal[first:last].mean()
    parts = [hips_track[:, 0], hips_track[:, 2], centered(yaw(pelvis_axis)), roll(pelvis_axis),
             centered(yaw(shoulder_axis)), roll(shoulder_axis), pitch]
    leg_lengths = []
    for side in ("Left", "Right"):
        ankle = bones[side + "Foot"]
        thigh = bones[side + "Leg"] - bones[side + "UpLeg"]
        shin = ankle - bones[side + "Leg"]
        leg_lengths.append(np.median(np.linalg.norm(thigh, axis=1) + np.linalg.norm(shin, axis=1)))
        heel, toe = [markers[side[0] + s] for s in ("HEE", "TOE")]
        sole = np.minimum(heel[:, 2] - np.quantile(heel[:, 2], .12),
                          toe[:, 2] - np.quantile(toe[:, 2], .12))
        sole = np.maximum(0, sole - .005)
        pitch = np.arctan2(toe[:, 2] - heel[:, 2], np.linalg.norm(toe[:, :2] - heel[:, :2], axis=1))
        quiet = np.linalg.norm(np.gradient((toe + heel)[:, :2], axis=0), axis=1)
        pitch -= np.median(pitch[quiet <= np.quantile(quiet, .1)])
        bicep = row_unit(bones[side + "ForeArm"] - bones[side + "Arm"])
        forearm = row_unit(bones[side + "Hand"] - bones[side + "ForeArm"])
        parts.extend([ankle[:, 0] - origin[:, 0], ankle[:, 2] - origin[:, 2], sole,
                      np.clip(-pitch, -1.1, 1.5), np.sum(row_unit(thigh) * row_unit(shin),axis=1),
                      *bicep.T, *forearm.T])
    times = first + np.arange(FRAMES) * period / FRAMES
    raw = np.stack(parts, axis=1)
    def sample(time):
        return np.stack([np.interp(time, np.arange(len(raw)), arr) for arr in raw.T],axis=1)
    values = sample(times)
    # Match positions across consecutive measured strides. Only feather the
    # two ends of the loop so the middle of the runner's flight phase is exact.
    for direction, fraction in [(1, (times-first)/period), (-1, (last-times)/period)]:
        weight = np.clip(1 - fraction / .12, 0, 1)
        weight = .5 * weight**2 * (3 - 2*weight)
        values += weight[:, None] * (sample(times + direction * period) - sample(times))
    return {"take":take, "frames": [first, last], "duration": round(period * dt, 5),
            "stride": round(np.linalg.norm(travel[[0, 2]]), 5),
            "leg": round(float(np.mean(leg_lengths)), 5),
            "sha256": [hashlib.sha256(p.read_bytes()).hexdigest() for p in paths],
            "samples": np.round(values, 4).tolist()}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    args = parser.parse_args()
    with tempfile.TemporaryDirectory() as path, zipfile.ZipFile(PEOPLE / "gait-source.zip") as archive:
        module = Path(path) / "read_cmu_bvh.py"
        module.write_bytes(archive.read(module.name))
        spec = importlib.util.spec_from_file_location("read_cmu_bvh", module)
        reader = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(reader)
        clips = [make_clip(reader.read, args.source, *trial)
                 for trial in [("35_01", 147, 282), ("35_17", 34, 123)]]
    entry = next(m for m in json.loads((PEOPLE / "models.json").read_text()) if m["file"] == "male-tee.glb")
    start, count, width = entry["lod"]["0/0"][-1]
    assert width == 2
    indices = (PEOPLE / "lod-indices.bin").read_bytes()[start:start+count*width]
    data = {"credit":"CMU Graphics Lab Motion Capture Database, NSF EIA-0196217; Bruce Hahne BVH conversion",
            "source":"https://mocap.cs.cmu.edu/search.php?subjectnumber=35",
            "model":entry["file"] + "?v=" + entry["version"],
            "hands":hand_targets(PEOPLE / entry["file"]),
            "seatIndices":base64.b64encode(indices).decode(), "walk":clips[0], "run":clips[1]}
    (ROOT / "dist/assets/models/driver-motion.json").write_text(json.dumps(data,separators=(",",":"))+"\n")
