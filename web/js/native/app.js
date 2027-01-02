// The app without a web page: what is on the screen is described here, and drawn by the app itself (native/). It calls what is in globalThis.app, and
// then take() gives what has changed in each part of the window, and what the app is to do.
import "./host.js";
import { HIM } from "../airlines.js";
import { DEFS } from "../draw/art.js";
import { L_ } from "../basis.js";
import { waveName } from "../boarding.js";
import { action, overtake, press, step, summary, switchBelts } from "../cabin.js";
import { ageWords } from "../children.js";
import { draw, forget } from "../draw/draw.js";
import { again, memory } from "../draw/pictures.js";
import { wrap } from "../draw/scene.js";
import { divert, tieOf, waitsFor, wet } from "../events.js";
import { demoAt, distance, flightTime, fromSim } from "../feed.js";
import { create, nextFlight, resume } from "../flight.js";
import { AIRLINES } from "../food.js";
import { compsOf, LOADS, weights, whereIs } from "../hold.js";
import { calls, callText } from "../landing.js";
import { above, ABOVE, choices, layout, LAYOUTS, smokable } from "../layout.js";
import { cast, lines, sentences } from "../lines.js";
import { memberOf, upgraded } from "../members.js";
import { about, mind } from "../personality.js";
import { alternates, city } from "../places.js";
import { against, review } from "../review.js";
import { stageName } from "../stages.js";
import { tripFor } from "../trips.js";
import { catered, trolleysOf, turnBusy } from "../turnaround.js";
import { begin, buffer, Canvas, end, lost, strings } from "./canvas.js";

const view$ = new Canvas(1);
const strip$ = new Canvas(2);
const messages = [];
const tell = (k, v = "") => messages.push([k, v]);
const prefs = { sound: false, ontop: true, smooth: false };
const keepPrefs = (x) => {
  Object.assign(prefs, x);
  tell("prefs", JSON.stringify(prefs));
};
let asks = 0;
const asking = new Map();
// something only the app can fetch: null where it could not
const ask = (what, arg = "") =>
  new Promise((r) => {
    asking.set(++asks, r);
    tell("ask", [asks, what, arg].join("\n"));
  });
let layer = "cabin",
  diverting = false,
  S = null,
  flight = null,
  sim = null,
  simAt = 0,
  link = "off",
  demo = null,
  env = null,
  last = 0,
  picked = null,
  airports = [];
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
  cv990: { name: "Convair 990A", most: [190, 4000], pax: 92, cargo: 600, icao: /^CV?-?990?/, loose: true },
  b762: { name: "Boeing 767-200", most: [330, 11000], pax: 185, cargo: 3500, icao: /^B762/, wide: true },
  b763: { name: "Boeing 767-300", most: [420, 14000], pax: 205, cargo: 5000, icao: /^B76/, wide: true },
  a346: { name: "Airbus A340-600", most: [560, 24000], pax: 275, cargo: 9000, icao: /^A34/, wide: true },
  a339: { name: "Airbus A330-900", most: [520, 20000], pax: 250, cargo: 8000, icao: /^A33/, wide: true },
  b747: { name: "Boeing 747-200", most: [560, 20000], pax: 300, cargo: 6000, icao: /^B74/, wide: true },
  b772: { name: "Boeing 777-200", most: [480, 18000], pax: 260, cargo: 8000, icao: /^B77[2L]/, wide: true },
  b77w: { name: "Boeing 777-300", most: [700, 24000], pax: 310, cargo: 10000, icao: /^B77[3W]/, wide: true },
};
const bounds = () => L_(S).bounds;
const tall = () => L_(S).W + 60;
const middle = () => L_(S).W / 2;
const view = { x: 600, y: 185, k: 0.8, follow: true };
// ---------- X-Plane ----------
const fresh = () => sim && Date.now() - simAt < 20e3;
const GROUND = () => ({
  phase: "gate",
  alt: 0,
  agl: 0,
  gs: 0,
  vs: 0,
  belts: null,
  bump: 0,
  engines: false,
  dark: false,
  toGo: 90,
  total: flight?.mins || 90,
  now: Date.now(),
});
// what the cabin goes by now, and how fast; null while it has to wait
function current(dt) {
  if (demo) {
    if (!["waiting", "boarding", "turn"].includes(S.stage) && !(S.stage == "ready" && !S.pushed && !S.go && demo.min < 1))
      demo.min += (dt * demo.rate) / 60;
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
const atGate = () =>
  S &&
  ["waiting", "boarding", "ready", "parked", "leaving", "empty", "turn"].includes(S.stage) &&
  (["boarding", "leaving"].includes(S.stage) || turnBusy(S) || ["loading", "unloading"].includes(S.hold.st));
function finish() {
  const c = current(1);
  for (let i = 0; c && i < 9000 && atGate(); i++) step(S, 1, (env = c[0]));
  fast = 1;
}
// (when there was last a reading to go by: after a gap the cabin catches up with the aircraft)
let went = -1e9;
function advance() {
  const now = performance.now(),
    dt = Math.min(120, (now - last) / 1000);
  last = now;
  if (!S) return;
  const c = current(dt);
  if (!c) return;
  env = c[0];
  if (!demo && fresh()) {
    if (now - went > 60e3) overtake(S, env);
    went = now;
    strayed();
  }
  if (demo || !atGate()) fast = 1;
  step(S, dt * c[1] * fast, env);
  for (const e of S.events.splice(0)) {
    if (e.ready && prefs.tell !== false)
      tell(
        "notify",
        `${prefs.sound ? "" : "chime"}\nGood to go\n${title() ? `${title()}: ` : ""}everyone is on board, the hold is closed and the doors are armed.`,
      );
    speak(e);
  }
}
// about to land a long way from where the flight was going: it has been diverted, to the airport ahead
let strays = false;
function strayed() {
  if (strays || S.stage != "approach" || !S.cruised || !flight.arr || !(env.left > 45) || !(env.agl < 3500)) return;
  strays = true;
  loadAirports().then(() => {
    let best = null,
      d = 25;
    for (const a of airports)
      if (Math.abs(a[5] - sim.lat) < 0.6) {
        const n = distance(sim, { lat: a[5], lon: a[6] });
        if (n < d) {
          d = n;
          best = a;
        }
      }
    airports = [];
    if (best && S) divertTo(place(best), true);
  });
}
function divertTo(a, auto = false) {
  diverting = false;
  if (!S || !a || a.icao == flight.arr?.icao) return;
  if (divert(S, city(a), auto)) {
    flight = { ...flight, arr: a, meant: flight.meant || flight.arr };
    strays = true;
    keep();
  }
}
let shown = 0,
  keptAt = 0,
  renewing = false;
let held_ = null;
function putBy(x) {
  held_ = x ? JSON.stringify(x) : "";
  tell("keep", "");
}
// the flight as it is now, for when the app is opened again. A demo is only kept through an update
function keep(update = false) {
  renewing ||= update;
  keptAt = Date.now();
  if (S && (!demo || renewing)) putBy({ S, flight, demo, at: keptAt });
}
// Drawn as smoothly as the screen while this is in front, and about 15 times a second behind X-Plane (or 30, with Smooth on). A frame that would look
// the same is not drawn again (draw.js)
let touched = -1e9,
  front = true,
  idle = 0,
  stripAt = -1e9,
  stripNew = false,
  beat = 1000 / 60;
const now = () => performance.now();
const behind = () => !front && now() - touched > 1500;
function pause() {
  // (in step with the screen: every picture it shows, or on a quick one every second or third, about 60 a second, and up to 144 under the hand)
  const each = (ms) => {
    const n = Math.max(1, Math.round(ms / beat));
    return n > 1 ? n * beat * 0.995 : beat * 0.85;
  };
  if (now() - touched < 1500) return each(6.9);
  if (behind()) return idle > 3 ? 130 : prefs.smooth ? 32 : 65;
  return idle > 3 ? 50 : each(16.7);
}
// ---------- sound ----------
// (whoever is in charge of the cabin speaks for the crew, and the captain for the flight deck)
const voiceOf = (deck) => {
  const him = HIM.has(S.crew[0]?.name.split(" ")[0]);
  return [cast({ deck, him, us: ["rp747", "aa990"].includes(S.cfg.layout), seed: S.luck }), deck ? "deck" : him ? "him" : "her"];
};
function speak(e) {
  if (prefs.sound && S) {
    const [voice, plain] = voiceOf(e.deck);
    tell("speak", JSON.stringify({ voice, plain, text: e.text, parts: sentences(e.text) }));
  }
}
// everything that can be said on this flight is made into sound before it leaves, and again only when it is another one (src/App/Voice.cs)
let voiced = "",
  making = "";
function ready() {
  const key =
    prefs.sound && S && S.stage != "empty"
      ? [S.luck, S.cfg.layout, S.cfg.service, S.cfg.meant || S.cfg.to, S.crew[0]?.name, S.cfg.smoking].join("|")
      : "";
  if (key == voiced) return;
  voiced = key;
  if (!key) return tell("voices", "");
  // (with where it may have to go instead, by name)
  const mine = S,
    go = () => {
      if (S == mine && key == voiced)
        tell(
          "voices",
          lines(S, flight.mins || (flight.dep && flight.arr ? flightTime(distance(flight.dep, flight.arr)) : 0))
            .map(([t, deck]) => voiceOf(deck)[0] + "\t" + t)
            .join("\n"),
        );
    };
  const way = `${flight.dep?.icao || ""} ${(flight.meant || flight.arr)?.icao || ""}`;
  if (S.way == way) return go();
  S.way = way;
  S.alts = null;
  if (!flight.arr) return go();
  loadAirports().then(() => {
    if (S != mine) return;
    S.alts = airports.length ? alternates(flight.dep, flight.meant || flight.arr, airports, distance) : null;
    if (!diverting && !editing) airports = [];
    go();
  });
}
// ---------- the drawing ----------
const who = (id) =>
  id &&
  (S.crew.find((c) => c.id == id) || S.turn?.staff.find((c) => c.id == id) || S.people.find((p) => p.id == id) || S.pilots?.find((p) => p.id == id));
const least = () => Math.max(0.12, Math.min(view$.clientWidth / (bounds().x1 - bounds().x0), view$.clientHeight / (tall() + 10)));
function hold() {
  const c = view$;
  view.k = Math.min(3.2, Math.max(least(), view.k));
  const hx = c.clientWidth / 2 / view.k,
    hy = c.clientHeight / 2 / view.k,
    mid = (a, b, h, v) => (b - a <= 2 * h ? (a + b) / 2 : Math.min(b - h, Math.max(a + h, v)));
  view.x = mid(bounds().x0, bounds().x1, hx, view.x);
  if (layer == "hold") return void (view.y = mid(Object.values(S.hold.doors).some(Boolean) ? -270 : bounds().y0, bounds().y1, hy, view.y));
  view.y = mid(S.turn?.truck ? -330 : bounds().y0, bounds().y1 + (L_(S).board.some((d) => S.door[d]) ? 90 : 0), hy, view.y);
}
// where somebody is along the aircraft, on whichever deck
const flat = (p) => (above(p.x) ? p.x - ABOVE : p.x);
// where the most is going on
function interest() {
  if (layer == "hold") {
    const x = S.hold.items.find((x) => x.id == picked),
      at = compsOf(S).find((c) => S.hold.doors[c.id] && S.hold.items.some((x) => x.comp == c.id && x.st == "go"));
    return x && x.x != null ? [x.x, x.y] : at ? [at.door + 110, 60] : null;
  }
  const p = who(picked),
    up = p && (p.deck || above(p.x));
  if (layer == "upper") return [up ? flat(p) : L_(S).upper?.bar ? 930 : 1060, middle()];
  // (whoever is upstairs is looked for at the foot of the stairs)
  if (up) return [...L_(S).upper.foot];
  if (p && p.st != "gone" && p.st != "out") return [p.x, p.y];
  if (S.stage == "boarding" || S.stage == "leaving") {
    const list = S.people.filter((p) => ["stow", "stand", "shuffle"].includes(p.st) && !above(p.x));
    return [list.length ? list.reduce((a, p) => a + p.x, 0) / list.length : 400, middle()];
  }
  if (S.stage == "turn") {
    const k = S.turn.staff.find((x) => x.item == "clean") || S.crew.find((x) => x.item == "clean");
    return S.turn.truck ? [L_(S).doors.find((d) => d.id == S.turn.truck.door).x, 30] : k ? [k.x, middle()] : null;
  }
  if (S.carts.length) return [(S.carts.find((c) => !above(c.x)) || S.carts[0]).x, middle()];
  if (S.demo && !S.demo.over) return [500, middle()];
  const below = S.crew.filter((c) => !above(c.x)),
    call = below.find((c) => c.job == "call" || c.job == "secure") || below.find((c) => c.path.length);
  return call ? [call.x, middle()] : null;
}
function paint(t) {
  // (the same pace of following however often it is drawn)
  const past = Math.min(400, t - shown),
    ease = 1 - Math.exp(-past / 1100),
    was = [view.x, view.y, view.k];
  shown = t;
  const c = view$,
    s = strip$;
  let same;
  // wide enough for the loaders beside the aircraft while they are at work
  if (view.follow && !view.own && layer == "hold")
    view.k += (c.clientHeight / (Object.values(S.hold.doors).some(Boolean) ? tall() + 230 : tall()) - view.k) * Math.min(1, ease * 1.7);
  if (view.follow && !view.own && layer == "cabin" && (S.turn || view.wide)) {
    const to = c.clientHeight / (S.turn?.truck ? tall() + 330 : tall());
    view.k += (to - view.k) * ease;
    view.wide = Boolean(S.turn) || Math.abs(to - view.k) > 0.01;
  }
  if (view.follow) {
    const to = interest();
    if (to) {
      view.x += (to[0] - view.x) * ease;
      view.y += (to[1] - view.y) * ease;
    }
  }
  glide(Math.min(past, 60));
  slide(Math.min(past, 60));
  if (c.clientWidth) {
    hold();
    if (Math.abs(view.k - was[2]) > view.k * 0.002) zoomed = t;
    same = draw(c, S, view, { t, picked, layer, calm: behind(), zooming: t - zoomed < 170 });
  }
  view.settling = Math.abs(view.x - was[0]) + Math.abs(view.y - was[1]) + Math.abs(view.k - was[2]) * 100 > 0.6;
  if (s.clientWidth && t - stripAt > (t - touched < 1500 ? 90 : behind() ? 1000 : 300)) {
    stripAt = t;
    stripNew = true;
    const k = Math.min(s.clientWidth / (bounds().x1 - bounds().x0 + 40), s.clientHeight / tall()),
      h = c.clientWidth / 2 / view.k;
    draw(
      s,
      S,
      { x: (bounds().x0 + bounds().x1) / 2, y: middle(), k },
      { lod: true, layer, t, frame: { x0: Math.max(bounds().x0, view.x - h), x1: Math.min(bounds().x1, view.x + h) } },
    );
  }
  return same;
}
const setFollow = (on) => {
  view.follow = on;
  view.fling = view.to = view.slid = null;
  if (on) view.own = false;
};
const at = (px, py) => [view.x + (px - view$.clientWidth / 2) / view.k, view.y + (py - view$.clientHeight / 2) / view.k];
// (it glides to where it is going, and what was under the pointer stays there)
function zoom(by, px = view$.clientWidth / 2, py = view$.clientHeight / 2) {
  view.own = true;
  const k = Math.min(3.2, Math.max(least(), (view.goal?.k || view.k) * by));
  view.goal = { k, px, py, at: at(px, py) };
}
function glide(past) {
  const g = view.goal;
  if (!g) return;
  g.k = Math.max(least(), g.k);
  view.k *= (g.k / view.k) ** (1 - Math.exp(-past / 60));
  if (Math.abs(g.k / view.k - 1) < 0.004) {
    view.k = g.k;
    view.goal = null;
  }
  if (g.at) {
    view.x = g.at[0] - (g.px - view$.clientWidth / 2) / view.k;
    view.y = g.at[1] - (g.py - view$.clientHeight / 2) / view.k;
  }
  zoomed = shown;
}
// what was thrown goes on for a moment, and a place pressed on the strip is gone to, not jumped to
function slide(past) {
  const f = view.fling,
    to = view.to;
  if (f) {
    view.x -= (f[0] * past) / view.k;
    view.y -= (f[1] * past) / view.k;
    const k = Math.exp(-past / 190);
    f[0] *= k;
    f[1] *= k;
    touched = shown;
    if (Math.hypot(...f) < 0.02) view.fling = null;
  }
  // (not past the end of the aircraft)
  if (to != null && view.slid != null && Math.abs(view.x - view.slid) * view.k > 0.5) view.to = null;
  else if (to != null) {
    view.x += (to - view.x) * (1 - Math.exp(-past / 75));
    touched = shown;
    if (Math.abs(to - view.x) * view.k < 0.5) {
      view.x = to;
      view.to = null;
    }
  }
  view.slid = view.to == null ? null : view.x;
}
let zoomed = -1e9;
function pickAt(px, py) {
  const [x, y] = at(px, py);
  let best = null,
    d = Math.max(30, 15 / view.k);
  if (layer == "hold") {
    // (the top one of a stack)
    const hit = S.hold.items
      .filter((i) => ["in", "go"].includes(i.st) && Math.abs(i.x - x) < i.w / 2 + 3 && Math.abs(i.y - y) < i.h / 2 + 3)
      .sort((a, b) => (b.to.k || 0) - (a.to.k || 0))[0];
    picked = !hit || hit.id == picked ? null : hit.id;
    return;
  }
  for (const p of [...(S.turn?.staff || []), ...S.crew, ...(S.pilots || []), ...S.people])
    if (!p.hidden && Boolean(p.deck || above(p.x)) == (layer == "upper") && !["out", "gone"].includes(p.st)) {
      const q = Math.hypot(flat(p) - x, p.y - y);
      if (q < d) {
        d = q;
        best = p.id;
      }
    }
  picked = best == picked ? null : best;
  if (picked) {
    const own = view.own;
    setFollow(true);
    view.own = own;
  }
}
function look(l) {
  layer = l;
  picked = null;
  view.goal = null;
  view.y = middle();
  view.k = Math.max(L_(S).aisles > 1 ? 0.35 : 0.55, view$.clientHeight / tall());
  setFollow(true);
}
// ---------- the words ----------
// Each part of the window in lines and buttons. A button is [do, words, look, hint], where look is any of p (the main one), o (on), b (the belt sign), x (not now)
const mins = (m) => (m >= 60 ? `${Math.floor(m / 60)} h ${String(Math.round(m) % 60).padStart(2, "0")}` : `${Math.max(0, Math.round(m))} min`);
const clock = (t) => new Date(t).toISOString().slice(11, 16);
const title = (f = flight) => [f.number, [f.dep?.icao, f.arr?.icao].filter(Boolean).join(" to ")].filter(Boolean).join(", ");
let sure = 0,
  diaryOpen = false,
  looking = false,
  editing = false,
  sbNote = null,
  update = null,
  asked = false;
function header() {
  const l = demo
    ? ["wait", "Demo flight"]
    : fresh()
      ? ["on", `X-Plane${sim.paused ? ", paused" : ""}`]
      : ["wait", link == "loading" ? "X-Plane: load a flight" : "Waiting for X-Plane"];
  return {
    name: S ? title() || L_(S).name : "Live Cabin",
    stage: S ? stageName(S) : "",
    link: l,
    buttons: [
      ...(demo ? [1, 10, 30].map((r) => ["rate" + r, r + "×", demo.rate == r ? "o" : ""]) : []),
      ...(prefs.sound && making ? [["#", making]] : []),
      ["sound", "Sound", prefs.sound ? "o" : "", "Read the announcements aloud"],
      ...(prefs.sound ? [["~", "volume", String(Math.round((prefs.volume ?? 0.8) * 100)), "How loud"]] : []),
      ...(S ? [["new", Date.now() - sure < 4000 ? "Press again to end it" : "New flight", ""]] : []),
      ["more", "More", "", "Settings, updates and help"],
    ],
    menu: [
      ["ontop", "Keep on top of other windows", prefs.ontop ? "o" : ""],
      ["smooth", "Smoother behind X-Plane (30 a second)", prefs.smooth ? "o" : ""],
      ["tell", "Tell me when it is good to go", prefs.tell === false ? "" : "o"],
      ["-"],
      ["updates", "Check for updates", ""],
      ["report", "Report a problem", ""],
      ["about", "Licences and credits", ""],
    ],
  };
}
const landing = (a) =>
  !calls(S).length || calls(S).every((n) => S.told[n])
    ? []
    : [
        ["#", "Minutes to landing"],
        ...calls(S).map((n) => [
          "m" + n,
          `${S.told[n] ? "✓ " : ""}${n}`,
          (a?.[0] == "m" + n ? "p" : "") + (S.told[n] ? "x" : ""),
          callText(n).join(". "),
        ]),
      ];
const hurry = () =>
  !atGate()
    ? []
    : [
        ...(demo ? [] : [["#", "Speed"], ...[1, 5, 20].map((r) => ["fast" + r, r + "×", fast == r ? "o" : ""])]),
        [
          "finish",
          { boarding: "Finish boarding", leaving: "Everyone off now", turn: "Finish turnaround" }[S.stage] ||
            (S.hold.st == "loading" ? "Finish loading" : "Finish unloading"),
          "",
        ],
      ];
const flying = () => ["climb", "cruise", "descent", "approach"].includes(S.stage);
function acts(a, q) {
  const flying_ = flying(),
    waits = !demo && !fresh() && !["waiting", "boarding", "ready", "leaving", "empty", "turn"].includes(S.stage);
  const atStand = S.stage == "ready" && !S.pushed;
  const note = waits
    ? "No reading from X-Plane, so the cabin is waiting"
    : S.stage == "empty"
      ? report(q)
      : a
        ? /^m\d/.test(a[0])
          ? `${a[0].slice(1)} minutes: ${a[2].toLowerCase()}`
          : a[2]
        : S.stage == "turn"
          ? S.turn.ready
            ? S.turn.next
              ? "Ready once the bags are on"
              : "The cabin is ready. Add the next flight to go on"
            : S.turn.staff.find((c) => c.id == "c0")?.act || S.turn.staff[0]?.act || S.crew[0].act
          : S.rough
            ? "Rough air: the crew are belted in"
            : S.svc
              ? (S.crew.find((c) => c.cart) || S.crew.find((c) => c.job == "service") || S.crew[0]).act
              : S.fine?.k
                ? S.crew.find((c) => c.job == "hand")?.act || ""
                : S.secured && !S.sat
                  ? "Cabin secure"
                  : S.sat && flying_
                    ? "The crew are belted in"
                    : S.stage == "boarding"
                      ? `${q.on} of ${q.all} on board${S.order.length && S.wave != null ? `, now ${waveName(S, S.wave)}` : ""}`
                      : S.stage == "leaving"
                        ? `${q.on} still on board`
                        : atStand
                          ? S.go
                            ? "Good to go: push back when you like"
                            : `Not ready to go yet: waiting for ${waitsFor(S).join(" and ")}`
                          : "";
  const g = weights(S),
    busy = ["loading", "unloading"].includes(S.hold.st)
      ? ` Bags ${S.hold.st == "loading" ? `loaded: ${g.n} of ${g.of}` : `off: ${g.of - g.n} of ${g.of}`}.`
      : "";
  return {
    good: atStand && S.go ? 1 : 0,
    note: note + (busy && note ? "." : "") + busy,
    left: [
      ["belt", `Seatbelts ${S.belts ? "on" : "off"}`, S.belts ? "b" : "", "Follows X-Plane until you switch it here"],
      ...(S.hand != null ? [["auto", "Automatic", "", "Follow X-Plane again"]] : []),
    ],
    buttons: [
      ...(["empty", "turn"].includes(S.stage) && prefs.review ? [["review", "Flight summary", ""]] : []),
      ...(S.stage == "waiting" && S.hold.st == "wait" && S.hold.items.length ? [["load", "Load the bags", ""]] : []),
      ...hurry(),
      ...landing(a),
      ...(flying_ && !S.sat && !diverting ? [["divert", "Divert", "", "Land somewhere else"]] : []),
      ...(a?.[0] && !/^m\d/.test(a[0]) ? [[a[0], a[1], "p"]] : []),
    ],
  };
}
const kg = (n) => `${Math.round(n).toLocaleString("en-GB")} kg`;
function facts(q) {
  if (S.stage == "turn") {
    const T = S.turn,
      g = weights(S),
      fresh = T.next && !T.hold,
      bags = fresh
        ? S.hold.st == "stowed"
          ? "Loaded ✓"
          : `${g.n} of ${g.of} on`
        : S.hold.st == "off"
          ? "Off ✓"
          : S.hold.st == "stowed"
            ? "Waiting"
            : `${g.of - g.n} of ${g.of} off`;
    return [
      ["Cleaning", T.cleaned >= T.rows ? "Done ✓" : `${T.cleaned} of ${T.rows} rows`],
      ["Catering", catered(T) ? "Done ✓" : `${T.trolleys} of ${trolleysOf(T)} trolleys`],
      ["Water and toilets", T.water >= 360 ? "Done ✓" : `${Math.floor(T.water / 3.6)}%`],
      ["Bags", bags],
      ["Crew check", T.ready ? "Done ✓" : T.checking ? "Under way" : "Waiting"],
    ];
  }
  if (layer == "hold") {
    const g = weights(S);
    return [
      [S.hold.st == "unloading" ? "Still in the hold" : "Loaded", `${g.n} of ${g.of}`],
      ["Weight", kg(g.kg)],
      ...compsOf(S).map((c) => [c.name, kg(g.by[c.id])]),
    ];
  }
  return [
    ["On board", q.on],
    ["Asleep", q.asleep],
    ["Eating or drinking", q.eating],
    ["Up", q.up],
    ...(q.resting ? [["Crew resting", q.resting]] : []),
    ...(S.cfg.smoking ? [["Smoking", q.smoking]] : []),
    ...(L_(S).upper ? [["Upstairs", q.lounge]] : []),
    ["Lavatory queue", q.queue],
    ["Call bells", q.calls],
    ["Mood", q.mood + "%"],
    ["Lights", S.lights || "Bright"],
    ...(S.out
      ? [
          ["Outside", `${Math.round(S.out.temp)}°${wet(S) ? `, ${wet(S)}` : ""}`],
          ...(Math.abs(S.warm - 22) > 2 ? [["Cabin", `${Math.round(S.warm)}°`]] : []),
        ]
      : []),
    ...(flying() && env ? [["Lands in", mins(env.toGo)]] : []),
  ].map(([k, v]) => [k, String(v)]);
}
// whoever or whatever is picked. Lines: h a heading, m muted, b bold, p plain, t what they think, % a bar, + a fold
function person() {
  const x = layer == "hold" && S.hold.items.find((x) => x.id == picked),
    p = who(picked);
  if (x) {
    const o = x.who && who(x.who);
    return [
      ["h", x.uld ? `Container ${x.code}` : x.what],
      ["m", `${x.uld ? `${x.n} ${x.cargo ? "pieces of cargo" : "bags"}, ` : x.cargo ? "Cargo, " : ""}${x.kg} kg`],
      ["b", whereIs(x)],
      ...(o ? [["m", `Belongs to ${o.name}, seat ${o.seat}`]] : []),
    ];
  }
  if (!p) return null;
  const thinks = mind(S, p),
    had = p.crew ? [] : p.have && !p.have.trash ? p.had.slice(0, -1) : p.had,
    out = [["h", p.name]];
  out.push([
    "m",
    p.staff
      ? "Here for the turnaround"
      : p.crew
        ? p.role
        : `Seat ${p.seat}, ${ageWords(p)}, ${{ alone: "travelling alone", work: "on a work trip", family: "with family", couple: "with a partner", friends: p.tie != null ? "travelling" : "with friends" }[p.kind]}${p.tie != null ? ` ${tieOf(p).with_}` : ""}${p.lap ? `, with ${p.lap.name}, ${p.lap.months} months${p.lap.cot == "in" ? ", asleep in a cot" : ""}` : ""}${p.tight && !p.child ? ", with a connection to catch" : ""}`,
  ]);
  if (memberOf(p)) out.push(["m", memberOf(p)]);
  if (upgraded(S, p)) out.push(["m", upgraded(S, p)]);
  if (!p.staff) out.push(["p", about(S, p)]);
  out.push(["b", p.act]);
  if (p.st == "seat" && !p.crew && (p.rec || p.tray))
    out.push(["m", [p.rec && "Seat reclined", p.tray && "Table down"].filter(Boolean).join(", ").replace(", T", ", t")]);
  if (thinks) out.push(["t", thinks]);
  if (!p.crew) {
    if (p.call) out.push(["p", `Pressed the call bell: ${p.ask}`]);
    if (had.length) out.push(["m", `Had ${had.join(", ")}`]);
    if (p.asleep > 300) out.push(["m", `Slept ${mins(p.asleep / 60)}`]);
    out.push(["m", `Mood ${Math.round(p.mood)}%${p.why ? `. ${p.why}` : ""}`], ["%", String(Math.round(p.mood))]);
    if (p.diary?.length > 1) {
      out.push(["+", diaryOpen ? "Hide the flight so far" : "Show the flight so far"]);
      if (diaryOpen) for (const [t, x] of p.diary.slice(1)) out.push(["m", `${clock(t)}  ${x}`]);
    }
  }
  return out;
}
// ---------- how it went ----------
// Kept with the settings: the last flight in full, and a line for each of the twelve before. A demo flight is shown but not kept
function finished() {
  if (!S || S.stage != "empty" || S.reviewed) return;
  const L = L_(S),
    R = { ...review(S, L), when: S.now, title: title() || L.name, craft: `${L.name}, ${LAYOUTS[S.cfg.layout]?.name || ""}` },
    past = prefs.past || [];
  R.beside = against(R, past);
  R.past = past.slice(0, 5);
  S.reviewed = true;
  keepPrefs({
    review: R,
    ...(demo ? {} : { past: [{ when: R.when, title: R.title, craft: R.craft, mood: R.mood, wait: R.wait }, ...past].slice(0, 12) }),
  });
  looking = true;
}
function summed() {
  const R = prefs.review;
  if (!R) return null;
  const B = R.beside,
    list = (rows, none) => (rows.length ? rows.map(([k, v]) => ["k", String(k), String(v)]) : [["m", none]]),
    box = (t, rows) => ({ title: t, lines: rows }),
    said = (p, w) => (p ? [["p", `${p.name} in ${p.seat}${w}: ${p.why[0].toLowerCase() + p.why.slice(1)}`]] : []),
    day = (t) => {
      const d = new Date(t);
      return `${d.getUTCDate()} ${"Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ")[d.getUTCMonth()]}`;
    };
  return {
    mood: R.mood,
    words: R.words,
    about: `${R.title}. ${R.craft}, ${R.n} passengers`,
    beside: B
      ? `${B.best ? "Your happiest flight so far. " : ""}${B.mood ? `${Math.abs(B.mood)} ${Math.abs(B.mood) == 1 ? "point" : "points"} ${B.mood > 0 ? "above" : "below"}` : "The same as"} ${B.of == 1 ? "your last flight" : `the average of your last ${B.of} flights`}`
      : "",
    boxes: [
      ...(R.classes.length > 1 ? [box("Mood by cabin", list(R.classes.map(([k, v]) => [k, v + "%"])))] : []),
      box("What went down well", list(R.good, "Nothing stood out")),
      box("What did not", list(R.bad, "Nobody had anything to complain about")),
      box("Meals", list([...R.ate, ...(R.meals ? [["Meals and snacks in all", R.meals]] : [])], "None were served")),
      box(
        "Drinks and sales",
        list(
          [...R.drank, ...(R.drinks ? [["Drinks in all", R.drinks]] : []), ...(R.bought ? [["Things sold", R.bought]] : [])],
          "Nothing was poured or sold",
        ),
      ),
      box(
        "Ran out of",
        R.out.length ? [["p", R.out.join(", ").replace(/^./, (c) => c.toUpperCase())]] : [["m", "Nothing: there was enough of everything"]],
      ),
      box(
        "The crew",
        list([
          ["Call bells answered", R.calls],
          ...(R.calls
            ? [
                ["Average wait", `${R.wait} min`],
                ["Kept waiting too long", R.slow],
              ]
            : []),
          ...(R.calls && B?.wait ? [["Beside your last flights", `${Math.abs(B.wait)} min ${B.wait < 0 ? "quicker" : "slower"}`]] : []),
        ]),
      ),
      box(
        "The flight",
        list(
          [
            ...(R.boarding != null ? [["Boarding", `${R.boarding} min`]] : []),
            ...(R.air ? [["In the air", `${Math.floor(R.air / 60)} h ${String(R.air % 60).padStart(2, "0")}`]] : []),
            ...(R.held ? [["Waiting on the ground", `${R.held} min`]] : []),
            ...(R.arounds ? [["Go-arounds", R.arounds]] : []),
            ...(R.queasy
              ? [
                  ["Felt ill in the turbulence", R.queasy],
                  ["Of them, were sick", R.sick],
                ]
              : []),
            ...(R.rowdy ? [["Refused more alcohol", R.rowdy]] : []),
            ...(R.diverted ? [["Diverted", R.diverted === true ? "Yes" : `to ${R.diverted}`]] : []),
          ],
          "Nothing was recorded",
        ),
      ),
      box("Two of the passengers", [...said(R.best, ", pleased"), ...said(R.worst, ", not so pleased")]),
      ...(R.past.length
        ? [
            box(
              "Your last flights",
              [{ ...R, now: true }, ...R.past].map((x) => ["k", `${day(x.when)}  ${x.title}`, `${x.mood}%`]),
            ),
          ]
        : []),
    ].filter((b) => b.lines.length),
  };
}
function report(q) {
  const words = q.mood >= 82 ? "a very happy cabin" : q.mood >= 72 ? "a happy cabin" : q.mood >= 60 ? "a fair flight" : "an unhappy cabin",
    why = {};
  for (const p of S.people) if (p.why) why[p.why] = (why[p.why] || 0) + 1;
  const top = Object.entries(why).sort((a, b) => b[1] - a[1])[0];
  return `Flight over: ${words}, ${q.mood}%.${top ? ` Most said: ${top[0].toLowerCase()}.` : ""}`;
}
// ---------- setting up ----------
// (the day and the hour are X-Plane's, where it is there)
function kindOf(f) {
  const mins = f.mins || (f.dep && f.arr ? flightTime(distance(f.dep, f.arr)) : 0);
  return {
    mins,
    ...(f.dep && f.arr
      ? tripFor({ dep: f.dep.icao, arr: f.arr.icao, ms: sim?.clock || Date.now(), lon: f.dep.lon || 0, mins })
      : { trip: "", night: false, busy: null }),
  };
}
function start(f, asDemo = false, kept = null) {
  flight = f;
  demo = asDemo ? { min: 0, rate: 10, at: Date.now() } : null;
  strays = diverting = editing = looking = false;
  layer = "cabin";
  // (one that was kept by a version that called some places by another name)
  if (kept && !kept.diverted && !kept.cfg.meant) {
    kept.cfg.to = city(f.arr) || kept.cfg.to;
    kept.cfg.from = city(f.dep) || kept.cfg.from;
  }
  S =
    kept ||
    create({
      real: true,
      layout: f.layout,
      pax: f.pax,
      quick: f.quick,
      both: f.both,
      service: f.service,
      smoking: Boolean(f.smoking) && smokable(f.layout),
      number: f.number || "",
      dep: f.dep?.icao || "",
      arr: f.arr?.icao || "",
      from: city(f.dep),
      to: city(f.arr),
      load: f.load,
      bags: f.bags ?? undefined,
      cargo: f.cargo,
      ...kindOf(f),
    });
  env = null;
  picked = null;
  last = now();
  airports = [];
  view.x = 520;
  view.goal = null;
  view.k = Math.max(L_(S).aisles > 1 ? 0.35 : 0.55, view$.clientHeight / tall());
  setFollow(true);
}
// A small plan of a cabin, to choose it by: the outline and every seat, in a colour for its class
const KIND = { first: "First", biz: "Business", club: "Club", plus: "Premium Economy", eco: "Economy" };
const classesOf = (k) => {
  const L = layout(k),
    n = {};
  for (const s of L.seats) n[s.cls] = (n[s.cls] || 0) + 1;
  return Object.keys(KIND)
    .filter((c) => n[c])
    .map((c) => [c, L.names?.[c] || (L.suites ? { biz: "Club", plus: "World Traveller Plus", eco: "World Traveller" }[c] : "") || KIND[c], n[c]]);
};
const plans = {};
function plan(k) {
  if (plans[k]) return plans[k];
  const L = layout(k),
    { W } = L,
    x0 = L.bounds.x0,
    x1 = L.bounds.x1;
  return (plans[k] = {
    W,
    x0,
    x1,
    nose: Math.round(Math.min(W * 1.5, L.rows[0].x - x0 + W * 0.2)),
    tail: Math.round(L.lastX + 90),
    seats: Object.keys(KIND).map((c) => L.seats.filter((s) => s.cls == c).flatMap((s) => [Math.round(s.x), Math.round(s.y)])),
  });
}
let form = {
    layout: "a320",
    pax: 136,
    number: "",
    dep: null,
    arr: null,
    quick: false,
    both: false,
    service: "full",
    smoking: false,
    sb: "",
    mins: null,
    load: "loose",
    bags: null,
    cargo: 900,
  },
  formNote = null,
  filled = 0;
// what the place is called in a sentence: "Nice", not "Nice Cote D'Azur Airport"
const place = (a) => a && { icao: a[1], name: a[2], city: a[3], lat: a[5], lon: a[6] };
// (the list of airports is only in memory while there is a form to fill in)
let fetching = null;
function loadAirports() {
  return airports.length
    ? Promise.resolve()
    : (fetching ||= ask("airports").then((t) => {
        fetching = null;
        airports = t ? JSON.parse(t) : [];
        nearest();
      }));
}
const find = (code) => place(airports.find((a) => a[1] == code || a[0] == code));
function nearest() {
  if (S || form.dep || !sim?.ground || !airports.length || sim.lat == null) return;
  const a = closest();
  if (a) {
    form.dep = place(a);
    filled++;
  }
}
function closest() {
  let best = null,
    d = 6;
  for (const a of airports)
    if (Math.abs(a[5] - sim.lat) < 0.2) {
      const n = distance(sim, { lat: a[5], lon: a[6] });
      if (n < d) {
        d = n;
        best = a;
      }
    }
  return best;
}
const nameOf = (a) => `${a.name}${a.city && !a.name.includes(a.city) ? `, ${a.city}` : ""}`;
const craft = () => LAYOUTS[form.layout]?.aircraft || "a320";
const A = () => AIRCRAFT[craft()];
const seatsOf = (k = form.layout) => layout(k).seats.length;
const typed = { dep: "", arr: "" };
const airTime = () => form.mins || (form.dep && form.arr ? flightTime(distance(form.dep, form.arr)) : null);
const length = () => {
  const nm = form.dep && form.arr ? distance(form.dep, form.arr) : 0;
  return nm ? `${Math.round(nm)} nm, about ${mins(airTime())} in the air` : "";
};
const hint = (k) => (form[k] ? nameOf(form[k]) : typed[k].length >= 4 && airports.length ? "Not found: it still works without it" : "");
// what has been typed or chosen
function set(k, v) {
  const whole = (most) => Math.max(0, Math.min(most, Math.round(+v) || 0));
  if (k == "volume") return void keepPrefs({ volume: whole(100) / 100 });
  formNote = null;
  if (k == "dep" || k == "arr") {
    typed[k] = v.trim();
    form.mins = null;
    form[k] = typed[k].length >= 3 ? find(typed[k].toUpperCase()) : null;
  } else if (k == "craft") {
    Object.assign(form, { layout: choices(v)[0], pax: AIRCRAFT[v].pax, both: Boolean(AIRCRAFT[v].wide), cargo: AIRCRAFT[v].cargo });
    filled++;
  }
  // (with as many on board as before, for its size)
  else if (k == "layout") {
    form.pax = Math.max(1, Math.round(Math.min(1, form.pax / seatsOf()) * seatsOf(v)));
    form.layout = v;
    filled++;
  } else if (k == "pax") form.pax = Math.max(1, whole(seatsOf()));
  else if (k == "bags") form.bags = v.trim() === "" ? null : whole(A().most[0]);
  else if (k == "cargo") form.cargo = whole(A().most[1]);
  else if (k == "number") form.number = v.trim().toUpperCase().slice(0, 10);
  else if (k == "sb") form.sb = v.trim();
  else if (["both", "smoking", "quick"].includes(k)) form[k] = v == "1";
  else form[k] = v;
}
const keepForm = () =>
  keepPrefs({
    form: {
      load: form.load,
      cargo: form.cargo,
      layout: form.layout,
      service: form.service,
      smoking: form.smoking,
      pax: form.pax,
      both: form.both,
      quick: form.quick,
      sb: form.sb,
    },
  });
// airports to pick from while one is typed
function found(k) {
  const v = typed[k].toLowerCase();
  return v.length < 3 || form[k]?.icao.toLowerCase() == v
    ? []
    : airports
        .filter((a) => a[1].toLowerCase().startsWith(v) || a[3].toLowerCase().startsWith(v) || a[2].toLowerCase().includes(v))
        .slice(0, 6)
        .map((a) => [a[1], `${a[1]}  ${a[2]}`]);
}
// the latest SimBrief plan into the form. at: where the aircraft is, for the next flight of a turnaround
async function simbrief(at = null) {
  if (!form.sb) return { text: "Enter your SimBrief username or Pilot ID first", bad: true };
  formNote = { text: "Fetching your latest plan…" };
  try {
    const j = JSON.parse(await ask("simbrief", `${/^\d+$/.test(form.sb) ? "userid" : "username"}=${encodeURIComponent(form.sb)}`));
    const end = (p) => ({ icao: String(p.icao_code), name: String(p.name || p.icao_code), city: "", lat: +p.pos_lat, lon: +p.pos_long }),
      dep = end(j.origin),
      arr = end(j.destination);
    if (at && at.icao != dep.icao)
      return {
        text: `Your latest plan is still ${dep.icao} to ${arr.icao}, and the aircraft is at ${at.icao}. Make the next one in SimBrief, then press it again`,
        bad: true,
      };
    // (with the town, where the airport is a known one)
    for (const x of [dep, arr]) x.city = find(x.icao)?.city || "";
    Object.assign(form, {
      dep,
      arr,
      number: `${typeof j.general.icao_airline == "string" ? j.general.icao_airline : ""}${j.general.flight_number || ""}`.slice(0, 10),
      mins: Math.round(+j.times.est_time_enroute / 60) || null,
    });
    const pax = +(j.weights.pax_count_actual || j.weights.pax_count),
      type = String(j.aircraft?.icaocode || "");
    if (pax > 0) form.pax = Math.min(pax, layout(form.layout).seats.length);
    const bags = +j.weights.bag_count_actual || +j.weights.bag_count,
      cargo = +j.weights.freight_added,
      lb = /lb/i.test(String(j.params?.units)) ? 0.4536 : 1;
    if (bags > 0) form.bags = Math.min(AIRCRAFT[craft()].most[0], bags);
    if (cargo >= 0) form.cargo = Math.min(AIRCRAFT[craft()].most[1], Math.round(cargo * lb));
    return {
      done: true,
      text: `${dep.icao} to ${arr.icao}, ${form.pax} passengers.${pax > form.pax ? ` The plan has ${pax}, more than this cabin's seats.` : ""}${type && !AIRCRAFT[craft()].icao.test(type) ? ` The plan is for a ${type}, shown here as ${/^[AE]/.test(AIRCRAFT[craft()].name) ? "an" : "a"} ${AIRCRAFT[craft()].name}.` : ""}`,
    };
  } catch {
    return { text: "No plan could be fetched. Check the name, and that you have made a plan", bad: true };
  }
}
function setup() {
  const c = craft(),
    a = A(),
    words = (o, on) => Object.entries(o).map(([k, w]) => [k, w, k == on ? 1 : 0]);
  return {
    filled,
    sb: form.sb,
    dep: form.dep?.icao || typed.dep,
    arr: form.arr?.icao || typed.arr,
    number: form.number,
    pax: Math.min(form.pax, seatsOf()),
    most: seatsOf(),
    bags: form.bags ?? "",
    cargo: form.cargo,
    depHint: hint("dep"),
    arrHint: hint("arr"),
    length: formNote?.text || length(),
    bad: formNote?.bad ? 1 : 0,
    crafts: ["Airbus", "Boeing", "Embraer"].flatMap((m) =>
      Object.entries(AIRCRAFT)
        .filter(([, a]) => a.name.startsWith(m))
        .sort((a, b) => a[1].name.localeCompare(b[1].name, "en", { numeric: true }))
        .map(([k, { name }]) => {
          const n = choices(k).length;
          return [k, n > 1 ? `${name} (${n} cabins)` : name, k == c ? 1 : 0];
        }),
    ),
    cabins: choices(c).map((k) => ({
      k,
      name: LAYOUTS[k].name,
      seats: seatsOf(k),
      on: k == form.layout ? 1 : 0,
      classes: classesOf(k).map(([c, name, n]) => [Object.keys(KIND).indexOf(c), `${n} ${name}`]),
      plan: plan(k),
    })),
    services: words(AIRLINES, form.service),
    loads: a.wide || a.loose ? [] : words(LOADS, form.load),
    both: a.one ? "" : a.wide ? "Board by doors 1 and 2" : "Use the aft door too",
    bothOn: form.both ? 1 : 0,
    smoking: smokable(form.layout) ? (form.smoking ? 2 : 1) : 0,
    retro: ["b747", "cv990"].includes(LAYOUTS[form.layout].aircraft)
      ? ["Smoking permitted", "Smokers sit at the back of each class. This aircraft is always in its own time: no phones, tablets or laptops."]
      : [
          "Retro flight, smoking permitted",
          "As it was before smoking was banned: smokers at the back of each class, and no phones, tablets or laptops.",
        ],
    quick: form.quick ? 1 : 0,
    last: prefs.review ? 1 : 0,
  };
}
// ---------- the next flight of a turnaround ----------
// where the aircraft stands: as X-Plane has it, or where the last flight was going
function here() {
  let best = null,
    d = 6;
  if (!demo && fresh() && sim.ground && sim.lat != null)
    for (const a of airports)
      if (Math.abs(a[5] - sim.lat) < 0.2) {
        const n = distance(sim, { lat: a[5], lon: a[6] });
        if (n < d) {
          d = n;
          best = a;
        }
      }
  return best ? (flight.arr?.icao == best[1] ? flight.arr : place(best)) : flight.arr;
}
function nextForm() {
  const at = here();
  typed.arr = "";
  formNote = null;
  Object.assign(form, {
    dep: at,
    arr: flight.dep && flight.dep.icao != at?.icao ? flight.dep : null,
    number: "",
    bags: null,
    mins: null,
    layout: S.cfg.layout,
    service: S.cfg.service,
    pax: Math.min(form.pax || S.people.length, S.people.length || 1),
    both: S.cfg.both,
    quick: S.cfg.quick,
    load: S.cfg.load,
    cargo: S.cfg.cargo ?? 900,
  });
  editing = true;
  sbNote = null;
  filled++;
}
function confirmNext() {
  keepForm();
  flight = { ...form, mins: airTime() };
  strays = false;
  nextFlight(S, {
    real: true,
    meant: null,
    pax: form.pax,
    both: form.both,
    quick: form.quick,
    dep: form.dep?.icao || "",
    arr: form.arr?.icao || "",
    from: city(form.dep),
    to: city(form.arr),
    number: form.number,
    load: form.load,
    bags: form.bags ?? undefined,
    cargo: form.cargo,
    ...kindOf(flight),
  });
  if (demo) demo = { ...demo, min: 0, at: S.now };
  editing = false;
  picked = null;
  airports = [];
  keep();
}
function next() {
  if (diverting && !flying()) diverting = false;
  if (diverting) return { kind: "divert", filled, arr: form.arr?.icao || typed.arr, hint: formNote?.text || hint("arr") };
  if (S.stage != "turn") return null;
  if (editing)
    return {
      kind: "form",
      filled,
      title: `Next flight${form.dep ? ` from ${form.dep.icao}` : ""}`,
      sb: form.sb,
      arr: form.arr?.icao || typed.arr,
      number: form.number,
      pax: form.pax,
      bags: form.bags ?? "",
      cargo: form.cargo,
      hint: formNote?.text || length() || hint("arr"),
      bad: formNote?.bad ? 1 : 0,
    };
  return S.turn.next
    ? { kind: "set", words: `Next flight ${title() || L_(S).name}, ${S.people.length} passengers`, note: sbNote || "", button: "Change" }
    : { kind: "set", words: "No next flight yet", note: "", button: "Add the next flight" };
}
// ---------- updates ----------
// (during a flight the bar only shows when asked for, or when there is a new version)
let noted = null;
// what somebody looking into a problem needs to know, and nothing about who it is
const told = () =>
  [
    S
      ? `Cabin: ${L_(S).name} (${S.cfg.layout}${S.cfg.smoking ? ", smoking" : ""}), ${S.people.length} passengers, ${S.stage}${S.turn ? ", turnaround" : ""}`
      : "Cabin: no flight",
    `X-Plane: ${demo ? "demo flight" : link}${sim ? `, ${sim.phase}, last read ${Math.round((Date.now() - simAt) / 1000)} s ago` : ""}`,
    `View: ${layer}, ${view.k.toFixed(2)}, ${view$.width} by ${view$.height}${prefs.smooth ? ", smooth" : ""}${prefs.ontop ? ", on top" : ""}`,
    `Sound: ${prefs.sound ? `on${making ? `, ${making}` : ""}` : "off"}`,
  ].join("\n");
const notes = {
  copied: "Report copied. Paste it into a message or on the problems page, and say what happened.",
  failed: "The report could not be copied. Try again.",
};
function updates() {
  if (noted) return { words: notes[noted], buttons: [...(noted == "copied" ? [["issue", "Open problems page", "p"]] : []), ["noted", "Close", ""]] };
  const u = update;
  if (!u || (S && !asked && !["found", "installing", "failed"].includes(u.state))) return null;
  const words =
    {
      idle: "",
      checking: "Looking for a new version…",
      newest: "You have the newest version.",
      found: `Version ${u.version} is ready.${u.words ? ` ${u.words}` : ""}${S ? " Your flight carries on where it is." : ""}`,
      installing: u.words,
      failed: `${u.words}.`,
    }[u.state] || "";
  return {
    words: `Live Cabin ${u.current}   ${words}`,
    buttons: [
      ...(u.state == "found"
        ? [
            ["install", "Update now", "p"],
            ["later", "Later", ""],
          ]
        : []),
      ...(["idle", "newest", "failed"].includes(u.state)
        ? [["check", "Check for updates", ""], ...(S && asked ? [["later", "Close", ""]] : [])]
        : []),
    ],
  };
}
// ---------- what is pressed ----------
function pressed(k) {
  if (k == "sound") {
    keepPrefs({ sound: !prefs.sound });
    if (!prefs.sound) tell("hush");
  } else if (k == "smooth") keepPrefs({ smooth: !prefs.smooth });
  else if (k == "tell") keepPrefs({ tell: prefs.tell === false });
  else if (k == "ontop") {
    keepPrefs({ ontop: !prefs.ontop });
    tell("ontop", prefs.ontop ? "1" : "");
  } else if (k == "check" || k == "install") {
    if (k == "install") keep(true);
    tell(k);
  } else if (k == "report") tell("report", told());
  else if (k == "issue") {
    noted = null;
    tell("issue");
  } else if (k == "noted") noted = null;
  else if (k == "updates") {
    noted = null;
    asked = true;
    if (!["found", "installing", "checking"].includes(update?.state)) tell("check");
  } else if (k == "later") {
    asked = false;
    update = { ...update, state: "idle" };
  } else if (["cabin", "hold", "upper"].includes(k)) {
    if (layer != k) look(k);
  } else if (k == "in") zoom(1.3);
  else if (k == "out") zoom(1 / 1.3);
  else if (k == "follow") setFollow(!view.follow);
  else if (k == "keep") {
    keep();
    return;
  } else if (k == "belt") switchBelts(S, !S.belts);
  else if (k == "auto") switchBelts(S, null);
  else if (k == "unpick") picked = null;
  else if (k == "diary") diaryOpen = !diaryOpen;
  else if (k == "review") looking = true;
  else if (k == "reviewed") looking = false;
  else if (k == "turn") {
    S.log.unshift({ t: S.now, text: report(summary(S)), k: "mark" });
    press(S, k);
    loadAirports().then(() => {
      if (S?.stage == "turn" && !S.turn.next) nextForm();
    });
  } else if (k == "change") {
    loadAirports();
    if (!S.turn.next) nextForm();
    editing = true;
    filled++;
  } else if (k == "confirm") {
    sbNote = null;
    confirmNext();
  } else if (k == "divert") {
    diverting = true;
    form.arr = null;
    typed.arr = "";
    formNote = null;
    filled++;
    loadAirports();
  } else if (k == "stay") diverting = false;
  else if (k == "tell") {
    if (form.arr) divertTo(form.arr);
    else formNote = { text: "Pick an airport from the list first" };
  } else if (k == "finish") finish();
  else if (/^fast\d/.test(k)) fast = +k.slice(4);
  else if (/^rate\d/.test(k) && demo) demo.rate = +k.slice(4);
  else if (k == "open") {
    keepForm();
    start({ ...form, mins: airTime() });
    keep();
  } else if (k == "demo") {
    keepForm();
    loadAirports().then(() => {
      start({ ...form, number: "DEMO", dep: find("EGKK"), arr: find("LFMN"), mins: 95 }, true);
      press(S, "board");
    });
  } else if (k == "sbgo") {
    const leg = S;
    simbrief(S ? form.dep : null).then((note) => {
      if (S != leg) return;
      formNote = note;
      if (!note.done) return;
      filled++;
      // (straight on with it: it can still be changed until boarding)
      if (S && S.stage == "turn" && editing) {
        const n = /more than|shown here/.test(note.text) ? note.text.replace(/^[^.]*\. /, "") : null;
        confirmNext();
        sbNote = n;
      }
    });
  } else if (k == "new") {
    // (asked twice while people are on board)
    looking = false;
    if (S.stage != "waiting" && S.stage != "empty" && Date.now() - sure > 4000) {
      sure = Date.now();
      return;
    }
    S = demo = picked = null;
    sure = 0;
    typed.dep = typed.arr = "";
    formNote = null;
    filled++;
    putBy(null);
    loadAirports();
  } else if (S) press(S, k);
  if (S && ["belt", "auto"].includes(k) && current(0)) S.belts = S.hand ?? S.belts;
}
// ---------- for the app ----------
const was = {};
const faults = new Map();
// (once each, and not thousands of times)
const fault = (globalThis.fault = (what, e) => {
  const n = (faults.get(what) || 0) + 1;
  faults.set(what, n);
  if (n < 4) tell("fault", `${what}: ${e?.stack || e}`);
});
globalThis.app = {
  buffer: () => buffer,
  strings: () => JSON.stringify(strings),
  styles: () => wrap("", [0, 0, 1, 1], 1).match(/<style>(.*?)<\/style>/s)[1],
  defs: () => DEFS,
  start(t, saved, kept) {
    host.time = last = t;
    try {
      Object.assign(prefs, saved ? JSON.parse(saved) : {});
    } catch {}
    Object.assign(form, prefs.form);
    keepPrefs({ standard: true, moved: true });
    if (!LAYOUTS[form.layout]) form.layout = "a320";
    tell("ontop", prefs.ontop ? "1" : "");
    let k = null;
    try {
      k = kept ? JSON.parse(kept) : null;
    } catch {}
    // (should it not carry over from the version before, the same flight with a new cabin, which joins it wherever it is)
    // (and one that is damaged is given up, as the app would otherwise never open again)
    if (k?.S && Date.now() - k.at < 12 * 36e5)
      try {
        start(k.flight, false, resume(k.S));
        action(S);
        summary(S);
        if (k.demo) {
          demo = { ...k.demo, at: Date.now() };
          putBy(null);
        }
        return;
      } catch (e) {
        fault("the flight that was kept", e);
        S = demo = flight = picked = null;
        putBy(null);
      }
    loadAirports();
  },
  // a frame: gives how long to wait for the next, in milliseconds, or less than nothing where there was nothing new to draw
  frame(t, w, h, strip, dpi, every = 16.7, took = 0) {
    host.time = t;
    host.turn();
    if (!S || looking) return -200;
    begin();
    beat = every;
    native.slow = took > 11 ? 0.3 : took > 6 ? 0.6 : 1;
    native.left = Math.ceil((t - touched < 1500 ? 10 : 20) * native.slow);
    native.was = native.short;
    native.short = false;
    stripNew = false;
    for (const [c, high] of [
      [view$, h],
      [strip$, strip],
    ])
      if (c.width != w || c.height != high) {
        c.width = w;
        c.height = high;
        c.clientWidth = w / dpi;
        c.clientHeight = high / dpi;
        if (c == strip$) stripAt = -1e9;
      }
    advance();
    const same = paint(t) === false;
    idle = same ? idle + 1 : 0;
    const any = end();
    return same && !stripNew && !any ? -pause() : pause();
  },
  // twice a second. hidden: nothing is being drawn
  tick(t, hidden) {
    host.time = t;
    host.turn();
    if (S) {
      if (hidden) {
        begin();
        advance();
      }
      if (renewing || Date.now() - keptAt > (now() - touched < 3000 ? 60e3 : 20e3)) keep();
    }
    ready();
    finished();
  },
  voice(words) {
    making = words;
  },
  reported(ok) {
    noted = ok ? "copied" : "failed";
  },
  lost(t) {
    host.time = t;
    lost();
    forget();
    view$.lost();
    strip$.lost();
  },
  again() {
    again();
    stripAt = -1e9;
  },
  front(on) {
    front = on;
  },
  touch(t) {
    host.time = t;
    touched = t;
  },
  state(t, json) {
    host.time = t;
    const v = JSON.parse(json);
    link = v.link;
    if (v.reading) {
      sim = v.reading;
      simAt = Date.now() - (v.age || 0) * 1000;
      if (!S) nearest();
    }
  },
  update(json) {
    update = JSON.parse(json);
    if (update.state == "failed" && renewing) {
      renewing = false;
      if (demo) putBy(null);
    }
  },
  press(t, k) {
    host.time = touched = t;
    pressed(k);
  },
  set(k, v) {
    set(k, v);
  },
  found: (k) => JSON.stringify(found(k)),
  answer(id, text) {
    const f = asking.get(id);
    asking.delete(id);
    f?.(text);
  },
  drag(t, dx, dy) {
    host.time = touched = t;
    if (S) {
      if (view.goal) view.goal.at = null;
      view.x -= dx / view.k;
      view.y -= dy / view.k;
      setFollow(false);
    }
  },
  fling(t, vx, vy) {
    host.time = touched = t;
    if (S && Math.hypot(vx, vy) > 0.15) view.fling = [Math.max(-4, Math.min(4, vx)), Math.max(-4, Math.min(4, vy))];
  },
  still() {
    view.fling = null;
  },
  zoom(t, by, x, y) {
    host.time = touched = t;
    if (S) zoom(by, x, y);
  },
  pick(t, x, y) {
    host.time = touched = t;
    if (S) pickAt(x, y);
  },
  strip(t, x) {
    host.time = touched = t;
    if (S) {
      const k = Math.min(strip$.clientWidth / (bounds().x1 - bounds().x0 + 40), strip$.clientHeight / tall());
      const to = (bounds().x0 + bounds().x1) / 2 + (x - strip$.clientWidth / 2) / k;
      if (view.goal) view.goal.at = null;
      picked = null;
      setFollow(false);
      view.to = Math.max(bounds().x0, Math.min(bounds().x1, to));
    }
  },
  // what has changed since the last time, part by part; null for one that is not shown
  take() {
    const ui = {},
      part = (k, v) => {
        const s = JSON.stringify(v ?? null);
        if (was[k] !== s) {
          was[k] = s;
          ui[k] = v ?? null;
        }
      };
    if (layer == "upper" && S && !L_(S).upper) layer = "cabin";
    part("head", header());
    part("update", updates());
    part("page", looking && prefs.review ? "review" : S ? "flight" : "setup");
    part("review", looking ? summed() : null);
    part("setup", S || looking ? null : setup());
    if (S && !looking) {
      const a = action(S),
        q = summary(S);
      part("next", next());
      part("act", acts(a, q));
      part("facts", facts(q));
      part("who", person());
      part(
        "log",
        S.log.slice(0, 120).map((x) => [clock(x.t), x.text, x.k || ""]),
      );
      part("tools", [
        ["cabin", "Cabin", layer == "cabin" ? "o" : ""],
        ...(L_(S).upper ? [["upper", "Upper deck", layer == "upper" ? "o" : ""]] : []),
        ["hold", "Hold", layer == "hold" ? "o" : ""],
        ["#", ""],
        ["follow", "Follow", view.follow ? "o" : "", "Keep what is going on in view"],
        ["out", "–", "", "Zoom out"],
        ["in", "+", "", "Zoom in"],
      ]);
    }
    return Object.keys(ui).length || messages.length ? JSON.stringify({ ui, messages: messages.splice(0) }) : "";
  },
  // (the last that was put by, once)
  kept() {
    const s = held_;
    held_ = null;
    return s;
  },
  memory: () => JSON.stringify(memory()),
  get S() {
    return S;
  },
};
