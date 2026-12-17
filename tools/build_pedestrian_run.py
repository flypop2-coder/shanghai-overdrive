"""Retarget the authenticated CMU 35_17 run to the street-pedestrian IK format.

Usage: uv run --with numpy python tools/build_pedestrian_run.py /path/to/35_17.bvh
Shoe-marker data come from the same take in build_driver_motion.py.
"""
import hashlib
import json
import sys
import zipfile
from pathlib import Path

import numpy as np

assets = Path(__file__).resolve().parents[1] / 'dist/assets'
people = assets / 'routes/bund-lujiazui/people'
with zipfile.ZipFile(people / 'gait-source.zip') as archive:
    reader = {'__name__': 'read_cmu_bvh'}
    exec(compile(archive.read('read_cmu_bvh.py'), 'read_cmu_bvh.py', 'exec'), reader)

source = Path(sys.argv[1])
run = json.loads((assets / 'models/driver-motion.json').read_text())['run']
assert hashlib.sha256(source.read_bytes()).hexdigest() == run['sha256'][0]
dt, bones = reader['read'](source)
first, last = run['frames']
period = last - first
assert abs(dt * period - run['duration']) < 0.0001
cycle = np.arange(60) * period / 60
hips = (bones['LeftUpLeg'] + bones['RightUpLeg']) / 2
height = np.median(bones['HeadEnd'][first:last, 1])
hips_track = hips - np.outer((np.arange(len(hips)) - first) / period, (hips[last] - hips[first]) * [1,0,1])
hips_track -= hips_track[first:last].mean(axis=0)
shoes = np.array(run['samples'])

def unit(rows):
    return rows / np.maximum(1e-9, np.linalg.norm(rows, axis=1, keepdims=True))

def sampled(values):
    """Blend the neighbouring stride for a periodic pose and velocity."""
    indices = np.arange(len(values))
    def at(times):
        if values.ndim == 1:
            return np.interp(times, indices, values)
        return np.stack([np.interp(times, indices, v) for v in values.T], axis=1)
    result = at(first + cycle)
    for shift, distance in [(period, cycle / period), (-period, 1 - cycle / period)]:
        t = np.clip(1 - distance / .12, 0, 1)
        blend = .5 * t**2 * (3 - 2*t)
        result += (at(first + cycle + shift) - at(first + cycle)) * (blend[:,None] if values.ndim == 2 else blend)
    return result

def list_at(rows, i):
    return np.round(rows[i], 5).tolist()

pelvis = bones['LeftUpLeg'] - bones['RightUpLeg']
shoulders = bones['LeftArm'] - bones['RightArm']
chest = (bones['LeftArm'] + bones['RightArm']) / 2 - hips
spine = bones['Spine'] - hips
head = bones['HeadEnd'] - bones['Head']
yaw = lambda v: np.arctan2(-v[:,2], v[:,0])
roll = lambda v: np.arctan2(v[:,1], np.hypot(v[:,0], v[:,2]))
pitch = lambda v: np.arctan2(v[:,2], v[:,1])
body = {k: sampled(v - v[first:last].mean()) for k, v in {
    'pelvisYaw': yaw(pelvis), 'pelvisRoll': roll(pelvis), 'pelvisPitch': pitch(spine),
    'chestYaw': yaw(shoulders), 'chestRoll': roll(shoulders), 'chestPitch': pitch(chest),
    'headYaw': yaw(shoulders), 'headRoll': np.arctan2(head[:,0], head[:,1]),
}.items()}
hip_samples = sampled(hips_track) / height
frames = [dict(hips=list_at(hip_samples, i), body={k:round(float(v[i]),5) for k,v in body.items()}) for i in range(60)]
geometry, contact = {}, {}
for side, column in [('Left',7), ('Right',18)]:
    key = side.lower()
    # Optical heel/toe clearance at 48 phases. Hysteresis spans the
    # short toe-rock before release while retaining both flight intervals.
    clearance = shoes[:,column+2]
    grounded = clearance < .012
    strikes = np.flatnonzero(grounded & ~np.roll(grounded,1))
    assert len(strikes) == 1
    begin = strikes[0] / len(shoes)
    duration = grounded.sum() / len(shoes)
    end = begin + duration
    contact[key] = [[begin,end]] if end<=1 else [[0,end-1],[begin,1]]
    channels = {}
    for name, a, b in [('thigh','UpLeg','Leg'),('shin','Leg','Foot'),('upperArm','Arm','ForeArm'),('forearm','ForeArm','Hand')]:
        vector = bones[side+b] - bones[side+a]
        channels[name] = unit(sampled(unit(vector)))
        if name in ('thigh','shin'):
            geometry.setdefault(key,{})[name] = round(float(np.median(np.linalg.norm(vector,axis=1))/height),5)
    local_pose = np.arange(len(shoes))
    phases = cycle / period * len(shoes)
    for i, frame in enumerate(frames):
        frame[key] = {k:list_at(v,i) for k,v in channels.items()}
        lift = np.interp(phases[i],local_pose,clearance,period=len(shoes))
        support = (i/60-begin)%1 < duration
        # The driver rig rotates shoes about the opposite local pitch axis.
        frame[key].update(shoePitch=round(-np.interp(phases[i],local_pose,shoes[:,column+3],period=len(shoes)),5),
                          soleLift=0 if support else round(lift/height,5), wristPitch=0, wristRoll=0)
assert sum(sum(b-a for a,b in c) for c in contact.values()) < .9
clip = dict(id='run', source='CMU 35_17', duration=run['duration'], stride=run['stride'], height=round(float(height),5),
            sampleCount=len(frames), footGeometry=geometry, contact=contact, frames=frames)
path = people / 'gaits.json'
doc = json.loads(path.read_text())
doc['clips'] = [c for c in doc['clips'] if c['id'] != 'run'] + [clip]
path.write_text(json.dumps(doc,separators=(',',':'),allow_nan=False)+'\n')
