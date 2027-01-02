// What makes a long flight long: First and Club served by hand from the galley, course by course, and beds made up for them; the lights and the
// blinds down once everyone has eaten, half of the crew at a time off to rest, and the lights slowly up again before the last meal.
import { airlineOf } from "./airlines.js";
import { pa } from "./announcements.js";
import { asleepNow, byHand, cheer, face, free, go, handCrew, handed, inRow, L_, legs, MIN, say, seatOf, task, wait } from "./basis.js";
import { plateOf } from "./children.js";
import { menuOf, partOf, sober } from "./food.js";
import { fineMenu } from "./menus.js";
import { between, pick, rnd } from "./people.js";
import { reelStep, shade, showing } from "./reel.js";
import { ranOut, tally } from "./review.js";
import { nextService } from "./service.js";
import { soundly } from "./sleep.js";

const WELCOME = ["a glass of champagne", "a glass of champagne", "orange juice", "sparkling water"];
const AFTER = ["coffee", "tea", "a mint tea", "a glass of port", "coffee and a chocolate"];
// each round: what it is called, its courses, and how long each takes to eat, in minutes
const COURSES = {
  towel: ["hot towels", [1, 2]],
  lay: ["the tablecloths", [1, 1]],
  drinks: ["drinks and canapés", [10, 20]],
  starter: ["the starters", [7, 11]],
  main: ["the main courses", [13, 21]],
  pudding: ["the desserts and cheese", [6, 11]],
  tray: ["the trays", [16, 26]],
  after: ["coffee", [7, 14]],
  brunch: ["the last meal", [14, 22]],
  welcome: ["welcome drinks", [5, 9]],
  clear: ["a tray", [1, 1]],
};
const ROUNDS = {
  drinks: ["Drinks and canapés in", ["drinks"]],
  dinner: ["Dinner by courses in", ["starter", "main", "pudding"]],
  tray: ["A meal on one tray in", ["tray", "clear"]],
  after: ["Coffee and liqueurs in", ["after", "clear"]],
  brunch: ["The meal before landing in", ["brunch", "clear"]],
};
// (before a proper meal the tables are laid, all of them, and only then does the food come. A round begun by an older version has none of that)
// (and the first round of a longer flight begins with a hot towel)
const coursesOf = (F) =>
  F.warm ? ["towel", ...ROUNDS[F.k][1]] : F.lay && ["dinner", "brunch"].includes(F.k) ? ["lay", ...ROUNDS[F.k][1]] : ROUNDS[F.k][1];
const where = (S) => L_(S).frontName || (L_(S).suites ? "First and Club" : "First");
function nextRound(S, env) {
  const F = S.fine,
    time = env.toGo - 24,
    long = env.total >= 150,
    last = F.done.at(-1);
  if (S.told[40]) return null;
  if (!last) return long && time > 60 ? "drinks" : time > 35 ? "tray" : time > 22 ? "drinks" : null;
  if (last == "drinks" && long) return time > 85 ? "dinner" : time > 40 ? "tray" : null;
  if (last == "dinner" && time > 30) return "after";
  return env.total > 300 && time < (env.total > 420 ? 125 : 85) && time > 32 && !F.done.includes("brunch") ? "brunch" : null;
}
export const fedByHand = (S) => !handed(S) || Boolean(S.fine?.done.some((k) => k == "dinner" || k == "tray"));
// whether anything is being served by hand, or something is still to come before the lights go down
const busy = (S) => handed(S) && (S.fine?.k || !fedByHand(S) || (S.fine.done.at(-1) == "dinner" && S.t < S.fine.at + 900));
export function fineStep(S, env) {
  if (!handed(S) || !S.free || S.secure || !["climb", "cruise"].includes(S.stage)) {
    if (S.fine?.k) S.fine.k = null;
    return;
  }
  // (joined on the way, or kept by a version that had a trolley for everyone: only what comes later)
  const F = (S.fine ||= { k: null, at: S.t + 100, done: S.done.some((k) => k == "meal") ? ["drinks", "dinner", "after"] : [], had: {} });
  if (!F.k) {
    if (S.rough || S.t < F.at) return;
    const k = nextRound(S, env);
    if (!k) {
      F.at = S.t + 60;
      return;
    }
    Object.assign(F, { k, at: S.t, had: {}, coming: {}, warm: !F.done.length && env.total >= 150, lay: true, laid: {} });
    if (["dinner", "tray", "brunch"].includes(k)) {
      const n = S.people.filter((p) => byHand(S).some((r) => r.a == seatOf(S, p).a && r.rows.includes(seatOf(S, p).row))).length;
      // (their own menu: the last main course is the one without meat or fish)
      const card = fineMenu(
        S.cfg.dep,
        partOf(S.hour) == "morning",
        k == "brunch" || env.total < 100,
        airlineOf(S.cfg).fine,
        airlineOf(S.cfg).food?.only && airlineOf(S.cfg).food,
      );
      F.card = card;
      F.menu = card.main.map((what, i) => ({ what, green: i == 2, left: Math.ceil(n * [0.46, 0.38, 0.32][i]) + 1 }));
      say(
        S,
        `On the menu in ${where(S)}: ${F.menu
          .map((x) => x.what)
          .join(", ")
          .replace(/, ([^,]*)$/, " or $1")}`,
      );
    }
    say(S, `${ROUNDS[k][0]} ${where(S)}`);
    for (const id of handCrew(S)) {
      const c = S.crew.find((c) => c.id == id);
      if (!["bunk", "call", "deck"].includes(c.job)) task(c, "hand", []);
    }
    return;
  }
  if (S.rough) return;
  const L = L_(S),
    courses = coursesOf(F),
    late = S.told[40] || S.t - F.at > 80 * MIN;
  let left = 0;
  for (const r of byHand(S)) {
    const mine = r.rows.flatMap((n) => inRow(S, r.a, n)).filter((p) => (F.had[p.id] || 0) < courses.length);
    // (whoever sleeps is left to sleep)
    const ready = [];
    for (const p of mine) {
      // (nothing to clear away)
      if (courses[F.had[p.id] || 0] == "clear" && !p.have) {
        F.had[p.id] = 9;
        p.tray = false;
        continue;
      }
      if (p.k == "sleep" || late || (F.k == "after" && p.deck)) {
        F.had[p.id] = 9;
        continue;
      }
      left++;
      // (a few minutes between the table being laid and the first plate)
      if (F.laid?.[p.id] && F.had[p.id] == 1 && S.t - F.laid[p.id] < 150) continue;
      if (p.st == "seat" && !F.coming[p.id] && !(p.scared > 0) && !(p.have && !p.have.trash)) ready.push(p);
    }
    ready.sort((a, b) => (F.had[a.id] || 0) - (F.had[b.id] || 0) || a.x - b.x);
    for (const id of r.crew) {
      const c = S.crew.find((c) => c.id == id);
      if (!free(c) && c.job != "idle") continue;
      if (S.calls.length && c.job != "hand") continue;
      const post = L.posts[id],
        one = ready.shift();
      if (!one) {
        if (left && free(c)) task(c, "hand", [go(post.x, post.y), wait(12, "Getting the next plates ready", "galley", post.rot)]);
        continue;
      }
      // two at a time, beside each other if they can be
      const n = F.had[one.id] || 0,
        i = ready.findIndex((p) => (F.had[p.id] || 0) == n && Math.abs(p.x - one.x) < 260),
        both = i < 0 ? [one] : [one, ...ready.splice(i, 1)],
        what = COURSES[courses[n]][0];
      for (const p of both) F.coming[p.id] = S.t;
      task(c, "hand", [
        go(post.x, post.y),
        wait(
          between(S, 7, 15),
          courses[n] == "clear"
            ? "Stacking the plates"
            : courses[n] == "lay"
              ? "Getting out the tablecloths and cutlery"
              : courses[n] == "towel"
                ? "Rolling up the hot towels"
                : `Plating up ${what}`,
          "galley",
          post.rot,
        ),
        ...both.flatMap((p) => {
          const s = seatOf(S, p);
          return [
            {
              ...go(legs(s), L.ay(s.a, legs(s))),
              act:
                courses[n] == "clear"
                  ? `Clearing away at ${both.map((q) => q.seat).join(" and ")}`
                  : `Bringing ${what} to ${both.map((q) => q.seat).join(" and ")}`,
              item: "serve",
            },
            ...(courses[n] == "clear"
              ? [wait(between(S, 8, 14), `Clearing away for ${p.seat}`, "serve", face(s))]
              : courses[n] == "lay"
                ? [wait(between(S, 14, 24), `Laying the table for ${p.seat}`, "serve", face(s))]
                : [
                    ...(p.have
                      ? [wait(between(S, 6, 9), `Taking the finished plate from ${p.seat}`, "serve", face(s)), { done: "cleared", id: p.id }]
                      : []),
                    wait(
                      courses[n] == "towel" ? between(S, 3, 6) : between(S, 7, 12),
                      courses[n] == "towel" ? `Offering ${p.seat} a hot towel` : `Serving ${p.seat}`,
                      "serve",
                      face(s),
                    ),
                  ]),
            { done: "dish", id: p.id },
          ];
        }),
      ]);
    }
  }
  // (somebody on the way who never got there, for a call bell or rough air)
  for (const id in F.coming) if (S.t - F.coming[id] > 240) delete F.coming[id];
  if (!left) {
    say(S, `${ROUNDS[F.k][0].replace(/ in$/, "")} finished in ${where(S)}`, "mark");
    for (const p of S.people)
      if (p.laid) {
        p.laid = false;
        if (!p.have) p.tray = false;
      }
    F.done.push(F.k);
    F.k = null;
    F.at = S.t + (F.done.at(-1) == "dinner" ? 240 : 420);
    for (const id of handCrew(S)) {
      const c = S.crew.find((c) => c.id == id);
      if (c.job == "hand") task(c, "", []);
    }
  }
}
const course3 = (S, F, k, green) => {
  const list = (F.card || fineMenu(S.cfg.dep))[k];
  return k == "starter" && green ? list[0] : pick(S, list);
};
// one of them put down in front of somebody
export function dish(S, id, course) {
  const F = S.fine,
    p = S.people[+id.slice(1)],
    k = course || (F?.k && coursesOf(F)[F.had[id] || 0]);
  if (F?.coming) delete F.coming[id];
  let what = "";
  if (!k || p.st != "seat" || p.k == "sleep" || (p.have && !p.have.trash)) return;
  if (!course) F.had[id] = (F.had[id] || 0) + 1;
  if (k == "towel") {
    if (p.child && p.age < 3) return;
    p.have = null;
    p.k = "rest";
    p.act = pick(S, ["Wiping their hands with a hot towel", "Holding a hot towel to their face", "Unrolling a hot towel, a little too hot"]);
    p.left = between(S, 40, 110);
    cheer(p, 1, "Started with a hot towel");
    return;
  }
  if (k == "clear") {
    p.have = null;
    p.tray = false;
    return;
  }
  if (k == "lay") {
    Object.assign(p, { have: null, tray: true, laid: true, rec: false });
    (F.laid ||= {})[id] = S.t;
    if (!["film", "laptop", "talk"].includes(p.k)) {
      p.k = "rest";
      p.act =
        p.child && p.age < 9
          ? "Playing with the spoon"
          : pick(S, ["Unfolding a napkin", "Reading the menu", "Waiting for dinner", "Moving the glass out of the way"]);
      p.left = between(S, 2, 5) * MIN;
    }
    return;
  }
  // (not everybody has everything)
  if ((k == "after" && rnd(S) < 0.4) || (k == "pudding" && rnd(S) < 0.15)) {
    p.have = null;
    if (k == "after" || k == "pudding") p.tray = false;
    return;
  }
  // (a baby has what was brought along for them, at the main course)
  if (p.child && p.age < 2) {
    if (["main", "tray", "brunch"].includes(k)) {
      const milk = rnd(S) < 0.5;
      what = milk ? "a bottle of milk" : "a pouch of fruit";
      Object.assign(p, {
        have: { k: "drinks", what, left: 8 * MIN, trash: false },
        k: milk ? "drink" : "eat",
        act: milk ? `Drinking ${what}` : `Being fed ${what}`,
        left: 8 * MIN,
      });
      p.had.push(what);
    }
    return;
  }
  let poor = "";
  const green = (+id.slice(1) * 37 + 5) % 100 < 8;
  if (["main", "tray", "brunch"].includes(k) && p.child && p.age < 9) what = plateOf(S, p);
  else if (["main", "tray", "brunch"].includes(k)) {
    const list = F.menu || [],
      mine = green ? list.filter((x) => x.green) : list,
      r = rnd(S),
      want = green ? mine[0] || list[0] : list[r < 0.44 ? 0 : r < 0.8 ? 1 : 2] || list[0],
      got = want?.left > 0 ? want : list.find((x) => x.left > 0);
    if (!got) return;
    got.left--;
    what = got.what;
    if (!got.left) ranOut(S, what);
    if (got != want) poor = want.what;
  } else
    what =
      k == "starter" && p.child && p.age < 9
        ? "a cup of melon"
        : k == "starter" || k == "pudding"
          ? course3(S, F, k, green)
          : k == "after"
            ? pick(S, p.child ? ["hot chocolate"] : sober(S, AFTER))
            : k == "welcome"
              ? p.child
                ? "orange juice"
                : pick(S, sober(S, WELCOME))
              : p.child
                ? "apple juice"
                : pick(S, menuOf(S, "drinks"));
  const drink = ["drinks", "after", "welcome"].includes(k),
    left = between(S, ...COURSES[k][1]) * MIN;
  p.have = { k: k == "after" ? "tea" : drink ? "drinks" : "meal", what, left, trash: false };
  p.had.push(what);
  if (k != "starter" && k != "pudding") tally(S, drink ? "drank" : "ate", what);
  p.k = drink ? "drink" : "eat";
  p.act = drink ? `Drinking ${what}${k == "drinks" ? ", with canapés" : ""}` : `Having ${what}`;
  p.left = Math.min(left, (drink ? 6 : 18) * MIN);
  p.tray = true;
  p.rec = false;
  p.need += drink ? 8 : 3;
  poor
    ? cheer(p, -3, `Wanted ${poor}, but it had run out`)
    : cheer(p, k == "main" ? 4 : 1.5, k == "welcome" ? "Started with a welcome drink" : "Looked after well by the crew");
}
// Before the doors close, something to drink for those at the front: what one of the crew can do now, or nothing
export function welcome(S, c) {
  if (!handed(S) || !L_(S).welcome || !["boarding", "ready"].includes(S.stage) || S.demo || S.cfg.quick || c.id == "cc1") return null;
  const r = byHand(S).find((r) => r.crew.includes(c.id));
  if (!r) return null;
  // (the one at the door is busy there, so the other in First has both aisles)
  const L = L_(S),
    mine = byHand(S).filter((q) => q.a == r.a || c.id == "cc2"),
    who = S.people
      .filter((p) => {
        const s = seatOf(S, p);
        return p.st == "seat" && !p.welcomed && p.k != "sleep" && mine.some((q) => q.a == s.a && q.rows.includes(s.row));
      })
      .slice(0, 3);
  if (!who.length) return null;
  for (const p of who) p.welcomed = true;
  const post = L.posts[c.id];
  return [
    go(post.x, post.y),
    wait(8, "Pouring welcome drinks", "galley", post.rot),
    ...who.flatMap((p) => {
      const s = seatOf(S, p);
      return [
        { ...go(legs(s), L.ay(s.a, legs(s))), act: "Coming round with welcome drinks", item: "serve" },
        wait(between(S, 6, 11), `Offering ${p.seat} a welcome drink`, "serve", face(s)),
        { done: "welcome", id: p.id },
      ];
    }),
  ];
}
// ---------- the bed ----------
// In First the crew make it up while its owner is away changing. Asked for when they first settle down for the night
export function askBed(S, p) {
  if (p.bed || p.child || seatOf(S, p).cls != "first" || !seatOf(S, p).suite || !S.hush || S.wake || !handed(S)) return false;
  p.bed = "asked";
  p.on = null;
  p.k = "rest";
  p.act = "Asking for the bed to be made up";
  p.left = 420;
  p.have = null;
  p.tray = false;
  p.rush = S.t + 15;
  p.pj ||= "to";
  return true;
}
export function makeBed(S, c) {
  if (!handCrew(S).includes(c.id)) return false;
  const p = S.people.find((p) => p.bed == "asked");
  if (!p) return false;
  const s = seatOf(S, p),
    L = L_(S);
  p.bed = "making";
  task(c, "call", [
    { ...go(legs(s), L.ay(s.a, legs(s))), act: `Bringing the bedding for ${p.seat}` },
    wait(between(S, 70, 110), `Making up the bed in ${p.seat}`, "galley", face(s)),
    { done: "bed", id: p.id },
  ]);
  return true;
}
export function bedDone(S, id) {
  const p = S.people[+id.slice(1)];
  p.bed = "made";
  p.bedded = true;
  cheer(p, 4, "The bed was made up for them");
  p.on = { k: "sleep", act: "Asleep in a freshly made bed", left: between(S, 110, 260) * MIN };
  if (p.st == "seat") p.left = Math.min(p.left, 30);
}
// ---------- the night ----------
const wakeAt = (env) => (env.total > 420 ? 172 : 126);
const HALF = 14 * MIN;
export const DIMMED =
  "Ladies and gentlemen, we are dimming the cabin lights so that you can rest. Please close your window blinds. Drinks and snacks are in the galley if you would like anything.";
export function nightStep(S, dt, env) {
  reelStep(S, dt, env, busy(S));
  const long = env.total > 300,
    up = S.stage == "cruise";
  // (by day only when it is long enough for people to want to sleep all the same)
  if (
    long &&
    (env.total > 420 || (S.body ?? S.hour) >= 18 || (S.body ?? S.hour) < 9) &&
    up &&
    !S.hush &&
    !showing(S) &&
    !S.told[40] &&
    !S.rough &&
    !S.svc &&
    S.done.includes("meal") &&
    S.done.at(-1) != "meal" &&
    !busy(S) &&
    env.toGo > wakeAt(env) + 40 &&
    !nextService(S, env)
  ) {
    S.hush = S.t;
    S.rest = { from: env.toGo - 8, to: wakeAt(env) + 8, shift: -1 };
    pa(S, "The lights are dimmed for everyone to rest", DIMMED);
  }
  if (S.hush && !S.wake && (env.toGo < wakeAt(env) || !up || S.told[40])) {
    S.wake = S.t;
    say(S, "The lights come up slowly", "mark");
    // they wake in their own time over the next twenty minutes, some of them not until the meal
    for (const p of S.people)
      if (p.k == "sleep" && rnd(S) < (soundly(seatOf(S, p)) > 0.9 ? 0.35 : 0.7)) {
        p.on = null;
        p.left = Math.min(p.left, between(S, 1, 20) * MIN);
      }
    backToWork(S);
  }
  if (asleepNow(S)) rest(S, env);
  // (after the night it stays light enough to eat and pack up by)
  if (S.wake && up && S.lights == "Low") S.lights = "Soft";
  // how dark it is: quickly at takeoff and landing, and over minutes for the night and the morning
  const slow = S.wake && S.t - S.wake < HALF,
    to = asleepNow(S) ? 0.54 : showing(S) ? 0.46 : slow ? 0.54 * (1 - (S.t - S.wake) / HALF) : { Low: 0.52, Dimmed: 0.42, Soft: 0.2 }[S.lights] || 0;
  S.dim = S.dim == null ? to : S.dim + (to - S.dim) * (1 - Math.exp(-dt / (asleepNow(S) ? 90 : 6)));
  if (asleepNow(S)) S.lights = "Night";
  else if (showing(S)) S.lights = "Low, for the film";
  else if (slow && up) S.lights = "Coming up";
}
// how many of the blinds are down, from 0 to 1
export const blinds = (S) => Math.max(shade(S), blinds_(S));
const blinds_ = (S) => (!S.hush ? 0 : S.secure ? 0 : S.wake ? Math.max(0, 1 - (S.t - S.wake) / (20 * MIN)) : Math.min(1, (S.t - S.hush) / (6 * MIN)));
// half of the crew at a time: up to the bunks, or to the seats kept for them, and back
function rest(S, env) {
  const L = L_(S),
    R = S.rest;
  if (!R || !(L.bunk || L.restSeats) || R.from - R.to < 70) return;
  const at = env.toGo > R.from ? -1 : env.toGo > (R.from + R.to) / 2 ? 0 : env.toGo > R.to ? 1 : 2;
  if (at != R.shift) {
    R.shift = at;
    backToWork(S);
    if (at == 0) say(S, "Half of the crew go for their rest");
    else if (at == 1) say(S, "The crew change over: the other half go to rest");
    else if (at == 2) say(S, "All of the crew are back from their rest");
  }
  if (at != 0 && at != 1) return;
  S.crew.forEach((c, i) => {
    if (i % 2 != at || c.job == "bunk" || c.deck || !(free(c) || c.job == "idle")) return;
    const seat = L.restSeats?.[(i >> 1) % L.restSeats.length];
    task(
      c,
      "bunk",
      seat
        ? [{ ...go(...seat), act: "Going for a rest" }, wait(1e9, "Resting in the seats kept for the crew", "sit", 180)]
        : [{ ...go(...L.bunk), act: "Going up to the crew bunks" }, wait(1e9, "Asleep in the crew bunks above the cabin", "bunk")],
    );
  });
}
export function backToWork(S) {
  for (const c of S.crew) if (c.job == "bunk") task(c, "", []);
}
