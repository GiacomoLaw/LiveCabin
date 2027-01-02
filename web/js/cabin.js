// What happens in the cabin. S is the whole of it (plain data, so it can be kept and carried on), and step(S, dt, env)
// moves it on by dt seconds. env is what the aircraft is doing, from X-Plane or the demo flight:
//   { phase, alt, agl, gs, vs, belts, bump, dark, hour, toGo (minutes to landing), total (minutes), now (ms) }
import { airlineOf, hello } from "./airlines.js";
import { answered, ranOut, tally, watch } from "./review.js";
import { able, plateOf } from "./children.js";
import { asleepNow, askBed, backToWork, bedDone, byHand, dish, fedByHand, fineStep, handCrew, handed, makeBed, nightStep, welcome } from "./longhaul.js";
import { above, layout } from "./layout.js";
import { load, shut, startLoading, stepHold } from "./hold.js";
import { catchUp, noSmoking, puff, smokeStep } from "./smoking.js";
import { showing, watch as viewing } from "./reel.js";
import { binTrip, BRIEF, ofThen, diaries, likes, moments, PASTIMES, personality, QUIET, refit, roams, words } from "./personality.js";
import { ALCOHOL, dry, meatless, menuFrom, three } from "./menus.js";
import { beginTurn, endTurn, turnDone, turnStep } from "./turnaround.js";
import { armed, closeNow, disarm, DOORS, eventStep, goneAround, holdBack, mayStand, missingStep, tieOf, whoElse } from "./events.js";
import { between, crewOf, passengers, pick, rnd } from "./people.js";
import { aboardStep, apart, briefing, broughtBack, chatWith, eats, endBriefing, forTheNight, litterRound, settledIt } from "./aboard.js";
import { hurried, hurryOff, memberships, membersStep, packGiven, staysPut, tellOfThem } from "./members.js";
import { comingTo, deep, dropOff, early, heard, leans, LEANS, settledIn, sleeps, sleepStep, soundly, spell, tired } from "./sleep.js";
import { cotFitted, cotStep, seatBabies } from "./cots.js";
import { flightCrew, pilotStep } from "./pilots.js";
import { tripLikes, tripSays } from "./trips.js";
import { isRowdy, police, poured, tipple, told, unwell, upsets } from "./upsets.js";

export const VERSION = 15;
export const STAGES = {
  waiting: "Before boarding", boarding: "Boarding", ready: "Boarding complete", taxi: "Taxiing out", takeoff: "Taking off", climb: "Climbing",
  cruise: "Cruising", descent: "Descending", approach: "On approach", taxiin: "Taxiing in", parked: "Parked", leaving: "Disembarking", empty: "Everyone is off", turn: "Turnaround",
};
const UP = ["climb", "cruise", "descent", "approach"], MIN = 60;
const layouts = {};
// (looked up thousands of times a second, so by the flight itself first)
const mine_ = new WeakMap();
export const L_ = (S) => { let L = mine_.get(S.cfg); if (!L) mine_.set(S.cfg, (L = layouts[S.cfg.layout + (S.cfg.smoking ? "+" : "")] ||= layout(S.cfg.layout, S.cfg.smoking))); return L; };
// whether it is as it was before telephones and screens of one's own: with smoking, and always in a 747-200
export const period = (S) => Boolean(S.cfg.smoking || ["b747", "cv990"].includes(L_(S).aircraft));
// where there are no trolleys, and the crew bring the trays by hand, nobody speaks of one
const byTray = (S, a, b) => (L_(S).carried ? b : a);
export const seatOf = (S, p) => L_(S).byId[p.seat];
const legs = (s) => s.x - 29;
export const say = (S, text, k = "") => { S.log.unshift({ t: S.now, text, k }); if (S.log.length > 400) S.log.length = 400; };
// (deck: whether it is said from the flight deck, as anything that says so is, and what the captain tells the crew)
const DECK = /this is the flight deck|from the flight deck|^Cabin crew, (seats|10 minutes)|Cabin crew, please be seated/;
export const pa = (S, title, text, deck = DECK.test(text)) => { S.said = { title, text, at: S.t }; S.events.push({ title, text, deck }); say(S, title, "pa"); heard(S); };
export const cheer = (p, by, why) => { p.mood = Math.max(0, Math.min(100, p.mood + by)); if (why) { (p.felt ||= {})[why] = Math.round(((p.felt[why] || 0) + by) * 10) / 10; if (Math.abs(by) >= 1) p.why = why; } };
export const aboard = (S) => S.people.filter((p) => !["out", "gone"].includes(p.st));
export const seated = (p) => p.st == "seat";
export const free = (c) => !c.cart && !c.ops.length && !c.path.length;

const face = (s) => (s.side > 0 ? 90 : 270);
// whoever sits between somebody and the aisle they use, and everyone else in the same seats
const blocks = new WeakMap();
const beside = (S, p, s = seatOf(S, p)) => {
  let m = blocks.get(S.people);
  if (!m) { blocks.set(S.people, (m = new Map())); for (const q of S.people) { const o = seatOf(S, q), k = o.row + o.blk[0]; m.set(k, [...(m.get(k) || []), q]); } }
  return m.get(s.row + s.blk[0]).filter((q) => q != p && seated(q));
};
// who has a seat in a row, on the side of one of the aisles
const byRow = new WeakMap(), NOBODY = [];
export function inRow(S, a, n) {
  let m = byRow.get(S.people);
  if (!m) { byRow.set(S.people, (m = new Map())); for (const p of S.people) { const s = seatOf(S, p), k = s.a * 1000 + s.row; m.has(k) ? m.get(k).push(p) : m.set(k, [p]); } }
  return m.get(a * 1000 + n) || NOBODY;
}
export const reseated = (S) => { blocks.delete(S.people); byRow.delete(S.people); };
const past = (S, p, s = seatOf(S, p)) => { const m = L_(S).ay(s.a, s.x); return beside(S, p, s).filter((q) => Math.abs(q.y - m) < Math.abs(s.y - m)); };
const queues = (S) => Object.fromEntries(Object.keys(L_(S).banks).map((k) => [k, []])), empty = (S) => Object.fromEntries(L_(S).lavs.map((l) => [l.id, null]));
const zones = (S, L) => { const eco = L.rows.filter((r) => r.cls == "eco").map((r) => r.n), n = eco.length > 24 || L.aisles > 1 ? 3 : 2, each = Math.ceil(eco.length / n); return Array.from({ length: n }, (_, i) => eco.slice(i * each, (i + 1) * each)).filter((x) => x.length).reverse(); };
const PART = { first: "First", club: "Club", biz: "Business", plus: "World Traveller Plus" };
function waveOf(S, L, p) {
  const with_ = S.people.filter((q) => q.group == p.group), s = seatOf(S, p);
  if (with_.some((q) => q.wheel || q.lap)) return 0;
  if (budget(S)) return rnd(S) < 0.18 ? 1 : 2;
  if (with_.some((q) => (q.child && q.age < 5) || q.age > 75)) return 0;
  // (the highest members go with the first of the cabins at the front)
  if (with_.some((q) => q.tier > 1)) { const i = ["first", "club", "biz", "plus"].findIndex((c) => L.rows.some((r) => r.cls == c)); if (i >= 0) return i + 1; }
  const at = ["first", "club", "biz", "plus"].indexOf(s.cls);
  return at >= 0 ? at + 1 : 5 + zones(S, L).findIndex((z) => z.includes(s.row));
}
export function waveName(S, w) {
  const L = L_(S);
  if (!w) return "families with small children, and anyone who needs more time";
  if (budget(S)) return w == 1 ? "those with priority boarding" : "everybody else";
  const there = [1, 2, 3, 4].filter((i) => L.rows.some((r) => r.cls == ["first", "club", "biz", "plus"][i - 1])), n = w < 5 ? there.indexOf(w) + 1 : there.length + w - 4;
  const also = w < 5 && n == 1 && S.people.some((p) => p.tier > 1) ? ", and the highest members" : "";
  if (w < 5) return `group ${n}, ${L.names?.[["first", "club", "biz", "plus"][w - 1]] || (w == 3 && L.suites ? "Club" : PART[["first", "club", "biz", "plus"][w - 1]])}${also}`;
  const z = zones(S, L)[w - 5]; return `group ${n}, rows ${z[0]} to ${z.at(-1)}`;
}
export function create(cfg, now = Date.now()) {
  const seed = cfg.seed ?? (Math.random() * 2 ** 31) | 0;
  // (seed goes on with every chance that is taken, and luck stays as it is for the whole flight)
  const S = { v: VERSION, seed, luck: seed, t: 0, now, cfg: { layout: "ba", pax: 150, quick: false, both: false, service: "full", smoking: false, ...cfg, ...(cfg.both && layout(cfg.layout).doors.length < 3 ? { both: false } : {}) }, stage: "waiting", log: [], events: [], calls: [],
    q: {}, lavs: {}, carts: [], done: [], svc: null, door: {}, bins: {}, told: {}, hand: null, belts: true, spawn: 0, flown: false };
  const L = L_(S);
  S.q = queues(S); S.lavs = empty(S);
  S.people = passengers(S, L, S.cfg.pax);
  S.crew = crewOf(S, L);
  personality(S);
  if (S.cfg.real) { whoElse(S); seatBabies(S); apart(S); memberships(S); }
  S.pilots = flightCrew(S);
  S.hold = load(S);
  S.crew.forEach((c, i) => { [c.x, c.y] = L.team[i].start; });
  // They are called by group, as at the gate: whoever needs more time, then each cabin from the front, then the rest from the back. Those who
  // travel together come together. A budget airline only has those who paid to go first, and then everybody
  const key = new Map();
  for (const p of S.people) if (!key.has(p.group)) key.set(p.group, waveOf(S, L, p) + rnd(S) * 0.98);
  for (const p of S.people) p.wave = Math.floor(key.get(p.group));
  S.order = [...S.people].sort((a, b) => key.get(a.group) - key.get(b.group)).map((p) => p.id);
  if (S.cfg.real) { holdBack(S); if (S.crowd) say(S, `${S.crowd.n} of the passengers are ${tieOf({ tie: S.crowd.k }).what}`); }
  for (const t of tripSays(S)) say(S, t);
  tellOfThem(S);
  say(S, "The crew are on board, getting the cabin ready");
  return S;
}

// A flight kept by another version of the app, made fit for this one, so an update in the middle of it changes nothing for those on board:
// whatever is new since then is filled in, and all that was there stays. Nothing if it cannot be carried on.
// (what one of the crew was doing in a galley is done where they stand in it now: that may be somewhere else than it was)
function replaced(S, c) {
  const post = L_(S).posts[c.id], j = L_(S).jumps[c.id], sits = (o) => o?.wait != null && o.item == "sit" && !/^Resting/.test(o.act), late = (o) => sits(o) || (o?.wait != null && o.item == "galley" && !/\bbed\b/.test(o.act));
  if (!post || c.cart || !c.ops) return;
  const spot = (o) => (sits(o) ? go(j.x, j.y) : post.deep && !post.idle && /oading the trolley|trolley ready/.test(o.act) ? standsBack(post) : go(post.x, post.y)), out = [];
  if (!c.path.length && late(c.ops[0])) out.push(spot(c.ops[0]));
  else if (c.path.length && late(c.ops[0])) { c.path = []; out.push(spot(c.ops[0])); }
  c.ops.forEach((o, i) => { out.push(o.go && late(c.ops[i + 1]) ? { ...o, ...spot(c.ops[i + 1]), act: o.act } : late(o) ? { ...o, rot: sits(o) ? j.rot : post.rot } : o); });
  c.ops = out;
}
// (tried out on a copy first, whichever version it is from)
function tried(S) {
  const R = structuredClone(S); if (!Array.isArray(S.log) || !Array.isArray(S.hold?.items) || !(S.stage in STAGES) || !S.people.every((p) => seatOf(S, p))) throw Error("damaged");
  for (let i = 0; i < 5; i++) step(R, 1, { phase: "", alt: 20000, agl: 20000, belts: S.belts, bump: 0, hour: S.hour ?? 12, toGo: S.toGo ?? 60, total: S.total ?? 95, now: S.now });
  summary(R);
}
export function resume(kept) {
  try {
    const S = structuredClone(kept);
    if (S.v == VERSION) { tried(S); return S; }
    const T = create({ ...S.cfg, seed: 1, pax: S.people.length }, S.now), fill = (to, from) => { for (const k in from) if (!(k in to)) to[k] = from[k]; };
    fill(S.cfg, T.cfg);
    if (S.people[0] && !S.people[0].trait) personality(S);
    else if (S.v < 14) refit(S);
    // (and no screens in the hands of those on an older aircraft, as they had before 1.8)
    if (S.v < 14 && period(S)) for (const p of S.people) if (p.k == "film" || MODERN.includes(p.k)) { p.on = null; p.k = "rest"; p.act = "Resting"; p.left = Math.min(p.left, 60); }
    const before = S.v < 15, was = S.people.map((p) => "raised" in p); fill(S, T);
    S.people.forEach((p, i) => fill(p, T.people[i]));
    // (nobody is moved up, or said to be a member, in the middle of a flight)
    if (before) { S.people.forEach((p, i) => { if (!was[i]) { delete p.raised; delete p.parted; p.tier = 0; } }); delete S.raised; }
    // (already being made ready for landing: not told again, and not sent round again)
    if (S.secure && UP.includes(S.stage)) { S.told[40] ||= S.t; S.told[20] ||= S.t; if (S.checking) S.lastBag ||= S.t; }
    if (S.sat && S.secure && UP.includes(S.stage)) S.told[10] ||= S.t;
    for (const c of S.crew) replaced(S, c);
    // (a line of its own for each aisle at the back of the 747)
    S.q = { ...queues(S), ...S.q }; S.lavs = { ...empty(S), ...S.lavs };
    for (const p of S.people) if (p.st == "up" && !L_(S).banks[p.to]) { p.to = L_(S).bankOf(seatOf(S, p))[0]; S.q[p.to].push(p.id); p.there = null; }
    S.v = VERSION;
    tried(S); return S;
  } catch { return null; }
}

// ---------- what can be pressed ----------
export function press(S, what) {
  if (what == "board" && S.stage == "waiting") {
    S.stage = "boarding"; endBriefing(S);
    S.door[L_(S).board[0]] = true;
    if (S.cfg.both) S.door[L_(S).board[1]] = true;
    say(S, `Boarding has started, ${S.people.length} passengers${S.cfg.both ? ", by both doors" : ""}`, "you");
    if (startLoading(S)) say(S, "The bags are being loaded");
  } else if (what == "load") { if (startLoading(S)) say(S, "Loading of the hold has started", "you"); }
  else if (what == "seats" && !S.called) { S.called = S.t; pa(S, "Cabin crew, seats for takeoff", PLAIN.takeoff); }
  else if (what == "turn" && S.stage == "empty") beginTurn(S);
  else if (what == "release") release(S);
  else if (/^m\d+$/.test(what)) landingCall(S, +what.slice(1));
  else if (what == "clear" && S.stage == "parked" && !S.belts) {
    S.stage = "leaving";
    S.door[L_(S).board[0]] = true;
    if (S.cfg.both) S.door[L_(S).board[1]] = true;
    say(S, "Cleared to disembark", "you");
  }
}
// The next flight of the same aircraft and crew, during a turnaround: its passengers and bags take the place of the last ones
export function nextFlight(S, cfg) {
  if (S.stage != "turn") return;
  const { crew, log, now, t, turn, door, belts, events } = S, N = create({ ...S.cfg, ...cfg, layout: S.cfg.layout, seed: (S.seed ^ 0x5bd1e995) >>> 1 }, now);
  // (the hold may still have the last flight's bags in it, whose owners have gone)
  const old = turn.next && !turn.hold ? { st: "off", items: [], doors: {} } : S.hold;
  if (!turn.next) for (const x of old.items) delete x.who;
  for (const k in S) delete S[k];
  Object.assign(S, N, { crew, log, now, t, turn, door, belts, events, stage: "turn", hold: old });
  Object.assign(turn, { next: true, hold: N.hold });
  say(S, `Next flight${S.cfg.number ? ` ${S.cfg.number}` : ""}${S.cfg.to ? ` to ${S.cfg.to}` : ""}: ${S.people.length} passengers`, "you");
}
export const switchBelts = (S, on) => { S.hand = on; S.byCall = false; };

// ---------- moving ----------
const toSeat = (S, p) => { const s = seatOf(S, p); return [...L_(S).go(L_(S).near(p.x, p.y), p.x, s.a, legs(s)), [legs(s), s.y], [s.x, s.y]]; };
export const outOf = (S, p) => { const s = seatOf(S, p); return [[legs(s), s.y], [legs(s), L_(S).ay(s.a, legs(s))]]; };
function sit(S, p) {
  const s = seatOf(S, p);
  p.takes = null; p.arms = p.hidden = p.going = false;
  p.satAt ??= S.t;
  Object.assign(p, { st: "seat", x: s.x, y: s.y, rot: s.rot ?? 180, side: s.side, path: [], left: 0, aside: 0, rec: false, tilt: 0, tray: false, rush: 0, deck: 0 });
}
// walks along the path; speed in cm a second. true once there
export function walk(p, dt, speed, clear = 1e9) {
  let go = speed * dt;
  while (p.path.length && go > 0) {
    const [x, y, other] = p.path[0], d = Math.hypot(x - p.x, y - p.y);
    if (other) { p.x = x; p.y = y; p.path.shift(); continue; }
    if (d > 0.5) p.rot = (Math.atan2(y - p.y, x - p.x) * 180) / Math.PI;
    let can = Math.min(go, d);
    // (somebody ahead in the aisle)
    if (Math.abs(x - p.x) > 1 && can > clear) can = Math.max(0, clear);
    if (d > 0) { p.x += ((x - p.x) / d) * can; p.y += ((y - p.y) / d) * can; }
    if (can >= d - 1e-6) { p.path.shift(); go -= can; clear -= can; } else break;
  }
  return !p.path.length;
}
// ---------- small children and whoever looks after them ----------
// Nobody under six goes anywhere alone: under three they are carried, and after that they are led by the hand. The same grown-up each time
const little = (p) => p.child && p.age < 6, given_ = (p) => p.name.split(" ")[0];
function carer(S, p) {
  if (p.carer === undefined) {
    const list = S.people.filter((q) => q.group == p.group && !q.child && !q.wheel), kids = S.people.filter((q) => q.group == p.group && little(q));
    p.carer = list.length ? list[kids.indexOf(p) % list.length].id : null;
  }
  return p.carer ? S.people[+p.carer.slice(1)] : null;
}
// they go along: in their arms, where nobody else is and nothing else is held, or by the hand
function takeAlong(S, q, kids) {
  for (const p of kids) {
    const arms = p.age < 3 && !q.lap && !S.people.some((x) => x.st == "led" && x.arms && x.carer == q.id);
    q.tow = !arms;
    if (p.st != "seat") Object.assign(p, { x: q.x, y: q.y });
    Object.assign(p, { st: "led", arms, hidden: arms, k: "", path: [], rec: false, tray: false, tilt: 0, act: arms ? `Being carried by ${given_(q)}` : q.bag && !S.airAt ? `Following ${given_(q)} to their seat` : `Holding ${given_(q)}'s hand` });
  }
}
// a step behind them; and once they have got where they are going, on to their own seat
function ledAlong(S, dt) {
  for (const p of S.people) if (p.st == "led") {
    const q = carer(S, p);
    if (!q || q.st == "gone") { p.st = "gone"; p.hidden = false; continue; }
    if (["seat", "shuffle", "stow"].includes(q.st) && !(q.st == "stow" && q.path.length)) { Object.assign(p, { hidden: false, st: S.stage == "boarding" ? "shuffle" : "back", x: q.x, y: q.st == "seat" ? L_(S).ay(seatOf(S, q).a, legs(seatOf(S, q))) : q.y, act: "Being helped into the seat" }); p.path = toSeat(S, p); continue; }
    p.hidden = p.arms || Boolean(q.hidden);
    if (p.arms || Math.abs(q.x - p.x) > 900) { p.x = q.x; p.y = q.y; p.going = false; continue; }
    const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy), go = Math.min(d - (q.bag && (q.st == "in" || q.st == "off") ? 64 : 33), 130 * dt);
    p.going = go > 0.2;
    if (go > 0) { p.x += (dx / d) * go; p.y += (dy / d) * go; }
    if (d > 1) p.rot = (Math.atan2(dy, dx) * 180) / Math.PI;
  }
}
const inTow = (S, q) => S.people.filter((p) => p.st == "led" && p.carer == q.id);
// how far the nearest person ahead in the aisle leaves room for, among the list of those in it. (Those coming the other way squeeze past)
function room(list, p, gap = 44) {
  if (!p.path.length || Math.abs(p.path[0][0] - p.x) < 1) return 1e9;
  const dir = Math.sign(p.path[0][0] - p.x);
  let best = 1e9;
  for (const q of list) if (q != p && Math.abs(q.y - p.y) < 40 && !(q.path.length && q.st != "stow" && (q.path[0][0] - q.x) * dir < -1)) { const d = (q.x - p.x) * dir; if (d > 0 || (d == 0 && q.id < p.id)) best = Math.min(best, d - gap - (q.tow && q.bag && (q.st == "in" || q.st == "off") ? 40 : 0)); }
  return best;
}

// ---------- on and off ----------
// the row whose overhead bin a bag goes in, on their own side: each takes two bags a row, and coats and small things besides
function binFor(S, s) {
  const R = L_(S).rows, i = R.findIndex((r) => r.n == s.row), side = s.blk;
  for (const d of [0, 1, -1, 2, -2, 3, -3, 4, -4]) if (R[i + d] && (S.bins[R[i + d].n + side] || 0) < 2) return R[i + d].n;
  return null;
}
function boarding(S, dt) {
  dt *= S.cfg.quick ? 2.5 : 1;
  // the next group is called once the one before has nearly all come through
  if (S.order.length && S.people[+S.order[0].slice(1)].wave != null) {
    const left = S.order.filter((id) => S.people[+id.slice(1)].wave <= (S.wave ?? -1)).length;
    if (left < (S.wave == null ? 1 : 5)) { const next = Math.min(...S.order.map((id) => S.people[+id.slice(1)].wave).filter((w) => w > (S.wave ?? -1))); if (Number.isFinite(next)) { S.wave = next; say(S, `Now boarding: ${waveName(S, next)}`); } }
  }
  const L = L_(S), [near, far] = L.board,
    aisle = S.people.filter((p) => ["in", "stow", "shuffle"].includes(p.st) && L.inAisle(p));
  // the next through each door, a few seconds after the last
  for (const [door, k] of [[near, 0], [far, 1]]) {
    if (!S.door[door]) continue;
    S.next ||= [0, 0];
    S.next[k] -= dt;
    const x = L.doors.find((d) => d.id == door).x, in0 = L.ay(0, x);
    if (S.next[k] > 0 || S.people.some((p) => p.st == "in" && Math.abs(p.x - x) < 45 && (p.y > in0 + 20 || (L.inAisle(p) && Math.abs(p.y - in0) < 40)))) continue;
    const i = S.order.findIndex((id) => { const p = S.people[+id.slice(1)]; return (p.wave ?? -1) <= (S.wave ?? 99) && !(little(p) && carer(S, p)?.st == "out" && S.order.includes(p.carer)) && (!S.door[far] || L.second(seatOf(S, p).x) == Boolean(k)); });
    if (i < 0) continue;
    const p = S.people[+S.order.splice(i, 1)[0].slice(1)], s = seatOf(S, p);
    Object.assign(p, { st: "in", x, y: L.W + 60, act: p.wheel ? "Brought on board in a wheelchair" : p.late ? "Hurrying on board, out of breath" : p.lap ? `Coming on board with ${p.lap.name}, who is ${p.lap.months} months old` : p.wave == 0 && p.age > 75 ? "Coming on board, with time to spare" : "Coming on board", path: [[x, in0], ...L.go(0, x, s.a, legs(s))] });
    const small_ = S.people.filter((q) => little(q) && q.st == "out" && carer(S, q) == p && S.order.includes(q.id));
    if (small_.length) { S.order = S.order.filter((id) => !small_.some((q) => q.id == id)); takeAlong(S, p, small_); const by = small_.map(given_).join(" and "); if (!p.wheel && !p.late) p.act = small_[0].arms ? `Coming on board, carrying ${by}` : p.bag ? `Coming on board with ${by}` : `Coming on board with ${by} by the hand`; }
    // (within Japan people are used to it: they come close together, with little to put away)
    S.next[k] = L.brisk ? between(S, 2.2, 3.8) : between(S, 4.5, 9);
  }
  for (const p of S.people) {
    if (p.st == "in") {
      if (walk(p, dt, p.wheel ? 40 : p.late ? 105 : p.age > 75 ? 46 : p.child || p.age > 70 || inTow(S, p).length ? 58 : 76, room(aisle, p))) {
        const s = seatOf(S, p), over = past(S, p, s).length;
        p.st = "stow";
        p.left = (p.bag ? between(S, 8, 24) * (L.brisk ? 0.5 : 1) : 3) + over * between(S, 3, 6) + (p.wheel ? between(S, 40, 75) : 0);
        p.act = p.wheel ? "Moving across from the wheelchair, with help" : "Finding the seat";
        if (p.bag) {
          const n = binFor(S, s);
          p.bin = n;
          if (n == null) { p.act = "Putting a bag under the seat in front, the bins are full"; p.left = between(S, 6, 12); }
          else {
            const k = n + s.blk;
            S.bins[k] = (S.bins[k] || 0) + 1;
            p.act = "Putting a bag in the overhead bin";
            // (theirs is full: on to the nearest with room, and back again)
            if (n != s.row) { p.act = `No room above row ${s.row}, looking further along`; p.path = L.go(s.a, p.x, s.a, legs(L.rows.find((r) => r.n == n))); }
          }
          p.rot = face(s);
        }
      }
    } else if (p.st == "stow" && p.path.length) {
      const aft = p.path[0][0] > p.x;
      if (walk(p, dt, 62, aft == Boolean(S.door[far] && L.second(p.x)) ? 1e9 : room(aisle, p))) { p.act = `Putting a bag in the bin above row ${p.bin}`; p.rot = face(seatOf(S, p)); }
    } else if (p.st == "stow" && (p.left -= dt) <= 0) { p.st = "shuffle"; p.path = toSeat(S, p).slice(p.bin != null && p.bin != seatOf(S, p).row ? 0 : -2); p.act = "Taking the seat"; }
    else if (p.st == "shuffle" && walk(p, dt, 55)) { sit(S, p); relax(S, p); }
  }
  ledAlong(S, dt);
  missingStep(S, dt);
  if (!S.order.length && !S.missing?.length && S.people.every((p) => seated(p) || p.st == "gone")) {
    S.stage = "ready";
    say(S, `Boarding complete, ${aboard(S).length} on board`, "mark");
    S.greet = S.t + 6;
  }
}
function leaving(S, dt) {
  dt *= S.cfg.quick ? 2 : 1;
  const L = L_(S), [near, far] = L.board, moving = S.people.filter((p) => ["stand", "off"].includes(p.st)), aisle = moving.filter(L.inAisle);
  const open = S.stage == "leaving";
  for (const p of S.people) {
    if (seated(p)) {
      // the aisle seat first, then whoever is next to it, once there is room to stand
      const s = seatOf(S, p), with_ = little(p) && carer(S, p), waits = past(S, p, s).some((q) => !q.wheel && !(little(q) && carer(S, q)));
      const run = hurried(S, p); if (staysPut(S, p)) { p.k = ""; p.act = "Staying seated, to let the others off first"; continue; }
      p.k = ""; p.act = run ? "Ready to run for the next flight" : waits || !open ? "Waiting to get off" : "Getting ready to leave";
      // (whoever came in a wheelchair is helped off last)
      if (p.wheel && S.people.some((q) => !q.wheel && q.st != "gone")) { p.act = "Waiting for the wheelchair"; continue; }
      // (the small ones stay where they are until somebody takes them)
      if (with_ && with_.st != "gone") { p.act = "Waiting to be taken off"; continue; }
      if (!run && (waits || (!open && !(s.aisle && p.sleepy < 0.5)))) continue;
      const bin = p.bag && p.bin && p.bin != s.row ? L.rows.find((r) => r.n == p.bin) : null, back = bin && bin.x > s.x + 20 ? bin.x : 0;
      // (theirs is further back: against everybody coming the other way there is no getting to it)
      if (!run && back && open && S.people.some((q) => q != p && q.st != "gone" && !q.wheel && q.group != p.group && q.x > s.x + 10 && q.x < back + 90 && (q.st != "seat" || !(q.bag && q.bin > seatOf(S, q).row)) && L.near(q.x, q.y) == s.a)) { p.act = "Waiting for the aisle to clear: their bag is further back"; continue; }
      if (aisle.some((q) => Math.abs(q.x - legs(s)) < 42 && L.near(q.x, q.y) == s.a)) continue;
      if (rnd(S) > dt * 0.5) continue;
      Object.assign(p, { st: "stand", path: back && open ? [...outOf(S, p), ...L.go(s.a, legs(s), s.a, legs(bin))] : outOf(S, p), left: p.bag ? between(S, 8, 24) + (bin && !back ? 8 : 0) : 2, act: back && open ? `Going back for a bag above row ${p.bin}` : p.bag ? (p.bin && p.bin != s.row ? `Reaching along for a bag above row ${p.bin}` : "Getting a bag down") : "Standing in the aisle" });
      aisle.push(Object.assign(p, {}));
      p.held = legs(s);
    } else if (p.st == "stand") {
      if (!walk(p, dt, 50)) continue;
      p.left -= dt;
      p.rot = p.bag && p.left > 0 ? face(seatOf(S, p)) : 180;
      if (p.left <= 0 && p.bag) p.act = "Waiting in the aisle with a bag";
      if (p.left > 0 || !open) continue;
      const x = L.doors.find((d) => d.id == (S.door[far] && L.second(p.x) ? far : near)).x;
      const kids = S.people.filter((q) => little(q) && q.st == "seat" && carer(S, q) == p);
      if (kids.length) takeAlong(S, p, kids);
      p.st = "off"; p.act = kids.length ? `Leaving the aircraft with ${kids.map(given_).join(" and ")}` : "Leaving the aircraft"; p.path = [...L.go(L.near(p.x, p.y), p.x, 0, x), [x, L.W + 70]];
    }
    // (nobody goes through the door on the heels of another: a step, a goodbye, a bag that catches)
    else if (p.st == "off" && p.path.length == 1 && !p.through) {
      const d = p.path[0][0]; S.gate ||= {}; if (S.t < (S.gate[d] || 0)) continue;
      S.gate[d] = S.t + (between(S, 1.9, 3.5) + (p.age > 72 ? 2.5 : 0) + (inTow(S, p).length ? 2.5 : 0)) / (S.cfg.quick ? 2 : 1); p.through = true;
    } else if (p.st == "off" && walk(p, dt, p.wheel ? 42 : p.child || p.age > 70 ? 60 : 82, room(aisle, p))) { p.st = "gone"; p.act = "Off the aircraft"; }
  }
  ledAlong(S, dt);
  if (open && S.people.every((p) => p.st == "gone")) {
    S.stage = "empty";
    say(S, "Everyone is off. The crew check the cabin", "mark");
    for (const c of S.crew) task(c, "tidy", sweepOps(S, c, "Checking the seats for anything left behind", 45));
  }
}
// everyone in their places at once: the aircraft moved off before they were, or the page was opened in the air
export function settle(S) {
  if (S.cfg.real && !S.flown) closeNow(S);
  for (const p of S.people) if (!["seat", "gone"].includes(p.st)) { sit(S, p); relax(S, p); }
  S.order = [];
  S.q = queues(S);
  S.lavs = empty(S);
}

// ---------- in the seat ----------
function relax(S, p) {
  // (up again after the night)
  if (p.bedded && S.wake && !(p.on?.k == "sleep" && p.on.left > 60)) return awayWith(S, p);
  const s = seatOf(S, p), low = S.low, ground = !UP.includes(S.stage);
  // now and then somebody gets up: for something in the overhead bin, to stretch their legs, or to see a friend further back
  const L = L_(S);
  const bar = loungeOf(L);
  if (bar && s.cls == "first" && !p.child && S.stage == "cruise" && canGoUp(S) && !S.told[40] && !S.svc && !S.fine?.k && !(p.have && !p.have.trash) && !(p.lounged > S.t) && rnd(S) < (p.smoker ? (p.crave > (p.every || 45) ? 0.7 : 0.3) : S.cfg.smoking ? 0.07 : 0.16)) {
    const taken = S.people.filter((q) => q.st == "roam" && q.chair != null).map((q) => q.chair), free_ = bar.seats.map((_, i) => i).filter((i) => !taken.includes(i));
    if (free_.length) {
      if (p.have?.trash) p.have = null;
      p.tray = false; p.rec = false; p.chair = pick(S, free_); p.lounged = S.t + 90 * MIN;
      Object.assign(p, { st: "roam", up: 1, fetch: 0, k: "", act: L.lounge ? "Going to sit in the lounge" : p.smoker ? "Going up to the lounge for a cigarette" : "Going up the spiral stairs to the lounge", then: null, left: between(S, 14, 45) * MIN, path: [...outOf(S, p), ...L.to({ x: legs(s), y: L.ay(s.a, legs(s)) }, ...bar.foot, 0)] });
      return;
    }
  }
  const trip = canGoUp(S) && !S.told[40] && !S.svc && !(S.fine?.k && s.cls != "eco" && s.cls != "plus") && !p.child && S.people.filter((q) => q.st == "roam").length < 5 && !(p.roamed > S.t) && roams(S, p, s, ease(s));
  // (and not again for a good while)
  if (trip) p.roamed = S.t + 50 * MIN;
  if (trip) return void wander(S, p, s, trip);
  // asleep for the night, people wake now and then, turn over and are off again
  if (p.k == "sleep" && !(p.on?.left > 60) && nightly(S) && !low && S.toGo > 75 && tired(S, p) && rnd(S) < 0.45 + 0.35 * soundly(s)) {
    Object.assign(p, { on: { k: "sleep", act: words(S, p, "sleep", []), left: spell(S, s, 0.7) * MIN, begun: 2 }, k: "rest", act: pick(S, ["Turning over", "Trying to get comfortable", "Awake for a moment, looking at the time"]), left: between(S, 0.7, 5) * MIN });
    return;
  }
  // (it takes a while to fall asleep, and a while to come to)
  if (p.k == "sleep" && !(p.on?.k == "sleep" && p.on.left > 60)) return comingTo(S, p);
  if (p.on?.k == "sleep" && p.k != "sleep" && p.on.left > 60 && may(S, p, "sleep") && dropOff(S, p)) { if (p.on) leanFor(S, p, s); return; }
  // back to what they were in the middle of, with something short in between now and then
  const on = p.on;
  if (on && on.left > 60 && may(S, p, on.k)) {
    if (!p.short && on.k != "sleep") {
      const x = rnd(S);
      if (x < 0.4) { const k = choice(S, p, s, Object.keys(BRIEF)); if (k && k != p.brief) { p.short = true; p.brief = p.k = k; p.act = said(S, p, k, s); p.left = between(S, ...BRIEF[k]); return; } }
      else if (x < 0.52 && chat(S, p, s, between(S, 1.5, 6) * MIN)) { p.short = true; return; }
      else if (x < 0.6 && on.k != "rest") { p.short = true; p.k = "rest"; p.act = pick(S, ["Looking up for a while", "Resting their eyes", "Watching what goes on in the aisle"]); p.left = between(S, 0.5, 3) * MIN; return; }
    }
    p.short = false;
    Object.assign(p, { k: on.k, act: on.act, left: on.k == "sleep" ? on.left : Math.min(on.left, between(S, 6, 18) * MIN) });
    if (on.rec != null && on.k in LEAN && canLean(S, s) && !p.tray && !(p.have && !p.have.trash)) p.rec = Boolean(on.rec); else lean(S, p, s);
    return;
  }
  p.short = false;
  const k = choice(S, p, s, PASTIMES.map((x) => x[0]).filter((k) => !BRIEF[k])) || "rest", [from, to] = k == "sleep" ? (nightly(S) ? [0, 0] : S.stage == "cruise" || S.stage == "climb" ? (S.total > 300 ? [20, 70] : [10, 36]) : [6, 18]) : SPELL[k], mins = k == "sleep" && nightly(S) ? spell(S, s, small(S) || S.total > 420 ? 1 : 0.55) : between(S, from, to);
  p.on = null;
  if (k == "talk") {
    if (chat(S, p, s, mins * MIN)) return;
    p.k = "rest"; p.act = said(S, p, "rest", s); p.left = between(S, 2, 8) * MIN;
    return;
  }
  if (k == "sleep" && nightly(S) && forTheNight(S, p)) return;
  if (k == "sleep" && (askBed(S, p) || makeOwn(S, p))) return;
  p.k = k; p.act = said(S, p, k, s);
  p.on = { k, act: p.act, left: mins * MIN };
  if (k == "sleep") { p.k = "rest"; if (dropOff(S, p)) { if (p.on) leanFor(S, p, s); return; } p.k = k; }
  p.left = k == "sleep" ? p.on.left : Math.min(p.on.left, between(S, 6, 18) * MIN);
  lean(S, p, s);
  p.on.rec = p.rec;
}
// how long people stay with a thing, in minutes: a film is a film
const SPELL = { read: [15, 70], phone: [4, 26], film: [40, 125], music: [15, 65], window: [2, 11], talk: [4, 18], mag: [5, 20], laptop: [20, 85], puzzle: [10, 38], rest: [3, 16], podcast: [18, 60], pictures: [4, 14], game: [8, 38], sudoku: [10, 35], journal: [8, 28], study: [20, 65], plan: [5, 18], papers: [15, 55], ownfood: [4, 12], readaloud: [6, 18], toycar: [4, 16], stickers: [5, 18] };
// What time it is for those on board: as it was where they set off, and on from there by X-Plane's clock, so that it follows when that is changed.
// (Joined in the air it is the time where the aircraft is)
const bodyOf = (S) => S.body ?? S.hour ?? 12, small = (S) => bodyOf(S) >= 22 || bodyOf(S) < 5.5, nightly = (S) => !S.wake && (small(S) || Boolean(S.hush));
// How many would be asleep now, of a hundred, by that clock: next to nobody in the middle of the day, a few after lunch, more on a flight that
// left at dawn, and most in the small hours. On a long flight by day people sleep about two hours of it in all, as has been measured
const DOZE = [[0, 52], [3, 60], [5, 46], [6, 27], [7, 17], [8.5, 9], [10, 4], [12.5, 4], [14, 8], [15.5, 8], [17, 4], [20, 5], [21.5, 17], [23, 40], [24, 52]];
export function dozing(S) {
  const b = bodyOf(S), i = Math.max(1, DOZE.findIndex((x) => b < x[0])), [h0, v0] = DOZE[i - 1], [h1, v1] = DOZE[i] || DOZE.at(-1), T = S.total || 95;
  let n = v0 + ((v1 - v0) * (b - h0)) / (h1 - h0 || 1);
  if (n < 20) n *= T > 540 ? 2.2 : T > 300 ? 2 : T < 75 ? 0.6 : 1; else if (T < 100) n *= 0.7;
  if (S.hush && !S.wake) n = small(S) || b > 20 || b < 7 ? 82 : Math.max(n, 22);
  return n * (S.wake ? 0.2 : 1) * (UP.includes(S.stage) ? (S.toGo < 25 ? 0.2 : S.toGo < 45 ? 0.55 : 1) : 0.4);
}
// (looked at every few seconds, not for each of them)
const asleepShare = (S, cls) => { if (!(S.t - (S.napAt ?? -99) < 5) || typeof S.naps != "object") { S.napAt = S.t; const L = L_(S), n = {}; for (const p of S.people) for (const c of ["all", L.byId[p.seat]?.cls]) { const x = (n[c] ||= [0, 0]); x[1]++; if (p.k == "sleep" || p.on?.k == "sleep") x[0]++; } S.naps = Object.fromEntries(Object.entries(n).map(([c, [a, b]]) => [c, (a / b) * 100])); } return S.naps[cls] ?? 0; };
// whether something can be done just now
const may = (S, p, k) => !((S.low || !UP.includes(S.stage) || S.secure) && !QUIET.includes(k)) && !(period(S) && (MODERN.includes(k) || (k == "film" && !showing(S)))) && !(k == "sleep" && (p.noise > S.t || p.awake > S.t));
// what each is fond of, which stays the same for the whole flight
const taste = (p, k) => { p.own ??= p.sleepy * 997 + p.age; let h = p.own; for (const x of k) h = (h * 31 + x.charCodeAt(0)) % 9973; return 0.12 + 2.64 * (h / 9973) ** 2; };
const said = (S, p, k, s) => { const act = words(S, p, k, beside(S, p, s).filter((q) => q.k != "sleep")); if (k == "film" && period(S)) { viewing(S, p); return p.act; } return period(S) ? ofThen(S, k, act) : act; };
function choice(S, p, s, keys) {
  const ground = !UP.includes(S.stage), alone = p.kind == "alone" || p.kind == "work", long = S.total > 170, fed = budget(S) || !long || (s.cls == "eco" || s.cls == "plus" || !handed(S) ? S.done.some((k) => k == "meal") : fedByHand(S)), list = [];
  for (const [k, base, fits] of PASTIMES) {
    if (!keys.includes(k) || !may(S, p, k) || (fits && !fits(p, S)) || (p.child && !able(p, k))) continue;
    let w = base * likes(p, k) * tripLikes(S, k) * (BRIEF[k] ? 1 : taste(p, k));
    if (k == "window") w *= s.window ? (S.low ? 5 : 1) * (S.dark ? 0.3 : 1) * (asleepNow(S) ? 0.04 : 1) : 0;
    // more at the start than once everything has been said
    if (k == "talk") w *= (p.friend ? 1.5 : alone ? 0.12 : 1.7) * (ground || S.t - S.airAt < 40 * MIN ? 1.5 : nightly(S) ? 0.35 : 0.8);
    // by the clock where they are; not before the meal on a long flight, and hardly any more once it is nearly there
    if (k == "sleep") {
      // (no more of them than there would be at this time; but the smallest sleep when they like)
      const in_ = settledIn(S, p), want = S.airAt == null ? early(S) : dozing(S) * in_ * soundly(s), tot = p.child && p.age < 4;
      w *= !in_ ? 0 : tot ? 1.6 : asleepShare(S, S.airAt == null ? "all" : s.cls) >= want ? 0 : Math.max(0.35, Math.min(6, want * 0.1)) * (p.child ? 0.7 : 1) * sleeps(S, p) * (s.window ? 1.25 : 1) * (fed ? 1 : 0.4);
    }
    if (k == "laptop") w *= p.child ? 0 : p.kind == "work" ? (nightly(S) ? 1.5 : 5) : 0.5;
    // the screen in front, on a long flight; on a short one there is only what they brought, and no time for a whole film
    if (k == "film") w *= period(S) ? (showing(S) && !(p.child && p.age < 3) ? 5 : 0) : (long ? 1.7 : 1) * (UP.includes(S.stage) && S.toGo < 40 ? 0.3 : 1) * (ground ? 0.3 : 1) * (p.child ? (p.age < 3 ? 0.5 : 1.8) : 1);
    if (k == "phone") w *= ground ? 3 : 1;
    if (p.child && p.age < 9 && ["mag", "puzzle", "rest", "read"].includes(k)) w *= 0.4;
    if (p.child && p.age < 5 && ["read", "phone"].includes(k)) w = 0;
    if (k == "ownfood" && budget(S)) w *= 3;
    if (w > 0) list.push([k, w]);
  }
  let r = rnd(S) * list.reduce((a, x) => a + x[1], 0);
  for (const x of list) if ((r -= x[1]) <= 0) return x[0];
  return list.at(-1)?.[0];
}
// It takes two: whoever sits beside them looks up from what they are at, and goes back to it afterwards
function chat(S, p, s, secs) {
  const near = beside(S, p, s).filter((q) => !["sleep", "eat", "scared", "cry", "smoke"].includes(q.k)), mate = near.find((q) => q.group == p.group) || near.find((q) => q.seat == p.friend) || (rnd(S) < (p.trait == "chatty" ? 0.6 : 0.12) ? near.find((q) => !q.child && q.trait != "quiet") : null);
  if (!mate) return false;
  p.k = "talk"; p.act = words(S, p, "talk", [mate]); if (period(S)) p.act = ofThen(S, "talk", p.act);
  p.left = secs;
  if (mate.k != "talk") { mate.k = "talk"; mate.act = mate.child && mate.age < 4 ? `Listening to ${p.name.split(" ")[0]}` : p.child && p.age < 4 ? `Keeping ${p.name.split(" ")[0]} amused` : `Talking with ${p.name.split(" ")[0]}`; mate.left = secs + between(S, 1, 9); }
  return true;
}
// how readily somebody gets up: easily from the aisle, and least from the window, with others to climb over
const holds = (s) => (s.aisle ? -8 : s.window ? 16 : 11);
const ease = (s) => (s.aisle ? 1.5 : s.window ? 0.35 : 0.6);
// Seats go back only once the crew are up and the cabin is not being made ready, and not at the exits or in the last row; a budget
// airline's do not at all. Most do it to sleep, some for a film, fewer on a short flight, and nobody with a laptop or a tray in use.
const MODERN = ["phone", "podcast", "pictures", "game", "laptop", "plan"];
// (further back, and oftener, the further they go: sleep.js)
const LEAN = LEANS;
const leanFor = (S, p, s) => { const k = p.k; if (s.suite) return; if (!p.have || p.have.trash) { p.tray = false; p.have = null; } p.k = "sleep"; const act = p.act; lean(S, p, s); p.k = k; p.act = act; };
export const canLean = (S, s) => (!budget(S) || Boolean(s?.suite)) && Boolean(S.free) && !S.secure && !S.low && ["climb", "cruise", "descent"].includes(S.stage);
function lean(S, p, s) {
  // (a suite is made into a bed, always, with the table out of the way)
  if (s.suite && p.k == "sleep" && canLean(S, s)) { p.tray = false; p.have = null; }
  if (!canLean(S, s) || s.fixed || (p.child && p.age < 5) || p.tray || (p.have && !p.have.trash) || !(p.k in LEAN)) { if (!(p.k in BRIEF)) p.rec = false; return; }
  // (for a nap in the middle of the day nobody makes a bed of it)
  if (s.suite && p.k == "sleep" && !nightly(S)) { p.rec = false; if (!/^(Dozing|Nodding)/.test(p.act)) { p.act = pick(S, ["Dozing", "Nodding off over a film", "Dozing, feet up"]); if (p.on) p.on.act = p.act; } return; }
  if (s.suite && p.k == "sleep") { p.rec = true; p.act = pick(S, ["Asleep in a flat bed", "Asleep under the duvet", "Fast asleep, stretched out flat"]); if (p.on) p.on.act = p.act; return; }
  const r = rnd(S);
  if (r < leans(S, s, p.k) * ((S.total || 95) < 90 ? 0.55 : 1)) p.rec = true;
  else if (r > 0.75) p.rec = false;
}
// Where the seats lie flat and it is night: most change into pyjamas first on a long flight, and then put the bed down themselves (in First
// somebody of the crew does that). Once they are up for good it is folded away again
function makeOwn(S, p) {
  const s = seatOf(S, p); if (!s.suite || p.bedded || !nightly(S) || !canLean(S, s) || p.child && p.age < 5) return false;
  if (S.total > 420 && !p.pj && !p.child && p.sleepy > 0.3) { p.pj = "to"; if (canGoUp(S)) { p.rush = S.t + between(S, 5, 40); p.k = "rest"; p.act = "Getting the pyjamas out"; p.left = 150; p.on = null; return true; } }
  p.bedded = true;
  Object.assign(p, { k: "bed", act: pick(S, ["Putting the bed down", "Spreading out the mattress and duvet"]), left: between(S, 45, 100), tray: false, rec: true, have: p.have?.trash ? null : p.have });
  p.on = { k: "sleep", act: "Asleep under the duvet", left: between(S, 80, 220) * MIN, rec: true };
  return true;
}
const awayWith = (S, p) => { p.bedded = false; p.on = null; p.k = "bed"; p.act = pick(S, ["Folding the duvet away", "Putting the seat back up"]); p.left = between(S, 25, 60); p.rec = false; if (p.pj == "on" && S.toGo > 40) { p.pj = "off"; p.rush = S.t + between(S, 60, 500); } };
// what has to be done before landing: rubbish handed in, the table up and the seat upright
function putAway(S, p) {
  const slept = p.k == "sleep" && p.rec;
  Object.assign(p, { have: null, tray: false, rec: false, stow: 0 });
  if (p.scared > 0 || p.cry > 0) return;
  if (p.bedded) { p.bedded = false; p.on = null; p.k = "bed"; p.act = "Putting the bed away for landing"; p.left = 45; return; }
  if (slept) { p.on = null; p.k = "rest"; p.act = "Woken to put the seat upright"; p.left = 40; }
  else if (!QUIET.includes(p.k)) relax(S, p);
}
// up for something, and back when it is done
function wander(S, p, s, trip) {
  for (const q of past(S, p, s)) if (q.k != "sleep" && !(q.scared > 0)) { q.act = q.child && q.age < 5 ? `Lifted up, to let ${p.seat} out` : `Letting ${p.seat} out`; q.k = "rest"; q.left = 12; }
  Object.assign(p, { st: "roam", fetch: 0, k: "", act: trip.going, then: trip.there, face: trip.face, left: trip.secs, get: trip.get || null, path: [...outOf(S, p), ...(trip.to ? L_(S).to({ x: legs(s), y: L_(S).ay(s.a, legs(s)) }, ...trip.to) : [])] });
}
// The seatbelt sign goes off, or a meal is cleared away: over the next few minutes some go to the toilet, and some get something down
// from the overhead bins. toilet and bin are how many in a hundred
function stir(S, toilet, bin, over) {
  for (const p of S.people) if (seated(p) && p.k != "sleep" && !(p.child && p.age < 5)) {
    if (rnd(S) * 100 < toilet * ease(seatOf(S, p)) * (p.need > 70 ? 2.4 : p.need > 38 ? 0.7 : 0.08)) p.rush = S.t + 8 + between(S, 0, 1) ** 1.6 * over;
    else if (p.bag && rnd(S) * 100 < bin * ease(seatOf(S, p))) p.fetch = S.t + 5 + between(S, 0, 1) ** 1.6 * over;
  }
}
function sitting(S, p, dt, env) {
  if (p.k == "sleep") p.asleep += dt;
  // (asleep since before the seats could go back)
  if (p.k == "sleep" && !p.rec && nightly(S) && canLean(S, seatOf(S, p)) && seatOf(S, p).suite) lean(S, p, seatOf(S, p));
  else if (p.k == "sleep" && !p.rec && !p.tray && !p.child && deep(seatOf(S, p)) && canLean(S, seatOf(S, p)) && rnd(S) < dt / 90) { p.rec = true; if (p.on) p.on.rec = true; }
  if (p.on && p.k == p.on.k) p.on.left -= dt;
  if (p.stow && S.t >= p.stow) putAway(S, p);
  // (a seat takes a few seconds to go back or come up)
  const to = p.rec ? 1 : 0;
  if ((p.tilt || 0) != to) p.tilt = to ? Math.min(1, (p.tilt || 0) + dt / 3) : Math.max(0, p.tilt - dt / 3);
  // (what they eat and drink goes down as they do other things)
  if (p.have) {
    p.have.left -= dt;
    if (p.have.left <= 0 && !p.have.trash) {
      p.have.trash = true; p.k = ""; p.left = 0;
    }
  }
  if (p.scared > 0) { p.scared -= dt; if (p.scared <= 0) relax(S, p); return; }
  if (p.cry > 0) { p.cry -= dt; if (p.cry <= 0) { relax(S, p); p.act = "Calm again"; } return; }
  if (p.ill && unwell(S, p, dt)) return;
  // (not while a trolley is by their row, or the aisle there is taken)
  if (p.fetch && S.t > p.fetch && canGoUp(S) && !(p.have && !p.have.trash)) {
    if (S.t > p.fetch + 900) p.fetch = 0;
    else if (!S.carts.some((c) => c.a == seatOf(S, p).a && Math.abs(c.x - p.x) < 260) && !S.people.some((q) => q.st != "seat" && !q.hidden && Math.abs(q.x - p.x) < 60 && Math.abs(q.y - p.y) < 220)) return void wander(S, p, seatOf(S, p), binTrip(S, seatOf(S, p)));
  }
  if (p.k == "smoke") { p.need += (dt / MIN) * 0.3; if ((p.left -= dt) > 0 && !noSmoking(S)) return; puff(S, p); }
  else if (p.smoker && catchUp(S, p, dt)) return;
  if ((p.left -= dt) <= 0) relax(S, p);
  // (most go before they board, and few more than once in four hours; those by the window hold on for longer)
  // (the smallest are in nappies)
  if (p.child && p.age < 3) { p.need = 0; p.rush = 0; return; }
  p.need += (dt / MIN) * (p.drip ??= 0.13 + (rnd(S) < 0.09 ? between(S, 0.45, 1) : 0.75 * rnd(S) ** 3.4) * (0.05 + ease(seatOf(S, p)))) * (p.k == "sleep" ? 0.85 : 1);
  if (p.k == "sleep" && p.need < 130) return;
  // (those by the window hold on for longer)
  if ((p.need > 100 + holds(seatOf(S, p)) || (p.rush && S.t > p.rush)) && canGoUp(S) && !(p.have && !p.have.trash) && S.t > (p.wait || 0)) {
    const L = L_(S), s = seatOf(S, p), to = soonest(S, L, p, s), x = L.banks[to].x;
    p.wait = S.t + between(S, 20, 120);
    // nobody likes to wake the person beside them
    const over = past(S, p, s);
    if (p.need < 122 && over.some((q) => q.k == "sleep")) { p.wait = S.t + between(S, 120, 300); p.rush = 0; if (p.k != "sleep" && p.need > 100) p.act = `Would like to get out, but ${over.find((q) => q.k == "sleep").seat} is asleep`; return; }
    // (few join a line that is already two long: they look again later)
    // (three at the most, and that only when there is a rush after a meal or before the landing)
    if (S.q[to].length > (p.need > 112 || (p.rush && S.rushed > S.t) ? 2 : 1)) return;
    // no way past a trolley: they wait for it to go by
    if (S.carts.some((c) => c.a == s.a && (c.x - p.x) * (x - p.x) > -80 * Math.abs(x - p.x) && Math.abs(c.x - p.x) < Math.abs(x - p.x))) { if (rnd(S) < 0.2) p.act = byTray(S, "Waiting for the trolley to pass", "Waiting for the crew to pass"); return; }
    // (and when the way out is clear for once, others in the row take the chance)
    for (const q of S.people) if (q != p && seated(q) && q.k != "sleep" && q.need > 70 && seatOf(S, q).row == s.row && seatOf(S, q).blk == s.blk && Math.abs(q.y - L.ay(s.a, s.x)) > Math.abs(p.y - L.ay(s.a, s.x)) && rnd(S) < 0.25) q.rush = S.t + between(S, 2, 8);
    for (const q of over) { q.act = q.child && q.age < 5 ? `Lifted up, to let ${p.seat} out` : `Letting ${p.seat} out`; q.k = "rest"; q.left = 12; if (q.asleepNow) cheer(q, -1); }
    // (a small one is taken, by somebody who has their hands free)
    if (little(p) && carer(S, p)) {
      const q = carer(S, p);
      if (!seated(q) || q.k == "sleep" && p.need < 118 || (q.have && !q.have.trash) || S.people.some((x) => x.st == "led" && x.carer == q.id)) { p.wait = S.t + 45; p.act = "Asking to be taken to the toilet"; return; }
      p.rush = 0; q.have = null; q.tray = false; q.rec = false; q.on = null;
      S.q[to].push(q.id);
      Object.assign(q, { st: "up", rush: 0, out: true, to, k: "", takes: p.id, act: `Taking ${given_(p)} to the lavatory`, path: outOf(S, q) });
      takeAlong(S, q, [p]);
      return;
    }
    S.q[to].push(p.id);
    Object.assign(p, { st: "up", rush: 0, out: true, to, k: "", act: p.brush ? "Going to brush their teeth" : "Going to the lavatory", path: outOf(S, p) });
  }
}
// The toilets where they would be done first: how far it is, and how long the line is for as many as there are
const lavsOf = (L, k) => L.lavs.filter((l) => (l.bank || l.id).startsWith(k));
const waitAt = (S, L, p, k) => { const all = lavsOf(L, k), ahead = S.q[k].filter((x) => x != p.id).length + all.filter((l) => S.lavs[l.id]).length; return Math.abs(L.banks[k].x - p.x) / 72 + (Math.max(0, ahead - all.length + 1) * 165) / all.length; };
const soonest = (S, L, p, s) => L.bankOf(s).reduce((a, k) => (waitAt(S, L, p, k) < waitAt(S, L, p, a) ? k : a));
// (whoever gets there first is first, and not whoever got up first: a toilet is only taken by somebody who is standing by it)
function arrive(S, L, p) {
  if (p.there == p.to) return;
  const q = S.q[p.to], n = q.filter((x) => S.people[+x.slice(1)].there == p.to).length, [x, y] = L.banks[p.to].spot(n);
  if (Math.hypot(p.x - x, p.y - y) > 110 && !lavsOf(L, p.to).some((l) => Math.hypot(p.x - l.way[0][0], p.y - l.way[0][1]) < 130)) return;
  p.there = p.to; p.since_ = S.t; q.splice(q.indexOf(p.id), 1); q.splice(n, 0, p.id);
}
export const canGoUp = (S) => mayStand(S) || !S.belts && !S.secure && !S.secured && !S.rough && ["climb", "cruise", "descent"].includes(S.stage);
function walkers(S, dt) {
  const L = L_(S);
  ledAlong(S, dt);
  for (const p of S.people) {
    if (!["up", "lav", "back", "roam"].includes(p.st)) continue;
    // told to sit down: whoever is in the lavatory finishes first
    if (p.st == "up" && !canGoUp(S)) { S.q[p.to] = S.q[p.to].filter((x) => x != p.id); goBack(S, p); p.act = "Going back, the seatbelt sign is on"; }
    // stepping out of the way of a trolley
    if (p.path.length && L.inAisle(p)) {
      const dir = Math.sign(p.path[0][0] - p.x), c = S.carts.find((c) => c.a == L.near(p.x, p.y) && (c.x - p.x) * dir > 0 && Math.abs(c.x - p.x) < 150);
      if (c && (p.aside = (p.aside || 0) + dt) < 14) { p.act = byTray(S, "Waiting to get past the trolley", "Waiting to get past the crew"); continue; }
    } else p.aside = 0;
    if (p.st == "roam" && p.chair != null) { upstairs(S, L, p, dt); continue; }
    if (p.st == "roam") {
      if (!canGoUp(S)) { goBack(S, p); p.act = "Going back, the seatbelt sign is on"; continue; }
      if (!walk(p, dt, 66)) continue;
      if (p.then) { p.act = p.then; p.then = null; p.rot = p.face; }
      // (out of the way of a trolley coming by)
      if ((p.left -= dt) <= 0 || S.carts.some((c) => c.a == L.near(p.x, p.y) && Math.abs(c.x - p.x) < 170)) { cheer(p, 2); goBack(S, p); }
      continue;
    }
    if (p.st == "up") {
      arrive(S, L, p);
      // (tired of waiting, and there is one free somewhere else)
      if (p.there == p.to && !p.takes && S.t - p.since_ > 25 && !p.path.length) { p.since_ = S.t; const k = L.bankOf(seatOf(S, p)).find((k) => k != p.to && !S.q[k].length && lavsOf(L, k).some((l) => !S.lavs[l.id]) && waitAt(S, L, p, k) < 60); if (k) { S.q[p.to] = S.q[p.to].filter((x) => x != p.id); S.q[k].push(p.id); Object.assign(p, { to: k, there: null, act: "Going to one that is free" }); } }
      const q = S.q[p.to], i = q.indexOf(p.id), lav = i == 0 && p.there == p.to && lavsOf(L, p.to).filter((l) => !S.lavs[l.id]).sort((a, b) => Math.hypot(a.way[0][0] - p.x, a.way[0][1] - p.y) - Math.hypot(b.way[0][0] - p.x, b.way[0][1] - p.y))[0];
      if (lav) {
        q.shift(); p.there = null;
        S.lavs[lav.id] = p.id;
        Object.assign(p, { st: "lav", lav: lav.id, act: p.brush ? "Brushing their teeth" : "In the lavatory", left: between(S, 80, 240) + (p.takes ? 90 : 0) + (p.brush ? 50 : 0), path: [...L.to(p, ...lav.way[0]), ...lav.way.slice(1)] });
        continue;
      }
      if (p.out && p.path.length < 2) p.out = false;
      if (!p.out) {
        const [x, y] = L.banks[p.to].spot(i), end = p.path.at(-1) || [p.x, p.y];
        if (Math.abs(end[0] - x) + Math.abs(end[1] - y) > 2) p.path = L.to(p, x, y);
      }
      if (walk(p, dt, 72) && i >= 0) { p.act = i ? `Queuing for the lavatory, ${i + 1}${i == 1 ? "nd" : i == 2 ? "rd" : "th"} in line` : "Waiting for the lavatory"; p.rot = L.banks[p.to].rot; }
    } else if (p.st == "lav") {
      if (!walk(p, dt, 60)) continue;
      p.hidden = true;
      if ((p.left -= dt) > 0) continue;
      S.lavs[p.lav] = null;
      p.hidden = false;
      p.need = between(S, 0, 12); p.brush = false;
      if (p.pj == "to") { p.pj = "on"; p.day = p.top; p.top = airlineOf(S.cfg).pyjamas || "#8d97a8"; } else if (p.pj == "off") { p.pj = "done"; p.top = p.day; }
      if (p.takes) { const kid = S.people[+p.takes.slice(1)]; kid.need = between(S, 0, 12); p.takes = null; }
      cheer(p, 1);
      const [x, y] = L.lavs.find((l) => l.id == p.lav).way[0];
      goBack(S, p);
      p.path = [[x, y], ...L.home({ x, y }, seatOf(S, p))];
    } else if (walk(p, dt, 72)) { sit(S, p); if (!(p.get && broughtBack(S, p))) relax(S, p); }
  }
}
// (upstairs in the 747, and behind the first door in the Convair)
const loungeOf = (L) => (L.upper?.bar ? L.upper : L.lounge);
// Up the stairs, a chair and a drink in the lounge, and down again. up is how far they have got
function upstairs(S, L, p, dt) {
  const U = loungeOf(L), here = Boolean(L.lounge), chair = U.seats[p.chair], stop = !canGoUp(S);
  if (p.up < 4 && stop && p.up != 1) { p.up = 4; p.act = here ? "Going back, the seatbelt sign is on" : "Coming down, the seatbelt sign is on"; p.k = ""; p.path = [U.head]; }
  if (p.up == 1) {
    if (stop) { p.chair = null; goBack(S, p); p.act = "Going back, the seatbelt sign is on"; return; }
    if (!walk(p, dt, 66)) return;
    [p.x, p.y] = U.head; p.deck = here ? 0 : 1; p.up = 2; p.path = [[chair.x, chair.y]]; p.act = "Finding a chair in the lounge";
  } else if (p.up == 2) {
    if (!walk(p, dt, 55)) return;
    p.up = 3; p.rot = chair.rot; p.next = 0;
    if (here || S.crew.some((c) => c.deck)) p.had.push(pick(S, sober(S, ["a dry martini", "a whisky and soda", "a glass of champagne", "a gin and tonic", "a ginger ale", "a Bloody Mary"])));
  } else if (p.up == 3) {
    if ((p.left -= dt) <= 0) { p.up = 4; p.k = ""; p.act = here ? "Going back to the seat" : "Going back downstairs"; p.path = [U.head]; cheer(p, 5, here ? "Time in the lounge" : "Time in the lounge upstairs"); return; }
    if ((p.next -= dt) > 0) return;
    p.next = between(S, 2, 6) * MIN;
    const smokes = p.smoker && (!p.packed || rnd(S) < 0.6);
    p.packed = smokes;
    p.k = smokes ? "smoke" : pick(S, ["drink", "talk", "talk", "mag"]);
    p.act = { smoke: pick(S, ["Smoking in the lounge", "Smoking over a drink in the lounge", "Lighting somebody's cigarette in the lounge"]), drink: "Having a drink in the lounge", talk: pick(S, ["Talking business in the lounge", ...(here ? ["Swapping stories across the table", "Comparing notes on hotels", "Dealing a hand of cards"] : ["Swapping stories at the bar", "Comparing notes on Tokyo hotels", "Laughing at the bar's jokes"])]), mag: "Leafing through a magazine in the lounge" }[p.k];
    if (smokes) p.crave = 0;
  } else if (walk(p, dt, 55)) { [p.x, p.y] = U.foot; p.deck = 0; p.chair = null; p.up = 0; goBack(S, p); }
}
function goBack(S, p) {
  p.there = null;
  p.st = "back"; p.act = "Going back to the seat";
  p.path = L_(S).home(p, seatOf(S, p));
}

// ---------- the crew ----------
const teamOf = (S, c) => L_(S).team.find((x) => x.id == c.id);
const crew = (S, id) => S.crew.find((c) => c.id == id);
export function task(c, job, ops) { c.hidden = false; if (c.deck) { c.deck = 0; [c.x, c.y] = c.foot; } c.job = job; c.ops = ops; c.path = []; }
// (with no y it is along their own aisle)
export const go = (x, y = null, speed = 80) => ({ go: [x, y], speed });
export const wait = (s, act, item = "", rot = null) => ({ wait: s, act, item, rot });
function ops(S, c, dt) {
  if (c.cart) return;
  if (c.path.length) { walk(c, dt, c.speed || 80); return; }
  const o = c.ops[0];
  if (!o) return;
  if (o.go) {
    const L = L_(S), x = o.go[0], y = o.go[1] ?? L.ay(teamOf(S, c)?.a ?? c.a ?? 0, x);
    if (o.act) c.act = o.act;
    c.item = o.item || "";
    c.speed = o.speed;
    c.path = L.to(c, x, y);
    c.ops.shift();
  } else if (o.walk) {
    c.act = o.act; c.item = o.item || ""; c.speed = 65;
    c.path = o.walk.map((x) => [...x]);
    c.ops.shift();
  } else if (o.wait != null) {
    c.act = o.act; c.item = o.item;
    // (up the stairs, if that is where it is)
    if (o.item == "up" && !c.deck) { c.deck = 1; c.foot = L_(S).upper.foot; [c.x, c.y] = o.at || L_(S).upper.cockpit; }
    if (o.item == "bunk") c.hidden = true;
    if (o.rot != null) c.rot = o.rot;
    if ((o.wait -= dt) <= 0) { c.ops.shift(); if (c.deck) { c.deck = 0; [c.x, c.y] = L_(S).upper.foot; } }
  } else if (o.done) {
    c.ops.shift();
    if (["row", "trolley", "checked", "off"].includes(o.done)) turnDone(S, c, o);
    if (o.done == "came") S.people[+o.id.slice(1)].came = S.t;
    if (o.done == "call") answer(S, c, o.id);
    if (o.done == "cleared") { const p = S.people[+o.id.slice(1)]; if (p.have?.trash) p.have = null; }
    if (o.done == "cot" || o.done == "cotaway") cotFitted(S, o.id, o.done == "cot");
    if (o.done == "dish") dish(S, o.id);
    if (o.done == "welcome") dish(S, o.id, "welcome");
    if (o.done == "bed") bedDone(S, o.id);
    if (o.done == "told") { S.rowdy.coming = 0; told(S, c, S.people[+o.id.slice(1)]); }
    if (o.done == "pack") packGiven(S, o.id);
    if (o.done == "ate") c.ate = (c.ate || 0) + 1;
    if (o.done == "settled") settledIt(S, o.id, o.how);
    if (o.done == "calm" && o.chat) cheer(S.people[+o.id.slice(1)], 4, "Had a good talk with one of the crew");
    else if (o.done == "calm") cheer(S.people[+o.id.slice(1)], 9, `${c.name.split(" ")[0]} from the crew was reassuring`);
  }
}
export function sweepOps(S, c, act, speed = 38) {
  const [a, b] = teamOf(S, c).area, near = Math.abs(c.x - a) < Math.abs(c.x - b);
  return [go(near ? a : b), { ...go(near ? b : a, null, speed), act }];
}
function toJump(S, c, act = "Belted in on the crew seat") {
  const j = L_(S).jumps[c.id];
  task(c, "jump", [{ ...go(j.x, j.y, 105), act: "Going to the crew seat" }, wait(1e9, act, "sit", j.rot)]);
}
function release(S) {
  if (S.free || !UP.includes(S.stage)) return;
  S.free = S.t;
  S.called = null;
  for (const c of S.crew) task(c, "", []);
  say(S, "The cabin crew are released", "mark");
}
// what is on the menu: by the time of day where the aircraft is, and by where it was catered (menus.js)
// What is said. All of it is in lines.js too, which has the voice make it before the flight
// (after a diversion it is not named: what is said has been made ready before the flight, see lines.js)
const to_ = (S, word) => (S.cfg.to && !S.diverted ? ` ${word} ${S.cfg.to}` : "");
export const WELCOME = (S) => `${hello(S, airlineOf(S.cfg))}${to_(S, "to")}. My name is ${S.crew[0]?.name.split(" ")[0]}, and I am in charge of the cabin today. Please make sure that your bags are in the overhead bins or under the seat in front of you, and that your seatbelt is fastened.`;
export const GOODBYE = (S) => `Ladies and gentlemen, welcome${to_(S, "to")}. Please stay in your seats until the seatbelt sign is off. ${airlineOf(S.cfg).bye}.`;
export const SAFETY = "Ladies and gentlemen, please give the crew your full attention for this safety demonstration.", ROUGH = "Ladies and gentlemen, we are passing through some turbulence. Please return to your seats and fasten your seatbelts. Cabin crew, please be seated.", TEN = "Cabin crew, 10 minutes to landing. Please take your seats.";
export const FORTY = (S) => `Ladies and gentlemen, this is the flight deck. We expect to land${to_(S, "in")} in about 40 minutes. The cabin crew will be finishing their service, and the seatbelt sign will be switched on in about 20 minutes, so please use the toilet before then if you need to.`;
export const TWENTY = (S) => `Ladies and gentlemen, we expect to land${to_(S, "in")} in about 20 minutes, and the seatbelt sign is now on. Please return to your seat, fasten your seatbelt, put your seat upright and your table away, and open your window blind.`;
export const SERVED = { drinks: "Ladies and gentlemen, we will shortly be coming through the cabin with a selection of drinks.", snack: "Ladies and gentlemen, we will shortly be coming through the cabin with drinks and snacks.", snack2: "Ladies and gentlemen, before we land we will be serving another snack.", meal: "Ladies and gentlemen, your meal is on its way.", meal2: "Ladies and gentlemen, before we land we will be serving another meal.", tea: "Ladies and gentlemen, we will now be serving tea and coffee.", shop: "Ladies and gentlemen, we will shortly be coming through the cabin with hot and cold food, snacks and drinks to buy. We take cards and contactless.", shop2: "Ladies and gentlemen, we are coming through the cabin once more with food and drinks to buy.", gifts: "Ladies and gentlemen, we are now coming through the cabin with gifts and scratch cards.", duty: "Ladies and gentlemen, our duty free selection is now on its way through the cabin." };
export const PLAIN = { takeoff: "Cabin crew, seats for takeoff.", landing: "Ladies and gentlemen, we are preparing for landing. Please return to your seat, fasten your seatbelt, put your seat upright and your table away, and open your window blind." };
// to the flight deck, once there is nothing left to wait for
export const READY = "Flight deck, this is the cabin. Everyone is on board, the hold is closed and the doors are armed. We are ready to go.";
export const SOON = "Ladies and gentlemen, the seatbelt sign will be switched on shortly. If you need to use the toilet, please do so now.";
// how long there is still to go, as a captain says it
const roughly = (m) => { const h = Math.round(m / 30) / 2; return m >= 55 && m < 65 ? "an hour" : m < 85 ? `${Math.round(m / 10) * 10} minutes` : h == 1.5 ? "an hour and a half" : h % 1 ? `${Math.floor(h)} and a half hours` : `${h} hours`; };
// (all of it from the flight deck: that is in its first line)
export const captain = (S, part, alt, left) => [`Good ${part} from the flight deck.`, alt ? `We are at ${alt.toLocaleString("en-GB")} feet.` : "", left ? `We expect to land in about ${roughly(left)}.` : "", "Sit back and enjoy the flight."].filter(Boolean).join(" ");
export const stageName = (S) => (S.stage == "ready" && S.pushed ? (S.pushing ? "Pushing back" : "Pushed back") : STAGES[S.stage]);
export const partOf = (h) => (h >= 4 && h < 10.5 ? "morning" : h >= 10.5 && h < 16.5 ? "midday" : h >= 16.5 && h < 22 ? "evening" : "night");
const POURED = { morning: ["orange juice", "water", "apple juice", "coffee", "tea"], midday: ["water", "orange juice", "a cola", "sparkling water", "tomato juice", "a beer", "white wine"], evening: ["red wine", "white wine", "water", "a cola", "a gin and tonic", "a beer", "tomato juice"], night: ["water", "tea", "sparkling water", "red wine"] };
export const sober = (S, list) => (dry(S.cfg.dep) ? list.filter((x) => !ALCOHOL.test(x) || x == "a ginger beer") : list);
export function menuOf(S, k) {
  // (an airline's own food comes along wherever it leaves from, beside what is from there)
  const from = menuFrom(S.cfg.dep), own = airlineOf(S.cfg).food, m = own ? Object.fromEntries(["breakfast", "meal", "early", "snack", "drink"].map((x) => [x, [...new Set([...own[x], ...(own.only ? [] : from[x])])]])) : from, early = partOf(S.hour) == "morning";
  if (k == "tea") return ["tea", "coffee", "hot chocolate"];
  if (k == "drinks") return sober(S, [...POURED[partOf(S.hour)], ...(early ? m.drink.filter((x) => !ALCOHOL.test(x)) : m.drink)]);
  if (L_(S).packets) return L_(S).packets;
  return k == "meal" ? (early ? m.breakfast : m.meal) : early ? m.early : m.snack;
}
// The three to choose from at one service, and how many of each are on board: a few more than there are people, but not enough of any for all.
// Where the back has a snack the front has a meal, with three of its own
function loadMeals(S, k) {
  const hand = handed(S), of = hand ? S.people.filter((p) => !byHand(S).some((x) => x.a == seatOf(S, p).a && x.rows.includes(seatOf(S, p).row))) : S.people, front = of.filter((p) => seatOf(S, p).cls != "eco").length, all = of.length, set = (kind, n) => {
    const what = three(menuOf(S, kind), () => rnd(S)), home = airlineOf(S.cfg).food?.[partOf(S.hour) == "morning" ? (kind == "meal" ? "breakfast" : "early") : kind];
    // (one of them at least is the airline's own)
    if (home && !what.some((x) => home.includes(x))) { const x = home.find((x) => !meatless(x)) || home[0]; if (meatless(x)) what[what.length - 1] = x; else what[0] = x; }
    const share = [0.42, 0.34, 0.3].map((x) => x * between(S, 0.88, 1.12));
    return what.map((x, i) => ({ what: x, left: Math.ceil(n * share[i]) + 1, n: 0 }));
  };
  S.trio = k.startsWith("meal") ? { meal: set("meal", all) } : { snack: set("snack", all - front), ...(front ? { meal: set("meal", front) } : {}) };
}
// which of the three somebody has: the one they fancy, or another if there is none left. About one in twelve eats no meat
function choose(S, p, k) {
  const list = S.trio?.[k]; if (!list) return null;
  const green = (+p.id.slice(1) * 37 + 5) % 100 < 8, mine = list.filter((x) => !green || meatless(x.what)), r = rnd(S), first = mine[mine.length < 3 ? Math.floor(r * mine.length) : r < 0.42 ? 0 : r < 0.76 ? 1 : 2] || list[0],
    got = first.left > 0 ? first : mine.find((x) => x.left > 0) || list.find((x) => x.left > 0);
  if (!got) return null;
  got.left--; got.n++;
  return { what: got.what, wanted: got == first ? null : first.what };
}
// a budget airline sells much the same everywhere, with a few things from where it was catered
const SHOP = {
  snack: ["a toasted sandwich", "a pot of noodles", "crisps", "a chocolate bar", "a muffin"], early: ["a bacon roll", "a croissant", "a muffin"],
  drinks: ["water", "a cola", "tea", "coffee", "hot chocolate", "a beer", "a small bottle of wine", "a gin and tonic"], first: ["water", "tea", "coffee", "orange juice", "hot chocolate"],
};
const shopOf = (S, eat) => { const early = partOf(S.hour) == "morning"; return eat ? [...(early ? SHOP.early.slice(dry(S.cfg.dep) ? 1 : 0) : SHOP.snack), ...menuOf(S, "snack")] : sober(S, early ? SHOP.first : SHOP.drinks); };
export const AIRLINES = { full: "Full service: food and drinks included", budget: "Budget: food and drinks for sale" };
const budget = (S) => S.cfg.service == "budget";
// [what it is called, seconds at a full row of six, how many minutes what is given out lasts, seconds to get the trolley ready]
const SERVICES = {
  shop: ["Food and drinks for sale", 66, 16, 300], shop2: ["Second round of food and drinks for sale", 42, 16, 240], gifts: ["Gifts and scratch cards", 14, 0, 120],
  drinks: ["Drinks service", 58, 14, 300], snack: ["Drinks and snacks", 72, 18, 360], meal: ["Meal service", 84, 24, 420], tea: ["Tea and coffee", 42, 12, 240], snack2: ["Second snack", 66, 16, 360], meal2: ["Second meal", 84, 24, 420],
  duty: ["Duty free", 16, 0, 150], collect: ["Collecting rubbish", 22, 0, 90],
};
const given = (k) => !["gifts", "duty", "collect"].includes(k);
// about how many minutes a round takes: as long as the trolley with the most people to see
const rounds = (S) => { const L = L_(S), hand = byHand(S); return hand.length ? L.cartRuns || L.runs.filter((x) => !hand.includes(x)) : L.runs; }, working = (S) => { const hand = handCrew(S); return S.crew.filter((c) => !hand.includes(c.id)); };
const busiest = (S) => { const L = L_(S); return L.aisles == 1 ? S.people.length / L.runs.length : (S.people.length / L.seats.length) * Math.max(...rounds(S).map((r) => L.seats.filter((s) => s.a == r.a && r.rows.includes(s.row)).length)); };
const lasts = (S, k) => (SERVICES[k][3] + 90 + busiest(S) * (SERVICES[k][1] / 6) * 1.2 * (L_(S).carried ? 1.5 : 1)) / 60;
// What to bring round next, if there is time for it: everything is to be over about 22 minutes before landing, when the cabin is made
// ready. What is handed out has to be eaten and collected again too, which counts towards the time it needs.
export function nextService(S, env) {
  const time = env.toGo - 22, long = env.total >= 150, did = (k) => S.done.includes(k), last = S.done.at(-1), fits = (...list) => time > list.reduce((a, k) => a + lasts(S, k) + (given(k) ? lasts(S, "collect") + 7 : 2), 0);
  // whatever was handed out is collected again
  if (last && given(last) && !(last == "drinks" && long && !did("meal") && !S.told[40] && fits("meal"))) return "collect";
  if (S.told[40]) return null;
  if (budget(S)) {
    if (!last) return fits("shop") ? "shop" : fits("shop2") ? "shop2" : null;
    if (!did("gifts") && fits("gifts")) return "gifts";
    return env.total > 150 && !did("shop2") && time < Math.max(60, env.total * 0.4) && fits("shop2") ? "shop2" : null;
  }
  if (!last) return long && !L_(S).packets && fits("drinks", "meal") ? "drinks" : fits("snack") ? "snack" : fits("drinks") ? "drinks" : null;
  if (last == "drinks") return "meal";
  if (did("meal") && !did("tea") && fits("tea")) return "tea";
  if (!did("duty") && env.total > 100 && fits("duty")) return "duty";
  if (env.total > 420 && !L_(S).packets && !did("meal2") && time < 130 && fits("meal2")) return "meal2";
  if (env.total > 280 && env.total <= 420 && !did("snack2") && time < 85 && fits("snack2")) return "snack2";
  return null;
}
// What there is to do in a galley before a service, each of them at something else along the counter; for a trolley they step back, and it
// stands between them and the counter. Whoever has no place at a galley goes over the service with the others
const standsBack = (post) => go(post.x + (post.rot == 180 ? 30 : -30), post.y, 40);
function prepare_(S, c, k, secs) {
  if (k.startsWith("collect")) return [];
  const post = L_(S).posts[c.id], n = +c.id.slice(2), hot = /meal|snack|shop/.test(k), out = [];
  if (post.idle) return [wait(secs - 20, "Going over the service with the others", "", post.rot)];
  const list = [...(hot ? ["Putting the trays in the oven", "Taking the trays out of the oven"] : []), ...(post.deep ? ["Loading the trolley"] : []), k == "tea" ? "Making coffee and tea" : "Filling the jugs", "Getting the glasses out", /duty|gifts/.test(k) ? "Counting the stock" : "Counting the trays", hot ? "Checking the list of special meals" : "Carrying ice from the drawer"];
  for (let t = 0, i = n; t < secs - 30; i++) {
    const s = between(S, 24, 60), side = ((i % 3) - 1) * (post.free || 0), act = list[i % list.length]; t += s + 3;
    out.push(act == "Loading the trolley" ? standsBack(post) : go(post.x + (post.rot % 180 ? side : 0), post.y + (post.rot % 180 ? 0 : side), 40), wait(s, act, "galley", post.rot));
  }
  return out;
}
function services(S, dt, env) {
  if (!S.free || S.secure || !["climb", "cruise"].includes(S.stage)) return;
  if (!S.svc) {
    if (S.rough || S.t < (S.svcAt ||= S.t + 100)) return;
    const k = nextService(S, env);
    if (!k) { if (!S.done.length && !S.short) { S.short = true; say(S, "Too short a flight for a service"); } S.svcAt = S.t + 60; return; }
    if (working(S).some((c) => !free(c) && !["idle", "meal"].includes(c.job))) return;
    S.svc = { k, st: "prep", until: S.t + SERVICES[k][3] };
    const L = L_(S);
    working(S).forEach((c) => task(c, "service", [go(L.posts[c.id].x, L.posts[c.id].y), ...prepare_(S, c, k, SERVICES[k][3]), ...(L.posts[c.id].deep && !L.posts[c.id].idle ? [standsBack(L.posts[c.id])] : []), wait(1e9, k.startsWith("collect") ? byTray(S, "Getting the rubbish trolley out", "Ready to collect the trays") : `${byTray(S, "The trolley", "The first trays")} ready, ${SERVICES[k][0].toLowerCase()}`, L.posts[c.id].deep && !L.posts[c.id].idle ? "galley" : "", L.posts[c.id].rot)]));
    say(S, `The crew get ready: ${SERVICES[k][0].toLowerCase()}`);
    return;
  }
  const v = S.svc, L = L_(S);
  if (v.st == "prep" && S.t >= v.until && !S.rough) {
    v.st = "run";
    S.carts = rounds(S).map((c) => ({ ...c, x: c.home, k: v.k, i: 0, n: 0, left: 0 }));
    for (const c of S.carts) for (const id of c.crew) Object.assign(crew(S, id), { cart: c.id, ops: [], path: [] });
    if (!v.k.startsWith("collect")) pa(S, SERVICES[v.k][0] + byTray(S, ": the trolleys are out", ": the crew come round"), SERVED[v.k]);
    else say(S, "The crew come round for rubbish");
    if (["meal", "meal2", "snack", "snack2"].includes(v.k)) {
      loadMeals(S, v.k);
      const from = S.cfg.from ? ` from ${S.cfg.from}` : "", of = (l) => `${l[0].what}, ${l[1].what} or ${l[2].what}`;
      const front = { ba: "Club", ba319: "Club", ba321: "Club", rp747: handed(S) ? "Business" : "First and Business" }[L.id] || (L.suites ? (handed(S) ? "World Traveller Plus" : "First and Club") : L.names?.biz || "business"), rest = L.backName || (L.suites ? "World Traveller Plus and World Traveller" : "Business and Economy");
      if (S.trio.meal) say(S, `${S.trio.snack ? `In ${L.built && handed(S) ? L.names.plus || rest : front}` : handed(S) ? `In ${rest}` : "On the menu"}${from}: ${of(S.trio.meal)}`);
      if (S.trio.snack) say(S, `${S.trio.meal ? (L.suites ? "In World Traveller" : L.names?.eco ? `In ${L.names.eco}` : "In economy") : "On the menu"}${from}: ${of(S.trio.snack)}`);
    }
    // the lights come up for the one before landing, and most of those asleep wake
    if (["meal2", "snack2"].includes(v.k)) for (const p of S.people) if (seated(p) && p.k == "sleep" && rnd(S) < 0.75) { p.on = null; p.left = Math.min(p.left, between(S, 5, 300)); }
    if (["shop", "shop2"].includes(v.k)) { const list = [...new Set(menuOf(S, "snack"))]; say(S, `${v.k.startsWith("shop") ? "On sale" : "On the menu"}${S.cfg.from ? ` from ${S.cfg.from}` : ""}: ${list.slice(0, -1).join(", ")} and ${list.at(-1)}`); }
  }
  if (v.st != "run") return;
  for (const c of S.carts) cart(S, c, dt);
  if (S.carts.every((c) => c.home == c.x && c.back)) {
    if (S.carts.every((c) => c.i >= c.rows.length)) {
      if (v.k == "collect" && !S.told[40]) { S.rushed = S.t + 12 * MIN; stir(S, /^(meal|snack|shop)/.test(S.done.at(-1) || "") ? 17 : 6, 2, 330); }
      S.done.push(v.k);
      if (S.trio && ["meal", "meal2", "snack", "snack2"].includes(v.k)) {
        for (const l of [S.trio.meal, S.trio.snack]) if (l) { const out = l.filter((x) => !x.left).map((x) => x.what); out.forEach((x) => ranOut(S, x)); say(S, `Served: ${l.map((x) => `${x.n} × ${x.what.replace(/^(a|an|some) /, "")}`).join(", ")}${out.length ? `. ${out[0][0].toUpperCase() + out[0].slice(1)} ran out` : ""}`); }
      }
      say(S, `${SERVICES[v.k][0]} finished${v.sold ? `, ${v.sold} sold` : ""}`, "mark");
      S.svc = null;
      S.svcAt = S.t + (v.k.startsWith("collect") ? 360 : ["duty", "gifts"].includes(v.k) ? 600 : v.k == "tea" ? 720 : v.k == "drinks" && env.total >= 150 ? 240 : 540);
      S.carts = [];
      for (const x of working(S)) Object.assign(x, { cart: null, job: "", ops: [] });
    } else if (!S.rough) for (const c of S.carts) c.back = false;
  }
}
function cart(S, c, dt) {
  // (too rough, and it is stowed: whoever had it sits down and belts in, and takes hold of it again when it is over)
  if (S.rough && c.back && c.x == c.home) { for (const id of c.crew) { const p = crew(S, id); if (p.cart == c.id || (p.job != "jump" && p.job != "bunk")) { p.cart = null; p.item = ""; toJump(S, p, "Belted in, it is too rough to stand"); } } return; }
  // (somebody who left it for a call bell takes hold of it again; with nobody at it, it stands still)
  for (const id of c.crew) { const p = crew(S, id); if (p.cart != c.id && (free(p) || p.job != "bell")) Object.assign(p, { cart: c.id, job: "service", ops: [], path: [] }); }
  if (c.crew.every((id) => crew(S, id).cart != c.id)) return;
  const L = L_(S), away = c.i >= c.rows.length || S.rough, out = Math.sign(c.x - c.home), row = away ? null : L.rows.find((r) => r.n == c.rows[c.i]),
    to = away || c.fetch ? c.home : row.x - 30, d = to - c.x, far = !away && !c.i && Math.abs(d) > 250, pace = (away ? (S.rough ? 95 : 65) : L.carried ? 74 : far ? 70 : 42) * dt;
  // those that share a galley and an aisle leave it one after the other, the one with the furthest to go first, and wait behind each other on the way back
  if (!L.carried && Math.abs(d) > 1 && S.carts.some((o) => o != c && o.a == c.a && o.home == c.home && (away ? !(o.back && o.x == o.home) && Math.abs(o.x - o.home) < Math.abs(c.x - c.home) && Math.abs(o.x - c.x) < 190 : c.x == c.home && !o.back && S.carts.indexOf(o) < S.carts.indexOf(c) && o.i < o.rows.length && Math.abs(o.x - o.home) < 230))) { for (const id of c.crew) if (crew(S, id).cart == c.id) crew(S, id).act = away ? "Waiting to take the trolley back" : "Bringing a trolley out of the galley"; return; }
  // (nor into the one ahead, which stands still while somebody has asked for its crew)
  if (!L.carried && !away && Math.abs(d) > 1 && S.carts.some((o) => o != c && o.a == c.a && o.home == c.home && o.x != o.home && o.i < o.rows.length && (o.x - c.x) * Math.sign(d) > 0 && Math.abs(o.x - c.x) - pace < 125)) { for (const id of c.crew) if (crew(S, id).cart == c.id) crew(S, id).act = "Waiting behind the other trolley"; return; }
  c.x = Math.abs(d) <= pace ? to : c.x + Math.sign(d) * pace;
  c.back = away && c.x == c.home;
  const [name, per, mins] = SERVICES[c.k], label = c.k.startsWith("collect") ? "Collecting rubbish" : name;
  c.crew.forEach((id, i) => {
    const p = crew(S, id); if (p.cart != c.id) return;
    const x = c.x + (L.carried ? [-30, 30, 78] : [-58, 58, 104])[i], g = x - p.x, m = 130 * dt;
    p.x += Math.abs(g) <= m ? g : Math.sign(g) * m;
    p.y += Math.max(-60 * dt, Math.min(60 * dt, L.ay(c.a, p.x) - p.y));
    p.rot = i ? 180 : 0;
    p.item = "serve";
    p.act = away ? (S.rough ? "Taking the trolley back, it is too rough" : "Taking the trolley back") : `${label}, row ${row.n}`;
    if (far) p.act = "Taking the trolley to the first row";
    if (L.carried) { const what = c.k.startsWith("collect") ? ["Taking the empty trays away", "Collecting the trays"] : ["Going back for more", label]; p.act = away ? (S.rough ? "Going back to the galley, it is too rough" : "Going back to the galley") : c.fetch ? what[0] : `${what[1]}, row ${row.n}`; p.item = c.fetch && !c.k.startsWith("collect") ? "" : "serve"; p.rot = Math.abs(to - c.x) > 1 ? (to > c.x ? 0 : 180) : i % 2 ? 90 : 270; }
  });
  // (by hand they have as many as they can carry, and then it is back to the galley for the next row)
  if (c.fetch && !away) { if (c.x == c.home && (c.left += dt) > 12) { c.fetch = false; c.left = 0; } return; }
  // tables come down as a trolley with something on it gets close
  if (!away && given(c.k) && !c.k.startsWith("shop")) for (const n of c.rows.slice(c.i, c.i + 3)) for (const p of inRow(S, c.a, n)) if (seated(p) && !p.tray && p.k != "sleep" && !(p.scared > 0)) { p.tray = true; p.rec = false; }
  if (away || c.x != to) return;
  c.left += dt;
  const here = inRow(S, c.a, row.n).filter(seated), each = (per / 6) * (c.k == "snack" && row.cls != "eco" ? 1.4 : 1);
  while (c.n < here.length && c.left >= (c.n + 1) * each) serve(S, here[c.n++], c.k, mins);
  if (c.left >= Math.max(3, here.length * each + 1)) { c.i++; c.n = 0; c.left = 0; if (L.carried && c.i < c.rows.length && (c.i % (/meal|snack/.test(c.k) ? 1 : 2) == 0)) c.fetch = true; }
}
function serve(S, p, k, mins) {
  if (k.startsWith("collect")) { if (p.have?.trash) p.have = null; if (!p.have) p.tray = false; return; }
  if (p.k == "sleep" || p.scared > 0 || p.ill) return;
  if (k == "duty") { if (!p.child && rnd(S) < 0.06) { p.had.push("something from duty free"); cheer(p, 2, "Happy with a duty free find"); S.sales = (S.sales || 0) + 1; } return; }
  if (k == "gifts") { if (!p.child && rnd(S) < 0.05) { const what = pick(S, ["a scratch card", "a model aircraft", "perfume", "a phone charger"]); p.had.push(what); tally(S, "bought", what); S.svc.sold = (S.svc.sold || 0) + 1; cheer(p, 1, `Bought ${what}`); } return; }
  if (k.startsWith("shop")) {
    // most have brought their own or go without
    const dram = tipple(S, p, SHOP.drinks);
    if (!dram && (rnd(S) > (k == "shop" ? 0.42 : 0.2) || (p.child && p.age < 2))) return;
    const eat = !dram && rnd(S) < 0.5, what = dram || !eat && p.child ? pick(S, ["apple juice", "water"]) : pick(S, shopOf(S, eat));
    p.have = { k: eat ? "snack" : /^(tea|coffee|hot)/.test(what) ? "tea" : "drinks", what, left: between(S, mins * 0.6, mins * 1.2) * MIN, trash: false };
    p.had.push(what); tally(S, "bought", what);
    p.k = eat ? "eat" : "drink";
    p.act = eat ? `Having ${what}` : `Drinking ${what}`;
    p.left = Math.min(p.have.left, (eat ? 15 : 5) * MIN);
    Object.assign(p, { tray: true, rec: false });
    p.need += eat ? 3 : 9;
    S.svc.sold = (S.svc.sold || 0) + 1;
    cheer(p, 1, `Bought ${what}`);
    return;
  }
  if (rnd(S) < 0.07 && !isRowdy(S, p)) return;
  // (a baby has what was brought along for them)
  if (p.child && p.age < 2) {
    if (rnd(S) < 0.4) return;
    const milk = ["drinks", "tea"].includes(k) || rnd(S) < 0.4, what = milk ? "a bottle of milk" : "a pouch of fruit";
    Object.assign(p, { have: { k: "drinks", what, left: between(S, 5, 12) * MIN, trash: false }, k: milk ? "drink" : "eat", act: milk ? `Drinking ${what}` : `Being fed ${what}` }); p.had.push(what); p.left = p.have.left;
    return;
  }
  if (k == "meal2") k = "meal";
  // (at the front it is a proper meal where the back has snacks)
  if (k == "snack" && seatOf(S, p).cls != "eco") { k = "meal"; mins = 24; }
  const own = k == "meal" && plateOf(S, p), plate = own ? { what: own } : ["meal", "meal2", "snack", "snack2"].includes(k) ? choose(S, p, k.replace("2", "")) : null;
  if (!plate && ["meal", "meal2", "snack", "snack2"].includes(k) && S.trio) return;
  const list = menuOf(S, k == "snack2" ? "snack" : k), what = plate ? plate.what : (["drinks"].includes(k) && tipple(S, p, list)) || (p.child && ["drinks", "tea"].includes(k) ? pick(S, ["apple juice", "water"]) : pick(S, list));
  p.have = { k: k == "snack2" ? "snack" : k, what, left: between(S, mins * 0.6, mins * 1.2) * MIN, trash: false };
  p.had.push(what); tally(S, ["drinks", "tea"].includes(p.have.k) ? "drank" : "ate", what);
  p.k = k == "drinks" || k == "tea" ? "drink" : "eat";
  p.act = p.k == "eat" ? `Having ${what}` : `Drinking ${what}`;
  p.left = Math.min(p.have.left, (p.k == "eat" ? 15 : 5) * MIN);
  Object.assign(p, { tray: true, rec: false });
  // (whoever is in front puts their seat up for the meal)
  const s = seatOf(S, p), front = p.k == "eat" && S.people.find((q) => seated(q) && q.k != "sleep" && q.y == s.y && q.x < s.x && s.x - q.x < 110);
  if (front) front.rec = false;
  p.need += k == "tea" || k == "drinks" ? 9 : 5;
  if (plate?.wanted) { cheer(p, k == "meal" ? -4 : -2, `Wanted ${plate.wanted}, but it had run out`); return; }
  cheer(p, k == "meal" ? 4 : 2, k == "meal" ? "Enjoyed the meal" : "Pleased with the service");
}
const ASKS = ["a glass of water", "a blanket", "help with the reading light", "to ask about a connection", "a pen", "something for a headache", "a hand with the overhead bin"];
function calling(S, dt) {
  if (!["climb", "cruise", "descent"].includes(S.stage) || S.secured) return;
  const n = S.people.length;
  // (whoever was on the way to somebody and was called off it: they are still waiting)
  for (const p of S.people) if (p.call && !p.came && !S.calls.includes(p.id) && !S.crew.some((c) => c.ops.some((o) => o.done == "call" && o.id == p.id))) S.calls.push(p.id);
  if (rnd(S) < (dt / 3600) * n * 0.07) {
    const p = pick(S, S.people);
    if (seated(p) && p.k != "sleep" && !p.child && !p.call) { p.call = S.t; p.ask = pick(S, budget(S) ? ASKS.filter((x) => x != "a blanket") : ASKS); S.calls.push(p.id); }
  }
  for (const id of S.calls) { const p = S.people[+id.slice(1)]; if (S.t - p.call > 420 && !p.cross && !p.came) { p.cross = true; cheer(p, -6, "Waited a long time after pressing the call bell"); } }
}
function answer(S, c, id) {
  const p = S.people[+id.slice(1)];
  S.calls = S.calls.filter((x) => x != id);
  if (!p.call) return;
  answered(S, (p.came || S.t) - p.call, p.cross); p.call = null; p.came = 0;
  if (!p.cross) cheer(p, 3, "The crew came quickly when called");
  poured(S, c, p);
  p.cross = false;
  if (p.sick) { p.sick = false; say(S, `${c.name} looked after ${p.name} in ${p.seat}, who felt sick`); }
}
// one of the crew who is free goes to somebody to have a word: whoever is in charge, if it is serious. Gives whether anybody could
export function visit(S, p, act, secs, serious = false) {
  const L = L_(S), s = seatOf(S, p), list = S.crew.filter((c) => !c.cart && !c.hidden && !c.deck && (c.job == "idle" || free(c)) && !["service", "hand", "jump", "bunk"].includes(c.job)), c = (serious && list.find((c) => c.id == "cc1")) || list.sort((a, b) => Math.abs(a.x - s.x) - Math.abs(b.x - s.x))[0];
  if (!c || S.rough || S.secure) return false;
  task(c, "call", [{ ...go(legs(s), L.ay(s.a, legs(s)), 90), act: `On the way to ${p.seat}` }, wait(secs, act, "", face(s)), { done: "told", id: p.id }]);
  return true;
}
const nervy = (p) => p.nervous && !p.calmed && seated(p) && p.k != "sleep";
// goes to whoever has pressed their call bell in this one's part of the cabin, if anybody has
const answering = (S, c, p, job = "call") => {
  const L = L_(S), s = seatOf(S, p);
  task(c, job, [{ ...go(legs(s), L.ay(s.a, legs(s)), 105), act: `Answering the call bell at ${p.seat}` }, { done: "came", id: p.id }, wait(between(S, 15, 40), p.sick ? `Looking after ${p.seat}` : isRowdy(S, p) && S.rowdy.lvl > 1 && /^another/.test(p.ask) ? `Telling ${p.seat} that there will be no more` : `${p.seat} asked ${/^(when|what|whether|about|for|to) /.test(p.ask) ? "" : "for "}${p.ask}`.replace("asked to", "wants to").replace("asked for help", "wants help"), "", face(s)), { done: "call", id: p.id }]);
  S.calls = S.calls.filter((x) => x != p.id);
};
// Who goes to a bell, as soon as it is heard: the nearest of those with nothing pressing, who leave what they are at; after a while one of
// those bringing plates, between two trips; and if everybody is out with a trolley, one of the two at the nearest leaves it for a moment
function bells(S) {
  if (!S.calls.length || !S.free || S.secure || S.rough) return;
  const L = L_(S);
  for (const id of [...S.calls]) {
    const p = S.people[+id.slice(1)], age = S.t - p.call; if (!seated(p) || age < 4) continue;
    const s = seatOf(S, p), far = (c) => { const T = teamOf(S, c); return Math.abs(c.x - s.x) + (T?.a != null && T.a != s.a ? 350 : 0) + (T && (s.x < T.calls[0] || s.x >= T.calls[1]) ? 500 : 0); }, nearest = (list) => list.sort((a, b) => far(a) - far(b))[0], here = S.crew.filter((c) => !c.cart && !c.hidden && !c.deck && c.job != "bunk");
    let c = nearest(here.filter((c) => c.job == "idle" || (free(c) && !["service", "hand", "jump"].includes(c.job))));
    if (c && (far(c) < 2600 || age > 40)) { answering(S, c, p); continue; }
    if (age < 12) continue;
    c = nearest(here.filter((c) => c.job == "hand" && (free(c) || /^(Getting|Plating|Stacking)/.test(c.act))));
    if (c) { for (const o of c.ops) if (o.id && S.fine?.coming) delete S.fine.coming[o.id]; answering(S, c, p); continue; }
    if (age < 30) continue;
    const t = S.carts.filter((t) => t.k && !t.back && !(t.i >= t.rows.length) && t.crew.every((x) => crew(S, x).cart == t.id)).sort((a, b) => Math.abs(a.x - s.x) + (a.a != s.a ? 350 : 0) - Math.abs(b.x - s.x) - (b.a != s.a ? 350 : 0))[0];
    if (t) { c = nearest(t.crew.map((x) => crew(S, x))); c.cart = null; answering(S, c, p, "bell"); }
  }
}
export function nudge(S, c) {
  const L = L_(S), T = teamOf(S, c), call = S.calls.find((id) => { const p = S.people[+id.slice(1)]; return seated(p) && p.x >= T.calls[0] && p.x < T.calls[1]; });
  if (!call) return false;
  answering(S, c, S.people[+call.slice(1)]);
  return true;
}
function idling(S, env) {
  if (!S.free || S.secure) return;
  const L = L_(S);
  if (S.rough) { for (const c of S.crew) if (!c.cart && c.job != "jump" && c.job != "bunk" && c.job != "deck") toJump(S, c, "Belted in, it is too rough to stand"); return; }
  for (const c of S.crew) {
    if (c.job == "jump") { task(c, "", []); continue; }
    if (!free(c) || c.job == "service") { if (!c.ops.length && !c.cart && c.job == "service" && !S.svc) c.job = ""; else continue; }
    // a call bell in their half
    const T = teamOf(S, c), mine = (p) => p.x >= T.calls[0] && p.x < T.calls[1];
    if (nudge(S, c)) continue;
    // (between two plates: see longhaul.js)
    if (S.fine?.k && handCrew(S).includes(c.id)) continue;
    if (S.hush && makeBed(S, c)) continue;
    if (eats(S, c)) continue;
    if (L.upper?.bar && c.id == "cc12" && S.stage == "cruise" && !S.svc && !S.told[40]) { task(c, "idle", [go(...L.upper.foot), { ...wait(between(S, 6, 14) * MIN, "Looking after the bar in the lounge", "up", 90), at: [L.upper.bar[0], L.upper.bar[1] - 42] }]); continue; }
    const post = L.posts[c.id], r = rnd(S);
    const jot = c.id == "cc1" && !(c.jotted > S.t), chat = r >= 0.36 && r < 0.46 && !asleepNow(S) && !S.dark && chatWith(S, mine), litter = r >= 0.64 && r < 0.71 && !S.svc && litterRound(S, mine);
    if (chat) task(c, "idle", chat);
    else if (litter) task(c, "idle", litter);
    else if (r < 0.4) task(c, "idle", [go(post.x, post.y), wait(between(S, 60, 170), pick(S, asleepNow(S) ? ["Tidying the galley", "Counting the stock", "Pouring water for the next round", "Checking the list for the morning"] : ["Tidying the galley", "Counting the stock", "Making coffee", "Carrying ice from the drawer", "Wiping down the galley", "Getting the glasses out"]), "galley", post.rot)]);
    else if (r < 0.55 && S.people.some((p) => nervy(p) && mine(p))) {
      const p = S.people.find((p) => nervy(p) && mine(p)), s = seatOf(S, p);
      p.calmed = true;
      task(c, "call", [{ ...go(legs(s), L.ay(s.a, legs(s))), act: `Going to see how ${p.seat} is doing` }, wait(between(S, 35, 70), `Reassuring ${p.name.split(" ")[0]} in ${p.seat}, a nervous flyer`, "", face(s)), { done: "calm", id: p.id }]);
    }
    else if (r < 0.71) task(c, "idle", sweepOps(S, c, asleepNow(S) ? pick(S, ["Walking quietly through the cabin", "Coming round with water in the dark"]) : S.dark ? "Walking quietly through the cabin" : pick(S, ["Walking through the cabin", "Offering water", "Checking on everyone"]), 32));
    else if (r < 0.84 && T.lav && !S.lavs[T.lav]) task(c, "idle", [go(...L.lavs.find((l) => l.id == T.lav).way[0]), wait(between(S, 25, 55), pick(S, ["Checking the lavatory", "Checking the lavatory", "Putting fresh paper in the lavatory"]), "", T.lavRot)]);
    else if (jot && r > 0.9) { const j = L.jumps[c.id]; c.jotted = S.t + 90 * MIN; task(c, "idle", [go(j.x, j.y), wait(between(S, 120, 240), "Filling in the cabin log", "sit", j.rot)]); }
    else if (r < 0.88 && c.id == "cc1") task(c, "idle", [go(...L.cockpit), wait(100, pick(S, ["On the flight deck with coffee for the pilots", "On the flight deck, seeing whether the pilots need anything", "Telling the pilots how the cabin is"]), L.upper ? "up" : "", 180)]);
    else { const j = L.jumps[c.id]; task(c, "idle", [go(j.x, j.y), wait(between(S, 90, 260), pick(S, ["Having a short break", "Having a cup of tea", ...(() => { const o = S.crew.find((x) => x != c && teamOf(S, x).calls[0] == T.calls[0]); return !o ? [] : [`Comparing days off with ${o.name.split(" ")[0]}`, `Telling ${o.name.split(" ")[0]} about the last hotel`]; })()]), "sit", j.rot)]); }
  }
}

// ---------- the stages ----------
const DEMO = 210;
// What the pilot says on the way in, at 40, 20 and 10 minutes to landing. 40: the crew start nothing new, and the seatbelt sign will be on in a
// while, so whoever needs the toilet goes in the meantime. 20: the sign is on, everyone sits down and the cabin is made ready. 10: the crew sit too.
export const CALLS = [40, 20, 10];
const CALL = {
  40: ["Finish the service, seatbelt sign on in 20 minutes", "The crew clear away, and anyone who needs the toilet goes before the sign is on"],
  20: ["Seatbelts on, prepare the cabin", "Everyone sits down, with seats up and tables away"], 10: ["Cabin crew, seats for landing", "The crew sit down once the cabin is secure"],
};
export const callText = (n) => CALL[n];
// which of them can be said now, and which is due
export const calls = (S) => (UP.includes(S.stage) && S.stage != "climb" && S.free && (S.toGo < 65 || S.stage != "cruise") ? CALLS : []);
const due = (S) => calls(S).filter((n) => !S.told[n] && S.toGo <= n + 3).at(-1);
function landingCall(S, n, crewSay = false) {
  if (S.told[n] || !CALL[n] || !UP.includes(S.stage) || !S.free) return;
  for (const m of CALLS) if (m >= n) S.told[m] ||= S.t;
  const to = S.cfg.to ? ` in ${S.cfg.to}` : "";
  if (n == 40) {
    S.rushed = S.t + 20 * MIN;
    backToWork(S);
    if (crewSay) pa(S, "The crew say the seatbelt sign will be on soon", SOON);
    else pa(S, "40 minutes to landing: the crew finish the service", FORTY(S));
    if (S.svc?.st == "prep" && S.svc.k != "collect") { S.svc = null; for (const c of S.crew) task(c, "", []); S.svcAt = S.t + 30; }
    // only those who would need it before they are off the aircraft, and not all at once
    for (const p of S.people) if (seated(p) && !(p.child && p.age < 4) && p.k != "sleep" && rnd(S) < (p.need > 88 ? 0.7 : p.need > 60 ? 0.3 : 0.02) * Math.min(1, ease(seatOf(S, p)) + 0.2)) p.rush = S.t + between(S, 10, (crewSay ? 6 : 15) * MIN);
  }
  if (n == 20) {
    if (!S.belts || S.hand != null) { S.hand = true; S.byCall = true; }
    prepare(S, TWENTY(S), "20 minutes to landing: seatbelts on, and the crew prepare the cabin");
  }
  if (n == 10) {
    prepare(S);
    S.called = S.t;
    for (const p of S.people) if (p.st == "lav") p.left = Math.min(p.left, 20);
    pa(S, "10 minutes to landing: cabin crew, seats for landing", TEN);
  }
}
function prepare(S, text, title = "The crew prepare the cabin for landing") {
  if (S.secure || !UP.includes(S.stage)) return;
  S.secure = S.t;
  backToWork(S); if (S.fine) S.fine.k = null;
  for (const c of S.crew) if (c.job == "hand") task(c, "", []);
  for (const n of [40, 20]) S.told[n] ||= S.t;
  pa(S, title, text || PLAIN.landing);
  if (!S.carts.length) S.svc = null;
  // each in their own time, and whoever is asleep once the crew come by
  for (const p of S.people) { p.rush = p.fetch = 0; p.stow = S.t + (p.k == "sleep" ? between(S, 90, 170) : between(S, 5, 80)); if (p.st == "lav") p.left = Math.min(p.left, 75); }
}
function securing(S, dt) {
  // the trolleys go home first
  if (S.carts.length) {
    for (const c of S.carts) { c.i = c.rows.length; cart(S, c, dt); }
    if (!S.carts.every((c) => c.back)) return;
    S.carts = []; S.svc = null;
    for (const c of S.crew) Object.assign(c, { cart: null, ops: [] });
  }
  // for landing, a last round for rubbish before the check
  const inAir = UP.includes(S.stage);
  if (inAir && !S.lastBag) { if (!S.called && S.t - S.secure < 60) return; S.lastBag = S.t; for (const c of S.crew) task(c, "secure", [...sweepOps(S, c, "Collecting the last of the rubbish", 8), wait(15, "Putting the galley away", "galley")]); return; }
  if (!S.checking) { if (inAir && !S.crew.every(free)) return; S.checking = S.t; for (const c of S.crew) task(c, "secure", sweepOps(S, c, inAir ? "Checking belts, seats and tables" : "Checking belts, tables and bags", 8)); return; }
  if (!S.secured && S.crew.every(free) && (S.called || !S.people.some((p) => ["up", "back", "lav", "roam", "led"].includes(p.st)))) {
    S.secured = S.t;
    for (const p of S.people) { if (seated(p)) putAway(S, p); else Object.assign(p, { have: null, tray: false, rec: false }); }
    say(S, `Cabin secure for ${inAir ? "landing" : "takeoff"}`, "mark");
    say(S, `${S.crew[0].name.split(" ")[0]} calls the flight deck to say so`);
    // for landing that can be a good while before it: they go back to their doors, look everything over, and sit down there
    if (inAir) S.crew.forEach((c, i) => { const j = L_(S).jumps[c.id]; task(c, "secure", [{ ...go(j.x, j.y, 75), act: "Walking back through the cabin" }, wait(between(S, 25, 70), ["Checking that every latch in the galley is shut", "Looking over the door and its slide", "Stowing the last of the galley"][i % 3], "galley", j.rot), wait(1e9, "On the crew seat, ready for landing", "sit", j.rot)]); });
  }
  // for takeoff they sit down at once; for landing when told, or about eight minutes before it
  if (S.secured && !S.sat && (S.called || (inAir ? S.toGo < 8 : S.t - S.secured > 60))) sitCrew(S);
}
function sitCrew(S) {
  S.sat = S.t;
  for (const c of S.crew) { c.cart = null; toJump(S, c); }
}
export const unsecure = (S) => Object.assign(S, { secure: null, secured: null, checking: null, lastBag: null, sat: null, called: null });

function stageFrom(S, env) {
  const p = env.phase, was = S.stage;
  let to = was;
  if (["climb", "cruise", "descent", "approach"].includes(p)) to = p;
  else if (p == "takeoff" && !S.flown) to = "takeoff";
  else if (p == "taxi" && !S.flown && (["waiting", "boarding", "ready", "takeoff"].includes(was) || (was == "turn" && S.turn.next))) to = "taxi";
  else if (p == "landed" && S.flown && UP.includes(was)) to = "taxiin";
  // (the app was opened again since the takeoff, by an update say, and only sees an aircraft on the ground)
  else if (["taxi", "takeoff"].includes(p) && S.flown && UP.includes(was)) to = "taxiin";
  else if (S.flown && ((p == "parked" && [...UP, "taxiin"].includes(was)) || (p == "gate" && UP.includes(was)))) to = "parked";
  // (once down it stays down, and an empty cabin stays empty)
  if (["parked", "leaving", "empty"].includes(was) || (was == "turn" && !S.turn.next)) to = was;
  // (low just after takeoff is not the approach; and an app opened again on the way in does not know there has been a cruise)
  if (to == "approach" && was == "climb" && (env.toGo > 25 || S.t - S.airAt < 5 * MIN)) to = "climb";
  if (to == "climb" && ["descent", "approach"].includes(was) && S.low && env.toGo < 12) to = was;
  if (to == was) return;
  // (down, and up again)
  if (was == "taxiin" && UP.includes(to)) { S.touch = null; if (S.flown && env.vs > 300) goneAround(S); }
  if (was == "turn") endTurn(S);
  if (["waiting", "boarding", "turn"].includes(was)) {
    if (was == "boarding" && S.t > 0) say(S, "The aircraft is moving, so everyone is hurried into their seats");
    settle(S);
  }
  S.stage = to;
  S.door = {};
  if (UP.includes(to) && !S.flown) {
    S.flown = true;
    S.airAt = S.t;
    // (opened in the air, the takeoff is long past)
    if (!["taxi", "takeoff"].includes(was) && env.agl > 10000) S.free = S.t;
    if (!S.sat && !S.free) { S.carts = []; sitCrew(S); }
    if (was == "takeoff" || was == "taxi") say(S, "Airborne", "mark");
  }
  if (to == "taxi") { const hurried = !armed(S); if (hurried) closeNow(S); say(S, hurried || was != "ready" ? "Doors closed, taxiing out" : "Taxiing out", "mark"); }
  if (to == "takeoff") { if (!S.sat) { say(S, S.secured ? "The crew sit down just in time" : "Taking off before the cabin was secure"); S.demo = { over: true }; settle(S); S.secured ||= S.t; sitCrew(S); }
    for (const p of S.people) if (seated(p) && p.k != "sleep") {
      // (what they did at the gate is over with)
      if (["phone", "window"].includes(p.on?.k)) { p.on = null; p.left = Math.min(p.left, between(S, 5, 90)); }
      if (p.nervous) { p.k = "rest"; p.act = "Holding the armrest for the takeoff"; p.left = between(S, 100, 300); }
      else if (seatOf(S, p).window && rnd(S) < 0.65) { p.k = "window"; p.act = pick(S, S.dark ? ["Watching the runway lights go by", "Looking at the lights of the city"] : ["Watching the runway rush past", "Watching the ground fall away"]); p.left = between(S, 120, 480); }
    } }
  if (to == "taxiin") {
    settle(S);
    S.carts = []; S.svc = null;
    if (!S.sat) sitCrew(S);
    touchdown(S, env);
  }
  if (to == "parked") {
    if (was != "taxiin") { settle(S); S.carts = []; S.svc = null; if (!S.sat) sitCrew(S); touchdown(S, env); }
    say(S, "Parked at the gate", "mark");
    pa(S, "Cabin crew, disarm the doors and cross-check", DOORS.disarm);
    S.manual = S.t + 40; hurryOff(S);
  }
  // (once it has slowed down)
  if (to == "taxiin" && !S.diverted) S.greet = S.t + 25;
  if (to == "descent" && was != "approach") say(S, "On the way down", "mark");
  if (to == "cruise" && !S.cruised) { S.cruised = true; say(S, "In the cruise", "mark"); if (env.toGo > 20) pa(S, "The captain says hello from the flight deck", captain(S, env.hour < 12 ? "morning" : env.hour < 18 ? "afternoon" : "evening", Math.round(env.alt / 1000) * 1000, env.toGo)); }
}
// Pushed back from the gate: from here on they are on their way, and the crew begin the safety demonstration as it moves
function pushBack(S, env, dt) {
  if (S.pushed && !["ready", "taxi"].includes(S.stage)) S.pushed = 0;
  S.pushing = Boolean(env.push && env.gs > 0.4); S.still = S.pushing ? 0 : (S.still || 0) + dt;
  if (env.push && !S.pushed && ["waiting", "boarding", "ready"].includes(S.stage)) {
    if (S.stage != "ready") { if (S.stage == "boarding") say(S, "The aircraft is moving, so everyone is hurried into their seats"); settle(S); S.stage = "ready"; }
    if (!armed(S)) closeNow(S);
    Object.assign(S, { pushed: S.t, door: {}, delay: null });
    say(S, "Pushing back", "mark"); shut(S, (text, k) => say(S, text, k));
    for (const p of S.people) if (seated(p) && !p.have && p.k != "sleep" && !p.child) {
      if (seatOf(S, p).window && rnd(S) < 0.5) { p.on = null; p.k = "window"; p.act = pick(S, S.dark ? ["Watching the lights of the gate slide away", "Watching the wands of the ground crew"] : ["Watching the terminal slide away", "Watching the tug push them back", "Waving at the ground crew"]); p.left = between(S, 30, 110); }
      else if (!period(S) && (p.k == "phone" || rnd(S) < 0.12)) { p.on = null; p.k = "phone"; p.act = pick(S, ["Putting the phone in flight mode", "Sending one last message"]); p.left = between(S, 15, 60); }
    }
  }
  if (S.pushed && env.engines && !S.lit) { S.lit = S.t; if (S.t - S.pushed < 600) say(S, "The engines are started"); for (const p of S.people) if (seated(p) && p.nervous && p.k != "sleep") { p.k = "rest"; p.act = "Listening to the engines start"; p.left = between(S, 30, 90); } }
}
function touchdown(S, env) {
  if (S.touch) return;
  const fpm = Math.abs(env.touch || 0);
  S.touch = fpm || 1;
  if (!fpm) return say(S, "Landed", "mark");
  const [word, by, why] = fpm < 150 ? ["A very smooth landing", 6, "Impressed by the landing"] : fpm < 320 ? ["A good landing", 2, "A good landing"] : fpm < 550 ? ["A firm landing", -3, "The landing was firm"] : ["A hard landing", -14, "Shaken by the hard landing"];
  for (const p of S.people) if (p.st != "gone") cheer(p, by * between(S, 0.6, 1.3), why);
  say(S, `${word}, ${Math.round(fpm)} ft a minute`, "mark");
  // and out come the phones
  for (const p of S.people) if (seated(p) && !p.cry) {
    if (p.k == "sleep") { p.on = null; p.left = between(S, 1, 20); }
    else if (!period(S) && !p.child && p.age < 80 && rnd(S) < 0.7) { p.on = { k: "phone", act: pick(S, ["Turning the phone back on", "Telling someone they have landed", "Reading everything that came in on the way", "Working out how to get into town"]), left: between(S, 3, 12) * MIN }; p.k = "rest"; p.short = true; p.left = between(S, 4, 80); }
  }
  if (fpm < 150 && S.people.filter((p) => p.kind != "work").length > S.people.length * 0.6) say(S, "Somebody starts clapping, and a few rows join in");
}
// how much the air is throwing them about: bump is how far the g-force strays, from X-Plane
function weather(S, dt, env) {
  const b = UP.includes(S.stage) ? env.bump || 0 : 0;
  S.shake = b;
  if (b > 0.09) {
    for (const p of S.people) if (seated(p) && !p.ill && !(p.scared > 0) && rnd(S) < dt * (p.nervous ? 0.2 : b * 0.03)) {
      p.scared = between(S, 20, 70); p.k = "scared"; p.act = p.nervous ? "Holding on tight, eyes shut" : p.child && p.age < 2 ? "Wide awake, all of a sudden" : p.child && p.age < 9 ? "Holding a grown-up's hand" : "Holding the armrests";
      cheer(p, p.nervous ? -5 : -2, "The turbulence was unsettling");
    }
  }
  // (they wait until it has been smooth for a minute and a half; or for the seatbelt sign to go off, which is the flight deck saying that it is over: after
  // that it takes more than a few light bumps to have them sit down again)
  if (S.rough && !S.belts && S.beltsAt > S.rough && !(S.cleared > S.rough) && b < 0.34) { S.cleared = S.t; S.calm = S.t + 8; }
  if (b > (S.t - (S.cleared ?? -1e9) < 5 * MIN ? 0.34 : 0.2)) S.calm = S.t + 90;
  const rough = S.t < (S.calm || 0);
  if (rough && !S.rough) { S.rough = S.t; if (S.free) pa(S, "Rough air: the crew stop and sit down", ROUGH); }
  if (!rough && S.rough) { const word = S.cleared > S.rough ? "The seatbelt sign is off: the crew get up and carry on" : "Smoother again, the crew carry on"; S.rough = null; say(S, word); }
}
function babies(S, dt) {
  if (!["climb", "descent", "approach", "cruise"].includes(S.stage)) return;
  const k = S.stage == "cruise" ? 0.13 : 1.6;
  for (const p of S.people) if (p.child && p.age < 4 && seated(p) && !(p.cry > 0) && rnd(S) < (dt / 3600) * k) {
    p.cry = between(S, 2, 8) * MIN; p.k = "cry"; p.act = S.stage == "cruise" ? "Crying" : "Crying, with sore ears";
    // (told of only when it goes on for a while, and not again soon)
    if (p.cry > 5 * MIN && S.t > (S.cried || 0)) { S.cried = S.t + 40 * MIN; say(S, `A little one in ${p.seat} is crying, and will not settle`); }
    const s = seatOf(S, p);
    for (const q of S.people) if (q != p && seated(q) && Math.abs(q.x - s.x) < 190 && q.group != p.group) { cheer(q, -1.5, "A child was crying close by"); q.noise = S.t + p.cry; if (q.k == "sleep") { q.on = null; relax(S, q); } }
  }
}

// Opened again, or without X-Plane for a while, with the aircraft further on than the cabin is: what would have happened on board meanwhile
// happens now, all at once, from where it was to where it is. Gives how many minutes that was
export function overtake(S, env) {
  const air = UP.includes(env.phase), before = ["boarding", "ready", "taxi", "takeoff"].includes(S.stage);
  if (!(UP.includes(S.stage) || (before && air)) || !(S.toGo > 0)) return 0;
  const from = before ? env.total : S.toGo, to = air ? env.toGo : 0.5, gone = Math.min(from - to, 300), start = to + gone, T = env.total;
  if (!(gone > 1.5)) return 0;
  S.hand = null; S.byCall = false;
  // (it was loaded in the meantime)
  shut(S, () => {}, true);
  for (let s = 0, n = Math.round(gone * 60); s < n; s++) {
    const left = start - s / 60, up = Math.max(0, T - left), top = Math.max(env.alt || 0, 34000), alt = Math.max(1500, Math.min(top, (up / 19) * top, (left / 26) * top)), now = env.now - (n - s) * 1000;
    step(S, 1, { phase: left < 26 ? (alt < 3500 ? "approach" : "descent") : up < 19 ? "climb" : "cruise", alt, agl: alt, gs: 420, vs: 0, engines: true, belts: alt < 10000 || left < 18, bump: 0.01, touch: 0, dark: env.dark, toGo: left, total: T, now, hour: (env.hour - (n - s) / 3600 + 24) % 24 });
  }
  // (nothing of it is read out afterwards)
  S.events.length = 0;
  return gone;
}
// What is not a number never gets in: the last that was is used instead, or what it is on the ground
const GROUND = { alt: 0, agl: 0, gs: 0, toGo: 95, total: 95 }, heard_ = new WeakMap();
function sound(S, env) {
  const last = heard_.get(S) || {}; let out = env;
  for (const k in env) if (typeof env[k] == "number" && !Number.isFinite(env[k])) { if (out == env) out = { ...env }; out[k] = last[k] ?? GROUND[k] ?? null; }
  for (const k in GROUND) if (out[k] == null) { if (out == env) out = { ...env }; out[k] = last[k] ?? GROUND[k]; }
  heard_.set(S, out); return out;
}
// Something that the flight can do without: should it go wrong in the app it is left alone for two minutes and written down, and all the rest goes on.
// (Anywhere else, as in the tests, it is an error like any other)
function aside(S, what, f) {
  if (S.faults?.[what] > S.t) return;
  try { f(); } catch (e) { if (!globalThis.native) throw e; (S.faults ||= {})[what] = S.t + 120; globalThis.fault?.(what, e); }
}
export function step(S, dt, env) {
  if (!(dt >= 0)) dt = 0; env = sound(S, env);
  watch(S, dt);
  if (S.greet && S.t >= S.greet) {
    const lead = S.crew[0]?.name.split(" ")[0]; S.greet = 0;
    if (S.stage == "ready") pa(S, `${lead} welcomes everyone on board`, WELCOME(S));
    else if (["taxiin", "parked"].includes(S.stage)) pa(S, `${lead} says goodbye`, GOODBYE(S));
  }
  // long gaps go by in short steps
  while (dt > 1) { tick(S, 1, env); dt -= 1; }
  if (dt > 0) tick(S, dt, env);
}
function tick(S, dt, env) {
  S.t += dt;
  // (what those in their seats do need not be gone into at every frame)
  S.slow = (S.slow || 0) + dt;
  const slow = S.slow >= 0.2 ? S.slow : 0; if (slow) S.slow = 0;
  S.now = env.now;
  // (night and day do not come and go: it has to have been so for a while)
  if (S.dark == null || Boolean(env.dark) == S.dark) { S.dark = Boolean(env.dark); S.turning = 0; } else if ((S.turning = (S.turning || 0) + dt) > 12 || S.stage == "waiting") { S.dark = Boolean(env.dark); S.turning = 0; }
  S.hour = env.hour ?? 12;
  if (env.now != null) { if (S.home == null || (!S.flown && S.stage == "waiting")) S.home = [S.hour, env.now]; S.body = (((S.home[0] + (env.now - S.home[1]) / 36e5) % 24) + 24) % 24; } else S.body = S.hour;
  S.low = UP.includes(S.stage) && env.agl < 10000;
  const auto = env.belts ?? !(S.stage == "cruise" || (["climb", "descent"].includes(S.stage) && env.agl > 10000) || (["leaving", "empty", "turn"].includes(S.stage)));
  S.toGo = env.toGo;
  S.total = env.total;
  // (the sign put on by the 20 minute call follows X-Plane again once that has it on too)
  if (S.byCall && ((auto && (S.low || !UP.includes(S.stage))) || S.stage == "parked")) { S.hand = null; S.byCall = false; }
  const belts = S.hand ?? auto;
  if (belts != S.belts) { S.belts = belts; if (S.t > dt * 2 && S.stage != "waiting") say(S, `Seatbelt sign ${belts ? "on" : "off"}`, "sign"); S.beltsAt = S.t; if (!belts && ["climb", "cruise"].includes(S.stage) && !S.told[40]) { if (S.stirred) stir(S, 5, 2, 200); else stir(S, 18, 9, 300); S.stirred = true; } }
  if (!S.flown) pushBack(S, env, dt);
  stageFrom(S, env);
  if (slow) { aside(S, "weather", () => weather(S, slow, env)); aside(S, "upsets", () => upsets(S, slow)); }

  if (S.stage == "boarding") boarding(S, dt);
  stepHold(S, dt, (text, k) => say(S, text, k), { moving: !["waiting", "boarding", "ready", "parked", "leaving", "empty", "turn"].includes(S.stage), parked: (["parked", "leaving", "empty"].includes(S.stage) || (S.stage == "turn" && !(S.turn.next && !S.turn.hold))) && !env.engines });
  if (S.manual && (S.t > S.manual || S.stage == "leaving")) { S.manual = null; say(S, "Doors disarmed and cross-checked"); }
  aside(S, "events", () => eventStep(S, dt, env));
  // the safety demonstration, then the check, once they are on their way
  if (S.stage == "taxi" || (S.stage == "ready" && S.pushed && S.t > S.pushed + 20) || (S.stage == "ready" && env.engines && !S.door[L_(S).board[0]] && armed(S))) {
    const L = L_(S);
    if (!S.demo) {
      S.demo = { until: S.t + DEMO };
      // about half look up for it, and those who fly every week do not
      for (const p of S.people) if (seated(p) && p.k != "sleep" && !p.child && rnd(S) < ({ frequent: 0.1, first: 1, nervous: 0.9 }[p.trait] ?? 0.5)) { p.k = "rest"; p.act = p.trait == "nervous" ? "Finding the nearest exit, as the demonstration says" : "Watching the safety demonstration"; p.left = between(S, 60, DEMO); }
      pa(S, "The safety demonstration", SAFETY);
      for (const T of L.team) task(crew(S, T.id), "demo", T.demo ? [go(...T.demo), wait(1e9, "Showing the safety demonstration", "demo", 0)] : [go(...T.announce), wait(1e9, "Giving the safety announcement", "", 180)]);
    } else if (!S.demo.over && S.t > S.demo.until) { S.demo.over = true; for (const c of S.crew) task(c, "", []); }
    if (S.demo.over) securing(S, dt);
  }
  if (["climb", "cruise", "descent"].includes(S.stage)) {
    if (!S.free && (env.agl > 10000 || (S.called == null && S.belts == false && S.t - S.airAt > 60))) { release(S); }
    if (S.free && S.sat && !S.landing) { unsecure(S); S.landing = true; }
    if (S.stage != "climb" && S.free && !S.told[40] && env.toGo < 28 && env.total > 45) landingCall(S, 40, true);
    if (S.stage == "descent" && S.free && !S.secure && (env.alt < 17000 || env.toGo < 17)) prepare(S);
  }
  if (S.stage == "approach" && S.free && !S.secure) prepare(S);
  if (S.secure) {
    securing(S, dt);
    if (S.stage == "approach" && env.agl < 2200 && !S.sat) { S.carts = []; S.svc = null; S.secured ||= S.t; sitCrew(S); }
  } else { bells(S); services(S, dt, env); if (slow) fineStep(S, env); idling(S, env); }
  if (slow) { aside(S, "calls", () => calling(S, slow)); aside(S, "smoking", () => smokeStep(S, slow)); aside(S, "babies", () => babies(S, slow)); }
  if (slow) aside(S, "moments", () => moments(S, slow, (text) => say(S, text, "life")));
  if (S.stage == "waiting" || S.stage == "boarding") {
    const L = L_(S); if (S.stage == "waiting" && S.cfg.real) briefing(S);
    for (const c of S.crew) if (free(c)) {
      const pour = welcome(S, c); if (pour) { task(c, "board", pour); continue; }
      const [spot, act, rot] = teamOf(S, c).board(S.cfg.both);
      task(c, "board", S.stage == "waiting" ? [...sweepOps(S, c, pick(S, ["Checking the emergency equipment", "Laying out the safety cards", "Checking the seats"]), 40), wait(20, "Getting the cabin ready")] : [go(...spot), wait(60, act, "", rot)]);
    }
  }
  if (["parked", "leaving"].includes(S.stage)) {
    if ((!S.belts || S.stage == "leaving") && !police(S, dt)) {
      if (!S.bye) { S.bye = true; for (const T of L_(S).team) { const [at, act, item, rot] = T.bye(S.cfg.both); task(crew(S, T.id), "bye", [...(S.stage == "parked" ? disarm(S, crew(S, T.id)) : []), go(...at), wait(1e9, act, item, rot)]); } }
      leaving(S, dt);
    }
  }
  if (S.stage == "turn") { turnStep(S, dt); for (const c of [...(S.turn?.staff || [])]) ops(S, c, dt); }
  if (S.stage == "empty") for (const c of S.crew) if (free(c) && c.job == "tidy") task(c, "rest", [go(L_(S).jumps[c.id].x, L_(S).jumps[c.id].y), wait(1e9, "Finished, and having a sit down", "sit", L_(S).jumps[c.id].rot)]);
  if (slow && !["parked", "leaving", "empty", "turn"].includes(S.stage)) for (const p of S.people) if (seated(p)) sitting(S, p, slow, env);
  walkers(S, dt);
  for (const c of S.crew) ops(S, c, dt);
  aside(S, "pilots", () => pilotStep(S, dt)); if (slow) for (const [what, f] of SIDES) aside(S, what, () => f(S, slow));
  // the cabin lights: down for takeoff and landing in the dark, and low through the night
  // (looked at with the night, which has the last word)
  if (slow || !S.lights) S.lights = !S.dark ? "Bright" : ["taxi", "takeoff", "approach", "taxiin"].includes(S.stage) || S.low ? "Dimmed" : S.stage == "ready" && S.close?.st == "done" ? "Soft" : S.stage == "cruise" && !S.svc ? "Low" : S.stage == "climb" || S.stage == "descent" ? "Soft" : "Bright";
  if (slow) aside(S, "night", () => nightStep(S, slow, env));
}
const SIDES = [["sleep", (S, dt) => sleepStep(S, dt)], ["cots", (S, dt) => cotStep(S, dt)], ["aboard", (S, dt) => aboardStep(S, dt)], ["members", (S, dt) => membersStep(S, dt)], ["diaries", (S) => diaries(S)]];

// ---------- how it is going ----------
export function summary(S) {
  const on = aboard(S), n = on.length, all = S.people.length;
  const count = (f) => on.filter(f).length;
  return {
    on: n, all, asleep: count((p) => p.k == "sleep" && seated(p)), eating: count((p) => ["eat", "drink"].includes(p.k) && seated(p)), up: count((p) => ["up", "back", "lav", "roam", "led"].includes(p.st)), smoking: count((p) => p.k == "smoke"), lounge: count((p) => p.deck || above(p.x)),
    resting: S.crew.filter((c) => c.job == "bunk").length, queue: Object.values(S.q).reduce((a, q) => a + q.length, 0), calls: S.people.filter((p) => p.call).length, mood: all ? Math.round(S.people.reduce((a, p) => a + p.mood, 0) / all) : 0,
  };
}
// what the pilot can press now: [what, words, note]
export function action(S) {
  if (S.stage == "waiting") return ["board", "Start boarding", `${S.people.length} passengers at the gate`];
  if (S.stage == "taxi" || (S.stage == "ready" && S.demo)) return S.called || S.sat ? null : ["seats", "Cabin crew, seats for takeoff", S.secured ? "Cabin secure" : S.demo?.over ? "Checking the cabin" : "Safety demonstration"];
  if (["climb", "cruise"].includes(S.stage) && !S.free) return ["release", "Release the cabin crew", "The crew are belted in"];
  if (due(S) && !(due(S) == 10 && S.sat)) return ["m" + due(S), CALL[due(S)][0], CALL[due(S)][1]];
  if (S.stage == "parked") return S.belts ? [null, "", "Parked. Switch the seatbelt sign off, then clear everyone to disembark"] : ["clear", "Clear to disembark", "Seatbelt sign off"];
  if (S.stage == "empty") return ["turn", "Start a turnaround", ""];
  return null;
}
