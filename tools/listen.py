# Has LiveCabin.exe make a few lines with every voice, writes down what speech recognition hears in them, and fails if that is something else
import difflib, hashlib, os, re, subprocess, sys, time
import numpy as np
from faster_whisper import WhisperModel

LINES = ["Good evening, and welcome on board this British Airways flight to Rome.", "Cabin crew, doors to automatic and cross-check.",
         "We are at 37 thousand feet.", "Ladies and gentlemen, we expect to land in Rome in about 20 minutes, and the seatbelt sign is now on.",
         "Please return to your seat, fasten your seatbelt, put your seat upright and your table away, and open your window blind."]
VOICES = ["bf_emma", "bf_isabella", "bm_fable", "bm_george", "af_heart", "af_bella", "am_michael", "am_fenrir"]
at = os.path.join(os.environ["LOCALAPPDATA"], "Live Cabin")
jobs = [(v, t) for v in VOICES for t in LINES]
open("list.txt", "w", encoding="utf-8").write("\n".join(f"{v}\t{t}" for v, t in jobs))
start = time.time(); first = None
run = subprocess.Popen([sys.argv[1], "--voice", os.path.abspath("list.txt"), "0"], stdout=subprocess.PIPE, text=True)
for line in run.stdout:
    if line.startswith("made 0 "): first = time.time()
    elif not line.startswith(("get", "made")): print(line.strip())
took = time.time() - (first or start)
if run.wait():
    wrong = os.path.join(at, "errors.txt"); print(open(wrong, encoding="utf-8").read() if os.path.exists(wrong) else "nothing written down"); sys.exit("The voice could not be made")
plain = lambda s: re.sub(r"[^a-z0-9 ]", "", s.lower().replace("-", " ").replace("37000", "37 thousand").replace("37,000", "37 thousand").replace("twenty", "20").replace("seat belt", "seatbelt")).split()
ear = WhisperModel("base.en", compute_type="int8"); length = 0; bad = 0
for v, t in jobs:
    f = os.path.join(at, "voice", "said", v, hashlib.sha256(t.encode()).hexdigest()[:24] + ".pcm")
    a = np.fromfile(f, np.int16).astype(np.float32) / 32768; length += len(a) / 24000
    b = np.interp(np.arange(0, len(a), 1.5), np.arange(len(a)), a).astype(np.float32)
    heard = " ".join(s.text.strip() for s in ear.transcribe(b, language="en", beam_size=5)[0]); same = difflib.SequenceMatcher(None, plain(t), plain(heard)).ratio(); bad += same < 0.8
    print(f"{v:12} {len(a) / 24000:5.1f} s, loudest {np.abs(a).max():.2f}, {same:4.0%}  {heard}")
print(f"{length:.0f} seconds of speech in {took:.0f} seconds, on one thread")
if bad > 2: sys.exit(f"{bad} of {len(jobs)} were not understood")
