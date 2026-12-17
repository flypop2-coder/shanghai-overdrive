"""Build the armoured boot bank from the game's CC0 soles and two dry Foley recordings.

Usage: python3 tools/master_armor_steps.py metal-recording servo-recording
Source authors and URLs are stored with the generated audio.
"""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess

import numpy as np


AUDIO = Path(__file__).resolve().parents[1] / "dist/assets/audio"
RATE = 32000
LICENSE = "https://creativecommons.org/publicdomain/zero/1.0/"
PLATES = {"title": "Footstep Armor - Knight", "author": "Vrymaa",
          "url": "https://freesound.org/people/Vrymaa/sounds/770065/"}
MOTOR = {"title": "Small servo (arduino)", "author": "gpag1",
         "url": "https://freesound.org/people/gpag1/sounds/520514/"}
# The centre of each close, dry metal articulation in the two recordings (s).
PLATE_STRIKES = [.520, 1.280, 2.040, 2.768, 3.740, 5.228, 5.916, 6.676, 7.428,
                 8.168, 8.988, 9.740, 10.476, 11.256, 12.020, 12.780, 13.508, 14.328]
SERVO_STROKES = [2.80, 6.412, 7.504, 15.552, 30.640, 35.884, 36.284, 37.140, 38.980,
                 40.192, 40.776, 41.424, 43.548, 44.772, 47.688, 48.072, 50.244, 51.052]


def read_audio(path):
    pcm = subprocess.check_output(["ffmpeg", "-loglevel", "error", "-i", str(path),
                                   "-ac", "1", "-ar", str(RATE), "-f", "f32le", "-"])
    return np.frombuffer(pcm, dtype="<f4").astype(float)


def band(signal, low, high):
    # Pad the transient, so filtering does not wrap its decay onto the attack.
    count = len(signal)
    padded = np.pad(signal, 2048)
    f = np.fft.rfftfreq(len(padded), 1/RATE)
    curve = 1 / np.sqrt((1+(low/np.maximum(f, 1))**6) * (1+(f/high)**8))
    return np.fft.irfft(np.fft.rfft(padded)*curve, n=len(padded))[2048:2048+count]


def stretch(signal, rate):
    return np.interp(np.arange(0, len(signal)-1, rate), np.arange(len(signal)), signal)


def fade(signal, attack, release):
    a = min(round(attack*RATE), len(signal))
    r = min(round(release*RATE), len(signal))
    signal[:a] *= np.sin(np.linspace(0, np.pi/2, a))**2
    signal[-r:] *= np.cos(np.linspace(0, np.pi/2, r))**2
    return signal


def at(recording, start, seconds):
    first = round(start*RATE)
    return recording[first:first+round(seconds*RATE)]


def level(signal, rms):
    return signal * rms / max(np.sqrt(np.mean(signal**2)), .0001)


def mix(output, part, seconds):
    start = round(seconds*RATE)
    count = min(len(part), len(output)-start)
    output[start:start+count] += part[:count]


def boot(sole, metal, motor, surface, gait, index):
    rng = np.random.default_rng(58129+index)
    run = gait == "run"
    soft = surface == "grass"
    contact = np.zeros(round(RATE*(.305 if run else .36)))
    shoe = stretch(sole, rng.uniform(.91, .96) if run else rng.uniform(.84, .91))
    mix(contact, level(band(shoe, 37, 3100 if soft else 3950), .070 if run else .050), 0)
    # The broad, damped sole loads first. A running boot rolls forward sooner.
    settle = rng.uniform(.028, .042) if run else rng.uniform(.064, .086)
    frames = np.arange(round(.105*RATE))/RATE
    for t, amplitude in [(rng.uniform(.005, .008), .15 if run else .115), (settle, .074)]:
        impact = np.zeros(len(frames))
        for hz, component, decay in [(77, .67, 34), (122, .43, 42), (207, .22, 63)]:
            phase = 2*np.pi*hz*rng.uniform(.94, 1.07)*frames
            impact += component*np.sin(phase)*np.exp(-decay*frames)
        impact *= (1-np.exp(-frames/.0027)) * amplitude * (.68 if soft else 1.)
        mix(contact, fade(impact, .002, .022), t)
    # Individual metal takes for shin plates settling and the toe hinge engaging.
    for off, strength, fraction in [(.003, .081 if run else .059, 0), (settle, .036 if run else .025, 7)]:
        peak = PLATE_STRIKES[(index*5+fraction) % len(PLATE_STRIKES)]
        take = at(metal, peak-.013, .095 if run else .125)
        take = stretch(take, rng.uniform(.80, .98))
        take = band(take, 210, 3600 if soft else 4400)
        mix(contact, fade(level(take, strength), .0025, .030), off)
    # The heel loads the overlapping steel plates. Short, inharmonic modes
    # give this strike a steel body even through a small phone loudspeaker.
    t = np.arange(round(.125*RATE))/RATE
    plate = np.zeros_like(t)
    tuning = rng.uniform(.93, 1.06)
    for hz, amplitude, decay in [(390, 1., .024), (726, .68, .033), (1370, .41, .020), (2186, .19, .015)]:
        plate += amplitude*np.sin(2*np.pi*hz*tuning*t)*np.exp(-t/decay)
    mix(contact, fade(plate, .0025, .023)*(.16 if run else .105), .006)
    # The ankle actuator unloads on weight transfer; there is no continuous
    # metallic tone between footfalls, even at a standstill.
    centre = SERVO_STROKES[(index*7+3) % len(SERVO_STROKES)]
    motor_take = at(motor, centre-.034, .064 if run else .083)
    motor_take = band(stretch(motor_take, rng.uniform(.56, .70)), 150, 1080)
    mix(contact, fade(level(motor_take, .013 if run else .011), .019, .029), settle+.012)
    mixdown = band(contact, 33, 4200)
    # A smooth mastering knee retains the shape of the contact impulse.
    mixdown = .68*np.tanh(mixdown/.68)
    return fade(mixdown, .003, .027)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("metal", type=Path)
    parser.add_argument("servo", type=Path)
    args = parser.parse_args()
    ground = json.loads((AUDIO/"footsteps.json").read_text())
    soles = read_audio(AUDIO/ground["file"])
    metal, servo = read_audio(args.metal), read_audio(args.servo)
    offset = 0
    chunks, clips = [], []
    for i, original in enumerate(ground["clips"]):
        surface, gait, side = (original[k] for k in ("surface", "gait", "side"))
        first = original["startFrame"]
        sole = soles[first:first+original["frames"]]
        step = boot(sole, metal, servo, surface, gait, i)
        clips.append({"surface": surface, "gait": gait, "side": side,
                      "startFrame": offset, "frames": len(step)})
        guard = np.zeros(round(RATE*.012))
        chunks += [step, guard]
        offset += len(step)+len(guard)
    path = AUDIO/"armor-steps.flac"
    pcm = (np.concatenate(chunks)*32767).round().astype("<i2").tobytes()
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "s16le", "-ac", "1",
                    "-ar", str(RATE), "-i", "-", "-compression_level", "8", str(path)],
                   input=pcm, check=True)
    sources = [dict(s, license="CC0-1.0", licenseUrl=LICENSE) for s in [PLATES, MOTOR]]
    manifest = {"file": path.name, "sampleRate": RATE, "clips": clips,
                "revision": hashlib.sha256(path.read_bytes()).hexdigest()[:12],
                "sources": sources+ground["sources"]}
    (AUDIO/"armor-steps.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2)+"\n")


if __name__ == "__main__":
    main()
