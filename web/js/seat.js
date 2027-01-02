// What those in their seats do: what they turn to next and for how long, when they sleep, lean back, talk or get up
import { forTheNight } from "./aboard.js";
import {
  asleepNow,
  beside,
  bodyOf,
  budget,
  byTray,
  cheer,
  ease,
  firstName,
  handed,
  L_,
  legs,
  little,
  MIN,
  MODERN,
  nightly,
  outOf,
  past,
  period,
  seated,
  seatOf,
  small,
  UP,
} from "./basis.js";
import { able } from "./children.js";
import { askBed, fedByHand } from "./longhaul.js";
import { carer, takeAlong } from "./minders.js";
import { between, pick, rnd } from "./people.js";
import { binTrip, BRIEF, likes, ofThen, PASTIMES, QUIET, roams, words } from "./personality.js";
import { showing, watch } from "./reel.js";
import { comingTo, deep, dropOff, early, LEANS, leans, settledIn, sleeps, soundly, spell, tired } from "./sleep.js";
import { catchUp, noSmoking, puff } from "./smoking.js";
import { canGoUp, loungeOf, soonest } from "./toilets.js";
import { tripLikes } from "./trips.js";
import { unwell } from "./upsets.js";

export function sit(S, p) {
  const s = seatOf(S, p);
  p.takes = null;
  p.arms = p.hidden = p.going = false;
  p.satAt ??= S.t;
  Object.assign(p, {
    st: "seat",
    x: s.x,
    y: s.y,
    rot: s.rot ?? 180,
    side: s.side,
    path: [],
    left: 0,
    aside: 0,
    rec: false,
    tilt: 0,
    tray: false,
    rush: 0,
    deck: 0,
  });
}
export function relax(S, p) {
  // (up again after the night)
  if (p.bedded && S.wake && !(p.on?.k == "sleep" && p.on.left > 60)) return awayWith(S, p);
  const s = seatOf(S, p),
    low = S.low,
    ground = !UP.includes(S.stage);
  // now and then somebody gets up: for something in the overhead bin, to stretch their legs, or to see a friend further back
  const L = L_(S);
  const bar = loungeOf(L);
  if (
    bar &&
    s.cls == "first" &&
    !p.child &&
    S.stage == "cruise" &&
    canGoUp(S) &&
    !S.told[40] &&
    !S.svc &&
    !S.fine?.k &&
    !(p.have && !p.have.trash) &&
    !(p.lounged > S.t) &&
    rnd(S) < (p.smoker ? (p.crave > (p.every || 45) ? 0.7 : 0.3) : S.cfg.smoking ? 0.07 : 0.16)
  ) {
    const taken = S.people.filter((q) => q.st == "roam" && q.chair != null).map((q) => q.chair),
      free_ = bar.seats.map((_, i) => i).filter((i) => !taken.includes(i));
    if (free_.length) {
      if (p.have?.trash) p.have = null;
      p.tray = false;
      p.rec = false;
      p.chair = pick(S, free_);
      p.lounged = S.t + 90 * MIN;
      Object.assign(p, {
        st: "roam",
        up: 1,
        fetch: 0,
        k: "",
        act: L.lounge
          ? "Going to sit in the lounge"
          : p.smoker
            ? "Going up to the lounge for a cigarette"
            : "Going up the spiral stairs to the lounge",
        then: null,
        left: between(S, 14, 45) * MIN,
        path: [...outOf(S, p), ...L.to({ x: legs(s), y: L.ay(s.a, legs(s)) }, ...bar.foot, 0)],
      });
      return;
    }
  }
  const trip =
    canGoUp(S) &&
    !S.told[40] &&
    !S.svc &&
    !(S.fine?.k && s.cls != "eco" && s.cls != "plus") &&
    !p.child &&
    S.people.filter((q) => q.st == "roam").length < 5 &&
    !(p.roamed > S.t) &&
    roams(S, p, s, ease(s));
  // (and not again for a good while)
  if (trip) p.roamed = S.t + 50 * MIN;
  if (trip) return void wander(S, p, s, trip);
  // asleep for the night, people wake now and then, turn over and are off again
  if (p.k == "sleep" && !(p.on?.left > 60) && nightly(S) && !low && S.toGo > 75 && tired(S, p) && rnd(S) < 0.45 + 0.35 * soundly(s)) {
    Object.assign(p, {
      on: { k: "sleep", act: words(S, p, "sleep", []), left: spell(S, s, 0.7) * MIN, begun: 2 },
      k: "rest",
      act: pick(S, ["Turning over", "Trying to get comfortable", "Awake for a moment, looking at the time"]),
      left: between(S, 0.7, 5) * MIN,
    });
    return;
  }
  // (it takes a while to fall asleep, and a while to come to)
  if (p.k == "sleep" && !(p.on?.k == "sleep" && p.on.left > 60)) return comingTo(S, p);
  if (p.on?.k == "sleep" && p.k != "sleep" && p.on.left > 60 && may(S, p, "sleep") && dropOff(S, p)) {
    if (p.on) leanFor(S, p, s);
    return;
  }
  // back to what they were in the middle of, with something short in between now and then
  const on = p.on;
  if (on && on.left > 60 && may(S, p, on.k)) {
    if (!p.short && on.k != "sleep") {
      const x = rnd(S);
      if (x < 0.4) {
        const k = choice(S, p, s, Object.keys(BRIEF));
        if (k && k != p.brief) {
          p.short = true;
          p.brief = p.k = k;
          p.act = said(S, p, k, s);
          p.left = between(S, ...BRIEF[k]);
          return;
        }
      } else if (x < 0.52 && chat(S, p, s, between(S, 1.5, 6) * MIN)) {
        p.short = true;
        return;
      } else if (x < 0.6 && on.k != "rest") {
        p.short = true;
        p.k = "rest";
        p.act = pick(S, ["Looking up for a while", "Resting their eyes", "Watching what goes on in the aisle"]);
        p.left = between(S, 0.5, 3) * MIN;
        return;
      }
    }
    p.short = false;
    Object.assign(p, { k: on.k, act: on.act, left: on.k == "sleep" ? on.left : Math.min(on.left, between(S, 6, 18) * MIN) });
    if (on.rec != null && on.k in LEAN && canLean(S, s) && !p.tray && !(p.have && !p.have.trash)) p.rec = Boolean(on.rec);
    else lean(S, p, s);
    return;
  }
  p.short = false;
  const k =
      choice(
        S,
        p,
        s,
        PASTIMES.map((x) => x[0]).filter((k) => !BRIEF[k]),
      ) || "rest",
    [from, to] =
      k == "sleep" ? (nightly(S) ? [0, 0] : S.stage == "cruise" || S.stage == "climb" ? (S.total > 300 ? [20, 70] : [10, 36]) : [6, 18]) : SPELL[k],
    mins = k == "sleep" && nightly(S) ? spell(S, s, small(S) || S.total > 420 ? 1 : 0.55) : between(S, from, to);
  p.on = null;
  if (k == "talk") {
    if (chat(S, p, s, mins * MIN)) return;
    p.k = "rest";
    p.act = said(S, p, "rest", s);
    p.left = between(S, 2, 8) * MIN;
    return;
  }
  if (k == "sleep" && nightly(S) && forTheNight(S, p)) return;
  if (k == "sleep" && (askBed(S, p) || makeOwn(S, p))) return;
  p.k = k;
  p.act = said(S, p, k, s);
  p.on = { k, act: p.act, left: mins * MIN };
  if (k == "sleep") {
    p.k = "rest";
    if (dropOff(S, p)) {
      if (p.on) leanFor(S, p, s);
      return;
    }
    p.k = k;
  }
  p.left = k == "sleep" ? p.on.left : Math.min(p.on.left, between(S, 6, 18) * MIN);
  lean(S, p, s);
  p.on.rec = p.rec;
}
// how long people stay with a thing, in minutes: a film is a film
const SPELL = {
  read: [15, 70],
  phone: [4, 26],
  film: [40, 125],
  music: [15, 65],
  window: [2, 11],
  talk: [4, 18],
  mag: [5, 20],
  laptop: [20, 85],
  puzzle: [10, 38],
  rest: [3, 16],
  podcast: [18, 60],
  pictures: [4, 14],
  game: [8, 38],
  sudoku: [10, 35],
  journal: [8, 28],
  study: [20, 65],
  plan: [5, 18],
  papers: [15, 55],
  ownfood: [4, 12],
  readaloud: [6, 18],
  toycar: [4, 16],
  stickers: [5, 18],
};
// How many would be asleep now, of a hundred, by that clock: next to nobody in the middle of the day, a few after lunch, more on a flight that
// left at dawn, and most in the small hours. On a long flight by day people sleep about two hours of it in all, as has been measured
const DOZE = [
  [0, 52],
  [3, 60],
  [5, 46],
  [6, 27],
  [7, 17],
  [8.5, 9],
  [10, 4],
  [12.5, 4],
  [14, 8],
  [15.5, 8],
  [17, 4],
  [20, 5],
  [21.5, 17],
  [23, 40],
  [24, 52],
];
export function dozing(S) {
  const b = bodyOf(S),
    i = Math.max(
      1,
      DOZE.findIndex((x) => b < x[0]),
    ),
    [h0, v0] = DOZE[i - 1],
    [h1, v1] = DOZE[i] || DOZE.at(-1),
    T = S.total || 95;
  let n = v0 + ((v1 - v0) * (b - h0)) / (h1 - h0 || 1);
  if (n < 20) n *= T > 540 ? 2.2 : T > 300 ? 2 : T < 75 ? 0.6 : 1;
  else if (T < 100) n *= 0.7;
  if (S.hush && !S.wake) n = small(S) || b > 20 || b < 7 ? 82 : Math.max(n, 22);
  return n * (S.wake ? 0.2 : 1) * (UP.includes(S.stage) ? (S.toGo < 25 ? 0.2 : S.toGo < 45 ? 0.55 : 1) : 0.4);
}
// (looked at every few seconds, not for each of them)
const asleepShare = (S, cls) => {
  if (!(S.t - (S.napAt ?? -99) < 5) || typeof S.naps != "object") {
    S.napAt = S.t;
    const L = L_(S),
      n = {};
    for (const p of S.people)
      for (const c of ["all", L.byId[p.seat]?.cls]) {
        const x = (n[c] ||= [0, 0]);
        x[1]++;
        if (p.k == "sleep" || p.on?.k == "sleep") x[0]++;
      }
    S.naps = Object.fromEntries(Object.entries(n).map(([c, [a, b]]) => [c, (a / b) * 100]));
  }
  return S.naps[cls] ?? 0;
};
// whether something can be done just now
const may = (S, p, k) =>
  !((S.low || !UP.includes(S.stage) || S.secure) && !QUIET.includes(k)) &&
  !(period(S) && (MODERN.includes(k) || (k == "film" && !showing(S)))) &&
  !(k == "sleep" && (p.noise > S.t || p.awake > S.t));
// what each is fond of, which stays the same for the whole flight
const taste = (p, k) => {
  p.own ??= p.sleepy * 997 + p.age;
  let h = p.own;
  for (const x of k) h = (h * 31 + x.charCodeAt(0)) % 9973;
  return 0.12 + 2.64 * (h / 9973) ** 2;
};
const said = (S, p, k, s) => {
  const act = words(
    S,
    p,
    k,
    beside(S, p, s).filter((q) => q.k != "sleep"),
  );
  if (k == "film" && period(S)) {
    watch(S, p);
    return p.act;
  }
  return period(S) ? ofThen(S, k, act) : act;
};
function choice(S, p, s, keys) {
  const ground = !UP.includes(S.stage),
    alone = p.kind == "alone" || p.kind == "work",
    long = S.total > 170,
    fed = budget(S) || !long || (s.cls == "eco" || s.cls == "plus" || !handed(S) ? S.done.some((k) => k == "meal") : fedByHand(S)),
    list = [];
  for (const [k, base, fits] of PASTIMES) {
    if (!keys.includes(k) || !may(S, p, k) || (fits && !fits(p, S)) || (p.child && !able(p, k))) continue;
    let w = base * likes(p, k) * tripLikes(S, k) * (BRIEF[k] ? 1 : taste(p, k));
    if (k == "window") w *= s.window ? (S.low ? 5 : 1) * (S.dark ? 0.3 : 1) * (asleepNow(S) ? 0.04 : 1) : 0;
    // more at the start than once everything has been said
    if (k == "talk") w *= (p.friend ? 1.5 : alone ? 0.12 : 1.7) * (ground || S.t - S.airAt < 40 * MIN ? 1.5 : nightly(S) ? 0.35 : 0.8);
    // by the clock where they are; not before the meal on a long flight, and hardly any more once it is nearly there
    if (k == "sleep") {
      // (no more of them than there would be at this time; but the smallest sleep when they like)
      const in_ = settledIn(S, p),
        want = S.airAt == null ? early(S) : dozing(S) * in_ * soundly(s),
        tot = p.child && p.age < 4;
      w *= !in_
        ? 0
        : tot
          ? 1.6
          : asleepShare(S, S.airAt == null ? "all" : s.cls) >= want
            ? 0
            : Math.max(0.35, Math.min(6, want * 0.1)) * (p.child ? 0.7 : 1) * sleeps(S, p) * (s.window ? 1.25 : 1) * (fed ? 1 : 0.4);
    }
    if (k == "laptop") w *= p.child ? 0 : p.kind == "work" ? (nightly(S) ? 1.5 : 5) : 0.5;
    // the screen in front, on a long flight; on a short one there is only what they brought, and no time for a whole film
    if (k == "film")
      w *= period(S)
        ? showing(S) && !(p.child && p.age < 3)
          ? 5
          : 0
        : (long ? 1.7 : 1) * (UP.includes(S.stage) && S.toGo < 40 ? 0.3 : 1) * (ground ? 0.3 : 1) * (p.child ? (p.age < 3 ? 0.5 : 1.8) : 1);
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
  const near = beside(S, p, s).filter((q) => !["sleep", "eat", "scared", "cry", "smoke"].includes(q.k)),
    mate =
      near.find((q) => q.group == p.group) ||
      near.find((q) => q.seat == p.friend) ||
      (rnd(S) < (p.trait == "chatty" ? 0.6 : 0.12) ? near.find((q) => !q.child && q.trait != "quiet") : null);
  if (!mate) return false;
  p.k = "talk";
  p.act = words(S, p, "talk", [mate]);
  if (period(S)) p.act = ofThen(S, "talk", p.act);
  p.left = secs;
  if (mate.k != "talk") {
    mate.k = "talk";
    mate.act =
      mate.child && mate.age < 4
        ? `Listening to ${p.name.split(" ")[0]}`
        : p.child && p.age < 4
          ? `Keeping ${p.name.split(" ")[0]} amused`
          : `Talking with ${p.name.split(" ")[0]}`;
    mate.left = secs + between(S, 1, 9);
  }
  return true;
}
// how readily somebody gets up: easily from the aisle, and least from the window, with others to climb over
const holds = (s) => (s.aisle ? -8 : s.window ? 16 : 11);
// (further back, and oftener, the further they go: sleep.js)
const LEAN = LEANS;
const leanFor = (S, p, s) => {
  const k = p.k;
  if (s.suite) return;
  if (!p.have || p.have.trash) {
    p.tray = false;
    p.have = null;
  }
  p.k = "sleep";
  const act = p.act;
  lean(S, p, s);
  p.k = k;
  p.act = act;
};
// Seats go back only once the crew are up and the cabin is not being made ready, and not at the exits or in the last row; a budget
// airline's do not at all. Most do it to sleep, some for a film, fewer on a short flight, and nobody with a laptop or a tray in use.
const canLean = (S, s) =>
  (!budget(S) || Boolean(s?.suite)) && Boolean(S.free) && !S.secure && !S.low && ["climb", "cruise", "descent"].includes(S.stage);
function lean(S, p, s) {
  // (a suite is made into a bed, always, with the table out of the way)
  if (s.suite && p.k == "sleep" && canLean(S, s)) {
    p.tray = false;
    p.have = null;
  }
  if (!canLean(S, s) || s.fixed || (p.child && p.age < 5) || p.tray || (p.have && !p.have.trash) || !(p.k in LEAN)) {
    if (!(p.k in BRIEF)) p.rec = false;
    return;
  }
  // (for a nap in the middle of the day nobody makes a bed of it)
  if (s.suite && p.k == "sleep" && !nightly(S)) {
    p.rec = false;
    if (!/^(Dozing|Nodding)/.test(p.act)) {
      p.act = pick(S, ["Dozing", "Nodding off over a film", "Dozing, feet up"]);
      if (p.on) p.on.act = p.act;
    }
    return;
  }
  if (s.suite && p.k == "sleep") {
    p.rec = true;
    p.act = pick(S, ["Asleep in a flat bed", "Asleep under the duvet", "Fast asleep, stretched out flat"]);
    if (p.on) p.on.act = p.act;
    return;
  }
  const r = rnd(S);
  if (r < leans(S, s, p.k) * ((S.total || 95) < 90 ? 0.55 : 1)) p.rec = true;
  else if (r > 0.75) p.rec = false;
}
// Where the seats lie flat and it is night: most change into pyjamas first on a long flight, and then put the bed down themselves (in First
// somebody of the crew does that). Once they are up for good it is folded away again
function makeOwn(S, p) {
  const s = seatOf(S, p);
  if (!s.suite || p.bedded || !nightly(S) || !canLean(S, s) || (p.child && p.age < 5)) return false;
  if (S.total > 420 && !p.pj && !p.child && p.sleepy > 0.3) {
    p.pj = "to";
    if (canGoUp(S)) {
      p.rush = S.t + between(S, 5, 40);
      p.k = "rest";
      p.act = "Getting the pyjamas out";
      p.left = 150;
      p.on = null;
      return true;
    }
  }
  p.bedded = true;
  Object.assign(p, {
    k: "bed",
    act: pick(S, ["Putting the bed down", "Spreading out the mattress and duvet"]),
    left: between(S, 45, 100),
    tray: false,
    rec: true,
    have: p.have?.trash ? null : p.have,
  });
  p.on = { k: "sleep", act: "Asleep under the duvet", left: between(S, 80, 220) * MIN, rec: true };
  return true;
}
const awayWith = (S, p) => {
  p.bedded = false;
  p.on = null;
  p.k = "bed";
  p.act = pick(S, ["Folding the duvet away", "Putting the seat back up"]);
  p.left = between(S, 25, 60);
  p.rec = false;
  if (p.pj == "on" && S.toGo > 40) {
    p.pj = "off";
    p.rush = S.t + between(S, 60, 500);
  }
};
// what has to be done before landing: rubbish handed in, the table up and the seat upright
export function putAway(S, p) {
  const slept = p.k == "sleep" && p.rec;
  Object.assign(p, { have: null, tray: false, rec: false, stow: 0 });
  if (p.scared > 0 || p.cry > 0) return;
  if (p.bedded) {
    p.bedded = false;
    p.on = null;
    p.k = "bed";
    p.act = "Putting the bed away for landing";
    p.left = 45;
    return;
  }
  if (slept) {
    p.on = null;
    p.k = "rest";
    p.act = "Woken to put the seat upright";
    p.left = 40;
  } else if (!QUIET.includes(p.k)) relax(S, p);
}
// up for something, and back when it is done
function wander(S, p, s, trip) {
  for (const q of past(S, p, s))
    if (q.k != "sleep" && !(q.scared > 0)) {
      q.act = q.child && q.age < 5 ? `Lifted up, to let ${p.seat} out` : `Letting ${p.seat} out`;
      q.k = "rest";
      q.left = 12;
    }
  Object.assign(p, {
    st: "roam",
    fetch: 0,
    k: "",
    act: trip.going,
    then: trip.there,
    face: trip.face,
    left: trip.secs,
    get: trip.get || null,
    path: [...outOf(S, p), ...(trip.to ? L_(S).to({ x: legs(s), y: L_(S).ay(s.a, legs(s)) }, ...trip.to) : [])],
  });
}
export function sitting(S, p, dt, env) {
  if (p.k == "sleep") p.asleep += dt;
  // (asleep since before the seats could go back)
  if (p.k == "sleep" && !p.rec && nightly(S) && canLean(S, seatOf(S, p)) && seatOf(S, p).suite) lean(S, p, seatOf(S, p));
  else if (p.k == "sleep" && !p.rec && !p.tray && !p.child && deep(seatOf(S, p)) && canLean(S, seatOf(S, p)) && rnd(S) < dt / 90) {
    p.rec = true;
    if (p.on) p.on.rec = true;
  }
  if (p.on && p.k == p.on.k) p.on.left -= dt;
  if (p.stow && S.t >= p.stow) putAway(S, p);
  // (a seat takes a few seconds to go back or come up)
  const to = p.rec ? 1 : 0;
  if ((p.tilt || 0) != to) p.tilt = to ? Math.min(1, (p.tilt || 0) + dt / 3) : Math.max(0, p.tilt - dt / 3);
  // (what they eat and drink goes down as they do other things)
  if (p.have) {
    p.have.left -= dt;
    if (p.have.left <= 0 && !p.have.trash) {
      p.have.trash = true;
      p.k = "";
      p.left = 0;
    }
  }
  if (p.scared > 0) {
    p.scared -= dt;
    if (p.scared <= 0) relax(S, p);
    return;
  }
  if (p.cry > 0) {
    p.cry -= dt;
    if (p.cry <= 0) {
      relax(S, p);
      p.act = "Calm again";
    }
    return;
  }
  if (p.ill && unwell(S, p, dt)) return;
  // (not while a trolley is by their row, or the aisle there is taken)
  if (p.fetch && S.t > p.fetch && canGoUp(S) && !(p.have && !p.have.trash)) {
    if (S.t > p.fetch + 900) p.fetch = 0;
    else if (
      !S.carts.some((c) => c.a == seatOf(S, p).a && Math.abs(c.x - p.x) < 260) &&
      !S.people.some((q) => q.st != "seat" && !q.hidden && Math.abs(q.x - p.x) < 60 && Math.abs(q.y - p.y) < 220)
    )
      return void wander(S, p, seatOf(S, p), binTrip(S, seatOf(S, p)));
  }
  if (p.k == "smoke") {
    p.need += (dt / MIN) * 0.3;
    if ((p.left -= dt) > 0 && !noSmoking(S)) return;
    puff(S, p);
  } else if (p.smoker && catchUp(S, p, dt)) return;
  if ((p.left -= dt) <= 0) relax(S, p);
  // (most go before they board, and few more than once in four hours; those by the window hold on for longer)
  // (the smallest are in nappies)
  if (p.child && p.age < 3) {
    p.need = 0;
    p.rush = 0;
    return;
  }
  p.need +=
    (dt / MIN) *
    (p.drip ??= 0.13 + (rnd(S) < 0.09 ? between(S, 0.45, 1) : 0.75 * rnd(S) ** 3.4) * (0.05 + ease(seatOf(S, p)))) *
    (p.k == "sleep" ? 0.85 : 1);
  if (p.k == "sleep" && p.need < 130) return;
  // (those by the window hold on for longer)
  if ((p.need > 100 + holds(seatOf(S, p)) || (p.rush && S.t > p.rush)) && canGoUp(S) && !(p.have && !p.have.trash) && S.t > (p.wait || 0)) {
    const L = L_(S),
      s = seatOf(S, p),
      to = soonest(S, L, p, s),
      x = L.banks[to].x;
    p.wait = S.t + between(S, 20, 120);
    // nobody likes to wake the person beside them
    const over = past(S, p, s);
    if (p.need < 122 && over.some((q) => q.k == "sleep")) {
      p.wait = S.t + between(S, 120, 300);
      p.rush = 0;
      if (p.k != "sleep" && p.need > 100) p.act = `Would like to get out, but ${over.find((q) => q.k == "sleep").seat} is asleep`;
      return;
    }
    // (few join a line that is already two long: they look again later)
    // (three at the most, and that only when there is a rush after a meal or before the landing)
    if (S.q[to].length > (p.need > 112 || (p.rush && S.rushed > S.t) ? 2 : 1)) return;
    // no way past a trolley: they wait for it to go by
    if (S.carts.some((c) => c.a == s.a && (c.x - p.x) * (x - p.x) > -80 * Math.abs(x - p.x) && Math.abs(c.x - p.x) < Math.abs(x - p.x))) {
      if (rnd(S) < 0.2) p.act = byTray(S, "Waiting for the trolley to pass", "Waiting for the crew to pass");
      return;
    }
    // (and when the way out is clear for once, others in the row take the chance)
    for (const q of S.people)
      if (
        q != p &&
        seated(q) &&
        q.k != "sleep" &&
        q.need > 70 &&
        seatOf(S, q).row == s.row &&
        seatOf(S, q).blk == s.blk &&
        Math.abs(q.y - L.ay(s.a, s.x)) > Math.abs(p.y - L.ay(s.a, s.x)) &&
        rnd(S) < 0.25
      )
        q.rush = S.t + between(S, 2, 8);
    for (const q of over) {
      q.act = q.child && q.age < 5 ? `Lifted up, to let ${p.seat} out` : `Letting ${p.seat} out`;
      q.k = "rest";
      q.left = 12;
      if (q.asleepNow) cheer(q, -1);
    }
    // (a small one is taken, by somebody who has their hands free)
    if (little(p) && carer(S, p)) {
      const q = carer(S, p);
      if (!seated(q) || (q.k == "sleep" && p.need < 118) || (q.have && !q.have.trash) || S.people.some((x) => x.st == "led" && x.carer == q.id)) {
        p.wait = S.t + 45;
        p.act = "Asking to be taken to the toilet";
        return;
      }
      p.rush = 0;
      q.have = null;
      q.tray = false;
      q.rec = false;
      q.on = null;
      S.q[to].push(q.id);
      Object.assign(q, { st: "up", rush: 0, out: true, to, k: "", takes: p.id, act: `Taking ${firstName(p)} to the lavatory`, path: outOf(S, q) });
      takeAlong(S, q, [p]);
      return;
    }
    S.q[to].push(p.id);
    Object.assign(p, {
      st: "up",
      rush: 0,
      out: true,
      to,
      k: "",
      act: p.brush ? "Going to brush their teeth" : "Going to the lavatory",
      path: outOf(S, p),
    });
  }
}
