"""Mix narration and synthesised ambience into constant-bitrate MP3s, plus catalog.json.
Usage: python tools/build_audio.py SPEECH_CACHE [name-prefix ...]

Every file is 48 kHz mono 64 kbit/s with no bit reservoir, so each 24 ms frame is exactly
192 bytes. The app relies on that: it joins minutes of sound by slicing bytes."""
import hashlib, json, subprocess, sys
from pathlib import Path
import numpy as np, soundfile as sf
from scipy.signal import resample_poly, oaconvolve
sys.path.insert(0, str(Path(__file__).parent))
import speech
from speech import ROOT, RATE, parse, timer_parts, speed, key, kind_of

SR, MIN = 48000, 48000 * 60
OUT = ROOT / "audio"
FRAME_BYTES, FRAME_SAMPLES = 192, 1152
VOICE_RMS = 0.075
BED = {"story": 0.20, "day": 0.22, "walk": 0.16}
rng = np.random.default_rng(20)

# ---------- ambience: each is one minute that loops without a seam (all filtering is circular) ----------
def shaped(gain):
    f = np.fft.rfftfreq(MIN, 1 / SR)
    s = np.fft.rfft(rng.standard_normal(MIN)) * gain(np.maximum(f, 1))
    x = np.fft.irfft(s, MIN); return x / x.std()

def band(lo, hi, tilt=0.0):
    return shaped(lambda f: (f / 500) ** tilt / np.sqrt(1 + (lo / f) ** 6) / np.sqrt(1 + (f / hi) ** 6))

def put(x, at, clip):
    idx = (int(at * SR) + np.arange(len(clip))) % MIN
    x[idx] += clip

def hall(x, secs, amount):
    n = int(secs * 2 * SR); ir = rng.standard_normal(n) * np.exp(-np.arange(n) / SR * 6.9 / secs)
    pad = np.zeros(MIN); pad[:n] = ir / np.sqrt((ir ** 2).sum())
    wet = np.fft.irfft(np.fft.rfft(x) * np.fft.rfft(pad) / (1 + (np.fft.rfftfreq(MIN, 1 / SR) / 3500) ** 2), MIN)
    return x * (1 - amount) + wet * amount

def swell(centres, rise, fall):
    t = np.arange(MIN) / SR; e = np.zeros(MIN)
    for c, h in centres:
        d = (t - c + 30) % 60 - 30
        e += h * np.where(d < 0, np.exp(-(d / rise) ** 2), np.exp(-np.abs(d / fall) ** 1.4))
    return e

def sea():
    c = [(3, 1.0), (11.5, .7), (19, .95), (28.5, .6), (36, 1.0), (45, .8), (53, .62)]
    body = band(60, 700, -.8) * (0.25 + swell(c, 2.4, 3.2))
    foam = band(700, 5000, -.6) * swell([(a + 1.3, b) for a, b in c], 1.3, 2.9)
    return body + .42 * foam

def rain():
    x = .8 * band(500, 6500, -.5) + .5 * band(100, 500, -.6)
    drops = np.zeros(MIN)
    for t0 in rng.uniform(0, 60, 900):
        n = int(.012 * SR); f = rng.uniform(900, 3200)
        put(drops, t0, rng.uniform(.3, 1) ** 2 * np.sin(2 * np.pi * f * np.arange(n) / SR) * np.exp(-np.arange(n) / (n / 5)))
    for t0 in (6, 17.5, 26, 39, 47.5, 56):  # the barrel under the gutter
        n = int(.35 * SR); t = np.arange(n) / SR
        put(drops, t0, .9 * np.sin(2 * np.pi * (260 * t + 60 * t * t)) * np.exp(-t * 16) * np.minimum(1, t * 300))
    return x + 1.6 * hall(drops, .5, .4)

def harbour():
    slaps = [(t0, rng.uniform(.4, 1)) for t0 in np.arange(1, 60, 2.45) + rng.uniform(-.5, .5, 25)]
    x = .5 * band(70, 420, -.7) + .75 * band(180, 1300, -.7) * swell(slaps, .35, .8)
    bells = np.zeros(MIN)
    for t0, a in ((14, 1), (16.2, .5), (44, .8)):
        n = 8 * SR; t = np.arange(n) / SR
        put(bells, t0, a * sum(g * np.sin(2 * np.pi * 392 * r * t) * np.exp(-t * d) for r, g, d in ((1, 1, .7), (2.01, .4, 1.2), (2.76, .25, 2))) * np.minimum(1, t * 60))
    return x + .16 * hall(bells, 3, .8)

def hearth():
    x = .85 * band(40, 260, -.9) * (1 + .25 * np.sin(2 * np.pi * np.arange(MIN) / MIN * 7)) + .12 * band(400, 3000, -.5)
    snaps = np.zeros(MIN)
    for c in rng.uniform(0, 60, 26):
        for t0 in c + rng.exponential(.25, rng.integers(2, 9)):
            n = int(rng.uniform(.003, .012) * SR)
            put(snaps, t0, rng.uniform(.2, 1) ** 2 * rng.standard_normal(n) * np.exp(-np.arange(n) / (n / 5)))
    f = np.fft.rfftfreq(MIN, 1 / SR)
    snaps = np.fft.irfft(np.fft.rfft(snaps) / (1 + (f / 3200) ** 2), MIN)
    return x + 3.2 * hall(snaps, .3, .25)

def tones():
    t = np.arange(MIN) / SR; x = np.zeros(MIN)
    chords = [(98, 146.83, 220, 293.66), (87.31, 130.81, 220, 261.63), (110, 164.81, 246.94, 329.63), (73.42, 146.83, 185, 220)]
    for i, ch in enumerate(chords):
        d = (t - (7.5 + 15 * i) + 30) % 60 - 30
        env = np.cos(np.clip(d / 13, -1, 1) * np.pi / 2) ** 2
        for j, f in enumerate(ch):
            f = round(f * 60) / 60  # whole cycles per loop
            for det in (-3, 0, 4):
                x += env * (.8 ** j) * np.sin(2 * np.pi * (f + det / 60) * t + rng.uniform(0, 6))
    return hall(x, 4, .6)

def level(x, rms=.075):
    x = x - x.mean(); x = x * rms / x.std()
    return np.tanh(x / .5) * .5

def bell(secs=20):
    t = np.arange(int(secs * SR)) / SR
    parts = ((1, 1, .22), (2.005, .5, .38), (2.99, .28, .6), (4.17, .14, 1.1), (5.43, .07, 1.8))
    x = sum(g * np.sin(2 * np.pi * 220 * r * t + r) * np.exp(-t * d) * (1 + .12 * np.sin(2 * np.pi * .9 * t * r)) for r, g, d in parts)
    return .13 * x * np.minimum(1, t / .012) * np.minimum(1, (secs - t) / 2)

# ---------- narration ----------
def load(text, kind, cache):
    x, r = sf.read(cache / f"{key(text, speed(kind))}.wav")
    loud = np.nonzero(np.abs(x) > .01)[0]
    x = x[max(0, loud[0] - 960): loud[-1] + 2400]
    assert r == RATE
    x = resample_poly(x, SR // 240, RATE // 240)
    n = 480; x[:n] *= np.linspace(0, 1, n); x[-n:] *= np.linspace(1, 0, n)
    active = x[np.abs(x) > .02]
    return x * VOICE_RMS * 1.25 / np.sqrt((active ** 2).mean())

def narrate(blocks, kind, cache, length=None, lead=4.0, tail=6.0):
    """-> (samples, cues). With a length, pauses stretch or shrink so the file is exactly that long."""
    inner = {"story": .75, "long": .75}.get(kind, .8)
    clips, gaps, at = [], [], []
    for ph, pause in blocks:
        for i, p in enumerate(ph):
            clips.append((p, load(p, kind, cache))); gaps.append(pause if i == len(ph) - 1 else inner)
    speech_s = sum(len(c) for _, c in clips) / SR
    k = 1.0
    if length:
        k = (length - lead - tail - speech_s) / sum(gaps)
        assert .55 < k < 2.6, f"pauses would scale by {k:.2f}"
    total = length or int(np.ceil((lead + tail + speech_s + sum(gaps)) / 60)) * 60
    x = np.zeros(total * SR, np.float32); t, cues = lead, []
    for (p, c), g in zip(clips, gaps):
        i = int(t * SR); x[i:i + len(c)] += c
        cues.append([round(t, 1), p]); t += len(c) / SR + g * k
    return x, cues, k, speech_s

def polish(x):
    n = int(.25 * SR); t = np.arange(n) / SR  # a small, warm room
    ir = np.random.default_rng(3).standard_normal(n) * np.exp(-t * 24); ir /= np.sqrt((ir ** 2).sum())
    return x + .07 * oaconvolve(x, ir.astype(np.float32))[:len(x)]

# ---------- output ----------
LOUDER = 1.38  # +2.8 dB, so a phone speaker is loud enough outdoors

def write(name, x):
    x = (x * LOUDER).astype(np.float32)
    peak = np.abs(x).max()
    if peak > .89:
        hot = np.abs(x) > .6; x[hot] = np.sign(x[hot]) * (.6 + .29 * np.tanh((np.abs(x[hot]) - .6) / .29))
    path = OUT / f"{name}.mp3"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "-",
        "-c:a", "libmp3lame", "-b:a", "64k", "-reservoir", "0", "-write_xing", "0", "-id3v2_version", "0", str(path)],
        input=x.astype(np.float32, copy=False).tobytes(), check=True)
    b = path.read_bytes()[: len(x) // FRAME_SAMPLES * FRAME_BYTES]  # drop encoder padding
    assert all(b[i] == 0xFF and b[i + 1] >> 5 == 7 for i in range(0, len(b), FRAME_BYTES)), "frame size varies"
    path.write_bytes(b)
    return {"bytes": len(b), "seconds": len(x) // SR, "v": hashlib.sha1(b).hexdigest()[:8]}

def bed_for(name, beds, n, gain, fade=6):
    b = np.resize(beds[name], n) * gain
    f = int(fade * SR); b[:f] *= np.linspace(0, 1, f, dtype=np.float32) ** 2
    return b

if __name__ == "__main__":
    cache, only = Path(sys.argv[1]), sys.argv[2:]
    OUT.mkdir(exist_ok=True)
    (ROOT / "audio" / "cues").mkdir(exist_ok=True)
    beds = {n: level(f()) for n, f in dict(sea=sea, rain=rain, harbour=harbour, hearth=hearth, tones=tones).items()}
    beds["silence"] = np.zeros(MIN)
    beds = {n: b.astype(np.float32) for n, b in beds.items()}
    meta_dir = OUT / "meta"; meta_dir.mkdir(exist_ok=True)
    want = lambda n: not only or any(n.startswith(o) for o in only)

    for f in sorted((ROOT / "content").glob("*.txt")):
        voice = kind_of(f); kind = f.stem.split("-")[0]
        if kind == "timer" or not want(f.stem): continue
        meta, blocks = parse(f)
        x, cues, k, sp = narrate(blocks, voice, cache, int(meta["length"]) if "length" in meta else None)
        gain = BED[kind]
        bed = bed_for(meta["sound"], beds, len(x), gain)
        x = polish(x) + bed
        if kind != "story":  # stories run on into ambience, so they end at full level
            q = bell(); x[-len(q) - SR:-SR] += q * .5; m = 5 * SR; x[-m:] *= np.linspace(1, 0, m)
        info = write(f.stem, x)
        (OUT / "cues" / f"{f.stem}.json").write_text(json.dumps(cues, separators=(",", ":"), ensure_ascii=False))
        info |= {"id": f.stem, "kind": kind, **{a: b for a, b in meta.items() if a != "length"}}
        (meta_dir / f"{f.stem}.json").write_text(json.dumps(info, ensure_ascii=False))
        print(f"{f.stem}: {info['seconds']/60:.0f} min, speech {sp/60:.1f} min, pauses x{k:.2f}, {info['bytes']/1e6:.1f} MB", flush=True)

    # One file per sound: minutes the app joins into a sit of any length, or plays on after a story.
    if want("sound"):
        parts = {n: narrate(b, "timer", cache, s, lead=9 if n == "settle" else 3, tail=1)[0] for n, s, b in timer_parts(ROOT / "content/timer.txt")}
        q = bell(24); layout = None
        for name, m in beds.items():
            segs, lay = [], {}
            def add(n, minutes, over=None, gain=.55, fade_in=0, secs=None):
                L = int((secs or minutes * 60) * SR)
                s = np.resize(m, L) * gain
                if fade_in: s[:fade_in * SR] *= np.linspace(0, 1, fade_in * SR) ** 2
                if over is not None: s[:len(over)] += over[:L]
                lay[n] = [sum(len(z) for z in segs) // FRAME_SAMPLES * FRAME_BYTES, L // FRAME_SAMPLES * FRAME_BYTES]
                segs.append(s)
            add("start", 1, q, fade_in=8); add("plain", 1); add("bell", 1, q * .6)
            # voice sits over a slightly lower bed
            add("settle", 2, np.pad(q, (0, 120 * SR - len(q))) + polish(parts["settle"]), fade_in=8)
            for n in ("remind1", "remind2", "remind3", "close"): add(n, 1, polish(parts[n]))
            ring = bell(24) + np.pad(bell(17), (7 * SR, 0))
            add("end", 0, ring, secs=24); segs[-1] *= np.linspace(1, 0, len(segs[-1])) ** .8
            # story tail: starts at story level, eases to nothing
            add("tail", 1, gain=BED["story"]); add("fade", 1, gain=BED["story"]); segs[-1] *= np.linspace(1, 0, len(segs[-1]))
            info = write(f"sound-{name}", np.concatenate(segs)) | {"id": f"sound-{name}", "kind": "sound"}
            assert layout in (None, lay); layout = lay
            (meta_dir / f"sound-{name}.json").write_text(json.dumps(info))
            print("sound", name, f"{info['bytes']/1e6:.1f} MB", flush=True)
        (meta_dir / "_layout.json").write_text(json.dumps(layout))

    items = {}
    for p in sorted(meta_dir.glob("*.json")):
        if p.name[0] != "_": d = json.loads(p.read_text()); items[d["id"]] = d
    (ROOT / "catalog.json").write_text(json.dumps({"parts": json.loads((meta_dir / "_layout.json").read_text()) if (meta_dir / "_layout.json").exists() else {}, "items": items}, ensure_ascii=False, indent=1))
