# Has LiveCabin.exe get what is on a list ready, writes down what speech recognition hears in it, and fails if that is something else
import difflib, hashlib, os, re, subprocess, sys, time
import numpy as np
from faster_whisper import WhisperModel

at = os.path.join(os.environ["LOCALAPPDATA"], "Live Cabin")
jobs = [l.split("\t") for l in open(sys.argv[2], encoding="utf-8").read().splitlines() if "\t" in l]
start = time.time(); first = None
run = subprocess.Popen([sys.argv[1], "--voice", os.path.abspath(sys.argv[2]), "0"], stdout=subprocess.PIPE, text=True)
for line in run.stdout:
    if line.startswith("made 0 "): first = time.time()
    elif not line.startswith(("get", "made")): print(line.strip())
took = time.time() - (first or start)
if run.wait():
    wrong = os.path.join(at, "errors.txt"); print(open(wrong, encoding="utf-8").read() if os.path.exists(wrong) else "nothing written down"); sys.exit("The voice could not be made")
plain = lambda s: re.sub(r"[^a-z0-9 ]", "", re.sub(r"(\d+),?000\b", r"\1 thousand", s.lower()).replace("-", " ").replace("twenty", "20").replace("seat belt", "seatbelt")).split()
ear = WhisperModel("base.en", compute_type="int8"); length = 0; bad = 0
for v, t in jobs:
    f = os.path.join(at, "voice", "said", v, hashlib.sha256(t.encode()).hexdigest()[:24] + ".pcm")
    a = np.fromfile(f, np.int16).astype(np.float32) / 32768; length += len(a) / 24000
    b = np.interp(np.arange(0, len(a), 1.5), np.arange(len(a)), a).astype(np.float32)
    heard = " ".join(s.text.strip() for s in ear.transcribe(b, language="en", beam_size=5)[0]); same = difflib.SequenceMatcher(None, plain(t), plain(heard)).ratio(); bad += same < 0.7
    if same < 0.9: print(f"{v:12} {len(a) / 24000:5.1f} s, loudest {np.abs(a).max():.2f}, {same:4.0%}  {t}  ->  {heard}")
print(f"{len(jobs)} lines, {bad} not understood, {length:.0f} seconds of speech in {took:.0f} seconds, on one thread")
if bad > len(jobs) * 0.12: sys.exit(f"{bad} of {len(jobs)} were not understood")
