// How people sleep on board: not as soon as they sit down, not all at once, and not like a stone. Whether somebody would like to now (drowsy), the
// while it takes to drop off, which does not always come to anything (dropOff), what wakes them (disturb, sleepStep), and how slowly they come to.
// And how far a seat goes back: p.on, what somebody is in the middle of, has begun 1 while they lie there and 2 once they have been asleep
import { asleepNow, L_, MIN, period, seatOf, UP } from "./basis.js";
import { between, pick, rnd } from "./people.js";

const tot = (p) => p.child && p.age < 4;
// From 0 to 1: how far those on board have come to rest. Before it leaves only those who can sleep anywhere, once they have sat there for a while, and
// then over the first three quarters of an hour; sooner on a short flight, where there is no more time than that
export function settledIn(S, p) {
  const sat = S.t - (p.satAt ?? -1e9),
    able = p.trait == "sleeper";
  if (tot(p)) return sat > 4 * MIN ? 1 : 0;
  if (S.airAt == null) return sat > (able ? 9 : 18) * MIN ? (able ? 1 : 0.25) : 0;
  if (!UP.includes(S.stage)) return 0;
  const e = Math.max((S.t - S.airAt) / MIN, (S.total || 0) - (S.toGo ?? S.total ?? 0)),
    [from, to] = S.total < 110 ? [7, 24] : S.total < 240 ? [10, 34] : [14, 50];
  return Math.max(0, Math.min(1, (e * (able ? 1.5 : 1) - from) / (to - from)));
}
// the most there would be asleep before it leaves, of a hundred
export const early = (S) => {
  const h = S.body ?? S.hour ?? 12;
  return h < 7 || h >= 21 ? 4 : 1.5;
};
// How well a class sleeps, beside one that lies flat. Measured with sensors on the wrist, those in Business from Singapore to Europe slept 6.1 hours of a night
// flight (give or take 1.7) and 2.0 of one by day (1.3). In Economy most are somewhere between asleep and awake, and about four in five sleep at all
export const soundly = (s) => (s.suite || s.cls == "first" ? 1.12 : ["biz", "club"].includes(s.cls) ? 1.1 : s.cls == "plus" ? 0.86 : 0.76);
const dark = (S) => {
  const h = S.body ?? S.hour ?? 12;
  return h >= 20 || h < 7;
};
// how long they are off for, in minutes: in Economy little by little
export const spell = (S, s, x = 1) => {
  const e = soundly(s);
  return between(S, e > 0.9 ? 75 : 24, e > 0.9 ? 190 : s.cls == "plus" ? 110 : 85) * x * (dark(S) ? 1 : 0.5);
};
// Each has had enough at some point: after a night of it, or by day after a nap
const need = (S, p) => (dark(S) ? 5.6 + 3 * p.sleepy : 0.8 + 2.3 * p.sleepy) * 60 * MIN;
export const tired = (S, p) => tot(p) || (p.nap || 0) < need(S, p);
// Some hardly ever sleep on an aircraft, and some always do; better lying down, or nearly
export const sleeps = (S, p) => {
  const s = seatOf(S, p),
    r = reach(S, s);
  return soundly(s) < 0.9 && p.sleepy < 0.16 ? 0 : (0.05 + 0.5 * r + 1.8 * p.sleepy ** 1.3) * (tired(S, p) ? 1 : 0.06);
};
// ---------- the seat ----------
// How far a seat goes back: 1 for one that lies flat, 0.8 for First before there were any (nearly flat, with something for the legs), less for Business, and
// next to nothing in Economy. It was so: those of the early eighties, 62 inches apart, went back until they were almost level, and the first that was quite
// flat came in 1995
const reach = (S, s) =>
  s.suite ? 1 : s.cls == "first" ? 0.8 : ["biz", "club"].includes(s.cls) && L_(S).aisles > 1 ? 0.45 : s.cls == "plus" ? 0.3 : 0.1;
export const deep = (s) => !s.suite && s.cls == "first";
// how many put it back for a thing
const LEAN = {
  sleep: [0.78, 0.97],
  rest: [0.36, 0.72],
  film: [0.4, 0.75],
  music: [0.4, 0.75],
  podcast: [0.4, 0.75],
  read: [0.15, 0.5],
  phone: [0.12, 0.4],
  game: [0.12, 0.3],
  talk: [0, 0.2],
  mag: [0.05, 0.3],
  window: [0, 0.2],
};
export const leans = (S, s, k) => {
  const [a, b] = LEAN[k] || [0, 0],
    r = reach(S, s);
  return k in LEAN ? a + (b - a) * Math.max(0, Math.min(1, (r - 0.1) / 0.7)) : 0;
};
export const LEANS = LEAN;
// ---------- dropping off ----------
// The first time round they lie there with their eyes closed, and after that they are asleep, or have given up on it for now. True while there is more to do than sleep
export function dropOff(S, p) {
  const on = p.on,
    s = seatOf(S, p),
    r = reach(S, s),
    flat = s.suite && (p.bedded || p.k == "bed"),
    now = period(S);
  if (tot(p) || on.begun == 2) {
    on.begun = 2;
    return false;
  }
  if (!on.begun) {
    on.begun = 1;
    const long = (p.trait == "sleeper" ? 0.35 : 1) * (p.age > 65 ? 1.3 : 1) * (1.15 - 0.35 * r);
    p.k = flat ? "bed" : "rest";
    p.left = between(S, 3, 15) * MIN * long;
    p.act = flat
      ? pick(S, ["Lying down, not asleep yet", "Pulling the duvet up", "Lying down with a book, for a page or two"])
      : deep(s)
        ? pick(S, ["Putting the seat right back, and the leg rest up", "Lying back with a blanket", "Eyes closed, feet up"])
        : pick(S, [
            "Eyes closed, not asleep yet",
            "Trying to get comfortable",
            "Trying to sleep",
            "Trying the other side",
            now ? "Folding a coat into a pillow" : "Listening to something slow, with eyes closed",
          ]);
    return true;
  }
  if (rnd(S) < (p.trait == "sleeper" ? 0.02 : 0.24 - 0.18 * r)) {
    p.on = null;
    p.awake = S.t + (asleepNow(S) ? between(S, 8, 25) : between(S, 15, 45)) * MIN;
    p.k = "rest";
    p.left = between(S, 1, 4) * MIN;
    p.bedded = false;
    p.rec = flat ? false : p.rec;
    p.act = pick(S, ["Giving up on sleep for now", "Cannot sleep after all", "Wide awake, and looking at the ceiling"]);
    return true;
  }
  on.begun = 2;
  return false;
}
// coming to, which takes a few minutes
export function comingTo(S, p) {
  Object.assign(p, {
    k: "rest",
    on: null,
    awake: S.t + (asleepNow(S) ? between(S, 4, 22) : between(S, 18, 60)) * MIN,
    left: (tot(p) ? 0.4 : 1) * between(S, 0.8, 4) * MIN,
    act: pick(S, [
      "Waking up slowly",
      "Rubbing both eyes",
      "Working out what time it is",
      "Stretching a stiff neck",
      "Blinking at the light",
      "Looking round for a dropped shoe",
    ]),
  });
}
// Something wakes them, and after a moment they are off again, if there was a good while of it left
function disturb(S, p, act, mins = 3) {
  if (p.k != "sleep" || p.st != "seat" || p.bedded || tot(p)) return;
  if (!(p.on?.k == "sleep" && p.on.left > 6 * MIN)) {
    comingTo(S, p);
    p.act = act;
    return;
  }
  p.on.begun = 2;
  p.k = "rest";
  p.act = act;
  p.left = between(S, 0.4, mins) * MIN;
}
// an announcement reaches those who do not sleep deeply
export function heard(S) {
  for (const p of S.people)
    if (p.k == "sleep" && rnd(S) < (p.age > 65 ? 0.2 : 0.12) * (p.mask ? 0.6 : 1) * (p.trait == "sleeper" ? 0.2 : 1))
      disturb(S, p, pick(S, ["Half awake, listening to the announcement", "Opening one eye at the announcement", "Woken by the announcement"]));
}
// Once a second: a trolley that catches an elbow, a bump, or nothing at all
export function sleepStep(S, dt) {
  S.slept = (S.slept || 0) + dt;
  if (S.slept < 1) return;
  dt = S.slept;
  S.slept = 0;
  const moving = S.carts.filter((c) => c.x != c.home);
  for (const p of S.people) {
    if (p.k != "sleep" || p.st != "seat" || tot(p)) continue;
    p.nap = (p.nap || 0) + dt;
    const s = seatOf(S, p),
      light = (1.25 - 0.6 * reach(S, s)) * (p.age > 65 ? 1.5 : 1) * (p.trait == "sleeper" ? 0.25 : 1);
    if (S.rough && rnd(S) < (dt / 400) * light) disturb(S, p, pick(S, ["Woken by the bumps", "Half awake, holding the armrest"]));
    else if (s.aisle && moving.length && rnd(S) < (dt / 260) * light && moving.some((c) => c.a == s.a && Math.abs(c.x - s.x) < 60))
      disturb(
        S,
        p,
        pick(S, [L_(S).carried ? "Woken by somebody going past" : "Woken by the trolley going past", "Pulling an elbow in from the aisle"]),
        2,
      );
    else if (rnd(S) < (dt / ((soundly(s) > 0.9 ? 75 : 40) * MIN)) * light)
      disturb(
        S,
        p,
        pick(S, [
          "Turning over",
          "Changing sides",
          "Awake for a moment, looking at the time",
          "Pulling the blanket back up",
          ...(soundly(s) > 0.9 ? [] : ["Half asleep, half listening", "Looking for somewhere to put both knees", "Head up again with a start"]),
        ]),
        4,
      );
  }
}
