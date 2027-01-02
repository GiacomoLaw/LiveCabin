// What everything else stands on: the aircraft and who is where on it, what is said and felt, and how somebody walks or is given something to do.
// It takes nothing from the rest of what happens on board, so that anything can be taken from here
import { layout } from "./layout.js";

export const person = (S, id) => S.people[+id.slice(1)];
export const UP = ["climb", "cruise", "descent", "approach"];
export const MIN = 60;
const layouts = {};
// (looked up thousands of times a second, so by the flight itself first)
const mine_ = new WeakMap();
export const L_ = (S) => {
  let L = mine_.get(S.cfg);
  if (!L) mine_.set(S.cfg, (L = layouts[S.cfg.layout + (S.cfg.smoking ? "+" : "")] ||= layout(S.cfg.layout, S.cfg.smoking)));
  return L;
};
// whether it is as it was before telephones and screens of one's own: with smoking, and always in a 747-200
export const period = (S) => Boolean(S.cfg.smoking || ["b747", "cv990"].includes(L_(S).aircraft));
// where there are no trolleys, and the crew bring the trays by hand, nobody speaks of one
export const byTray = (S, a, b) => (L_(S).carried ? b : a);
export const seatOf = (S, p) => L_(S).byId[p.seat];
export const legs = (s) => s.x - 29;
export const say = (S, text, k = "") => {
  S.log.unshift({ t: S.now, text, k });
  if (S.log.length > 400) S.log.length = 400;
};
export const cheer = (p, by, why) => {
  p.mood = Math.max(0, Math.min(100, p.mood + by));
  if (why) {
    (p.felt ||= {})[why] = Math.round(((p.felt[why] || 0) + by) * 10) / 10;
    if (Math.abs(by) >= 1) p.why = why;
  }
};
export const aboard = (S) => S.people.filter((p) => !["out", "gone"].includes(p.st));
export const seated = (p) => p.st == "seat";
export const free = (c) => !c.cart && !c.ops.length && !c.path.length;
export const face = (s) => (s.side > 0 ? 90 : 270);
// whoever sits between somebody and the aisle they use, and everyone else in the same seats
const blocks = new WeakMap();
export const beside = (S, p, s = seatOf(S, p)) => {
  let m = blocks.get(S.people);
  if (!m) {
    blocks.set(S.people, (m = new Map()));
    for (const q of S.people) {
      const o = seatOf(S, q),
        k = o.row + o.blk[0];
      m.set(k, [...(m.get(k) || []), q]);
    }
  }
  return m.get(s.row + s.blk[0]).filter((q) => q != p && seated(q));
};
// who has a seat in a row, on the side of one of the aisles
const byRow = new WeakMap();
const NOBODY = [];
export function inRow(S, a, n) {
  let m = byRow.get(S.people);
  if (!m) {
    byRow.set(S.people, (m = new Map()));
    for (const p of S.people) {
      const s = seatOf(S, p),
        k = s.a * 1000 + s.row;
      m.has(k) ? m.get(k).push(p) : m.set(k, [p]);
    }
  }
  return m.get(a * 1000 + n) || NOBODY;
}
export const reseated = (S) => {
  blocks.delete(S.people);
  byRow.delete(S.people);
};
export const past = (S, p, s = seatOf(S, p)) => {
  const m = L_(S).ay(s.a, s.x);
  return beside(S, p, s).filter((q) => Math.abs(q.y - m) < Math.abs(s.y - m));
};
export const queues = (S) => Object.fromEntries(Object.keys(L_(S).banks).map((k) => [k, []]));
export const empty = (S) => Object.fromEntries(L_(S).lavs.map((l) => [l.id, null]));
export const toSeat = (S, p) => {
  const s = seatOf(S, p);
  return [...L_(S).go(L_(S).near(p.x, p.y), p.x, s.a, legs(s)), [legs(s), s.y], [s.x, s.y]];
};
export const outOf = (S, p) => {
  const s = seatOf(S, p);
  return [
    [legs(s), s.y],
    [legs(s), L_(S).ay(s.a, legs(s))],
  ];
};
// walks along the path; speed in cm a second. true once there
export function walk(p, dt, speed, clear = 1e9) {
  let go = speed * dt;
  while (p.path.length && go > 0) {
    const [x, y, other] = p.path[0],
      d = Math.hypot(x - p.x, y - p.y);
    if (other) {
      p.x = x;
      p.y = y;
      p.path.shift();
      continue;
    }
    if (d > 0.5) p.rot = (Math.atan2(y - p.y, x - p.x) * 180) / Math.PI;
    let can = Math.min(go, d);
    // (somebody ahead in the aisle)
    if (Math.abs(x - p.x) > 1 && can > clear) can = Math.max(0, clear);
    if (d > 0) {
      p.x += ((x - p.x) / d) * can;
      p.y += ((y - p.y) / d) * can;
    }
    if (can >= d - 1e-6) {
      p.path.shift();
      go -= can;
      clear -= can;
    } else break;
  }
  return !p.path.length;
}
// Nobody under six goes anywhere alone: under three they are carried, and after that they are led by the hand. The same grown-up each time
export const little = (p) => p.child && p.age < 6;
export const firstName = (p) => p.name.split(" ")[0];
// What time it is for those on board: as it was where they set off, and on from there by X-Plane's clock, so that it follows when that is changed.
// (Joined in the air it is the time where the aircraft is)
export const bodyOf = (S) => S.body ?? S.hour ?? 12;
export const small = (S) => bodyOf(S) >= 22 || bodyOf(S) < 5.5;
export const nightly = (S) => !S.wake && (small(S) || Boolean(S.hush));
export const ease = (s) => (s.aisle ? 1.5 : s.window ? 0.35 : 0.6);
// What gives it away that something is of today. byThen leaves those out on a flight of another time
export const NOW =
  /wifi|phone|laptop|charger|tablet|podcast|\bapp\b|filming|headphone|e-?mail|online|download|photo|slides|spreadsheet|audiobook|neck pillow|hotel booking|the map on|screen|\bvideo/i;
export const byThen = (S, list) => (period(S) ? list.filter((x) => !NOW.test(x)) : list);
// what people do that nobody could then
export const MODERN = ["phone", "podcast", "pictures", "game", "laptop", "plan"];
export const teamOf = (S, c) => L_(S).team.find((x) => x.id == c.id);
export const crew = (S, id) => S.crew.find((c) => c.id == id);
export function task(c, job, ops) {
  c.hidden = false;
  if (c.deck) {
    c.deck = 0;
    [c.x, c.y] = c.foot;
  }
  c.job = job;
  c.ops = ops;
  c.path = [];
}
// (with no y it is along their own aisle)
export const go = (x, y = null, speed = 80) => ({ go: [x, y], speed });
export const wait = (s, act, item = "", rot = null) => ({ wait: s, act, item, rot });
export function sweepOps(S, c, act, speed = 38) {
  const [a, b] = teamOf(S, c).area,
    near = Math.abs(c.x - a) < Math.abs(c.x - b);
  return [go(near ? a : b), { ...go(near ? b : a, null, speed), act }];
}
export function toJump(S, c, act = "Belted in on the crew seat") {
  const j = L_(S).jumps[c.id];
  task(c, "jump", [{ ...go(j.x, j.y, 105), act: "Going to the crew seat" }, wait(1e9, act, "sit", j.rot)]);
}
export const budget = (S) => S.cfg.service == "budget";
// one of the crew who is free goes to somebody to have a word: whoever is in charge, if it is serious. Gives whether anybody could
export function visit(S, p, act, secs, serious = false) {
  const L = L_(S),
    s = seatOf(S, p),
    list = S.crew.filter(
      (c) => !c.cart && !c.hidden && !c.deck && (c.job == "idle" || free(c)) && !["service", "hand", "jump", "bunk"].includes(c.job),
    ),
    c = (serious && list.find((c) => c.id == "cc1")) || list.sort((a, b) => Math.abs(a.x - s.x) - Math.abs(b.x - s.x))[0];
  if (!c || S.rough || S.secure) return false;
  task(c, "call", [
    { ...go(legs(s), L.ay(s.a, legs(s)), 90), act: `On the way to ${p.seat}` },
    wait(secs, act, "", face(s)),
    { done: "told", id: p.id },
  ]);
  return true;
}
export const unsecure = (S) => Object.assign(S, { secure: null, secured: null, checking: null, lastBag: null, sat: null, called: null });
// whose service this is: the seats, and the crew who bring it. Not on a budget airline, nor where everybody is served from a trolley
export const handed = (S) => (S.cfg.service != "budget" && L_(S).hand) || null;
export const byHand = (S) => {
  const L = L_(S),
    ids = handed(S);
  return ids ? L.handRuns || (L.byHand ||= L.runs.filter((r) => ids.includes(r.id))) : [];
};
export const handCrew = (S) => byHand(S).flatMap((r) => r.crew);
export const asleepNow = (S) => Boolean(S.hush && !S.wake);
