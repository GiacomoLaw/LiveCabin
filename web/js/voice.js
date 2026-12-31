// Reading the announcements aloud, as PilotCentre does: a two-tone chime, then Kokoro, a small neural voice that runs on this PC, in a worker of
// its own (voice-worker.js). It is fetched once, the first time Sound is on (about 90 MB, from Hugging Face), and until it is there, or where it
// cannot be had, Windows' own voice reads instead. Beside X-Plane it has to cost as little as it can: a sentence is made once and kept on the
// PC, the ones that are coming are made ahead of time, one at a time, and the voice is let go of when it has nothing to do.
const STORE = "livecabin-voice", KEEP = 140, IDLE = 45e3, LATE = 30e3;
const had = { get: () => { try { return localStorage.getItem("livecabin-voice-had") == "1"; } catch { return false; } }, set: () => { try { localStorage.setItem("livecabin-voice-had", "1"); } catch {} } };
export const state = { word: "", natural: true, volume: 0.8, onchange() {} };
const say = (word) => { if (state.word != word) { state.word = word; state.onchange(); } };

// ---------- who is speaking ----------
// British voices, or American ones with an American airline. The captain never sounds like whoever is in charge of the cabin
const CAST = { gb: { her: ["bf_emma", "bf_isabella"], him: ["bm_fable", "bm_george"] }, us: { her: ["af_heart", "af_bella"], him: ["am_michael", "am_fenrir"] } };
export function cast({ deck = false, him = false, us = false, seed = 0 }) {
  const V = CAST[us ? "us" : "gb"], n = Math.abs(seed | 0), crew = V[him ? "him" : "her"][n % 2];
  // (about one captain in four is a woman)
  return deck ? V[(n >> 3) % 4 ? "him" : "her"].find((v) => v != crew) : crew;
}
// as it is said, not as it is written
export const spoken = (text) => text.replace(/\bANA\b/g, "A N A").replace(/(\d),(\d{3})/g, "$1$2").replace(/\b([1-9]\d?)000 feet/g, "$1 thousand feet").replace(/\bpâté\b/g, "pattay");
export const sentences = (text) => spoken(text).split(/(?<=[.!?])\s+/).filter(Boolean);

// ---------- making a sentence ----------
let worker = null, asked = 0, loading = null, there = false, resting = 0;
const waiting = new Map(), made = new Map();
function ask(job) {
  clearTimeout(resting); resting = 0;
  const id = ++asked;
  const p = new Promise((ok, fail) => { waiting.set(id, { ok, fail }); worker.postMessage({ id, ...job }); });
  p.id = id;
  return p;
}
// nothing left to make: the memory it takes goes back
function rest() {
  clearTimeout(resting);
  resting = setTimeout(() => { if (waiting.size) return; worker?.terminate(); worker = loading = null; there = false; }, IDLE);
}
function model() {
  return (loading ||= new Promise((ok, fail) => {
    worker = new Worker(new URL("./voice-worker.js", import.meta.url), { type: "module" });
    worker.onmessage = ({ data: d }) => {
      if (d.progress != null) { if (!there && !had.get()) say(`Getting the voice, ${Math.round(d.progress)}%`); return; }
      const w = waiting.get(d.id); if (!w) return;
      waiting.delete(d.id);
      d.ok ? w.ok(d) : w.fail(new Error(d.error));
      if (!waiting.size) rest();
    };
    worker.onerror = (e) => fail(new Error(e.message || "worker"));
    ask({}).then(ok, fail);
  }).then(() => { there = true; had.set(); say(""); return true; }).catch((e) => {
    console.warn("The natural voice could not be loaded, so Windows' own reads", e);
    worker?.terminate(); for (const w of waiting.values()) w.fail(new Error("no voice")); waiting.clear();
    worker = null; say("");
    // (tried again after a while: the PC may be offline)
    setTimeout(() => (loading = null), 120e3);
    return false;
  }));
}
const nameOf = (v, text) => { let h = 2166136261; for (const c of v + "\n" + text) h = Math.imul(h ^ c.codePointAt(0), 16777619); return `/voice/${v}/${(h >>> 0).toString(36)}-${text.length}`; };
async function kept(v, text) {
  try { const r = await (await caches.open(STORE)).match(nameOf(v, text)); return r && { audio: Float32Array.from(new Int16Array(await r.arrayBuffer()), (x) => x / 32767), rate: +r.headers.get("x-rate") }; } catch { return null; }
}
async function putAway(v, text, a) {
  try {
    const c = await caches.open(STORE), all = await c.keys();
    for (const k of all.slice(0, Math.max(0, all.length - KEEP))) await c.delete(k);
    await c.put(nameOf(v, text), new Response(Int16Array.from(a.audio, (x) => Math.max(-1, Math.min(1, x)) * 32767).buffer, { headers: { "x-rate": a.rate } }));
  } catch {}
}
// from what is kept, or made: now, ahead of those that are only made ready
function render(text, v, now) {
  const key = v + "\n" + text, was = made.get(key);
  if (was) { if (now && was.id && waiting.has(was.id)) worker?.postMessage({ hurry: was.id }); return was; }
  const p = (async () => {
    const old = await kept(v, text); if (old) return old;
    if (!(await model())) throw new Error("no voice");
    const job = ask({ text, voice: v, now }); p.id = job.id;
    const a = await job; putAway(v, text, a); return a;
  })();
  // (a few in memory; the rest are on the PC)
  p.catch(() => made.delete(key)); made.set(key, p); if (made.size > 12) made.delete(made.keys().next().value);
  return p;
}
// the lines that are coming, made ready one after another. list: [[text, who], ...]
let last = "", ahead = null;
export function prepare(list) {
  if (!state.natural) return;
  const key = list.map(([t, w]) => cast(w) + t).join("|"); if (key == last) return;
  last = key;
  const mine = (ahead = {});
  (async () => { for (const [text, w] of list) for (const x of sentences(text)) { if (mine != ahead || !state.natural) return; const v = cast(w); if (!(await kept(v, x))) await render(x, v, false).catch(() => {}); if (loading && !(await loading)) return; } })();
}

// ---------- playing it ----------
let ctx = null, out = null, line = [], busy = false, run = 0, playing = [];
function audio() {
  if (!ctx) { ctx = new AudioContext(); out = ctx.createGain(); out.connect(ctx.destination); }
  out.gain.value = state.volume;
  return ctx;
}
export const setVolume = (v) => { state.volume = v; if (out) out.gain.value = v; };
// the cabin's loudspeakers: no deep or very high notes, and evened out; the flight deck's microphone has less still
function speakers(deck) {
  const low = ctx.createBiquadFilter(), high = ctx.createBiquadFilter(), even = ctx.createDynamicsCompressor(), g = ctx.createGain();
  low.type = "highpass"; low.frequency.value = deck ? 330 : 210; high.type = "lowpass"; high.frequency.value = deck ? 3600 : 5600;
  even.threshold.value = -26; even.ratio.value = 4; g.gain.value = deck ? 1.25 : 1.1;
  low.connect(high).connect(even).connect(g).connect(out);
  return low;
}
function chime(at) {
  for (const [hz, t] of [[1175, 0], [880, 0.55]]) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = hz;
    g.gain.setValueAtTime(0, at + t); g.gain.linearRampToValueAtTime(0.22, at + t + 0.02); g.gain.exponentialRampToValueAtTime(0.001, at + t + 1.4);
    o.connect(g).connect(out); o.start(at + t); o.stop(at + t + 1.5); playing.push(o);
  }
  return 1.6;
}
const pause = (ms) => new Promise((go) => setTimeout(go, Math.max(0, ms)));
const within = (p, ms) => Promise.race([p, pause(ms).then(() => { throw new Error("late"); })]);
function plain(text, me) {
  return new Promise((done) => {
    if (!("speechSynthesis" in globalThis) || me != run) return done();
    const u = new SpeechSynthesisUtterance(text); u.lang = "en-GB"; u.rate = 0.96; u.volume = state.volume; u.onend = u.onerror = () => done();
    speechSynthesis.speak(u);
  });
}
async function read({ text, who }, me) {
  audio(); await Promise.race([ctx.resume(), pause(300)]);
  const v = cast(who), parts = sentences(text);
  let first = null;
  // (while it is still being fetched for the first time nobody waits for it)
  if (state.natural) try { first = (await kept(v, parts[0])) || (there || had.get() ? await within(render(parts[0], v, true), LATE) : (model(), null)); } catch {}
  if (me != run) return;
  let at = ctx.currentTime + 0.05; at += chime(at);
  if (!first) { await pause((at - ctx.currentTime) * 1000); return plain(text, me); }
  const to = speakers(who.deck), more = parts.slice(1).map((x) => render(x, v, true)); more.forEach((p) => p.catch(() => {}));
  for (let i = 0; i < parts.length; i++) {
    let a; try { a = i ? await within(more[i - 1], LATE) : first; } catch { break; }
    if (me != run) return;
    const b = ctx.createBuffer(1, a.audio.length, a.rate), s = ctx.createBufferSource(); b.copyToChannel(a.audio, 0); s.buffer = b; s.connect(to);
    at = Math.max(at, ctx.currentTime + 0.05); s.start(at); playing.push(s); at += b.duration + 0.12;
  }
  await pause((at - ctx.currentTime) * 1000);
}
// one after another; one that has waited too long, as when time goes by faster, is left out
export async function speak(text, who = {}) {
  line.push({ text, who, at: Date.now() }); if (line.length > 2) line.splice(0, line.length - 2);
  if (busy) return;
  busy = true;
  while (line.length) { const x = line.shift(); if (Date.now() - x.at < 45e3) { playing = []; try { await read(x, run); } catch (e) { console.warn("Not read aloud", e); } } }
  busy = false;
}
export function stop() {
  run++; line = []; ahead = null; last = "";
  for (const p of playing) try { p.stop(); } catch {}
  playing = [];
  globalThis.speechSynthesis?.cancel();
}
