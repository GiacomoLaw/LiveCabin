// What the crew do between the services: one thing after another, call bells, a word with whoever is afraid, and the odd jobs
import { chatWith, eats, litterRound, settledIt } from "./aboard.js";
import {
  asleepNow,
  budget,
  cheer,
  crew,
  face,
  free,
  go,
  handCrew,
  L_,
  legs,
  MIN,
  say,
  seated,
  seatOf,
  sweepOps,
  task,
  teamOf,
  toJump,
  wait,
  walk,
} from "./basis.js";
import { cotFitted } from "./cots.js";
import { bedDone, dish, makeBed } from "./longhaul.js";
import { packGiven } from "./members.js";
import { between, pick, rnd } from "./people.js";
import { answered } from "./review.js";
import { turnDone } from "./turnaround.js";
import { isRowdy, poured, told } from "./upsets.js";

export function ops(S, c, dt) {
  if (c.cart) return;
  if (c.path.length) {
    walk(c, dt, c.speed || 80);
    return;
  }
  const o = c.ops[0];
  if (!o) return;
  if (o.go) {
    const L = L_(S),
      x = o.go[0],
      y = o.go[1] ?? L.ay(teamOf(S, c)?.a ?? c.a ?? 0, x);
    if (o.act) c.act = o.act;
    c.item = o.item || "";
    c.speed = o.speed;
    c.path = L.to(c, x, y);
    c.ops.shift();
  } else if (o.walk) {
    c.act = o.act;
    c.item = o.item || "";
    c.speed = 65;
    c.path = o.walk.map((x) => [...x]);
    c.ops.shift();
  } else if (o.wait != null) {
    c.act = o.act;
    c.item = o.item;
    // (up the stairs, if that is where it is)
    if (o.item == "up" && !c.deck) {
      c.deck = 1;
      c.foot = L_(S).upper.foot;
      [c.x, c.y] = o.at || L_(S).upper.cockpit;
    }
    if (o.item == "bunk") c.hidden = true;
    if (o.rot != null) c.rot = o.rot;
    if ((o.wait -= dt) <= 0) {
      c.ops.shift();
      if (c.deck) {
        c.deck = 0;
        [c.x, c.y] = L_(S).upper.foot;
      }
    }
  } else if (o.done) {
    c.ops.shift();
    if (["row", "trolley", "checked", "off"].includes(o.done)) turnDone(S, c, o);
    if (o.done == "came") S.people[+o.id.slice(1)].came = S.t;
    if (o.done == "call") answer(S, c, o.id);
    if (o.done == "cleared") {
      const p = S.people[+o.id.slice(1)];
      if (p.have?.trash) p.have = null;
    }
    if (o.done == "cot" || o.done == "cotaway") cotFitted(S, o.id, o.done == "cot");
    if (o.done == "dish") dish(S, o.id);
    if (o.done == "welcome") dish(S, o.id, "welcome");
    if (o.done == "bed") bedDone(S, o.id);
    if (o.done == "told") {
      S.rowdy.coming = 0;
      told(S, c, S.people[+o.id.slice(1)]);
    }
    if (o.done == "pack") packGiven(S, o.id);
    if (o.done == "ate") c.ate = (c.ate || 0) + 1;
    if (o.done == "settled") settledIt(S, o.id, o.how);
    if (o.done == "calm" && o.chat) cheer(S.people[+o.id.slice(1)], 4, "Had a good talk with one of the crew");
    else if (o.done == "calm") cheer(S.people[+o.id.slice(1)], 9, `${c.name.split(" ")[0]} from the crew was reassuring`);
  }
}
const ASKS = [
  "a glass of water",
  "a blanket",
  "help with the reading light",
  "to ask about a connection",
  "a pen",
  "something for a headache",
  "a hand with the overhead bin",
];
export function calling(S, dt) {
  if (!["climb", "cruise", "descent"].includes(S.stage) || S.secured) return;
  const n = S.people.length;
  // (whoever was on the way to somebody and was called off it: they are still waiting)
  for (const p of S.people)
    if (p.call && !p.came && !S.calls.includes(p.id) && !S.crew.some((c) => c.ops.some((o) => o.done == "call" && o.id == p.id))) S.calls.push(p.id);
  if (rnd(S) < (dt / 3600) * n * 0.07) {
    const p = pick(S, S.people);
    if (seated(p) && p.k != "sleep" && !p.child && !p.call) {
      p.call = S.t;
      p.ask = pick(S, budget(S) ? ASKS.filter((x) => x != "a blanket") : ASKS);
      S.calls.push(p.id);
    }
  }
  for (const id of S.calls) {
    const p = S.people[+id.slice(1)];
    if (S.t - p.call > 420 && !p.cross && !p.came) {
      p.cross = true;
      cheer(p, -6, "Waited a long time after pressing the call bell");
    }
  }
}
function answer(S, c, id) {
  const p = S.people[+id.slice(1)];
  S.calls = S.calls.filter((x) => x != id);
  if (!p.call) return;
  answered(S, (p.came || S.t) - p.call, p.cross);
  p.call = null;
  p.came = 0;
  if (!p.cross) cheer(p, 3, "The crew came quickly when called");
  poured(S, c, p);
  p.cross = false;
  if (p.sick) {
    p.sick = false;
    say(S, `${c.name} looked after ${p.name} in ${p.seat}, who felt sick`);
  }
}
const nervy = (p) => p.nervous && !p.calmed && seated(p) && p.k != "sleep";
// goes to whoever has pressed their call bell in this one's part of the cabin, if anybody has
const answering = (S, c, p, job = "call") => {
  const L = L_(S),
    s = seatOf(S, p);
  task(c, job, [
    { ...go(legs(s), L.ay(s.a, legs(s)), 105), act: `Answering the call bell at ${p.seat}` },
    { done: "came", id: p.id },
    wait(
      between(S, 15, 40),
      p.sick
        ? `Looking after ${p.seat}`
        : isRowdy(S, p) && S.rowdy.lvl > 1 && /^another/.test(p.ask)
          ? `Telling ${p.seat} that there will be no more`
          : `${p.seat} asked ${/^(when|what|whether|about|for|to) /.test(p.ask) ? "" : "for "}${p.ask}`
              .replace("asked to", "wants to")
              .replace("asked for help", "wants help"),
      "",
      face(s),
    ),
    { done: "call", id: p.id },
  ]);
  S.calls = S.calls.filter((x) => x != p.id);
};
// Who goes to a bell, as soon as it is heard: the nearest of those with nothing pressing, who leave what they are at; after a while one of
// those bringing plates, between two trips; and if everybody is out with a trolley, one of the two at the nearest leaves it for a moment
export function bells(S) {
  if (!S.calls.length || !S.free || S.secure || S.rough) return;
  const L = L_(S);
  for (const id of [...S.calls]) {
    const p = S.people[+id.slice(1)],
      age = S.t - p.call;
    if (!seated(p) || age < 4) continue;
    const s = seatOf(S, p),
      far = (c) => {
        const T = teamOf(S, c);
        return Math.abs(c.x - s.x) + (T?.a != null && T.a != s.a ? 350 : 0) + (T && (s.x < T.calls[0] || s.x >= T.calls[1]) ? 500 : 0);
      },
      nearest = (list) => list.sort((a, b) => far(a) - far(b))[0],
      here = S.crew.filter((c) => !c.cart && !c.hidden && !c.deck && c.job != "bunk");
    let c = nearest(here.filter((c) => c.job == "idle" || (free(c) && !["service", "hand", "jump"].includes(c.job))));
    if (c && (far(c) < 2600 || age > 40)) {
      answering(S, c, p);
      continue;
    }
    if (age < 12) continue;
    c = nearest(here.filter((c) => c.job == "hand" && (free(c) || /^(Getting|Plating|Stacking)/.test(c.act))));
    if (c) {
      for (const o of c.ops) if (o.id && S.fine?.coming) delete S.fine.coming[o.id];
      answering(S, c, p);
      continue;
    }
    if (age < 30) continue;
    const t = S.carts
      .filter((t) => t.k && !t.back && !(t.i >= t.rows.length) && t.crew.every((x) => crew(S, x).cart == t.id))
      .sort((a, b) => Math.abs(a.x - s.x) + (a.a != s.a ? 350 : 0) - Math.abs(b.x - s.x) - (b.a != s.a ? 350 : 0))[0];
    if (t) {
      c = nearest(t.crew.map((x) => crew(S, x)));
      c.cart = null;
      answering(S, c, p, "bell");
    }
  }
}
export function nudge(S, c) {
  const L = L_(S),
    T = teamOf(S, c),
    call = S.calls.find((id) => {
      const p = S.people[+id.slice(1)];
      return seated(p) && p.x >= T.calls[0] && p.x < T.calls[1];
    });
  if (!call) return false;
  answering(S, c, S.people[+call.slice(1)]);
  return true;
}
export function idling(S, env) {
  if (!S.free || S.secure) return;
  const L = L_(S);
  if (S.rough) {
    for (const c of S.crew) if (!c.cart && c.job != "jump" && c.job != "bunk" && c.job != "deck") toJump(S, c, "Belted in, it is too rough to stand");
    return;
  }
  for (const c of S.crew) {
    if (c.job == "jump") {
      task(c, "", []);
      continue;
    }
    if (!free(c) || c.job == "service") {
      if (!c.ops.length && !c.cart && c.job == "service" && !S.svc) c.job = "";
      else continue;
    }
    // a call bell in their half
    const T = teamOf(S, c),
      mine = (p) => p.x >= T.calls[0] && p.x < T.calls[1];
    if (nudge(S, c)) continue;
    // (between two plates: see longhaul.js)
    if (S.fine?.k && handCrew(S).includes(c.id)) continue;
    if (S.hush && makeBed(S, c)) continue;
    if (eats(S, c)) continue;
    if (L.upper?.bar && c.id == "cc12" && S.stage == "cruise" && !S.svc && !S.told[40]) {
      task(c, "idle", [
        go(...L.upper.foot),
        { ...wait(between(S, 6, 14) * MIN, "Looking after the bar in the lounge", "up", 90), at: [L.upper.bar[0], L.upper.bar[1] - 42] },
      ]);
      continue;
    }
    const post = L.posts[c.id],
      r = rnd(S);
    const jot = c.id == "cc1" && !(c.jotted > S.t),
      chat = r >= 0.36 && r < 0.46 && !asleepNow(S) && !S.dark && chatWith(S, mine),
      litter = r >= 0.64 && r < 0.71 && !S.svc && litterRound(S, mine);
    if (chat) task(c, "idle", chat);
    else if (litter) task(c, "idle", litter);
    else if (r < 0.4)
      task(c, "idle", [
        go(post.x, post.y),
        wait(
          between(S, 60, 170),
          pick(
            S,
            asleepNow(S)
              ? ["Tidying the galley", "Counting the stock", "Pouring water for the next round", "Checking the list for the morning"]
              : [
                  "Tidying the galley",
                  "Counting the stock",
                  "Making coffee",
                  "Carrying ice from the drawer",
                  "Wiping down the galley",
                  "Getting the glasses out",
                ],
          ),
          "galley",
          post.rot,
        ),
      ]);
    else if (r < 0.55 && S.people.some((p) => nervy(p) && mine(p))) {
      const p = S.people.find((p) => nervy(p) && mine(p)),
        s = seatOf(S, p);
      p.calmed = true;
      task(c, "call", [
        { ...go(legs(s), L.ay(s.a, legs(s))), act: `Going to see how ${p.seat} is doing` },
        wait(between(S, 35, 70), `Reassuring ${p.name.split(" ")[0]} in ${p.seat}, a nervous flyer`, "", face(s)),
        { done: "calm", id: p.id },
      ]);
    } else if (r < 0.71)
      task(
        c,
        "idle",
        sweepOps(
          S,
          c,
          asleepNow(S)
            ? pick(S, ["Walking quietly through the cabin", "Coming round with water in the dark"])
            : S.dark
              ? "Walking quietly through the cabin"
              : pick(S, ["Walking through the cabin", "Offering water", "Checking on everyone"]),
          32,
        ),
      );
    else if (r < 0.84 && T.lav && !S.lavs[T.lav])
      task(c, "idle", [
        go(...L.lavs.find((l) => l.id == T.lav).way[0]),
        wait(between(S, 25, 55), pick(S, ["Checking the lavatory", "Checking the lavatory", "Putting fresh paper in the lavatory"]), "", T.lavRot),
      ]);
    else if (jot && r > 0.9) {
      const j = L.jumps[c.id];
      c.jotted = S.t + 90 * MIN;
      task(c, "idle", [go(j.x, j.y), wait(between(S, 120, 240), "Filling in the cabin log", "sit", j.rot)]);
    } else if (r < 0.88 && c.id == "cc1")
      task(c, "idle", [
        go(...L.cockpit),
        wait(
          100,
          pick(S, [
            "On the flight deck with coffee for the pilots",
            "On the flight deck, seeing whether the pilots need anything",
            "Telling the pilots how the cabin is",
          ]),
          L.upper ? "up" : "",
          180,
        ),
      ]);
    else {
      const j = L.jumps[c.id];
      task(c, "idle", [
        go(j.x, j.y),
        wait(
          between(S, 90, 260),
          pick(S, [
            "Having a short break",
            "Having a cup of tea",
            ...(() => {
              const o = S.crew.find((x) => x != c && teamOf(S, x).calls[0] == T.calls[0]);
              return !o ? [] : [`Comparing days off with ${o.name.split(" ")[0]}`, `Telling ${o.name.split(" ")[0]} about the last hotel`];
            })(),
          ]),
          "sit",
          j.rot,
        ),
      ]);
    }
  }
}
export function sitCrew(S) {
  S.sat = S.t;
  for (const c of S.crew) {
    c.cart = null;
    toJump(S, c);
  }
}
