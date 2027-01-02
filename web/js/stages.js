// How the flight goes from one stage to the next, by what X-Plane says: pushed back, in the air, rough air, down again
import { captain, pa, ROUGH } from "./announcements.js";
import { cheer, MIN, period, say, seated, seatOf, UP } from "./basis.js";
import { settle } from "./boarding.js";
import { sitCrew } from "./crew.js";
import { armed, closeNow, DOORS, goneAround } from "./events.js";
import { shut } from "./hold.js";
import { hurryOff } from "./members.js";
import { between, pick, rnd } from "./people.js";
import { relax } from "./seat.js";
import { endTurn } from "./turnaround.js";

export const STAGES = {
  waiting: "Before boarding",
  boarding: "Boarding",
  ready: "Boarding complete",
  taxi: "Taxiing out",
  takeoff: "Taking off",
  climb: "Climbing",
  cruise: "Cruising",
  descent: "Descending",
  approach: "On approach",
  taxiin: "Taxiing in",
  parked: "Parked",
  leaving: "Disembarking",
  empty: "Everyone is off",
  turn: "Turnaround",
};
export const stageName = (S) => (S.stage == "ready" && S.pushed ? (S.pushing ? "Pushing back" : "Pushed back") : STAGES[S.stage]);
export function stageFrom(S, env) {
  const p = env.phase,
    was = S.stage;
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
  if (was == "taxiin" && UP.includes(to)) {
    S.touch = null;
    if (S.flown && env.vs > 300) goneAround(S);
  }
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
    if (!S.sat && !S.free) {
      S.carts = [];
      sitCrew(S);
    }
    if (was == "takeoff" || was == "taxi") say(S, "Airborne", "mark");
  }
  if (to == "taxi") {
    const hurried = !armed(S);
    if (hurried) closeNow(S);
    say(S, hurried || was != "ready" ? "Doors closed, taxiing out" : "Taxiing out", "mark");
  }
  if (to == "takeoff") {
    if (!S.sat) {
      say(S, S.secured ? "The crew sit down just in time" : "Taking off before the cabin was secure");
      S.demo = { over: true };
      settle(S);
      S.secured ||= S.t;
      sitCrew(S);
    }
    for (const p of S.people)
      if (seated(p) && p.k != "sleep") {
        // (what they did at the gate is over with)
        if (["phone", "window"].includes(p.on?.k)) {
          p.on = null;
          p.left = Math.min(p.left, between(S, 5, 90));
        }
        if (p.nervous) {
          p.k = "rest";
          p.act = "Holding the armrest for the takeoff";
          p.left = between(S, 100, 300);
        } else if (seatOf(S, p).window && rnd(S) < 0.65) {
          p.k = "window";
          p.act = pick(
            S,
            S.dark
              ? ["Watching the runway lights go by", "Looking at the lights of the city"]
              : ["Watching the runway rush past", "Watching the ground fall away"],
          );
          p.left = between(S, 120, 480);
        }
      }
  }
  if (to == "taxiin") {
    settle(S);
    S.carts = [];
    S.svc = null;
    if (!S.sat) sitCrew(S);
    touchdown(S, env);
  }
  if (to == "parked") {
    if (was != "taxiin") {
      settle(S);
      S.carts = [];
      S.svc = null;
      if (!S.sat) sitCrew(S);
      touchdown(S, env);
    }
    say(S, "Parked at the gate", "mark");
    pa(S, "Cabin crew, disarm the doors and cross-check", DOORS.disarm);
    S.manual = S.t + 40;
    hurryOff(S);
  }
  // (once it has slowed down)
  if (to == "taxiin" && !S.diverted) S.greet = S.t + 25;
  if (to == "descent" && was != "approach") say(S, "On the way down", "mark");
  if (to == "cruise" && !S.cruised) {
    S.cruised = true;
    say(S, "In the cruise", "mark");
    if (env.toGo > 20)
      pa(
        S,
        "The captain says hello from the flight deck",
        captain(S, env.hour < 12 ? "morning" : env.hour < 18 ? "afternoon" : "evening", Math.round(env.alt / 1000) * 1000, env.toGo),
      );
  }
}
// Pushed back from the gate: from here on they are on their way, and the crew begin the safety demonstration as it moves
export function pushBack(S, env, dt) {
  if (S.pushed && !["ready", "taxi"].includes(S.stage)) S.pushed = 0;
  S.pushing = Boolean(env.push && env.gs > 0.4);
  S.still = S.pushing ? 0 : (S.still || 0) + dt;
  if (env.push && !S.pushed && ["waiting", "boarding", "ready"].includes(S.stage)) {
    if (S.stage != "ready") {
      if (S.stage == "boarding") say(S, "The aircraft is moving, so everyone is hurried into their seats");
      settle(S);
      S.stage = "ready";
    }
    if (!armed(S)) closeNow(S);
    Object.assign(S, { pushed: S.t, door: {}, delay: null });
    say(S, "Pushing back", "mark");
    shut(S, (text, k) => say(S, text, k));
    for (const p of S.people)
      if (seated(p) && !p.have && p.k != "sleep" && !p.child) {
        if (seatOf(S, p).window && rnd(S) < 0.5) {
          p.on = null;
          p.k = "window";
          p.act = pick(
            S,
            S.dark
              ? ["Watching the lights of the gate slide away", "Watching the wands of the ground crew"]
              : ["Watching the terminal slide away", "Watching the tug push them back", "Waving at the ground crew"],
          );
          p.left = between(S, 30, 110);
        } else if (!period(S) && (p.k == "phone" || rnd(S) < 0.12)) {
          p.on = null;
          p.k = "phone";
          p.act = pick(S, ["Putting the phone in flight mode", "Sending one last message"]);
          p.left = between(S, 15, 60);
        }
      }
  }
  if (S.pushed && env.engines && !S.lit) {
    S.lit = S.t;
    if (S.t - S.pushed < 600) say(S, "The engines are started");
    for (const p of S.people)
      if (seated(p) && p.nervous && p.k != "sleep") {
        p.k = "rest";
        p.act = "Listening to the engines start";
        p.left = between(S, 30, 90);
      }
  }
}
function touchdown(S, env) {
  if (S.touch) return;
  const fpm = Math.abs(env.touch || 0);
  S.touch = fpm || 1;
  if (!fpm) return say(S, "Landed", "mark");
  const [word, by, why] =
    fpm < 150
      ? ["A very smooth landing", 6, "Impressed by the landing"]
      : fpm < 320
        ? ["A good landing", 2, "A good landing"]
        : fpm < 550
          ? ["A firm landing", -3, "The landing was firm"]
          : ["A hard landing", -14, "Shaken by the hard landing"];
  for (const p of S.people) if (p.st != "gone") cheer(p, by * between(S, 0.6, 1.3), why);
  say(S, `${word}, ${Math.round(fpm)} ft a minute`, "mark");
  // and out come the phones
  for (const p of S.people)
    if (seated(p) && !p.cry) {
      if (p.k == "sleep") {
        p.on = null;
        p.left = between(S, 1, 20);
      } else if (!period(S) && !p.child && p.age < 80 && rnd(S) < 0.7) {
        p.on = {
          k: "phone",
          act: pick(S, [
            "Turning the phone back on",
            "Telling someone they have landed",
            "Reading everything that came in on the way",
            "Working out how to get into town",
          ]),
          left: between(S, 3, 12) * MIN,
        };
        p.k = "rest";
        p.short = true;
        p.left = between(S, 4, 80);
      }
    }
  if (fpm < 150 && S.people.filter((p) => p.kind != "work").length > S.people.length * 0.6)
    say(S, "Somebody starts clapping, and a few rows join in");
}
// how much the air is throwing them about: bump is how far the g-force strays, from X-Plane
export function weather(S, dt, env) {
  const b = UP.includes(S.stage) ? env.bump || 0 : 0;
  S.shake = b;
  if (b > 0.09) {
    for (const p of S.people)
      if (seated(p) && !p.ill && !(p.scared > 0) && rnd(S) < dt * (p.nervous ? 0.2 : b * 0.03)) {
        p.scared = between(S, 20, 70);
        p.k = "scared";
        p.act = p.nervous
          ? "Holding on tight, eyes shut"
          : p.child && p.age < 2
            ? "Wide awake, all of a sudden"
            : p.child && p.age < 9
              ? "Holding a grown-up's hand"
              : "Holding the armrests";
        cheer(p, p.nervous ? -5 : -2, "The turbulence was unsettling");
      }
  }
  // (they wait until it has been smooth for a minute and a half; or for the seatbelt sign to go off, which is the flight deck saying that it is over: after
  // that it takes more than a few light bumps to have them sit down again)
  if (S.rough && !S.belts && S.beltsAt > S.rough && !(S.cleared > S.rough) && b < 0.34) {
    S.cleared = S.t;
    S.calm = S.t + 8;
  }
  if (b > (S.t - (S.cleared ?? -1e9) < 5 * MIN ? 0.34 : 0.2)) S.calm = S.t + 90;
  const rough = S.t < (S.calm || 0);
  if (rough && !S.rough) {
    S.rough = S.t;
    if (S.free) pa(S, "Rough air: the crew stop and sit down", ROUGH);
  }
  if (!rough && S.rough) {
    const word = S.cleared > S.rough ? "The seatbelt sign is off: the crew get up and carry on" : "Smoother again, the crew carry on";
    S.rough = null;
    say(S, word);
  }
}
export function babies(S, dt) {
  if (!["climb", "descent", "approach", "cruise"].includes(S.stage)) return;
  const k = S.stage == "cruise" ? 0.13 : 1.6;
  for (const p of S.people)
    if (p.child && p.age < 4 && seated(p) && !(p.cry > 0) && rnd(S) < (dt / 3600) * k) {
      p.cry = between(S, 2, 8) * MIN;
      p.k = "cry";
      p.act = S.stage == "cruise" ? "Crying" : "Crying, with sore ears";
      // (told of only when it goes on for a while, and not again soon)
      if (p.cry > 5 * MIN && S.t > (S.cried || 0)) {
        S.cried = S.t + 40 * MIN;
        say(S, `A little one in ${p.seat} is crying, and will not settle`);
      }
      const s = seatOf(S, p);
      for (const q of S.people)
        if (q != p && seated(q) && Math.abs(q.x - s.x) < 190 && q.group != p.group) {
          cheer(q, -1.5, "A child was crying close by");
          q.noise = S.t + p.cry;
          if (q.k == "sleep") {
            q.on = null;
            relax(S, q);
          }
        }
    }
}
