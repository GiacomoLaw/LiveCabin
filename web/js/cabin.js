// What happens in the cabin. S is the whole of it (plain data, so it can be kept and carried on), and step(S, dt, env)
// moves it on by dt seconds. env is what the aircraft is doing, from X-Plane or the demo flight:
//   { phase, alt, agl, gs, vs, belts, bump, dark, hour, toGo (minutes to landing), total (minutes), now (ms) }
// Each part of it is in a file of its own, and this is where they come together. None of those takes anything from here
import { aboardStep, briefing, endBriefing } from "./aboard.js";
import { GOODBYE, pa, PLAIN, SAFETY, WELCOME } from "./announcements.js";
import { aboard, crew, free, go, L_, say, seated, sweepOps, task, teamOf, unsecure, UP, wait } from "./basis.js";
import { boarding, leaving } from "./boarding.js";
import { cotStep } from "./cots.js";
import { bells, calling, idling, ops, sitCrew } from "./crew.js";
import { armed, disarm, eventStep } from "./events.js";
import { shut, startLoading, stepHold } from "./hold.js";
import { CALL, due, landingCall, prepare, release, securing } from "./landing.js";
import { above } from "./layout.js";
import { fineStep, nightStep, welcome } from "./longhaul.js";
import { membersStep } from "./members.js";
import { between, pick, rnd } from "./people.js";
import { diaries, moments } from "./personality.js";
import { pilotStep } from "./pilots.js";
import { watch } from "./review.js";
import { sitting } from "./seat.js";
import { services } from "./service.js";
import { sleepStep } from "./sleep.js";
import { smokeStep } from "./smoking.js";
import { babies, pushBack, stageFrom, weather } from "./stages.js";
import { stir } from "./toilets.js";
import { beginTurn, turnStep } from "./turnaround.js";
import { police, upsets } from "./upsets.js";
import { walkers } from "./walkers.js";

export function press(S, what) {
  if (what == "board" && S.stage == "waiting") {
    S.stage = "boarding";
    endBriefing(S);
    S.door[L_(S).board[0]] = true;
    if (S.cfg.both) S.door[L_(S).board[1]] = true;
    say(S, `Boarding has started, ${S.people.length} passengers${S.cfg.both ? ", by both doors" : ""}`, "you");
    if (startLoading(S)) say(S, "The bags are being loaded");
  } else if (what == "load") {
    if (startLoading(S)) say(S, "Loading of the hold has started", "you");
  } else if (what == "seats" && !S.called) {
    S.called = S.t;
    pa(S, "Cabin crew, seats for takeoff", PLAIN.takeoff);
  } else if (what == "turn" && S.stage == "empty") beginTurn(S);
  else if (what == "release") release(S);
  else if (/^m\d+$/.test(what)) landingCall(S, +what.slice(1));
  else if (what == "clear" && S.stage == "parked" && !S.belts) {
    S.stage = "leaving";
    S.door[L_(S).board[0]] = true;
    if (S.cfg.both) S.door[L_(S).board[1]] = true;
    say(S, "Cleared to disembark", "you");
  }
}
export const switchBelts = (S, on) => {
  S.hand = on;
  S.byCall = false;
};
const DEMO = 210;
// Opened again, or without X-Plane for a while, with the aircraft further on than the cabin is: what would have happened on board meanwhile
// happens now, all at once, from where it was to where it is. Gives how many minutes that was
export function overtake(S, env) {
  const air = UP.includes(env.phase),
    before = ["boarding", "ready", "taxi", "takeoff"].includes(S.stage);
  if (!(UP.includes(S.stage) || (before && air)) || !(S.toGo > 0)) return 0;
  const from = before ? env.total : S.toGo,
    to = air ? env.toGo : 0.5,
    gone = Math.min(from - to, 300),
    start = to + gone,
    T = env.total;
  if (!(gone > 1.5)) return 0;
  S.hand = null;
  S.byCall = false;
  // (it was loaded in the meantime)
  shut(S, () => {}, true);
  for (let s = 0, n = Math.round(gone * 60); s < n; s++) {
    const left = start - s / 60,
      up = Math.max(0, T - left),
      top = Math.max(env.alt || 0, 34000),
      alt = Math.max(1500, Math.min(top, (up / 19) * top, (left / 26) * top)),
      now = env.now - (n - s) * 1000;
    step(S, 1, {
      phase: left < 26 ? (alt < 3500 ? "approach" : "descent") : up < 19 ? "climb" : "cruise",
      alt,
      agl: alt,
      gs: 420,
      vs: 0,
      engines: true,
      belts: alt < 10000 || left < 18,
      bump: 0.01,
      touch: 0,
      dark: env.dark,
      toGo: left,
      total: T,
      now,
      hour: (env.hour - (n - s) / 3600 + 24) % 24,
    });
  }
  // (nothing of it is read out afterwards)
  S.events.length = 0;
  return gone;
}
// What is not a number never gets in: the last that was is used instead, or what it is on the ground
const GROUND = { alt: 0, agl: 0, gs: 0, toGo: 95, total: 95 };
const heard_ = new WeakMap();
function sound(S, env) {
  const last = heard_.get(S) || {};
  let out = env;
  for (const k in env)
    if (typeof env[k] == "number" && !Number.isFinite(env[k])) {
      if (out == env) out = { ...env };
      out[k] = last[k] ?? GROUND[k] ?? null;
    }
  for (const k in GROUND)
    if (out[k] == null) {
      if (out == env) out = { ...env };
      out[k] = last[k] ?? GROUND[k];
    }
  heard_.set(S, out);
  return out;
}
// Something that the flight can do without: should it go wrong in the app it is left alone for two minutes and written down, and all the rest goes on.
// (Anywhere else, as in the tests, it is an error like any other)
function aside(S, what, f) {
  if (S.faults?.[what] > S.t) return;
  try {
    f();
  } catch (e) {
    if (!globalThis.native) throw e;
    (S.faults ||= {})[what] = S.t + 120;
    globalThis.fault?.(what, e);
  }
}
export function step(S, dt, env) {
  if (!(dt >= 0)) dt = 0;
  env = sound(S, env);
  watch(S, dt);
  if (S.greet && S.t >= S.greet) {
    const lead = S.crew[0]?.name.split(" ")[0];
    S.greet = 0;
    if (S.stage == "ready") pa(S, `${lead} welcomes everyone on board`, WELCOME(S));
    else if (["taxiin", "parked"].includes(S.stage)) pa(S, `${lead} says goodbye`, GOODBYE(S));
  }
  // long gaps go by in short steps
  while (dt > 1) {
    tick(S, 1, env);
    dt -= 1;
  }
  if (dt > 0) tick(S, dt, env);
}
function tick(S, dt, env) {
  S.t += dt;
  // (what those in their seats do need not be gone into at every frame)
  S.slow = (S.slow || 0) + dt;
  const slow = S.slow >= 0.2 ? S.slow : 0;
  if (slow) S.slow = 0;
  S.now = env.now;
  // (night and day do not come and go: it has to have been so for a while)
  if (S.dark == null || Boolean(env.dark) == S.dark) {
    S.dark = Boolean(env.dark);
    S.turning = 0;
  } else if ((S.turning = (S.turning || 0) + dt) > 12 || S.stage == "waiting") {
    S.dark = Boolean(env.dark);
    S.turning = 0;
  }
  S.hour = env.hour ?? 12;
  if (env.now != null) {
    if (S.home == null || (!S.flown && S.stage == "waiting")) S.home = [S.hour, env.now];
    S.body = (((S.home[0] + (env.now - S.home[1]) / 36e5) % 24) + 24) % 24;
  } else S.body = S.hour;
  S.low = UP.includes(S.stage) && env.agl < 10000;
  const auto =
    env.belts ??
    !(S.stage == "cruise" || (["climb", "descent"].includes(S.stage) && env.agl > 10000) || ["leaving", "empty", "turn"].includes(S.stage));
  S.toGo = env.toGo;
  S.total = env.total;
  // (the sign put on by the 20 minute call follows X-Plane again once that has it on too)
  if (S.byCall && ((auto && (S.low || !UP.includes(S.stage))) || S.stage == "parked")) {
    S.hand = null;
    S.byCall = false;
  }
  const belts = S.hand ?? auto;
  if (belts != S.belts) {
    S.belts = belts;
    if (S.t > dt * 2 && S.stage != "waiting") say(S, `Seatbelt sign ${belts ? "on" : "off"}`, "sign");
    S.beltsAt = S.t;
    if (!belts && ["climb", "cruise"].includes(S.stage) && !S.told[40]) {
      if (S.stirred) stir(S, 5, 2, 200);
      else stir(S, 18, 9, 300);
      S.stirred = true;
    }
  }
  if (!S.flown) pushBack(S, env, dt);
  stageFrom(S, env);
  if (slow) {
    aside(S, "weather", () => weather(S, slow, env));
    aside(S, "upsets", () => upsets(S, slow));
  }

  if (S.stage == "boarding") boarding(S, dt);
  stepHold(S, dt, (text, k) => say(S, text, k), {
    moving: !["waiting", "boarding", "ready", "parked", "leaving", "empty", "turn"].includes(S.stage),
    parked: (["parked", "leaving", "empty"].includes(S.stage) || (S.stage == "turn" && !(S.turn.next && !S.turn.hold))) && !env.engines,
  });
  if (S.manual && (S.t > S.manual || S.stage == "leaving")) {
    S.manual = null;
    say(S, "Doors disarmed and cross-checked");
  }
  aside(S, "events", () => eventStep(S, dt, env));
  // the safety demonstration, then the check, once they are on their way
  if (
    S.stage == "taxi" ||
    (S.stage == "ready" && S.pushed && S.t > S.pushed + 20) ||
    (S.stage == "ready" && env.engines && !S.door[L_(S).board[0]] && armed(S))
  ) {
    const L = L_(S);
    if (!S.demo) {
      S.demo = { until: S.t + DEMO };
      // about half look up for it, and those who fly every week do not
      for (const p of S.people)
        if (seated(p) && p.k != "sleep" && !p.child && rnd(S) < ({ frequent: 0.1, first: 1, nervous: 0.9 }[p.trait] ?? 0.5)) {
          p.k = "rest";
          p.act = p.trait == "nervous" ? "Finding the nearest exit, as the demonstration says" : "Watching the safety demonstration";
          p.left = between(S, 60, DEMO);
        }
      pa(S, "The safety demonstration", SAFETY);
      for (const T of L.team)
        task(
          crew(S, T.id),
          "demo",
          T.demo
            ? [go(...T.demo), wait(1e9, "Showing the safety demonstration", "demo", 0)]
            : [go(...T.announce), wait(1e9, "Giving the safety announcement", "", 180)],
        );
    } else if (!S.demo.over && S.t > S.demo.until) {
      S.demo.over = true;
      for (const c of S.crew) task(c, "", []);
    }
    if (S.demo.over) securing(S, dt);
  }
  if (["climb", "cruise", "descent"].includes(S.stage)) {
    if (!S.free && (env.agl > 10000 || (S.called == null && S.belts == false && S.t - S.airAt > 60))) {
      release(S);
    }
    if (S.free && S.sat && !S.landing) {
      unsecure(S);
      S.landing = true;
    }
    if (S.stage != "climb" && S.free && !S.told[40] && env.toGo < 28 && env.total > 45) landingCall(S, 40, true);
    if (S.stage == "descent" && S.free && !S.secure && (env.alt < 17000 || env.toGo < 17)) prepare(S);
  }
  if (S.stage == "approach" && S.free && !S.secure) prepare(S);
  if (S.secure) {
    securing(S, dt);
    if (S.stage == "approach" && env.agl < 2200 && !S.sat) {
      S.carts = [];
      S.svc = null;
      S.secured ||= S.t;
      sitCrew(S);
    }
  } else {
    bells(S);
    services(S, dt, env);
    if (slow) fineStep(S, env);
    idling(S, env);
  }
  if (slow) {
    aside(S, "calls", () => calling(S, slow));
    aside(S, "smoking", () => smokeStep(S, slow));
    aside(S, "babies", () => babies(S, slow));
  }
  if (slow) aside(S, "moments", () => moments(S, slow, (text) => say(S, text, "life")));
  if (S.stage == "waiting" || S.stage == "boarding") {
    const L = L_(S);
    if (S.stage == "waiting" && S.cfg.real) briefing(S);
    for (const c of S.crew)
      if (free(c)) {
        const pour = welcome(S, c);
        if (pour) {
          task(c, "board", pour);
          continue;
        }
        const [spot, act, rot] = teamOf(S, c).board(S.cfg.both);
        task(
          c,
          "board",
          S.stage == "waiting"
            ? [
                ...sweepOps(S, c, pick(S, ["Checking the emergency equipment", "Laying out the safety cards", "Checking the seats"]), 40),
                wait(20, "Getting the cabin ready"),
              ]
            : [go(...spot), wait(60, act, "", rot)],
        );
      }
  }
  if (["parked", "leaving"].includes(S.stage)) {
    if ((!S.belts || S.stage == "leaving") && !police(S, dt)) {
      if (!S.bye) {
        S.bye = true;
        for (const T of L_(S).team) {
          const [at, act, item, rot] = T.bye(S.cfg.both);
          task(crew(S, T.id), "bye", [...(S.stage == "parked" ? disarm(S, crew(S, T.id)) : []), go(...at), wait(1e9, act, item, rot)]);
        }
      }
      leaving(S, dt);
    }
  }
  if (S.stage == "turn") {
    turnStep(S, dt);
    for (const c of [...(S.turn?.staff || [])]) ops(S, c, dt);
  }
  if (S.stage == "empty")
    for (const c of S.crew)
      if (free(c) && c.job == "tidy")
        task(c, "rest", [go(L_(S).jumps[c.id].x, L_(S).jumps[c.id].y), wait(1e9, "Finished, and having a sit down", "sit", L_(S).jumps[c.id].rot)]);
  if (slow && !["parked", "leaving", "empty", "turn"].includes(S.stage)) for (const p of S.people) if (seated(p)) sitting(S, p, slow, env);
  walkers(S, dt);
  for (const c of S.crew) ops(S, c, dt);
  aside(S, "pilots", () => pilotStep(S, dt));
  if (slow) for (const [what, f] of SIDES) aside(S, what, () => f(S, slow));
  // the cabin lights: down for takeoff and landing in the dark, and low through the night
  // (looked at with the night, which has the last word)
  if (slow || !S.lights)
    S.lights = !S.dark
      ? "Bright"
      : ["taxi", "takeoff", "approach", "taxiin"].includes(S.stage) || S.low
        ? "Dimmed"
        : S.stage == "ready" && S.close?.st == "done"
          ? "Soft"
          : S.stage == "cruise" && !S.svc
            ? "Low"
            : S.stage == "climb" || S.stage == "descent"
              ? "Soft"
              : "Bright";
  if (slow) aside(S, "night", () => nightStep(S, slow, env));
}
const SIDES = [
  ["sleep", (S, dt) => sleepStep(S, dt)],
  ["cots", (S, dt) => cotStep(S, dt)],
  ["aboard", (S, dt) => aboardStep(S, dt)],
  ["members", (S, dt) => membersStep(S, dt)],
  ["diaries", (S) => diaries(S)],
];
export function summary(S) {
  const on = aboard(S),
    n = on.length,
    all = S.people.length;
  const count = (f) => on.filter(f).length;
  return {
    on: n,
    all,
    asleep: count((p) => p.k == "sleep" && seated(p)),
    eating: count((p) => ["eat", "drink"].includes(p.k) && seated(p)),
    up: count((p) => ["up", "back", "lav", "roam", "led"].includes(p.st)),
    smoking: count((p) => p.k == "smoke"),
    lounge: count((p) => p.deck || above(p.x)),
    resting: S.crew.filter((c) => c.job == "bunk").length,
    queue: Object.values(S.q).reduce((a, q) => a + q.length, 0),
    calls: S.people.filter((p) => p.call).length,
    mood: all ? Math.round(S.people.reduce((a, p) => a + p.mood, 0) / all) : 0,
  };
}
// what the pilot can press now: [what, words, note]
export function action(S) {
  if (S.stage == "waiting") return ["board", "Start boarding", `${S.people.length} passengers at the gate`];
  if (S.stage == "taxi" || (S.stage == "ready" && S.demo))
    return S.called || S.sat
      ? null
      : ["seats", "Cabin crew, seats for takeoff", S.secured ? "Cabin secure" : S.demo?.over ? "Checking the cabin" : "Safety demonstration"];
  if (["climb", "cruise"].includes(S.stage) && !S.free) return ["release", "Release the cabin crew", "The crew are belted in"];
  if (due(S) && !(due(S) == 10 && S.sat)) return ["m" + due(S), CALL[due(S)][0], CALL[due(S)][1]];
  if (S.stage == "parked")
    return S.belts
      ? [null, "", "Parked. Switch the seatbelt sign off, then clear everyone to disembark"]
      : ["clear", "Clear to disembark", "Seatbelt sign off"];
  if (S.stage == "empty") return ["turn", "Start a turnaround", ""];
  return null;
}
