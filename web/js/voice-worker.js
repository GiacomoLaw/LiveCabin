// The natural voice runs here, beside the page and not on it, as making a line keeps the processor busy for seconds. From PilotCentre: one
// line at a time, what is wanted now ahead of what is made ready for later. One thread and no more, so that it is never more than one core.
const MODEL = "onnx-community/Kokoro-82M-v1.0-ONNX";
let tts = null, busy = false, now = [], later = [];
const load = () => (tts ||= import("./vendor/kokoro.web.js").then(({ KokoroTTS }) => KokoroTTS.from_pretrained(MODEL, { dtype: "q8", device: "wasm", progress_callback: (p) => { if (p.status == "progress" && /onnx/.test(p.file || "")) postMessage({ progress: p.progress || 0 }); } })).catch((e) => { tts = null; throw e; }));
// { id } gets the voice ready; { id, text, voice, now } makes a sentence; { hurry: id } moves one that is waiting ahead
onmessage = ({ data: d }) => {
  if (d.hurry) { const i = later.findIndex((j) => j.id == d.hurry); if (i >= 0) now.push(...later.splice(i, 1)); }
  else (d.now ? now : later).push(d);
  next();
};
async function next() {
  if (busy) return;
  const job = now.shift() || later.shift();
  if (!job) return;
  busy = true;
  try {
    const m = await load();
    if (job.text == null) postMessage({ id: job.id, ok: true });
    else { const a = await m.generate(job.text, { voice: job.voice, speed: job.speed || 1 }); postMessage({ id: job.id, ok: true, audio: a.audio, rate: a.sampling_rate }, [a.audio.buffer]); }
  } catch (e) { postMessage({ id: job.id, ok: false, error: String(e?.message || e) }); }
  busy = false;
  next();
}
