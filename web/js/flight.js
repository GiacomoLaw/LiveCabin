// A flight from nothing, one that was kept and carries on, and the next one of the same aircraft
import { apart } from "./aboard.js";
import { empty, go, L_, MODERN, period, queues, say, seatOf, UP } from "./basis.js";
import { waveOf } from "./boarding.js";
import { step, summary } from "./cabin.js";
import { seatBabies } from "./cots.js";
import { holdBack, tieOf, whoElse } from "./events.js";
import { load } from "./hold.js";
import { layout } from "./layout.js";
import { memberships, tellOfThem } from "./members.js";
import { crewOf, passengers, rnd } from "./people.js";
import { personality, refit } from "./personality.js";
import { flightCrew } from "./pilots.js";
import { standsBack } from "./service.js";
import { STAGES } from "./stages.js";
import { tripSays } from "./trips.js";

const VERSION = 15;
export function create(cfg, now = Date.now()) {
  const seed = cfg.seed ?? (Math.random() * 2 ** 31) | 0;
  // (seed goes on with every chance that is taken, and luck stays as it is for the whole flight)
  const S = {
    v: VERSION,
    seed,
    luck: seed,
    t: 0,
    now,
    cfg: {
      layout: "ba",
      pax: 150,
      quick: false,
      both: false,
      service: "full",
      smoking: false,
      ...cfg,
      ...(cfg.both && layout(cfg.layout).doors.length < 3 ? { both: false } : {}),
    },
    stage: "waiting",
    log: [],
    events: [],
    calls: [],
    q: {},
    lavs: {},
    carts: [],
    done: [],
    svc: null,
    door: {},
    bins: {},
    told: {},
    hand: null,
    belts: true,
    spawn: 0,
    flown: false,
  };
  const L = L_(S);
  S.q = queues(S);
  S.lavs = empty(S);
  S.people = passengers(S, L, S.cfg.pax);
  S.crew = crewOf(S, L);
  personality(S);
  if (S.cfg.real) {
    whoElse(S);
    seatBabies(S);
    apart(S);
    memberships(S);
  }
  S.pilots = flightCrew(S);
  S.hold = load(S);
  S.crew.forEach((c, i) => {
    [c.x, c.y] = L.team[i].start;
  });
  // They are called by group, as at the gate: whoever needs more time, then each cabin from the front, then the rest from the back. Those who
  // travel together come together. A budget airline only has those who paid to go first, and then everybody
  const key = new Map();
  for (const p of S.people) if (!key.has(p.group)) key.set(p.group, waveOf(S, L, p) + rnd(S) * 0.98);
  for (const p of S.people) p.wave = Math.floor(key.get(p.group));
  S.order = [...S.people].sort((a, b) => key.get(a.group) - key.get(b.group)).map((p) => p.id);
  if (S.cfg.real) {
    holdBack(S);
    if (S.crowd) say(S, `${S.crowd.n} of the passengers are ${tieOf({ tie: S.crowd.k }).what}`);
  }
  for (const t of tripSays(S)) say(S, t);
  tellOfThem(S);
  say(S, "The crew are on board, getting the cabin ready");
  return S;
}
// A flight kept by another version of the app, made fit for this one, so an update in the middle of it changes nothing for those on board:
// whatever is new since then is filled in, and all that was there stays. Nothing if it cannot be carried on.
// (what one of the crew was doing in a galley is done where they stand in it now: that may be somewhere else than it was)
function replaced(S, c) {
  const post = L_(S).posts[c.id],
    j = L_(S).jumps[c.id],
    sits = (o) => o?.wait != null && o.item == "sit" && !/^Resting/.test(o.act),
    late = (o) => sits(o) || (o?.wait != null && o.item == "galley" && !/\bbed\b/.test(o.act));
  if (!post || c.cart || !c.ops) return;
  const spot = (o) =>
      sits(o) ? go(j.x, j.y) : post.deep && !post.idle && /oading the trolley|trolley ready/.test(o.act) ? standsBack(post) : go(post.x, post.y),
    out = [];
  if (!c.path.length && late(c.ops[0])) out.push(spot(c.ops[0]));
  else if (c.path.length && late(c.ops[0])) {
    c.path = [];
    out.push(spot(c.ops[0]));
  }
  c.ops.forEach((o, i) => {
    out.push(o.go && late(c.ops[i + 1]) ? { ...o, ...spot(c.ops[i + 1]), act: o.act } : late(o) ? { ...o, rot: sits(o) ? j.rot : post.rot } : o);
  });
  c.ops = out;
}
// (tried out on a copy first, whichever version it is from)
function tried(S) {
  const R = structuredClone(S);
  if (!Array.isArray(S.log) || !Array.isArray(S.hold?.items) || !(S.stage in STAGES) || !S.people.every((p) => seatOf(S, p))) throw Error("damaged");
  for (let i = 0; i < 5; i++)
    step(R, 1, {
      phase: "",
      alt: 20000,
      agl: 20000,
      belts: S.belts,
      bump: 0,
      hour: S.hour ?? 12,
      toGo: S.toGo ?? 60,
      total: S.total ?? 95,
      now: S.now,
    });
  summary(R);
}
export function resume(kept) {
  try {
    const S = structuredClone(kept);
    if (S.v == VERSION) {
      tried(S);
      return S;
    }
    const T = create({ ...S.cfg, seed: 1, pax: S.people.length }, S.now),
      fill = (to, from) => {
        for (const k in from) if (!(k in to)) to[k] = from[k];
      };
    fill(S.cfg, T.cfg);
    if (S.people[0] && !S.people[0].trait) personality(S);
    else if (S.v < 14) refit(S);
    // (and no screens in the hands of those on an older aircraft, as they had before 1.8)
    if (S.v < 14 && period(S))
      for (const p of S.people)
        if (p.k == "film" || MODERN.includes(p.k)) {
          p.on = null;
          p.k = "rest";
          p.act = "Resting";
          p.left = Math.min(p.left, 60);
        }
    const before = S.v < 15,
      was = S.people.map((p) => "raised" in p);
    fill(S, T);
    S.people.forEach((p, i) => fill(p, T.people[i]));
    // (nobody is moved up, or said to be a member, in the middle of a flight)
    if (before) {
      S.people.forEach((p, i) => {
        if (!was[i]) {
          delete p.raised;
          delete p.parted;
          p.tier = 0;
        }
      });
      delete S.raised;
    }
    // (already being made ready for landing: not told again, and not sent round again)
    if (S.secure && UP.includes(S.stage)) {
      S.told[40] ||= S.t;
      S.told[20] ||= S.t;
      if (S.checking) S.lastBag ||= S.t;
    }
    if (S.sat && S.secure && UP.includes(S.stage)) S.told[10] ||= S.t;
    for (const c of S.crew) replaced(S, c);
    // (a line of its own for each aisle at the back of the 747)
    S.q = { ...queues(S), ...S.q };
    S.lavs = { ...empty(S), ...S.lavs };
    for (const p of S.people)
      if (p.st == "up" && !L_(S).banks[p.to]) {
        p.to = L_(S).bankOf(seatOf(S, p))[0];
        S.q[p.to].push(p.id);
        p.there = null;
      }
    S.v = VERSION;
    tried(S);
    return S;
  } catch {
    return null;
  }
}
// The next flight of the same aircraft and crew, during a turnaround: its passengers and bags take the place of the last ones
export function nextFlight(S, cfg) {
  if (S.stage != "turn") return;
  const { crew, log, now, t, turn, door, belts, events } = S,
    N = create({ ...S.cfg, ...cfg, layout: S.cfg.layout, seed: (S.seed ^ 0x5bd1e995) >>> 1 }, now);
  // (the hold may still have the last flight's bags in it, whose owners have gone)
  const old = turn.next && !turn.hold ? { st: "off", items: [], doors: {} } : S.hold;
  if (!turn.next) for (const x of old.items) delete x.who;
  for (const k in S) delete S[k];
  Object.assign(S, N, { crew, log, now, t, turn, door, belts, events, stage: "turn", hold: old });
  Object.assign(turn, { next: true, hold: N.hold });
  say(S, `Next flight${S.cfg.number ? ` ${S.cfg.number}` : ""}${S.cfg.to ? ` to ${S.cfg.to}` : ""}: ${S.people.length} passengers`, "you");
}
