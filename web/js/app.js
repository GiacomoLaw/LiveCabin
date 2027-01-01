// The window: setting up a flight, reading X-Plane from the app every two seconds, and the cabin on the screen.
import { against, review } from "./review.js";
import { ageWords } from "./children.js";
import { divert, tieOf, wet } from "./events.js";
import { ABOVE, above, choices, layout, LAYOUTS, smokable } from "./layout.js";
import { about, mind } from "./personality.js";
import { stageName, soon, waveName, overtake, AIRLINES, action, calls, callText, create, L_, nextFlight, press, resume, STAGES, step, summary, switchBelts, say } from "./cabin.js";
import * as voice from "./voice.js";
import { HIM } from "./airlines.js";
import { compare, demoAt, distance, flightTime, fromSim } from "./feed.js";
import { catered, trolleysOf, turnBusy } from "./turnaround.js";
import { draw, memory } from "./draw.js";
import { compsOf, LOADS, weights, whereIs } from "./hold.js";

const $ = (id) => document.getElementById(id), esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
const KEPT = "livecabin", PREFS = "livecabin-prefs", prefs = { sound: false, ontop: true, smooth: false, ...store.get(PREFS) }, keepPrefs = (x) => store.set(PREFS, Object.assign(prefs, x));
const shell = window.chrome?.webview, tell = (m) => shell?.postMessage(m);

let layer = "cabin", diverting = false, S = null, flight = null, sim = null, simAt = 0, link = "off", demo = null, env = null, last = performance.now(), picked = null, airports = [];
// each aircraft: the most bags and cargo it takes, what is filled in to begin with, and what SimBrief calls it
const AIRCRAFT = {
  a320: { name: "Airbus A320", most: [280, 5000], pax: 136, cargo: 900, icao: /^A20N$|^A320$/ },
  a319: { name: "Airbus A319", most: [240, 4000], pax: 118, cargo: 600, icao: /^A319$|^A19N$/ },
  a321: { name: "Airbus A321", most: [340, 7000], pax: 180, cargo: 1200, icao: /^A321$|^A21N$/ },
  e135: { name: "Embraer 135", most: [50, 600], pax: 31, cargo: 0, icao: /^E135$|^E35L$/, loose: true, one: true },
  e145: { name: "Embraer 145", most: [70, 800], pax: 42, cargo: 0, icao: /^E145$|^E45X$/, loose: true, one: true },
  e170: { name: "Embraer 170", most: [110, 1500], pax: 62, cargo: 200, icao: /^E170$/, loose: true },
  e175: { name: "Embraer 175", most: [120, 1500], pax: 67, cargo: 200, icao: /^E175$|^E75/, loose: true },
  e190: { name: "Embraer 190", most: [150, 2000], pax: 84, cargo: 300, icao: /^E190$|^E290$/, loose: true },
  e195: { name: "Embraer 195", most: [180, 2200], pax: 100, cargo: 300, icao: /^E195$|^E295$/, loose: true },
  b762: { name: "Boeing 767-200", most: [330, 11000], pax: 185, cargo: 3500, icao: /^B762/, wide: true },
  b763: { name: "Boeing 767-300", most: [420, 14000], pax: 205, cargo: 5000, icao: /^B76/, wide: true },
  a346: { name: "Airbus A340-600", most: [560, 24000], pax: 275, cargo: 9000, icao: /^A34/, wide: true },
  b747: { name: "Boeing 747-200", most: [560, 20000], pax: 300, cargo: 6000, icao: /^B74/, wide: true },
  b772: { name: "Boeing 777-200", most: [480, 18000], pax: 260, cargo: 8000, icao: /^B77[2L]/, wide: true },
  b77w: { name: "Boeing 777-300", most: [700, 24000], pax: 310, cargo: 10000, icao: /^B77[3W]/, wide: true },
};
const bounds = () => L_(S).bounds, tall = () => L_(S).W + 60, middle = () => L_(S).W / 2;
const view = { x: 600, y: 185, k: 0.8, follow: true };

// ---------- X-Plane ----------
async function pull() {
  if (still) return;
  try {
    const r = await fetch("/state", { cache: "no-store", signal: AbortSignal.timeout(4000) }), v = await r.json();
    link = v.link;
    if (v.reading) { sim = v.reading; simAt = Date.now() - (v.age || 0) * 1000; if (!S) nearest(); }
  } catch { link = "app"; }
  header();
}
const fresh = () => sim && Date.now() - simAt < 20e3;
const GROUND = () => ({ phase: "gate", alt: 0, agl: 0, gs: 0, vs: 0, belts: null, bump: 0, engines: false, dark: false, toGo: 90, total: flight?.mins || 90, now: Date.now() });
// what the cabin goes by now, and how fast; null while it has to wait
function current(dt) {
  if (demo) {
    if (!["waiting", "boarding", "turn"].includes(S.stage)) demo.min += (dt * demo.rate) / 60;
    return [demoAt(demo.min, flight.mins, demo.at), demo.rate];
  }
  if (fresh()) return sim.paused ? null : [fromSim(sim, flight), Math.max(1, sim.rate || 1)];
  // before the flight the cabin can board without X-Plane; in the air it waits for it
  return ["waiting", "boarding", "ready", "leaving", "empty", "turn"].includes(S.stage) ? [GROUND(), 1] : null;
}

// ---------- the clock ----------
// At the gate, boarding, getting off and the bags can go by faster, or be done at once. It is back to normal once they are finished or
// the aircraft moves
let fast = 1;
const atGate = () => S && ["waiting", "boarding", "ready", "parked", "leaving", "empty", "turn"].includes(S.stage) && (["boarding", "leaving"].includes(S.stage) || turnBusy(S) || ["loading", "unloading"].includes(S.hold.st));
function finish() {
  const c = current(1);
  for (let i = 0; c && i < 9000 && atGate(); i++) step(S, 1, (env = c[0]));
  fast = 1;
}
const hurry = () => (!atGate() ? "" : `<span class="calls">${demo ? "" : '<span class="mute">Speed</span>'}${(demo ? [] : [1, 5, 20]).map((r) => `<button type="button" data-do="fast${r}" aria-pressed="${fast == r}">${r}×</button>`).join("")}<button type="button" data-do="finish">${{ boarding: "Finish boarding", leaving: "Everyone off now", turn: "Finish turnaround" }[S.stage] || (S.hold.st == "loading" ? "Finish loading" : "Finish unloading")}</button></span>`);
// (when there was last a reading to go by: after a gap the cabin catches up with the aircraft)
let went = -1e9;
function advance() {
  const now = performance.now(), dt = Math.min(120, (now - last) / 1000);
  last = now;
  if (!S) return;
  const c = current(dt);
  if (!c) return;
  env = c[0];
  if (!demo && fresh()) { if (now - went > 60e3) overtake(S, env); went = now; strayed(); }
  if (demo || !atGate()) fast = 1;
  step(S, dt * c[1] * fast, env);
  for (const e of S.events.splice(0)) speak(e);
  readySoon();
}
// about to land a long way from where the flight was going: it has been diverted, to the airport ahead
let strays = false;
function strayed() {
  if (strays || S.stage != "approach" || !S.cruised || !flight.arr || !(env.left > 45) || !(env.agl < 3500)) return;
  strays = true;
  loadAirports().then(() => {
    let best = null, d = 25;
    for (const a of airports) if (Math.abs(a[5] - sim.lat) < 0.6) { const n = distance(sim, { lat: a[5], lon: a[6] }); if (n < d) { d = n; best = a; } }
    airports = [];
    if (best && S) divertTo(place(best), true);
  });
}
function divertTo(a, auto = false) {
  diverting = false;
  if (!S || !a || a.icao == flight.arr?.icao) return;
  if (divert(S, city(a), auto)) { flight = { ...flight, arr: a, meant: flight.meant || flight.arr }; strays = true; keep(); }
  $("next").dataset.was = ""; panel();
}
let shown = 0, keptAt = 0, renewing = false;
// (in the page's own storage, and with the app in a file)
function putBy(x) { store.set(KEPT, x); tell("keep:" + (x ? JSON.stringify(x) : "")); }
// the flight as it is now, for when the app is opened again. A demo is only kept through an update
function keep(update = false) {
  renewing ||= update; keptAt = Date.now();
  if (S && (!demo || renewing)) putBy({ S, flight, demo, at: keptAt });
}
addEventListener("pagehide", () => keep());
// Drawn as smoothly as it can be for a small, steady share of one processor core: what a frame takes on this PC, beside whatever else it is
// doing, says how long to wait for the next. A frame that would look the same is not drawn again (draw.js). While X-Plane or anything else is
// in front, about 15 times a second (or 30, with Smooth on); and not at all while the window is minimised, hidden or covered.
let touched = 0, away = false, still = false, front = null, idle = 0, stripAt = 0;
for (const e of ["pointerdown", "pointermove", "wheel", "keydown", "resize"]) addEventListener(e, () => { touched = performance.now(); if (nap) { clearTimeout(nap); nap = 0; turn(); } }, { passive: true });
shell?.addEventListener("message", (e) => { if (e.data && "front" in e.data) front = e.data.front; if (e.data && "away" in e.data) { away = e.data.away; turn(); } });
const behind = () => !(front ?? document.hasFocus()) && performance.now() - touched > 1500;
let loop = 0, nap = 0, slept = false, cost = 5, drawn = 0, before = 0, beat = 16.7;
function turn() { if (!loop && !nap && !away && !still && !document.hidden) loop = requestAnimationFrame(round); }
// In step with the screen: every one of its beats, or every second or third, and so on, but evenly
function round(t) {
  loop = 0;
  if (away || still || document.hidden) return;
  if (!S) return void setTimeout(turn, 300);
  const gap = t - before; before = t;
  // (only from one straight to the next says how long a beat is)
  if (!slept && gap > 2 && gap < 45) beat += (gap - beat) * 0.1;
  // (after a sleep it is time, and the browser gives the beat before as the time)
  const from = performance.now(), wait = pause() - (t - drawn);
  if (slept) t = Math.max(t, from); else if (wait > beat * 0.6) return rest(wait, from);
  slept = false;
  t = drawn = Math.max(t, drawn);
  let same = false;
  try { advance(); same = paint(t) === false; } catch (e) { console.error(e); }
  idle = same ? idle + 1 : 0;
  rest(pause(), from);
  if (same) return;
  // (once this comes round the frame is on the screen, so it is known what all of it took)
  setTimeout(() => (cost += (Math.min(60, performance.now() - from) - cost) * 0.1), 0);
}
// until just before the next frame, counted from when this one began, there is nothing to come round for
function rest(ms, from) { if (ms > beat * 1.6) nap ||= setTimeout(() => { nap = 0; slept = true; turn(); }, ms - (performance.now() - from) - beat * 0.15); else turn(); }
document.addEventListener("visibilitychange", turn);
function pause() {
  if (performance.now() - touched < 1500) return Math.max(16, cost * 1.6);
  const half = $("view").clientWidth / 2 / view.k, moves = layer == "hold" ? Object.values(S.hold.doors).some(Boolean) : S.turn?.truck || S.turn?.staff.length || S.carts.length || [...S.people, ...S.crew].some((p) => p.path.length && Math.abs(p.x - view.x) < half);
  // (about a fifth of a processor core at most while somebody walks in view, and a sixth while they only sit there)
  const least = !behind() ? 16 : prefs.smooth ? 32 : 65;
  // (and when the last few would all have looked the same it only looks now and then whether there is something new)
  return Math.max(idle > 3 ? (behind() ? 130 : 50) : least, cost * (moves || view.settling ? 5 : 6));
}
let every = false;
setInterval(() => {
  if (!S) return;
  if (still) return;
  if (document.hidden || away) advance();
  if (renewing || Date.now() - keptAt > 10e3) keep();
  if (!away && !(behind() && (every = !every))) panel();
}, 500);

// ---------- what it costs X-Plane ----------
// X-Plane's own frame time with the app at work, and with it wholly at rest: nothing drawn and nothing asked for but that. In turns, so that
// what changes outside meanwhile weighs on both alike
let testing = null;
async function measure() {
  const mine = (testing = {}), work = [], rest = [], wait = (ms) => new Promise((r) => setTimeout(r, ms)), tellThem = (title) => { if (S) say(S, title, "mark"); };
  tellThem("Checking X-Plane's frame rate for about two minutes. Click on X-Plane now, and leave the view as it is");
  panel(); await wait(8000);
  try {
    for (let i = 0; i < 12 && testing == mine; i++) {
      // (work, rest, rest, work…)
      const quiet = [1, 2].includes(i % 4), list = [];
      still = quiet; if (!quiet) turn();
      for (let k = 0; k < 16 && testing == mine; k++) {
        const v = await fetch("/frame" + (quiet ? "?quiet" : ""), { cache: "no-store", signal: AbortSignal.timeout(4000) }).then((r) => r.json()).catch(() => ({}));
        if (k > 4 && v.ms) list.push(v.ms);
        await wait(500);
      }
      if (list.length) (quiet ? rest : work).push(list);
    }
  } finally { still = false; }
  const whole = testing == mine;
  if (whole) testing = null;
  turn();
  if (!whole) return void panel();
  if (work.length < 6 || rest.length < 6) tellThem("X-Plane did not say what its frame rate is, so it could not be checked");
  else {
    const c = compare(work, rest), f = (x) => x.toFixed(1);
    tellThem(`X-Plane's frame rate: ${f(c.work)} with Live Cabin at work, ${f(c.rest)} with it at rest. ${c.clear ? (c.by > 0 ? `Live Cabin costs ${c.by.toFixed(2)} ms a frame` : "It was no slower with Live Cabin at work") : "That is no more than it varies by itself"}`);
  }
  panel();
}

// ---------- sound ----------
// (see voice.js. Whoever is in charge of the cabin speaks for the crew, and the captain for the flight deck)
Object.assign(voice.state, { natural: prefs.natural !== false, volume: prefs.volume ?? 0.8, onchange: () => header() });
const voiceOf = (deck) => ({ deck, him: HIM.has(S.crew[0]?.name.split(" ")[0]), us: S.cfg.layout == "rp747", seed: S.luck });
function speak(e) { if (prefs.sound && S) voice.speak(e.text, voiceOf(e.deck)); }
document.addEventListener("input", (e) => { if (e.target.id == "volume") { voice.setVolume(e.target.value / 100); keepPrefs({ volume: voice.state.volume }); } });
// what will be said next is made ready while there is time
let readied = 0;
function readySoon() { if (prefs.sound && S && !testing && Date.now() - readied > 5000) { readied = Date.now(); voice.prepare(soon(S).map(([text, deck]) => [text, voiceOf(deck)])); } }

// ---------- the drawing ----------
function fit(c) { const d = Math.min(1.5, devicePixelRatio || 1), w = Math.round(c.clientWidth * d), h = Math.round(c.clientHeight * d); if (c.width != w || c.height != h) { c.width = w; c.height = h; } }
const who = (id) => id && (S.crew.find((c) => c.id == id) || S.turn?.staff.find((c) => c.id == id) || S.people.find((p) => p.id == id));
const least = () => Math.max(0.12, Math.min($("view").clientWidth / (bounds().x1 - bounds().x0), $("view").clientHeight / (tall() + 10)));
function hold() {
  const c = $("view");
  view.k = Math.min(3.2, Math.max(least(), view.k));
  const hx = c.clientWidth / 2 / view.k, hy = c.clientHeight / 2 / view.k, mid = (a, b, h, v) => (b - a <= 2 * h ? (a + b) / 2 : Math.min(b - h, Math.max(a + h, v)));
  view.x = mid(bounds().x0, bounds().x1, hx, view.x);
  if (layer == "hold") return void (view.y = mid(Object.values(S.hold.doors).some(Boolean) ? -270 : bounds().y0, bounds().y1, hy, view.y));
  view.y = mid(S.turn?.truck ? -330 : bounds().y0, bounds().y1 + (L_(S).board.some((d) => S.door[d]) ? 90 : 0), hy, view.y);
}
// where somebody is along the aircraft, on whichever deck
const flat = (p) => (above(p.x) ? p.x - ABOVE : p.x);
// where the most is going on
function interest() {
  if (layer == "hold") {
    const x = S.hold.items.find((x) => x.id == picked), at = compsOf(S).find((c) => S.hold.doors[c.id] && S.hold.items.some((x) => x.comp == c.id && x.st == "go"));
    return x && x.x != null ? [x.x, x.y] : at ? [at.door + 110, 60] : null;
  }
  const p = who(picked), up = p && (p.deck || above(p.x));
  if (layer == "upper") return [up ? flat(p) : L_(S).upper?.bar ? 930 : 1060, middle()];
  // (whoever is upstairs is looked for at the foot of the stairs)
  if (up) return [...L_(S).upper.foot];
  if (p && p.st != "gone" && p.st != "out") return [p.x, p.y];
  if (S.stage == "boarding" || S.stage == "leaving") { const list = S.people.filter((p) => ["stow", "stand", "shuffle"].includes(p.st) && !above(p.x)); return [list.length ? list.reduce((a, p) => a + p.x, 0) / list.length : 400, middle()]; }
  if (S.stage == "turn") {
    const k = S.turn.staff.find((x) => x.item == "clean") || S.crew.find((x) => x.item == "clean");
    return S.turn.truck ? [L_(S).doors.find((d) => d.id == S.turn.truck.door).x, 30] : k ? [k.x, middle()] : null;
  }
  if (S.carts.length) return [(S.carts.find((c) => !above(c.x)) || S.carts[0]).x, middle()];
  if (S.demo && !S.demo.over) return [500, middle()];
  const below = S.crew.filter((c) => !above(c.x)), call = below.find((c) => c.job == "call" || c.job == "secure") || below.find((c) => c.path.length);
  return call ? [call.x, middle()] : null;
}
function paint(t) {
  // (the same pace of following however often it is drawn)
  const ease = 1 - Math.exp(-Math.min(400, t - shown) / 1100), was = [view.x, view.y, view.k];
  shown = t;
  const c = $("view"), s = $("strip");
  let same;
  // wide enough for the loaders beside the aircraft while they are at work
  if (view.follow && !view.own && layer == "hold") view.k += (c.clientHeight / (Object.values(S.hold.doors).some(Boolean) ? tall() + 230 : tall()) - view.k) * Math.min(1, ease * 1.7);
  if (view.follow && !view.own && layer == "cabin" && (S.turn || view.wide)) { const to = c.clientHeight / (S.turn?.truck ? tall() + 330 : tall()); view.k += (to - view.k) * ease; view.wide = Boolean(S.turn) || Math.abs(to - view.k) > 0.01; }
  if (view.follow) { const to = interest(); if (to) { view.x += (to[0] - view.x) * ease; view.y += (to[1] - view.y) * ease; } }
  if (c.clientWidth) { fit(c); hold(); same = draw(c, S, view, { t, picked, layer, calm: behind() }); }
  view.settling = Math.abs(view.x - was[0]) + Math.abs(view.y - was[1]) + Math.abs(view.k - was[2]) * 100 > 0.6;
  if (s.clientWidth && t - stripAt > (t - touched < 1500 ? 90 : behind() ? 1000 : 300)) { stripAt = t; fit(s); const k = Math.min(s.clientWidth / (bounds().x1 - bounds().x0 + 40), s.clientHeight / tall()), h = c.clientWidth / 2 / view.k; draw(s, S, { x: (bounds().x0 + bounds().x1) / 2, y: middle(), k }, { lod: true, layer, t, frame: { x0: Math.max(bounds().x0, view.x - h), x1: Math.min(bounds().x1, view.x + h) } }); }
  return same;
}
const setFollow = (on) => { view.follow = on; if (on) view.own = false; $("follow").setAttribute("aria-pressed", on); };
function pointers() {
  const c = $("view"), down = new Map();
  let moved = 0, apart = 0;
  const at = (e) => { const b = c.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  const zoom = (by, [px, py] = [c.clientWidth / 2, c.clientHeight / 2]) => { view.own = true; const x = view.x + (px - c.clientWidth / 2) / view.k, y = view.y + (py - c.clientHeight / 2) / view.k; view.k = Math.min(3.2, Math.max(least(), view.k * by)); view.x = x - (px - c.clientWidth / 2) / view.k; view.y = y - (py - c.clientHeight / 2) / view.k; };
  c.onpointerdown = (e) => { c.setPointerCapture(e.pointerId); down.set(e.pointerId, at(e)); moved = 0; };
  c.onpointermove = (e) => {
    const was = down.get(e.pointerId); if (!was) return;
    const now = at(e); down.set(e.pointerId, now);
    if (down.size == 2) { const [a, b] = [...down.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (apart) zoom(d / apart, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]); apart = d; moved = 99; return; }
    moved += Math.hypot(now[0] - was[0], now[1] - was[1]);
    if (moved > 5) { view.x -= (now[0] - was[0]) / view.k; view.y -= (now[1] - was[1]) / view.k; setFollow(false); }
  };
  c.onpointerup = c.onpointercancel = (e) => {
    down.delete(e.pointerId); apart = 0;
    if (moved > 5 || e.type == "pointercancel") return;
    const [px, py] = at(e), x = view.x + (px - c.clientWidth / 2) / view.k, y = view.y + (py - c.clientHeight / 2) / view.k;
    let best = null, d = 30;
    if (layer == "hold") {
      // (the top one of a stack)
      const hit = S.hold.items.filter((i) => ["in", "go"].includes(i.st) && Math.abs(i.x - x) < i.w / 2 + 3 && Math.abs(i.y - y) < i.h / 2 + 3).sort((a, b) => (b.to.k || 0) - (a.to.k || 0))[0];
      picked = !hit || hit.id == picked ? null : hit.id;
      return panel();
    }
    for (const p of [...(S.turn?.staff || []), ...S.crew, ...S.people]) if (!p.hidden && Boolean(p.deck || above(p.x)) == (layer == "upper") && !["out", "gone"].includes(p.st)) { const q = Math.hypot(flat(p) - x, p.y - y); if (q < d) { d = q; best = p.id; } }
    picked = best == picked ? null : best;
    if (picked) { const own = view.own; setFollow(true); view.own = own; }
    panel();
  };
  c.onwheel = (e) => { e.preventDefault(); zoom(Math.exp(-e.deltaY * 0.0014), at(e)); };
  c.onkeydown = (e) => { const m = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (m) { view.x += (m[0] * 90) / view.k; view.y += (m[1] * 60) / view.k; setFollow(false); e.preventDefault(); } else if (e.key == "+" || e.key == "=") zoom(1.25); else if (e.key == "-") zoom(0.8); };
  $("in").onclick = () => zoom(1.3); $("out").onclick = () => zoom(1 / 1.3);
  $("follow").onclick = () => setFollow(!view.follow);
  const s = $("strip"), to = (e) => { const b = s.getBoundingClientRect(), k = Math.min(s.clientWidth / (bounds().x1 - bounds().x0 + 40), s.clientHeight / tall()); view.x = (bounds().x0 + bounds().x1) / 2 + (e.clientX - b.left - s.clientWidth / 2) / k; picked = null; setFollow(false); };
  s.onpointerdown = (e) => { s.setPointerCapture(e.pointerId); to(e); }; s.onpointermove = (e) => e.buttons && to(e);
}

// ---------- the words ----------
const put = (id, html) => { const el = $(id); if (el.dataset.was != html) { const f = document.activeElement?.dataset?.do, inside = el.contains(document.activeElement); el.dataset.was = html; el.innerHTML = html; if (inside && f) el.querySelector(`[data-do="${f}"]`)?.focus(); } };
const mins = (m) => (m >= 60 ? `${Math.floor(m / 60)} h ${String(Math.round(m) % 60).padStart(2, "0")}` : `${Math.max(0, Math.round(m))} min`);
function linkWords() {
  if (demo) return '<span><i class="dot wait"></i>Demo flight</span>';
  if (fresh()) return `<span><i class="dot on"></i>X-Plane${sim.paused ? ", paused" : ""}</span>`;
  return `<span class="mute"><i class="dot${link == "app" ? "" : " wait"}"></i>${{ app: "App not answering", loading: "X-Plane: load a flight", off: "Waiting for X-Plane" }[link] || "Waiting for X-Plane"}</span>`;
}
function header() {
  const f = flight, name = S ? esc([f.number, [f.dep?.icao, f.arr?.icao].filter(Boolean).join(" to ")].filter(Boolean).join(", ")) || L_(S).name : "Live Cabin";
  put("top", `<h1>${name}</h1>${S ? `<span class="st">${stageName(S)}</span>` : ""}${linkWords()}<span class="r">${demo ? [1, 10, 30].map((r) => `<button type="button" data-do="rate${r}" aria-pressed="${demo.rate == r}">${r}×</button>`).join("") : ""}<button type="button" data-do="sound" aria-pressed="${prefs.sound}" title="Read the announcements aloud">Sound</button>${prefs.sound ? `<button type="button" data-do="natural" aria-pressed="${voice.state.natural}" title="A natural voice, made on this PC: about 90 MB, fetched once. Off, Windows' own voice reads">${voice.state.word || "Natural voice"}</button><input type="range" id="volume" min="0" max="100" aria-label="How loud the announcements are" title="How loud the announcements are">` : ""}${shell ? `<button type="button" data-do="ontop" aria-pressed="${prefs.ontop}" title="Keep this window above X-Plane">On top</button><button type="button" data-do="smooth" aria-pressed="${prefs.smooth}" title="Draw 30 times a second rather than 15 while X-Plane is in front">Smooth</button>${fresh() && S ? `<button type="button" data-do="measure" title="Compares X-Plane's frame rate with this app at work and at rest">${testing ? "Stop the check" : "Check fps"}</button>` : ""}` : ""}${shell && S ? '<button type="button" data-do="updates" title="Look for a new version. Your flight carries on through it">Updates</button>' : ""}${S ? '<button type="button" data-do="new">New flight</button>' : ""}</span>`);
  const v = $("volume"); if (v && v != document.activeElement) v.value = Math.round(voice.state.volume * 100);
}
// what to say on the way in: the one that is due stands out, and those said are ticked
const landing = (a) => (!calls(S).length || calls(S).every((n) => S.told[n]) ? "" : `<span class="calls"><span class="mute">Minutes to landing</span>${calls(S).map((n) => `<button type="button" data-do="m${n}" title="${callText(n).join(". ")}"${a?.[0] == "m" + n ? ' class="pri"' : ""}${S.told[n] ? " disabled" : ""}>${S.told[n] ? "✓ " : ""}${n}</button>`).join("")}</span>`);
let sure = 0, diaryOpen = false;
document.addEventListener("toggle", (e) => { if (e.target.closest?.("#who")) diaryOpen = e.target.open; }, true);
function panel() {
  finished(); showReview();
  header();
  if (!S) return;
  const a = action(S), q = summary(S), flying = ["climb", "cruise", "descent", "approach"].includes(S.stage), waits = !demo && !fresh() && !["waiting", "boarding", "ready", "leaving", "empty", "turn"].includes(S.stage);
  const note = waits ? "No reading from X-Plane, so the cabin is waiting" : S.stage == "empty" ? report(q) : a ? (/^m\d/.test(a[0]) ? `${a[0].slice(1)} minutes: ${a[2].toLowerCase()}` : a[2]) : S.stage == "turn" ? (S.turn.ready ? (S.turn.next ? "Ready once the bags are on" : "The cabin is ready. Add the next flight to go on") : S.turn.staff.find((c) => c.id == "c0")?.act || S.turn.staff[0]?.act || S.crew[0].act) : S.rough ? "Rough air: the crew are belted in" : S.svc ? (S.crew.find((c) => c.cart) || S.crew.find((c) => c.job == "service") || S.crew[0]).act : S.fine?.k ? S.crew.find((c) => c.job == "hand")?.act || "" : S.secured && !S.sat ? "Cabin secure" : S.sat && flying ? "The crew are belted in" : S.stage == "boarding" ? `${q.on} of ${q.all} on board${S.order.length && S.wave != null ? `, now ${waveName(S, S.wave)}` : ""}` : S.stage == "leaving" ? `${q.on} still on board` : "";
  const bags = S.stage == "waiting" && S.hold.st == "wait" && S.hold.items.length ? '<button type="button" data-do="load">Load the bags</button>' : "", g = weights(S), busy = ["loading", "unloading"].includes(S.hold.st) ? ` Bags ${S.hold.st == "loading" ? `loaded: ${g.n} of ${g.of}` : `off: ${g.of - g.n} of ${g.of}`}.` : "";
  put("act", `<button type="button" class="belt${S.belts ? " on" : ""}" data-do="belt" aria-pressed="${S.belts}" title="Follows X-Plane until you switch it here">Seatbelts ${S.belts ? "on" : "off"}</button>${S.hand != null ? '<button type="button" data-do="auto" title="Follow X-Plane again">Automatic</button>' : ""}<span class="grow">${esc(note + (busy && note ? "." : "") + busy)}</span>${["empty", "turn"].includes(S.stage) && prefs.review ? '<button type="button" data-do="review">Flight summary</button>' : ""}${bags}${hurry()}${landing(a)}${flying && !S.sat && !diverting ? '<button type="button" data-do="divert" title="Land somewhere else">Divert</button>' : ""}${a?.[0] && !/^m\d/.test(a[0]) ? `<button type="button" class="pri" data-do="${a[0]}">${a[1]}</button>` : ""}`);
  put("facts", [["On board", q.on], ["Asleep", q.asleep], ["Eating or drinking", q.eating], ["Up", q.up], ...(q.resting ? [["Crew resting", q.resting]] : []), ...(S.cfg.smoking ? [["Smoking", q.smoking]] : []), ...(L_(S).upper ? [["Upstairs", q.lounge]] : []), ["Lavatory queue", q.queue], ["Call bells", q.calls], ["Mood", q.mood + "%"], ["Lights", S.lights || "Bright"], ...(S.out ? [["Outside", `${Math.round(S.out.temp)}°${wet(S) ? `, ${wet(S)}` : ""}`], ...(Math.abs(S.warm - 22) > 2 ? [["Cabin", `${Math.round(S.warm)}°`]] : [])] : []), ...(flying && env ? [["Lands in", mins(env.toGo)]] : [])].map(([k, v]) => `<span><span class="mute">${k}</span> <b>${v}</b></span>`).join(""));
  if (layer == "hold") {
    const g = weights(S), kg = (n) => `${Math.round(n).toLocaleString("en-GB")} kg`;
    put("facts", [[S.hold.st == "unloading" ? "Still in the hold" : "Loaded", `${g.n} of ${g.of}`], ["Weight", kg(g.kg)], ...compsOf(S).map((c) => [c.name, kg(g.by[c.id])])].map(([k, v]) => `<span><span class="mute">${k}</span> <b>${v}</b></span>`).join(""));
  }
  if (S.stage == "turn") {
    const T = S.turn, g = weights(S), fresh = T.next && !T.hold, bags = fresh ? (S.hold.st == "stowed" ? "Loaded ✓" : `${g.n} of ${g.of} on`) : S.hold.st == "off" ? "Off ✓" : S.hold.st == "stowed" ? "Waiting" : `${g.of - g.n} of ${g.of} off`;
    put("facts", [["Cleaning", T.cleaned >= T.rows ? "Done ✓" : `${T.cleaned} of ${T.rows} rows`], ["Catering", catered(T) ? "Done ✓" : `${T.trolleys} of ${trolleysOf(T)} trolleys`], ["Water and toilets", T.water >= 360 ? "Done ✓" : `${Math.floor(T.water / 3.6)}%`], ["Bags", bags], ["Crew check", T.ready ? "Done ✓" : T.checking ? "Under way" : "Waiting"]].map(([k, v]) => `<span><span class="mute">${k}</span> <b>${v}</b></span>`).join(""));
  }
  next();
  document.querySelector("#layers [data-do=upper]").hidden = !L_(S).upper;
  if (layer == "upper" && !L_(S).upper) layer = "cabin";
  document.querySelectorAll("#layers button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.do == layer));
  put("log", S.log.slice(0, 120).map((x) => `<p class="${x.k}"><time>${new Date(x.t).toISOString().slice(11, 16)}</time><span>${esc(x.text)}</span></p>`).join(""));
  const p = who(picked), x = layer == "hold" && S.hold.items.find((x) => x.id == picked);
  $("who").hidden = !p && !x;
  if (x) { const o = x.who && who(x.who); put("who", `<button type="button" class="x" data-do="unpick" aria-label="Close">✕</button><h2>${esc(x.uld ? `Container ${x.code}` : x.what)}</h2><p class="mute">${x.uld ? `${x.n} ${x.cargo ? "pieces of cargo" : "bags"}, ` : x.cargo ? "Cargo, " : ""}${x.kg} kg</p><p><b>${whereIs(x)}</b></p>${o ? `<p class="mute">Belongs to ${esc(o.name)}, seat ${o.seat}</p>` : ""}`); }
  if (p) {
    const thinks = mind(S, p), had = p.crew ? [] : p.have && !p.have.trash ? p.had.slice(0, -1) : p.had;
    put("who", `<button type="button" class="x" data-do="unpick" aria-label="Close">✕</button><h2>${esc(p.name)}</h2><p class="mute">${p.staff ? "Here for the turnaround" : p.crew ? p.role : `Seat ${p.seat}, ${ageWords(p)}, ${{ alone: "travelling alone", work: "on a work trip", family: "with family", couple: "with a partner", friends: p.tie != null ? "travelling" : "with friends" }[p.kind]}${p.tie != null ? ` ${tieOf(p).with_}` : ""}${p.lap ? `, with ${p.lap.name}, ${p.lap.months} months` : ""}${p.tight && !p.child ? ", with a connection to catch" : ""}`}</p>${p.staff ? "" : `<p>${esc(about(S, p))}</p>`}<p><b>${esc(p.act)}</b></p>${p.st == "seat" && !p.crew && (p.rec || p.tray) ? `<p class="mute">${[p.rec && "Seat reclined", p.tray && "Table down"].filter(Boolean).join(", ").replace(", T", ", t")}</p>` : ""}${thinks ? `<p class="mind">${esc(thinks)}</p>` : ""}${p.crew ? "" : `${p.call ? `<p>Pressed the call bell: ${esc(p.ask)}</p>` : ""}${had.length ? `<p class="mute">Had ${esc(had.join(", "))}</p>` : ""}${p.asleep > 300 ? `<p class="mute">Slept ${mins(p.asleep / 60)}</p>` : ""}${p.diary?.length > 1 ? `<details${diaryOpen ? " open" : ""}><summary>So far</summary>${p.diary.slice(1).map(([t, x]) => `<p class="mute">${new Date(t).toISOString().slice(11, 16)} ${esc(x)}</p>`).join("")}</details>` : ""}<p class="mute">Mood ${Math.round(p.mood)}%${p.why ? `. ${esc(p.why)}` : ""}</p><div class="bar"><i class="${p.mood < 45 ? "low" : p.mood < 65 ? "mid" : ""}" style="width:${p.mood}%"></i></div>`}`);
  }
}
// ---------- how it went ----------
// Kept with the settings: the last flight in full, and a line for each of the twelve before. A demo flight is shown but not kept
let looking = false;
function finished() {
  if (!S || S.stage != "empty" || S.reviewed) return;
  const L = L_(S), R = { ...review(S, L), when: S.now, title: [flight.number, [flight.dep?.icao, flight.arr?.icao].filter(Boolean).join(" to ")].filter(Boolean).join(", ") || L.name, craft: `${L.name}, ${LAYOUTS[S.cfg.layout]?.name || ""}` }, past = prefs.past || [];
  R.beside = against(R, past); R.past = past.slice(0, 5); S.reviewed = true;
  keepPrefs({ review: R, ...(demo ? {} : { past: [{ when: R.when, title: R.title, craft: R.craft, mood: R.mood, wait: R.wait }, ...past].slice(0, 12) }) });
  looking = true;
}
function showReview() {
  const el = $("review"), R = prefs.review; looking &&= Boolean(R);
  el.hidden = !looking; $("flight").hidden = looking || !S; $("setup").hidden = looking || Boolean(S);
  if (!looking || el.dataset.was == R.when) return;
  el.dataset.was = R.when;
  const list = (rows, none) => (rows.length ? `<dl>${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join("")}</dl>` : `<p class="mute">${none}</p>`), day = (t) => new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }), B = R.beside, box = (t, x) => (x ? `<section><h3>${t}</h3>${x}</section>` : ""), said = (p, w) => (p ? `<p>${esc(p.name)} in ${p.seat}${w}: <b>${esc(p.why[0].toLowerCase() + p.why.slice(1))}</b></p>` : "");
  el.innerHTML = `<div><div class="head"><span class="big">${R.mood}%</span><div><h2>${R.words}</h2><p class="mute">${esc(R.title)}. ${esc(R.craft)}, ${R.n} passengers</p>${B ? `<p>${B.best ? '<span class="up">Your happiest flight so far.</span> ' : ""}${B.mood ? `<span class="${B.mood > 0 ? "up" : "down"}">${Math.abs(B.mood)} ${Math.abs(B.mood) == 1 ? "point" : "points"} ${B.mood > 0 ? "above" : "below"}</span>` : "The same as"} ${B.of == 1 ? "your last flight" : `the average of your last ${B.of} flights`}</p>` : ""}</div><button type="button" class="pri" data-do="reviewed">Close</button></div>
    <div class="grid">${R.classes.length > 1 ? box("Mood by cabin", list(R.classes.map(([k, v]) => [k, v + "%"]))) : ""}${box("What went down well", list(R.good, "Nothing stood out"))}${box("What did not", list(R.bad, "Nobody had anything to complain about"))}</div>
    <div class="grid">${box("Meals", list([...R.ate, ...(R.meals ? [["Meals and snacks in all", R.meals]] : [])], "None were served"))}${box("Drinks and sales", list([...R.drank, ...(R.drinks ? [["Drinks in all", R.drinks]] : []), ...(R.bought ? [["Things sold", R.bought]] : [])], "Nothing was poured or sold"))}${box("Ran out of", R.out.length ? `<p>${esc(R.out.join(", ").replace(/^./, (c) => c.toUpperCase()))}</p>` : '<p class="mute">Nothing: there was enough of everything</p>')}</div>
    <div class="grid">${box("The crew", list([["Call bells answered", R.calls], ...(R.calls ? [["Average wait", `${R.wait} min`], ["Kept waiting too long", R.slow]] : []), ...(R.calls && B?.wait ? [["Beside your last flights", `${Math.abs(B.wait)} min ${B.wait < 0 ? "quicker" : "slower"}`]] : [])]))}${box("The flight", list([...(R.boarding != null ? [["Boarding", `${R.boarding} min`]] : []), ...(R.air ? [["In the air", `${Math.floor(R.air / 60)} h ${String(R.air % 60).padStart(2, "0")}`]] : []), ...(R.held ? [["Waiting on the ground", `${R.held} min`]] : []), ...(R.arounds ? [["Go-arounds", R.arounds]] : []), ...(R.queasy ? [["Felt ill in the turbulence", R.queasy], ["Of them, were sick", R.sick]] : []), ...(R.rowdy ? [["Refused more alcohol", R.rowdy]] : []), ...(R.diverted ? [["Diverted", R.diverted === true ? "Yes" : `to ${R.diverted}`]] : [])], "Nothing was recorded"))}${box("Two of the passengers", said(R.best, ", pleased") + said(R.worst, ", not so pleased"))}</div>
    ${R.past.length ? `<div class="grid"><section><h3>Your last flights</h3><div class="past">${[{ ...R, now: true }, ...R.past].map((x) => `<div${x.now ? ' class="now"' : ""}><span class="mute">${day(x.when)}</span><span>${esc(x.title)}</span><span class="bar"><i style="width:${x.mood}%"></i></span><b>${x.mood}%</b></div>`).join("")}</div></section></div>` : ""}</div>`;
  el.scrollTop = 0; el.focus({ preventScroll: true });
}
function report(q) {
  const words = q.mood >= 82 ? "a very happy cabin" : q.mood >= 72 ? "a happy cabin" : q.mood >= 60 ? "a fair flight" : "an unhappy cabin", why = {};
  for (const p of S.people) if (p.why) why[p.why] = (why[p.why] || 0) + 1;
  const top = Object.entries(why).sort((a, b) => b[1] - a[1])[0];
  return `Flight over: ${words}, ${q.mood}%.${top ? ` Most said: ${top[0].toLowerCase()}.` : ""}`;
}
document.addEventListener("click", (e) => {
  const k = e.target.closest?.("[data-do]")?.dataset.do;
  if (!k) return;
  if (k == "sound") { keepPrefs({ sound: !prefs.sound }); if (!prefs.sound) voice.stop(); readied = 0; }
  if (k == "natural") { keepPrefs({ natural: !(prefs.natural !== false) }); voice.stop(); voice.state.natural = prefs.natural; readied = 0; }
  else if (k == "smooth") keepPrefs({ smooth: !prefs.smooth });
  else if (k == "measure") { if (testing) { testing = null; say(S, "The check was stopped"); } else measure(); }
  else if (k == "ontop") { keepPrefs({ ontop: !prefs.ontop }); tell(prefs.ontop ? "ontop" : "notontop"); }
  else if (["check", "install"].includes(k)) { if (k == "install") keep(true); return tell(k); }
  else if (k == "updates") { asked = true; updates(); if (!["found", "installing", "checking"].includes(update?.state)) tell("check"); return; }
  else if (k == "later") { asked = false; update = { ...update, state: "idle" }; return updates(); }
  else if (["cabin", "hold", "upper"].includes(k)) { if (layer != k) { layer = k; picked = null; view.y = middle(); view.k = Math.max(L_(S).aisles > 1 ? 0.35 : 0.55, $("view").clientHeight / tall()); setFollow(true); } }
  else if (k == "belt") switchBelts(S, !S.belts);
  else if (k == "auto") switchBelts(S, null);
  else if (k == "unpick") picked = null;
  else if (k == "review") { looking = true; $("review").dataset.was = ""; }
  else if (k == "reviewed") looking = false;
  else if (k == "turn") { S.log.unshift({ t: S.now, text: report(summary(S)), k: "mark" }); press(S, k); loadAirports().then(() => { if (S?.stage == "turn" && !S.turn.next) { nextForm(); panel(); } }); }
  else if (k == "change") { loadAirports(); if (!S.turn.next) nextForm(); editing = true; $("next").dataset.was = ""; }
  else if (k == "divert") { diverting = true; form.arr = null; $("next").dataset.was = ""; loadAirports(); setTimeout(() => $("arr")?.focus(), 0); }
  else if (k == "stay") { diverting = false; $("next").dataset.was = ""; }
  else if (k == "finish") finish();
  else if (k.startsWith("fast")) fast = +k.slice(4);
  else if (k.startsWith("rate")) demo.rate = +k.slice(4);
  else if (k == "new") {
    // (asked twice while people are on board)
    looking = false;
    if (S.stage != "waiting" && S.stage != "empty" && Date.now() - sure > 4000) { sure = Date.now(); e.target.textContent = "Press again to end it"; e.target.closest("#top").dataset.was = ""; setTimeout(header, 4000); return; }
    S = null; demo = null; picked = null; putBy(null); setup();
  } else if (S) press(S, k);
  if (S && ["belt", "auto"].includes(k) && current(0)) { S.belts = S.hand ?? S.belts; }
  panel();
});

// ---------- setting up ----------
function start(f, asDemo = false, kept = null) {
  flight = f;
  demo = asDemo ? { min: 0, rate: 10, at: Date.now() } : null;
  strays = false; diverting = false;
  S = kept || create({ real: true, layout: f.layout, pax: f.pax, quick: f.quick, both: f.both, service: f.service, smoking: Boolean(f.smoking) && smokable(f.layout), number: f.number || "", dep: f.dep?.icao || "", from: city(f.dep), to: city(f.arr), load: f.load, bags: f.bags ?? undefined, cargo: f.cargo });
  env = null; picked = null; last = performance.now();
  view.x = 520; view.k = 0;
  airports = [];
  $("setup").hidden = true; $("setup").innerHTML = ""; $("next").dataset.was = ""; editing = false; $("flight").hidden = false;
  view.k = Math.max(L_(S).aisles > 1 ? 0.35 : 0.55, $("view").clientHeight / tall()); setFollow(true);
  panel(); updates();
}
// A small plan of a cabin, to choose it by: the outline and every seat, in a colour for its class
const KIND = { first: "First", biz: "Business", club: "Club", plus: "Premium Economy", eco: "Economy" };
const classesOf = (k) => { const L = layout(k), n = {}; for (const s of L.seats) n[s.cls] = (n[s.cls] || 0) + 1; return Object.keys(KIND).filter((c) => n[c]).map((c) => [c, L.names?.[c] || (L.suites ? { biz: "Club", plus: "World Traveller Plus", eco: "World Traveller" }[c] : "") || KIND[c], n[c]]); };
const plans = {};
function plan(k) {
  if (plans[k]) return plans[k];
  const L = layout(k), { W } = L, x0 = L.bounds.x0, x1 = L.bounds.x1, nose = Math.min(W * 1.5, L.rows[0].x - x0 + W * 0.2), tail = L.lastX + 90, by = {};
  for (const s of L.seats) (by[s.cls] ||= []).push(`M${(s.x - 24).toFixed(0)} ${s.y.toFixed(0)}h48`);
  return (plans[k] = `<svg viewBox="${x0} -14 ${x1 - x0} ${W + 28}" aria-hidden="true"><path class="hull" d="M${x0} ${W / 2}C${x0 + nose * 0.18} ${W * 0.12} ${x0 + nose * 0.6} 0 ${x0 + nose} 0H${tail}C${tail + (x1 - tail) * 0.5} 0 ${x1 - 60} ${W * 0.36} ${x1} ${W * 0.42}V${W * 0.58}C${x1 - 60} ${W * 0.64} ${tail + (x1 - tail) * 0.5} ${W} ${tail} ${W}H${x0 + nose}C${x0 + nose * 0.6} ${W} ${x0 + nose * 0.18} ${W * 0.88} ${x0} ${W / 2}Z"/>${Object.entries(by).map(([c, d]) => `<path class="${c}" d="${d.join("")}"/>`).join("")}</svg>`);
}
let form = { layout: "a320", pax: 136, number: "", dep: null, arr: null, quick: false, both: false, service: "full", smoking: false, sb: "", mins: null, load: "loose", bags: null, cargo: 900 };
// what the place is called in a sentence: "Nice", not "Nice Cote D'Azur Airport"
const city = (a) => (a ? (a.city || a.name).split(",")[0].replace(/\s*\b(International|Intl|Regional|Municipal|Airport|Airfield)\b.*/i, "").trim() : "");
const place = (a) => a && { icao: a[1], name: a[2], city: a[3], lat: a[5], lon: a[6] };
// (the list of airports is only in memory while there is a form to fill in)
function loadAirports() { return airports.length ? Promise.resolve() : fetch("airports.json").then((r) => r.json()).then((a) => { airports = a; nearest(); if (!S || S.stage == "turn") hints(); }).catch(() => {}); }
const find = (code) => place(airports.find((a) => a[1] == code || a[0] == code));
function nearest() {
  if (S || form.dep || !sim?.ground || !airports.length || sim.lat == null) return;
  let best = null, d = 6;
  for (const a of airports) if (Math.abs(a[5] - sim.lat) < 0.2) { const n = distance(sim, { lat: a[5], lon: a[6] }); if (n < d) { d = n; best = a; } }
  if (best) { form.dep = place(best); const i = $("dep"); if (i && !i.value) { i.value = best[1]; hints(); } }
}
function hints(note) {
  for (const k of ["dep", "arr"]) { const el = $(k + "h"); if (el) el.textContent = form[k] ? `${form[k].name}${form[k].city && !form[k].name.includes(form[k].city) ? `, ${form[k].city}` : ""}` : ($(k)?.value.length || 0) >= 4 ? "Not found: it still works without it" : ""; }
  const el = $("len");
  if (el) { const nm = form.dep && form.arr ? distance(form.dep, form.arr) : 0; el.className = "all hint" + (note?.bad ? " err" : ""); el.textContent = note?.text || (nm ? `${Math.round(nm)} nm, about ${mins(form.mins || flightTime(nm))} in the air` : ""); }
}
const craft = () => LAYOUTS[$("layout")?.value || form.layout]?.aircraft || "a320";
const seatsOf = () => layout($("layout")?.value || form.layout).seats.length;
// what has been filled in, in whichever of the two forms is open
function read() {
  const of = (id, f) => { const e = $(id); if (e) f(e); }, whole = (e, most) => Math.max(0, Math.min(most, Math.round(+e.value) || 0));
  of("number", (e) => (form.number = e.value.trim().toUpperCase())); of("pax", (e) => (form.pax = Math.max(1, Math.min(seatsOf(), Math.round(+e.value) || 1))));
  of("layout", (e) => (form.layout = e.value)); of("service", (e) => (form.service = e.value)); of("both", (e) => (form.both = e.checked)); of("smoking", (e) => (form.smoking = e.checked)); of("quick", (e) => (form.quick = e.checked));
  of("sb", (e) => (form.sb = e.value.trim())); of("load", (e) => (form.load = e.value)); of("bags", (e) => (form.bags = e.value === "" ? null : whole(e, AIRCRAFT[craft()].most[0]))); of("cargo", (e) => (form.cargo = whole(e, AIRCRAFT[craft()].most[1])));
  keepPrefs({ form: { load: form.load, cargo: form.cargo, layout: form.layout, service: form.service, smoking: form.smoking, pax: form.pax, both: form.both, quick: form.quick, sb: form.sb } });
}
// airports to pick from while one is typed
function suggest() {
  for (const k of ["dep", "arr"].filter((k) => $(k))) {
    const input = $(k), close = () => input.parentNode.querySelector(".found")?.remove();
    input.oninput = () => {
      close(); form.mins = null;
      const v = input.value.trim().toLowerCase();
      form[k] = v.length >= 3 ? find(v.toUpperCase()) : null;
      hints();
      if (v.length < 3 || form[k]?.icao.toLowerCase() == v) return;
      const list = airports.filter((a) => a[1].toLowerCase().startsWith(v) || a[3].toLowerCase().startsWith(v) || a[2].toLowerCase().includes(v)).slice(0, 6);
      if (!list.length) return;
      const box = document.createElement("div"); box.className = "found";
      for (const a of list) { const b = document.createElement("button"); b.type = "button"; b.textContent = `${a[1]}  ${a[2]}`; b.onpointerdown = (e) => e.preventDefault(); b.onclick = (e) => { e.preventDefault(); form[k] = place(a); input.value = a[1]; close(); hints(); }; box.append(b); }
      input.after(box);
    };
    input.onblur = (e) => !e.relatedTarget?.closest?.(".found") && close();
  }
}
// the latest SimBrief plan into the form. at: where the aircraft is, for the next flight of a turnaround
async function simbrief(at = null) {
  read();
  if (!form.sb) return { text: "Enter your SimBrief username or Pilot ID first", bad: true };
  hints({ text: "Fetching your latest plan…" });
  try {
    const r = await fetch(`https://www.simbrief.com/api/xml.fetcher.php?${/^\d+$/.test(form.sb) ? "userid" : "username"}=${encodeURIComponent(form.sb)}&json=1`, { signal: AbortSignal.timeout(15000), cache: "no-store" });
    if (!r.ok) throw 0;
    const j = await r.json(), end = (p) => ({ icao: String(p.icao_code), name: String(p.name || p.icao_code), city: "", lat: +p.pos_lat, lon: +p.pos_long }), dep = end(j.origin), arr = end(j.destination);
    if (at && at.icao != dep.icao) return { text: `Your latest plan is still ${dep.icao} to ${arr.icao}, and the aircraft is at ${at.icao}. Make the next one in SimBrief, then press it again`, bad: true };
    // (with the town, where the airport is a known one)
    for (const x of [dep, arr]) x.city = find(x.icao)?.city || "";
    Object.assign(form, { dep, arr, number: `${typeof j.general.icao_airline == "string" ? j.general.icao_airline : ""}${j.general.flight_number || ""}`.slice(0, 10), mins: Math.round(+j.times.est_time_enroute / 60) || null });
    const pax = +(j.weights.pax_count_actual || j.weights.pax_count), type = String(j.aircraft?.icaocode || "");
    if (pax > 0) form.pax = Math.min(pax, layout(form.layout).seats.length);
    const bags = +j.weights.bag_count_actual || +j.weights.bag_count, cargo = +j.weights.freight_added, lb = /lb/i.test(String(j.params?.units)) ? 0.4536 : 1;
    if (bags > 0) form.bags = Math.min(AIRCRAFT[craft()].most[0], bags);
    if (cargo >= 0) form.cargo = Math.min(AIRCRAFT[craft()].most[1], Math.round(cargo * lb));
    return { done: true, text: `${dep.icao} to ${arr.icao}, ${form.pax} passengers.${pax > form.pax ? ` The plan has ${pax}, more than this cabin's seats.` : ""}${type && !AIRCRAFT[craft()].icao.test(type) ? ` The plan is for a ${type}, shown here as ${/^[AE]/.test(AIRCRAFT[craft()].name) ? "an" : "a"} ${AIRCRAFT[craft()].name}.` : ""}` };
  } catch { return { text: "No plan could be fetched. Check the name, and that you have made a plan", bad: true }; }
}
const airTime = () => form.mins || (form.dep && form.arr ? flightTime(distance(form.dep, form.arr)) : null);

// ---------- the next flight of a turnaround ----------
let editing = false, sbNote = null;
// where the aircraft stands: as X-Plane has it, or where the last flight was going
function here() {
  let best = null, d = 6;
  if (!demo && fresh() && sim.ground && sim.lat != null) for (const a of airports) if (Math.abs(a[5] - sim.lat) < 0.2) { const n = distance(sim, { lat: a[5], lon: a[6] }); if (n < d) { d = n; best = a; } }
  return best ? (flight.arr?.icao == best[1] ? flight.arr : place(best)) : flight.arr;
}
function nextForm() {
  const at = here();
  Object.assign(form, { dep: at, arr: flight.dep && flight.dep.icao != at?.icao ? flight.dep : null, number: "", bags: null, mins: null, layout: S.cfg.layout, service: S.cfg.service, pax: Math.min(form.pax || S.people.length, S.people.length || 1), both: S.cfg.both, quick: S.cfg.quick, load: S.cfg.load, cargo: S.cfg.cargo ?? 900 });
  editing = true; sbNote = null; $("next").dataset.was = "";
}
function confirmNext() {
  read();
  flight = { ...form, mins: airTime() };
  strays = false;
  nextFlight(S, { real: true, meant: null, pax: form.pax, both: form.both, quick: form.quick, dep: form.dep?.icao || "", from: city(form.dep), to: city(form.arr), number: form.number, load: form.load, bags: form.bags ?? undefined, cargo: form.cargo });
  if (demo) demo = { ...demo, min: 0, at: S.now };
  editing = false; picked = null; airports = []; $("next").dataset.was = "";
  keep(); panel();
}
// (drawn again only when it changes, so nothing is lost while it is typed in)
function next() {
  const el = $("next");
  if (diverting && !["climb", "cruise", "descent", "approach"].includes(S.stage)) diverting = false;
  if (diverting) {
    el.hidden = false;
    if (el.dataset.was == "divert") return;
    el.dataset.was = "divert";
    el.innerHTML = '<form autocomplete="off"><div class="row"><b>Divert to</b><label>Airport<input id="arr" placeholder="ICAO code or city" /></label><button class="pri">Tell the cabin</button><button type="button" data-do="stay">Cancel</button></div><p id="arrh" class="hint"></p></form>';
    suggest();
    el.querySelector("form").onsubmit = (e) => { e.preventDefault(); if (form.arr) divertTo(form.arr); else $("arrh").textContent = "Pick an airport from the list first"; };
    return;
  }
  el.hidden = S.stage != "turn";
  if (el.hidden) { el.dataset.was = ""; el.innerHTML = ""; return; }
  const state = editing ? "form" : `set ${S.people.length} ${flight.number} ${flight.arr?.icao}`;
  if (el.dataset.was == state) return;
  el.dataset.was = state;
  if (!editing) {
    el.innerHTML = S.turn.next ? `<span class="grow"><span class="mute">Next flight</span> <b>${esc([flight.number, [flight.dep?.icao, flight.arr?.icao].filter(Boolean).join(" to ")].filter(Boolean).join(", ") || "A320")}</b>, ${S.people.length} passengers${sbNote ? `<span class="mute"> ${esc(sbNote)}</span>` : ""}</span><button type="button" data-do="change">Change</button>` : '<span class="grow mute">No next flight yet</span><button type="button" class="pri" data-do="change">Add the next flight</button>';
    return;
  }
  el.innerHTML = `<form autocomplete="off"><div class="row"><b>Next flight${form.dep ? ` from ${esc(form.dep.icao)}` : ""}</b><input id="sb" aria-label="SimBrief username or Pilot ID" placeholder="SimBrief username or Pilot ID" value="${esc(form.sb)}" /><button type="button" id="sbgo" class="pri">Import from SimBrief</button></div>
    <div class="row"><label>To<input id="arr" value="${esc(form.arr?.icao || "")}" placeholder="ICAO code or city" /></label><label>Flight number<input id="number" value="${esc(form.number)}" maxlength="10" placeholder="Optional" /></label><label>Passengers<input id="pax" type="number" min="1" max="${seatsOf()}" value="${form.pax}" required /></label><label>Checked bags<input id="bags" type="number" min="0" max="${AIRCRAFT[craft()].most[0]}" value="${form.bags ?? ""}" placeholder="Worked out" /></label><label>Cargo, kg<input id="cargo" type="number" min="0" max="${AIRCRAFT[craft()].most[1]}" value="${form.cargo}" /></label><button>Confirm</button></div><p id="len" class="hint"></p></form>`;
  suggest();
  el.querySelector("form").onsubmit = (e) => { e.preventDefault(); sbNote = null; confirmNext(); };
  $("sbgo").onclick = async () => {
    const leg = S, note = await simbrief(form.dep);
    if (S != leg || S.stage != "turn" || !editing) return;
    if (!note.done) return hints(note);
    // (straight on with it: it can still be changed until boarding)
    for (const id of ["arr", "number", "pax", "bags", "cargo"]) $(id)?.remove();
    sbNote = /more than|shown here/.test(note.text) ? note.text.replace(/^[^.]*\. /, "") : null;
    confirmNext();
  };
  hints();
}

function setup() {
  loadAirports();
  $("flight").hidden = true;
  const el = $("setup"), seats = layout(form.layout).seats.length;
  el.hidden = false;
  el.innerHTML = "";
  el.innerHTML = `<form autocomplete="off"><h2>Live Cabin</h2>
    <div class="all row"><input id="sb" aria-label="SimBrief username or Pilot ID" placeholder="SimBrief username or Pilot ID" value="${esc(form.sb)}" /><button type="button" id="sbgo">Fill in from SimBrief</button></div>
    <label>From<input id="dep" value="${esc(form.dep?.icao || "")}" placeholder="ICAO code or city" /><span class="hint" id="deph"></span></label>
    <label>To<input id="arr" value="${esc(form.arr?.icao || "")}" placeholder="ICAO code or city" /><span class="hint" id="arrh"></span></label>
    <label>Flight number<input id="number" value="${esc(form.number)}" maxlength="10" placeholder="Optional" /></label>
    <label>Passengers<input id="pax" type="number" min="1" max="${seats}" value="${Math.min(form.pax, seats)}" required /></label>
    <label class="all">Aircraft<select id="craft">${["Airbus", "Boeing", "Embraer"].map((maker) => `<optgroup label="${maker}">${Object.entries(AIRCRAFT).filter(([, a]) => a.name.startsWith(maker)).sort((a, b) => a[1].name.localeCompare(b[1].name, "en", { numeric: true })).map(([k, { name: w }]) => { const n = choices(k).length; return `<option value="${k}"${k == craft() ? " selected" : ""}>${w}${n > 1 ? ` (${n} cabins)` : ""}</option>`; }).join("")}</optgroup>`).join("")}</select></label>
    <fieldset class="all cabins"><legend>Cabin</legend>${choices(craft()).map((k) => `<label class="cabin"><input type="radio" name="cabin" value="${k}"${k == form.layout ? " checked" : ""} /><span class="n">${esc(LAYOUTS[k].name)}</span><b>${layout(k).seats.length} seats</b>${plan(k)}<span class="cls">${classesOf(k).map(([c, name, n]) => `<span><i class="${c}"></i>${n} ${esc(name)}</span>`).join("")}</span></label>`).join("")}<input type="hidden" id="layout" value="${form.layout}" /></fieldset>
    <label class="all">Type of airline<select id="service">${Object.entries(AIRLINES).map(([k, w]) => `<option value="${k}"${k == form.service ? " selected" : ""}>${w}</option>`).join("")}</select></label>
    <label>Checked bags<input id="bags" type="number" min="0" max="${AIRCRAFT[craft()].most[0]}" value="${form.bags ?? ""}" placeholder="Worked out for you" /></label>
    <label>Cargo, kg<input id="cargo" type="number" min="0" max="${AIRCRAFT[craft()].most[1]}" value="${form.cargo}" /></label>
    <label class="all"${AIRCRAFT[LAYOUTS[form.layout]?.aircraft || "a320"].wide || AIRCRAFT[LAYOUTS[form.layout]?.aircraft || "a320"].loose ? " hidden" : ""}>Hold<select id="load">${Object.entries(LOADS).map(([k, w]) => `<option value="${k}"${k == form.load ? " selected" : ""}>${w}</option>`).join("")}</select></label>
    <label class="tick"${AIRCRAFT[LAYOUTS[form.layout]?.aircraft || "a320"].one ? " hidden" : ""}><input type="checkbox" id="both"${form.both ? " checked" : ""} /> ${AIRCRAFT[LAYOUTS[form.layout]?.aircraft || "a320"].wide ? "Board by doors 1 and 2" : "Use the aft door too"}</label>${smokable(form.layout) ? `
    <label class="tick"><input type="checkbox" id="smoking"${form.smoking ? " checked" : ""} /> Smoking permitted, as it was then</label>` : ""}
    <label class="tick"><input type="checkbox" id="quick"${form.quick ? " checked" : ""} /> Quick boarding and loading</label>
    <p id="len" class="all hint"></p>
    <div class="all row begin"><button class="pri">Open the cabin</button><button type="button" id="demo">Try a demo flight</button>${prefs.review ? '<button type="button" data-do="review">Your last flight</button>' : ""}</div>
    <details class="all mute" id="about"><summary>Licences and credits</summary><pre></pre></details></form>`;
  $("about").ontoggle = async () => { const p = $("about").querySelector("pre"); if (!p.textContent) p.textContent = await fetch("third-party.txt").then((r) => r.text()).catch(() => ""); };
  suggest();
  $("craft").onchange = () => {
    const to = $("craft").value; read();
    form.layout = choices(to)[0]; form.pax = AIRCRAFT[to].pax; form.both = Boolean(AIRCRAFT[to].wide); form.cargo = AIRCRAFT[to].cargo;
    setup(); $("craft").focus();
  };
  // (with as many on board as before, for its size)
  el.querySelector(".cabins").onchange = (e) => { const to = $("layout").value = e.target.value, was = layout(form.layout).seats.length, n = layout(to).seats.length, full = Math.min(1, (+$("pax").value || 1) / was); $("pax").max = n; $("pax").value = Math.max(1, Math.round(full * n)); form.layout = to; };
  $("sbgo").onclick = () => simbrief().then((note) => { if (note.done) setup(); hints(note); });
  el.querySelector("form").onsubmit = (e) => { e.preventDefault(); read(); start({ ...form, mins: airTime() }); };
  $("demo").onclick = () => { read(); start({ ...form, number: "DEMO", dep: find("EGKK"), arr: find("LFMN"), mins: 95 }, true); press(S, "board"); };
  hints(); header(); nearest(); updates();
}

// ---------- updates ----------
// only in the app's own window, which does the looking and the installing (src/App/Updater.cs)
// (during a flight the bar only shows when asked for, or when there is a new version)
let update = null, asked = false;
function updates() {
  const el = $("update"), u = update;
  el.hidden = !shell || !u || (Boolean(S) && !asked && !["found", "installing", "failed"].includes(u.state));
  if (el.hidden) return;
  const words = { idle: "", checking: "Looking for a new version…", newest: "You have the newest version.", found: `Version ${esc(u.version)} is ready.${u.words ? ` ${esc(u.words)}` : ""}`, installing: "Updating. Live Cabin closes and opens again by itself…", failed: `${esc(u.words)}.` }[u.state] || "";
  put("update", `<span class="grow"><span class="mute">Live Cabin ${esc(u.current)}</span> ${words}</span>${u.state == "found" ? '<button type="button" class="pri" data-do="install">Update now</button><button type="button" data-do="later">Later</button>' : ""}${["idle", "newest", "failed"].includes(u.state) ? '<button type="button" data-do="check">Check for updates</button>' : ""}${S && asked && ["idle", "newest", "failed"].includes(u.state) ? '<button type="button" data-do="later">Close</button>' : ""}${S && u.state == "found" ? '<span class="mute">Your flight carries on where it is.</span>' : ""}`);
}
shell?.addEventListener("message", (e) => { if (e.data?.update) { update = e.data.update; if (update.state == "failed" && renewing) { renewing = false; if (demo) putBy(null); } updates(); } });

// ---------- the start ----------
Object.assign(form, prefs.form);
// (the standard cabins came later than the choice some have saved: once, that goes to the standard one of the same aircraft)
if (prefs.form && !prefs.standard) { const seats = (id) => layout(id).seats.length, to = choices(LAYOUTS[form.layout]?.aircraft || "a320")[0]; form.pax = Math.max(1, Math.round(Math.min(1, form.pax / seats(form.layout)) * seats(to))); form.layout = to; }
keepPrefs({ standard: true });
pointers();
tell(prefs.ontop ? "ontop" : "notontop");
// Versions up to 1.3.0 could end up at another address on this PC after an update, and what a page puts by stays with its address. Just after
// an update from one of those the app answers at those addresses too, for a page that hands over what is there
const elsewhere = async () => {
  const ports = shell ? await fetch("/old.json", { cache: "no-store", signal: AbortSignal.timeout(4000) }).then((r) => (r.ok ? r.json() : [])).catch(() => []) : window.oldPorts || [];
  return Promise.all(ports.map((port) => new Promise((done) => {
    const f = document.createElement("iframe"), from = `http://127.0.0.1:${port}`, end = (x) => { removeEventListener("message", got); f.remove(); done(x); };
    const got = (e) => { if (e.source == f.contentWindow && e.origin == from) try { end(JSON.parse(e.data)); } catch { end(null); } };
    addEventListener("message", got); setTimeout(end, 3000, null);
    f.hidden = true; f.src = `${from}/old.html?${location.port}`; document.body.append(f);
  })));
};
// the newest of those that were put by
const kept = await (async () => {
  const mine = store.get(KEPT), file = shell ? await fetch("/kept.json", { cache: "no-store", signal: AbortSignal.timeout(4000) }).then((r) => (r.ok ? r.json() : null)).catch(() => null) : null;
  return [file, mine, ...(await elsewhere())].filter((x) => x?.S && x.at).sort((a, b) => b.at - a.at)[0];
})();
if (kept?.S && Date.now() - kept.at < 12 * 36e5) {
  // (should it not carry over from the version before, the same flight with a new cabin, which joins it wherever it is)
  start(kept.flight, false, resume(kept.S));
  if (kept.demo) { demo = { ...kept.demo, at: Date.now() }; putBy(null); header(); }
} else setup();
pull(); setInterval(pull, 2000);
tell("hello"); tell("look");
turn();
// for tests
window.livecabin = { memory, get S() { return S; }, get demo() { return demo; }, get env() { return env; }, press: (k) => press(S, k), run(sec) { for (let i = 0; i < sec; i++) { const c = current(1 / (demo?.rate || 1)); if (c) step(S, 1, (env = c[0])); } } };
