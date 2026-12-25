"""Speak every script in content/ with the free Kokoro voice, one cached WAV per phrase.
Usage: python tools/speech.py CACHE_DIR KOKORO_ONNX VOICES_BIN"""
import hashlib, re, sys
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
# The narrator is a blend of two British voices, then lowered by playing it 7% slower.
VOICE, BLEND, SHIFT = "lantern-deep", {"bm_lewis": 0.6, "bm_george": 0.4}, 0.93
RATE = round(24000 * SHIFT)

def parse(path):
    """-> (meta, blocks); a block is (phrases, pause_seconds)."""
    head, body = path.read_text().split("\n\n", 1)
    meta = dict(l.split(": ", 1) for l in head.splitlines())
    story = path.name.startswith("story")
    return meta, [block(p, 2.4 if story else None) for p in body.splitlines() if p.strip()]

def block(line, pause=None):
    text, _, p = line.partition("|")
    return phrases(text.strip()), float(p) if p else (pause or 2.0)

def timer_parts(path):
    for part in path.read_text().strip().split("\n\n"):
        head, *lines = part.splitlines()
        name, secs = head.split(": ")
        yield name, int(secs), [block(l) for l in lines]

def phrases(text):
    """Sentences, with very short neighbours joined so the voice stays natural."""
    out = []
    for s in re.findall(r"[^.!?]+[.!?]+", text):
        s = s.strip()
        if out and (len(out[-1].split()) < 4 or len(s.split()) < 3):
            out[-1] += " " + s
        else:
            out.append(s)
    return out

def speed(kind):
    return {"long": 0.75, "story": 0.80, "walk": 0.88}.get(kind, 0.84)

def kind_of(path):
    return "long" if path.stem.startswith("story-long") else path.stem.split("-")[0]

# Words the voice would misread, respelled for speech only.
RESPELL = [(r"\b(eyes|doors|reeds) close\b", r"\1 cloze"), (r"\b(ever|person) read\b", r"\1 red"), (r"wheelchair, use\b", "wheelchair, yooz")]

def spoken(text):
    for a, b in RESPELL: text = re.sub(a, b, text)
    return text

def key(text, spd):
    text = spoken(text)
    return hashlib.sha1(f"{VOICE}|{spd}|{text}".encode()).hexdigest()[:16]

def jobs():
    for f in sorted((ROOT / "content").glob("*.txt")):
        kind = kind_of(f)
        bl = [b for _, _, bs in timer_parts(f) for b in bs] if kind == "timer" else parse(f)[1]
        for ph, _ in bl:
            for p in ph:
                yield p, speed(kind)

def _init(m, v):
    global K, STYLE
    import onnxruntime as ort
    from kokoro_onnx import Kokoro
    o = ort.SessionOptions(); o.intra_op_num_threads = 1
    K = Kokoro.from_session(ort.InferenceSession(m, o, providers=["CPUExecutionProvider"]), v)
    STYLE = sum(w * K.voices[n] for n, w in BLEND.items()).astype(np.float32)

def _say(a):
    text, spd, out = a
    import soundfile as sf
    x, r = K.create(spoken(text), voice=STYLE, speed=spd / SHIFT, lang="en-gb")
    assert r == 24000
    sf.write(out, x.astype(np.float32), RATE, subtype="PCM_16")
    return len(x) / RATE

if __name__ == "__main__":
    from multiprocessing import Pool
    cache = Path(sys.argv[1]); cache.mkdir(parents=True, exist_ok=True)
    todo = {key(t, s): (t, s, str(cache / f"{key(t, s)}.wav")) for t, s in jobs()}
    need = [j for j in todo.values() if not Path(j[2]).exists()]
    print(len(todo), "phrases,", len(need), "to record", flush=True)
    done = 0
    with Pool(4, _init, sys.argv[2:4]) as p:
        for i, d in enumerate(p.imap_unordered(_say, sorted(need, key=lambda j: -len(j[0]))), 1):
            done += d
            if i % 100 == 0: print(i, round(done), "s", flush=True)
    print("recorded", round(done), "s")
