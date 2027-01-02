// What makes one flight different from the next: who turns up and who does not, the doors and the headcount, a long wait, the weather and the
// warmth of the cabin, a go-around, and landing somewhere else. All of it plain data in S, moved on by eventStep (cabin.js).
import { pa, READY } from "./announcements.js";
import { aboard, cheer, firstName, free, go, L_, MIN, say, sweepOps, task, unsecure, UP, wait, byThen } from "./basis.js";
import { nudge } from "./crew.js";
import { offload } from "./hold.js";
import { between, pick, rnd } from "./people.js";
import { tripOf } from "./trips.js";

const GROUND = ["boarding", "ready", "taxi", "taxiin", "parked"];
const awake = (p) => p.st == "seat" && p.k != "sleep" && !(p.scared > 0) && !(p.cry > 0);
const doing = (p, act, secs, k = "rest") => {
  p.k = k;
  p.act = act;
  p.left = secs;
};
const some = (S, share, f = awake) => S.people.filter((p) => f(p) && rnd(S) < share);
const plural = (n, one, many = one + "s") => `${n} ${n == 1 ? one : many}`;
// ---------- who is on board ----------
const TIES = [
  {
    what: "a rugby team",
    with_: "with the rugby team",
    n: [15, 24],
    ages: [19, 33],
    tops: ["#7b2f39"],
    acts: ["Going over the last match, tackle by tackle", "Icing a knee", "Teaching the row a team song, quietly"],
  },
  {
    what: "a netball team",
    with_: "with the netball team",
    n: [9, 14],
    ages: [18, 31],
    tops: ["#2f6f78"],
    acts: ["Watching last week's match back", "Working out who has the bibs", "Talking tactics across the aisle"],
  },
  {
    what: "a tour group",
    with_: "with a tour group",
    n: [12, 26],
    ages: [58, 79],
    tops: null,
    acts: ["Checking the tour leader's list again", "Comparing photos with the row behind", "Wondering what time the coach leaves"],
  },
  {
    what: "a school trip",
    with_: "on a school trip",
    n: [14, 26],
    ages: [14, 17],
    tops: ["#40566f", "#5b7db1"],
    acts: ["Swapping seats in their heads", "Whispering, then giggling", "Showing the whole row a video"],
  },
  {
    what: "a choir",
    with_: "with the choir",
    n: [12, 20],
    ages: [24, 70],
    tops: null,
    acts: ["Humming the alto part", "Marking up the music", "Going over the words, lips moving"],
  },
];
export const tieOf = (p) => TIES[p.tie];
// (what is drawn by chance for this comes from a line of its own, so that the rest of the flight is as it would have been)
export function whoElse(S) {
  const L = L_(S),
    R = { seed: S.seed ^ 0x2f6e2b1 },
    few = S.people.length,
    chance = (k) => rnd(R) < k,
    mates = (p) => S.people.filter((q) => q.group == p.group);
  const plain = (p) => !p.child && !p.wheel && !p.lap && p.tie == null;
  // about one in 130 needs a wheelchair, most of them older
  for (const p of S.people)
    if (plain(p) && chance(p.age > 74 ? 0.07 : p.age > 62 ? 0.022 : 0.0018) && !L.byId[p.seat].exit) {
      p.wheel = true;
      p.nervous = false;
    }
  // babies who have no seat of their own
  for (const p of S.people)
    if (
      plain(p) &&
      p.age > 22 &&
      p.age < 45 &&
      ["family", "couple"].includes(p.kind) &&
      !L.byId[p.seat].exit &&
      !mates(p).some((q) => q.lap || q.wheel) &&
      chance(0.03 * (tripOf(S).babies ?? 1))
    )
      p.lap = { name: pick(R, ["Ivy", "Otis", "Maya", "Rory", "Elsie", "Kit", "Nia", "Max"]), months: Math.floor(between(R, 3, 22)) };
  // now and then a crowd of people who are travelling together
  if (few >= 70 && chance(0.4)) {
    const k = Math.floor(rnd(R) * TIES.length),
      T = TIES[k],
      n = Math.round(between(R, ...T.n)),
      list = S.people
        .filter((p) => plain(p) && L.byId[p.seat].cls == "eco" && ["alone", "friends", "work"].includes(p.kind))
        .sort((a, b) => L.byId[a.seat].x - L.byId[b.seat].x),
      from = Math.floor(rnd(R) * Math.max(1, list.length - n));
    const them = list.slice(from, from + n);
    if (them.length >= T.n[0] * 0.6) {
      for (const p of them) {
        Object.assign(p, {
          tie: k,
          kind: "friends",
          age: Math.round(between(R, ...T.ages)),
          trip: T.with_,
          job: T.ages[1] < 18 ? "Student" : p.job,
          nervous: false,
          smoker: p.smoker && T.ages[0] > 18,
        });
        if (T.tops) p.top = pick(R, T.tops);
        if (T.ages[1] < 60 && /8b8782|d8d2c6/.test(p.hair)) p.hair = "#4a3426";
        if (["first", "nervous", "frequent"].includes(p.trait)) p.trait = "joker";
      }
      S.crowd = { k, n: them.length };
    }
  }
  // some have another flight to catch
  for (const p of S.people) if (!p.child && chance(few > 220 ? 0.22 : 0.14)) for (const q of mates(p)) q.tight = true;
  if (few < 40) return;
  // and a few are late, or never come at all
  const alone = S.people.filter((p) => ["alone", "work"].includes(p.kind) && plain(p) && !p.wheel),
    late = chance(0.6) ? Math.ceil(rnd(R) * 3) : 0,
    never = chance(0.3) ? (chance(0.75) ? 1 : 2) : 0;
  for (let i = 0; i < late + never && alone.length; i++) {
    const p = alone.splice(Math.floor(rnd(R) * alone.length), 1)[0];
    if (i < late) p.late = Math.round(between(R, 30, 210));
    else p.never = true;
  }
}
// those the gate is still waiting for are not in the line
export function holdBack(S) {
  S.missing = S.people.filter((p) => p.late || p.never).map((p) => p.id);
  S.order = S.order.filter((id) => !S.missing.includes(id));
}
const GIVE_UP = 270;
export function missingStep(S, dt) {
  if (!S.missing?.length || S.order.length) return;
  const of = (id) => S.people[+id.slice(1)];
  if (S.waited == null) {
    S.waited = 0;
    say(S, `The gate is still waiting for ${plural(S.missing.length, "passenger")}`);
  }
  S.waited += dt;
  for (const id of [...S.missing]) {
    const p = of(id);
    if (p.late && S.waited > p.late) {
      S.missing = S.missing.filter((x) => x != id);
      p.wave = S.wave ?? 0;
      p.why = "Only just made it";
      S.order.push(id);
      say(
        S,
        `${p.name}, ${p.seat}, comes running from ${pick(S, ["a late connection", "the far end of the terminal", "the queue at security"])}`,
        "life",
      );
    }
  }
  if (S.waited > GIVE_UP) giveUp(S);
}
// they are not coming: the gate closes, and what they checked in comes off again
function giveUp(S) {
  const gone = (S.missing || []).map((id) => S.people[+id.slice(1)]).filter((p) => p.never);
  S.missing = [];
  if (!gone.length) return;
  for (const p of gone) Object.assign(p, { st: "gone", act: "Did not turn up", why: "" });
  say(S, `${gone.map((p) => `${p.name}, ${p.seat},`).join(" and ")} did not turn up. The gate is closed`);
  offload(
    S,
    gone.map((p) => p.id),
    (t) => say(S, t),
  );
}
// ---------- the doors ----------
const lead = (S) => S.crew[0];
const atDoor = (S, c, ...more) => {
  const j = L_(S).jumps[c.id];
  return [go(j.x, j.y, 95), ...more];
};
const cross = (word) => [wait(9, `${word} the door`, "galley"), wait(7, "Cross-checking the door opposite")];
// from the last of them in their seat to the doors shut and armed: the heads are counted, the papers go over, then the doors
function closing(S, dt) {
  const C = (S.close ||= S.door[L_(S).board[0]] ? { st: "", t: 0 } : { st: "done" });
  if (C.st == "done") return;
  C.t += dt;
  const n = aboard(S).length,
    counters = S.crew.filter((c, i) => i == 0 || i == S.crew.length - 1 || L_(S).aisles > 1);
  const to = (st) => {
    C.st = st;
    C.t = 0;
  };
  if (C.st == "") {
    for (const c of counters) task(c, "count", sweepOps(S, c, "Counting heads", 95));
    return to("count");
  }
  if (C.st == "count" && (counters.every(free) || C.t > 110)) {
    const babies = S.people.filter((p) => p.lap && p.st == "seat").length;
    say(S, `Headcount: ${n}${babies ? ` and ${plural(babies, "baby", "babies")} on laps` : ""}, as on the list`, "mark");
    task(lead(S), "count", [
      go(L_(S).doors.find((d) => d.id == L_(S).board[0]).x, L_(S).ay(0, 0) + 40),
      wait(22, "Handing the papers to the ground staff at the door"),
    ]);
    return to("papers");
  }
  // (not before a bag that has to come off is off)
  if (C.st == "papers" && (free(lead(S)) || C.t > 60) && (!S.hold.off || C.t > 900)) {
    S.door = {};
    say(S, "Doors closed");
    pa(S, "Cabin crew, arm the doors and cross-check", DOORS.arm);
    for (const c of S.crew) task(c, "doors", atDoor(S, c, ...cross("Arming")));
    return to("arm");
  }
  if (C.st == "arm" && (S.crew.every((c) => c.job != "doors" || free(c)) || C.t > 60)) {
    for (const c of S.crew) if (c.job == "doors") c.job = "";
    to("done");
    say(S, "Doors armed and cross-checked");
    say(S, `${firstName(lead(S))} tells the flight deck: cabin closed, ${n} on board`);
    task(lead(S), "call", [go(...L_(S).cockpit), wait(14, "Telling the flight deck the cabin is closed", "", 180)]);
  }
}
// What is said about all of this (and made ready before the flight: lines.js)
export const DOORS = { arm: "Cabin crew, doors to automatic and cross-check.", disarm: "Cabin crew, doors to manual and cross-check." };
export const HEAT = {
  hot: "Ladies and gentlemen, we are sorry that it is warm in the cabin. It will cool down once the air conditioning is running. Please open the air vents above you, and close your window blinds.",
  cold: "Ladies and gentlemen, we are sorry that it is cold in the cabin. It will warm up shortly.",
};
export const AROUND = {
  why: ["The runway was not clear in time.", "We were not happy with the approach.", "The wind was not on our side."],
  says: (why) =>
    `Ladies and gentlemen, this is the flight deck. As you will have noticed, we did not land just now. ${why} So we have gone around, which is a perfectly normal thing to do. We will be back for another try in a few minutes. Please stay in your seats with your seatbelts fastened.`,
};
// (where they go instead is only named where that has been recorded: S.alts, the likely ones)
const named = (S) => (S.alts?.includes(S.cfg.to) ? S.cfg.to : "");
const meant = (S) => S.cfg.meant || S.cfg.to;
export const AWAY = (S, to = named(S)) =>
  `Ladies and gentlemen, this is the flight deck. I am sorry to say that we are not able to land${meant(S) ? ` in ${meant(S)}` : " where we had planned"} today. We will be landing ${to ? `in ${to}` : "at another airport"} instead. There is nothing to worry about. The crew will tell you more as soon as we know it.`;
export const AFTER_ALL = (S) =>
  `Ladies and gentlemen, good news from the flight deck. We are able to go to ${meant(S) || "where we had planned"} after all.`;
export const ELSEWHERE = (S, to = named(S)) =>
  `Ladies and gentlemen, ${to ? `welcome to ${to}` : "we have arrived"}. We know that this is not where you wanted to be, and we are sorry. Our colleagues on the ground will tell you how you will get ${meant(S) ? `to ${meant(S)}` : "there"}.`;
// everybody and everything on board, and all of it closed: said once
export const waitsFor = (S) => [
  ...(S.missing?.length ? ["passengers"] : []),
  ...(S.hold.off ? ["a bag that has to come off"] : S.hold.st != "stowed" ? ["the hold"] : []),
  ...(S.close?.st == "done" ? [] : ["the doors"]),
];
function goodToGo(S) {
  if (S.go || S.pushed || waitsFor(S).length) return;
  S.go = S.t;
  say(S, "Good to go: everyone and everything is on board, and the doors are closed", "mark");
  S.events.push({ title: "Good to go", text: READY, deck: false, ready: true });
}
export const armed = (S) => !S.close || S.close.st == "done";
// moving off before that: it is done in a hurry
export function closeNow(S) {
  giveUp(S);
  if (S.close && S.close.st != "done") say(S, "Doors armed and cross-checked in a hurry");
  S.close = { st: "done" };
  S.hold.off = null;
}
export const disarm = (S, c) => atDoor(S, c, ...cross("Disarming"));
// ---------- a long wait ----------
// at the gate from twelve minutes after the doors close; on the taxiways once it has gone on for twenty five; and for a gate, after landing
// [what the log says, whether it is the flight deck that says it, and how]
export const WAITS = {
  gate: [
    [
      "The flight deck says sorry for the wait",
      true,
      () => "Ladies and gentlemen, this is the flight deck. We are sorry for the wait. We are all ready to go, and expect to be on our way shortly.",
    ],
    [
      "The crew bring water round while they wait",
      false,
      () => "Ladies and gentlemen, while we wait the crew will be coming round with water. You are welcome to use the toilets.",
    ],
    [
      "Still waiting: the flight deck has an update",
      true,
      () =>
        "Ladies and gentlemen, this is the flight deck again. We are still waiting to go, and we are sorry. We will tell you as soon as we know more. If you have a connection, our colleagues will help you when we land.",
    ],
    ["A very long wait at the gate", false, () => "Ladies and gentlemen, we know this has been a very long wait. Thank you for your patience."],
  ],
  taxi: [
    [
      "The flight deck says there is a queue to take off",
      true,
      (part) =>
        `Ladies and gentlemen, this is the flight deck. There is a queue for the runway this ${part}. We expect to be airborne shortly. Please stay in your seats with your seatbelts fastened.`,
    ],
    [
      "Still in the queue to take off",
      true,
      () => "Ladies and gentlemen, this is the flight deck again. We are still waiting our turn to take off. Thank you for your patience.",
    ],
    ["The queue goes on", true, () => "Ladies and gentlemen, this is the flight deck again. We are sorry that this is taking so long."],
    ["A very long wait to take off", true, () => "Ladies and gentlemen, thank you for bearing with us."],
  ],
  in: [
    [
      "The flight deck says the gate is not free yet",
      true,
      () =>
        "Ladies and gentlemen, this is the flight deck. Our gate is not free yet. Please stay in your seats with your seatbelts fastened. It should not be long.",
    ],
    [
      "Still waiting for the gate",
      true,
      () => "Ladies and gentlemen, this is the flight deck again. We are still waiting for our gate. We are sorry for the delay.",
    ],
    ["The gate is still not free", false, () => "Ladies and gentlemen, we are sorry, we are still waiting."],
    ["A very long wait for the gate", false, () => "Ladies and gentlemen, thank you for your patience."],
  ],
};
function waiting(S, dt, env) {
  const kind = S.stage == "ready" ? (S.pushed ? null : "gate") : S.stage == "taxi" ? "taxi" : S.stage == "taxiin" ? "in" : null;
  if (!kind) {
    S.delay = null;
    return;
  }
  const W = S.delay?.kind == kind ? S.delay : (S.delay = { kind, t: 0, level: 0, before: S.delay?.t || 0, water: 0 });
  W.t += dt;
  const mins = W.t / MIN,
    steps = { gate: [12, 22, 36, 55], taxi: [W.before > 15 * MIN ? 14 : 25, 36, 50, 70], in: [14, 24, 36, 55] }[kind],
    level = steps.filter((x) => mins >= x).length;
  if (level > W.level) {
    W.level = level;
    const [title, deck, text] = WAITS[kind][level - 1];
    pa(S, title, text(S.hour < 12 ? "morning" : S.hour < 18 ? "afternoon" : "evening"), deck);
    for (const p of S.people)
      if (p.st == "seat" && !p.child)
        cheer(
          p,
          -(level + 0.5) * between(S, 0.4, 1.3) * (p.tight ? 1.9 : 1) * (p.trait == "kind" ? 0.4 : 1),
          p.tight ? "Worried about a connection after the long wait" : kind == "in" ? "The wait for the gate" : "The long wait before leaving",
        );
    if (kind == "gate" && level > 1) W.water = 1;
  }
  if (!W.level) return;
  // they grow restless, a few at a time
  if (rnd(S) < dt * S.people.length * 0.0004 * W.level) {
    const p = pick(S, S.people);
    if (awake(p) && !p.have) {
      doing(
        p,
        p.child
          ? pick(S, ["Asking why we are not moving", "Asking again if we are nearly there"])
          : p.tight
            ? pick(S, [
                "Looking up later flights, just in case",
                "Counting the minutes to a connection",
                "Telling somebody they may miss the next flight",
              ])
            : pick(S, [
                "Looking at a watch",
                "Sighing at the time",
                "Asking the next seat what is going on",
                "Looking out for any sign of moving",
                "Messaging that they will be late",
                "Rolling their shoulders",
              ]),
        between(S, 30, 150),
        "watch",
      );
      if (kind == "gate" && !p.child && !p.call && rnd(S) < 0.12) {
        p.call = S.t;
        p.ask = p.tight ? "about their connection" : pick(S, ["when we are leaving", "for a glass of water", "whether they can use the toilet"]);
        S.calls.push(p.id);
      }
    }
  }
  if (kind != "gate" || env.engines) return;
  if (W.water == 1 && S.crew.every((c) => free(c) || c.job == "board" || c.job == "")) {
    W.water = 2;
    for (const c of S.crew) task(c, "water", sweepOps(S, c, "Handing out cups of water", 34));
  }
  if (W.water == 2) {
    for (const c of S.crew)
      if (c.job == "water" && c.path.length)
        for (const p of S.people)
          if (awake(p) && !p.have && !p.watered && Math.abs(p.x - c.x) < 24 && Math.abs(p.y - c.y) < 200) {
            p.watered = true;
            if (rnd(S) < 0.62) {
              p.have = { k: "drinks", what: "a cup of water", left: between(S, 2, 7) * MIN, trash: false };
              p.had.push("a cup of water");
              p.tray = true;
              doing(p, "Drinking a cup of water", 90, "drink");
              cheer(p, 1.5);
            }
          }
    if (S.crew.every(free)) {
      W.water = 3;
      W.again = S.t + 30 * MIN;
      for (const c of S.crew) c.job = "";
    }
  }
  if (W.water == 3 && S.t > W.again) {
    W.water = 1;
    for (const p of S.people) p.watered = false;
  }
  // the rubbish, the bells, and a word here and there
  if (W.water != 2)
    for (const c of S.crew)
      if (free(c) && !nudge(S, c)) {
        if (S.people.some((p) => p.have?.trash)) {
          task(c, "tidy", [...sweepOps(S, c, "Collecting the empty cups", 45), wait(5, "Putting the cups away", "galley")]);
        } else
          task(
            c,
            "",
            rnd(S) < 0.4
              ? sweepOps(S, c, "Walking through, answering questions about the wait", 30)
              : [
                  go(L_(S).posts[c.id].x, L_(S).posts[c.id].y),
                  wait(between(S, 60, 150), "Waiting for news from the flight deck", "", L_(S).posts[c.id].rot),
                ],
          );
      }
  for (const c of S.crew)
    if (c.job == "tidy" && c.path.length)
      for (const p of S.people)
        if (p.have?.trash && Math.abs(p.x - c.x) < 70) {
          p.have = null;
          p.tray = false;
        }
}
// ---------- outside, and how warm it is inside ----------
export const wet = (S) => (!S.out ? "" : S.out.snow > 0.04 || (S.out.rain > 0.04 && S.out.temp < 0.5) ? "snow" : S.out.rain > 0.04 ? "rain" : "");
function outside(S, dt, env) {
  S.out = env.out == null ? null : { temp: env.out, rain: env.rain || 0, snow: env.snow || 0 };
  if (env.apu) S.apu = true;
  if (!S.out) return;
  const down = GROUND.includes(S.stage) || S.stage == "turn",
    falling = wet(S),
    low = down || S.low;
  // The air conditioning runs off the engines or the APU. (Only where the aircraft has been seen to say that its APU runs is it known to be off)
  const air = !down || env.engines || env.apu || !S.apu,
    load = aboard(S).length / L_(S).seats.length;
  const to = air ? 22 : Math.max(-5, Math.min(40, S.out.temp + (S.dark ? 1 : 5) + 6 * load));
  S.warm = (S.warm ?? 22) + (to - (S.warm ?? 22)) * (1 - Math.exp(-dt / ((air ? 7 : 26) * MIN)));
  const hot = S.warm > 26.5,
    cold = S.warm < 16.5;
  if ((hot || cold) && !S.aired && ["ready", "boarding", "taxiin", "parked"].includes(S.stage)) {
    S.aired = S.t;
    if (hot) pa(S, "It is getting hot on board", HEAT.hot);
    else pa(S, "It is getting cold on board", HEAT.cold);
  }
  if (!hot && !cold && S.aired && S.t - S.aired > 20 * MIN) S.aired = null;
  if ((hot || cold) && rnd(S) < dt * S.people.length * 0.0006) {
    const p = pick(S, S.people);
    if (awake(p) && !p.have) {
      doing(
        p,
        hot
          ? pick(S, [
              "Fanning themselves with the safety card",
              "Opening the air vent all the way",
              "Taking off a jumper",
              "Holding a cold bottle to their neck",
            ])
          : pick(S, [
              "Putting a coat back on",
              "Rubbing their hands together",
              "Pulling their sleeves down over their hands",
              "Wrapped up in a scarf",
            ]),
        between(S, 60, 240),
      );
      cheer(p, -2, hot ? "It was too hot on board" : "It was too cold on board");
    }
  }
  // what there is to see, for those by a window
  if (low && !(S.nextLook > S.t)) {
    S.nextLook = S.t + between(S, 25, 70);
    const list = S.people.filter((p) => awake(p) && !p.have && L_(S).byId[p.seat].window),
      p = list.length && pick(S, list),
      act =
        falling == "snow"
          ? down
            ? ["Watching the snow settle on the wing", "Filming the snow", "Wondering whether the wings will be de-iced"]
            : ["Watching the snow rush past the lights"]
          : falling == "rain"
            ? down
              ? ["Watching the rain run down the window", "Watching the ground crew in the rain", "Looking at the puddles on the apron"]
              : ["Watching the rain stream back along the window"]
            : S.dark
              ? down
                ? ["Watching the lights of the airport", "Looking at the blue lights along the taxiway", "Trying to see past their own reflection"]
                : ["Looking down at the lights of the city", "Picking out roads by their headlights"]
              : null;
    if (p && act) doing(p, pick(S, act), between(S, 60, 240), "window");
  }
  if (falling != (S.fell || "")) {
    S.fell = falling;
    if (falling && low && !(S.fellAt > S.t - 20 * MIN)) {
      S.fellAt = S.t;
      say(S, falling == "snow" ? "It is snowing outside" : "It is raining outside");
      if (falling == "snow") for (const p of S.people) if (p.st == "seat" && p.child) cheer(p, 4, "It was snowing");
    }
  }
}
// ---------- a go-around, and landing somewhere else ----------
export function goneAround(S) {
  S.arounds = (S.arounds || 0) + 1;
  S.aroundAt = S.t;
  S.lowest = null;
  S.touch = null;
  S.word = S.t + 75;
  say(S, S.arounds > 1 ? "Going around again" : "Going around: the engines roar and the nose comes up", "mark");
  for (const p of S.people) {
    if (p.st != "seat") continue;
    if (p.k == "sleep") {
      p.on = null;
      doing(p, "Woken by the engines", between(S, 20, 60));
    }
    if (p.nervous || rnd(S) < 0.16) {
      p.scared = between(S, 40, p.nervous ? 260 : 110);
      p.k = "scared";
      p.act = p.nervous ? "Holding on tight, eyes shut" : "Gripping the armrests";
      cheer(p, p.nervous ? -9 : -4, "The go-around was a fright");
    } else if (awake(p)) {
      doing(
        p,
        p.child
          ? "Asking why we are going up again"
          : p.trait == "frequent"
            ? "Barely looking up: it is only a go-around"
            : L_(S).byId[p.seat].window
              ? "Watching the runway drop away again"
              : pick(S, ["Looking round at everyone else", "Asking the next seat what happened", "Trying to see out"]),
        between(S, 40, 160),
        L_(S).byId[p.seat].window ? "window" : "rest",
      );
      cheer(p, -1.5, "Had to go round for a second try");
    }
    p.tried = true;
  }
  if (S.crew.every((c) => c.job == "jump"))
    for (const c of S.crew) {
      const w = c.ops.find((o) => o.wait != null);
      if (w) c.act = w.act = "Belted in, watching the cabin";
    }
}
function flying(S, env) {
  if (S.word && S.t > S.word) {
    S.word = null;
    pa(S, "The flight deck explains the go-around", AROUND.says(pick(S, AROUND.why)));
    for (const p of S.people)
      if (p.st == "seat" && !p.child) {
        if (p.scared > 0 && !p.nervous) p.scared = Math.min(p.scared, 15);
        cheer(p, 1.5);
      }
  }
  if (S.stage == "approach") {
    if (env.agl < 2500) S.lowest = Math.min(S.lowest ?? 1e9, env.agl);
    if (S.lowest != null && env.agl > S.lowest + 450 && env.vs > 500 && !(S.t - S.aroundAt < 4 * MIN)) goneAround(S);
  } else if (!UP.includes(S.stage)) S.lowest = null;
  // (off to hold, or a long way to somewhere else: they can be up and about again)
  if ((S.arounds || S.diverted) && S.secure && ["climb", "cruise"].includes(S.stage) && env.agl > 10000 && env.toGo > 26) {
    unsecure(S);
    S.told = {};
    S.svc = null;
    S.carts = [];
    say(S, "It will be a while yet: the crew are up again");
  }
}
// The flight goes to another airport. auto is when it was only noticed by where it is about to land
export function divert(S, to, auto = false) {
  if (!UP.includes(S.stage) || !to || to == S.cfg.to) return false;
  const back = S.cfg.meant && to == S.cfg.meant,
    meant = S.cfg.meant || S.cfg.to || "";
  S.cfg.meant = back ? null : meant;
  S.cfg.to = to;
  S.diverted = back ? null : S.t;
  if (back) {
    pa(S, `On the way to ${to} after all`, AFTER_ALL(S));
    for (const p of S.people) if (p.st == "seat") cheer(p, 6, `Going to ${to} after all`);
    return true;
  }
  pa(S, `Diverting to ${to}`, AWAY(S));
  for (const p of S.people) {
    if (p.child || p.st == "gone") continue;
    cheer(p, -(p.tight ? 13 : 7) * between(S, 0.5, 1.3), p.tight ? "The diversion lost them a connection" : `Ended up in ${to}`);
    if (!awake(p)) continue;
    if (rnd(S) < 0.6)
      doing(
        p,
        p.tight
          ? pick(S, [
              "Working out what to do about the next flight",
              "Writing down three other ways to get there",
              "Asking whether the next flight will wait",
            ])
          : p.kind == "work"
            ? "Moving tomorrow's first meeting"
            : pick(S, [
                `Looking up where ${to} is`,
                "Asking the next seat what they have heard",
                "Wondering who to tell first",
                `Working out how far it is from ${to}${meant ? ` to ${meant}` : ""}`,
              ]),
        between(S, 90, 400),
      );
    if (S.free && !S.secure && !p.call && rnd(S) < (p.tight ? 0.2 : 0.02)) {
      p.call = S.t;
      p.ask = "what happens to their next flight";
      S.calls.push(p.id);
    }
  }
  if (S.svc?.st == "prep") {
    S.svc = null;
    for (const c of S.crew) if (c.job == "service") task(c, "", []);
    S.svcAt = S.t + 5 * MIN;
  }
  if (S.free && !S.secure && !S.carts.length) {
    const c = lead(S);
    if (!c.cart && c.job != "bunk") {
      task(c, "call", [go(...L_(S).cockpit), wait(120, "On the flight deck, hearing about the diversion", "", 180)]);
    }
  }
  return true;
}
function landedElsewhere(S) {
  if (!S.diverted || S.stood) return;
  S.stood = true;
  pa(S, `In ${S.cfg.to}, not ${S.cfg.meant || "where they were going"}`, ELSEWHERE(S));
  for (const p of S.people)
    if (awake(p) && !p.child && rnd(S) < 0.6)
      doing(
        p,
        pick(S, ["On hold with the airline", "Looking for a hotel", "Booking another flight", `Telling someone they are in ${S.cfg.to}`]),
        between(S, 120, 500),
      );
}
// ---------- what is on their mind about it ----------
export function thinks(S, p) {
  if (p.crew || p.k == "sleep") return "";
  if (p.wheel && ["parked", "leaving"].includes(S.stage)) return "In no hurry: the wheelchair comes once the aisle is clear.";
  if (S.diverted && UP.includes(S.stage))
    return p.child ? "Is excited to see a different airport." : p.tight ? "That is the connection gone, then." : `Has never been to ${S.cfg.to}.`;
  if (S.diverted && ["taxiin", "parked", "leaving"].includes(S.stage)) return `Would rather be in ${S.cfg.meant || "the right place"}.`;
  if (p.tried && S.stage == "approach") return p.nervous ? "Please let it be this time." : "Second time lucky.";
  if (S.delay?.level)
    return p.tight
      ? "Has a connection to make, and it is getting tight."
      : S.delay.level > 2
        ? "Is running out of patience."
        : "Would just like to know what is going on.";
  if (S.out && S.warm > 26.5) return "Is far too hot.";
  if (S.out && S.warm < 16.5) return "Wishes they had kept their coat on.";
  if (p.late && ["boarding", "ready", "taxi"].includes(S.stage)) return "Still getting their breath back.";
  if (p.lap && p.cry > 0) return `Is trying everything to settle ${p.lap.name}.`;
  if (p.lap?.cot == "in") return `Has both hands free, for once, while ${p.lap.name} sleeps.`;
  return "";
}
export function eventStep(S, dt, env) {
  S.running = Boolean(env.engines);
  if (S.stage == "ready") {
    closing(S, dt);
    goodToGo(S);
  }
  S.eventful = (S.eventful || 0) + dt;
  if (S.eventful < 0.5) return;
  dt = S.eventful;
  S.eventful = 0;
  if (S.stage != "ready" || armed(S)) waiting(S, dt, env);
  outside(S, dt, env);
  flying(S, env);
  if (S.stage == "parked") landedElsewhere(S);
  // those who are together keep each other busy, and a baby on a lap cries now and then
  if (S.crowd && awakeStage(S) && rnd(S) < dt / 150) {
    const list = S.people.filter((p) => p.tie != null && awake(p) && !p.have),
      p = list.length && pick(S, list);
    if (p) doing(p, pick(S, byThen(S, TIES[p.tie].acts)), between(S, 90, 300), "talk");
  }
  if (UP.includes(S.stage))
    for (const p of S.people)
      if (
        p.lap &&
        p.st == "seat" &&
        !(p.cry > 0) &&
        !(p.scared > 0) &&
        rnd(S) < (dt / 3600) * (S.stage == "cruise" ? (p.lap.cot == "in" ? 0.2 : 0.3) : 1.8)
      ) {
        p.cry = between(S, 1.5, 6) * MIN;
        p.on = null;
        p.k = "rest";
        p.act = `Rocking ${p.lap.name}, who is crying`;
      }
}
const awakeStage = (S) => ["boarding", "ready", "taxi", "climb", "cruise", "descent"].includes(S.stage);
