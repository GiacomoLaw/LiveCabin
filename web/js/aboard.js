// The little that goes on between the services. The crew: their briefing, something to eat for themselves behind a curtain, and collecting rubbish by
// hand. The passengers: something from the galley, a better seat once the sign is off, now and then somebody who gets on their neighbour's
// nerves, and getting ready for the night. All of it plain data in S, moved on by aboardStep (cabin.js)
import {
  asleepNow,
  budget,
  cheer,
  face,
  firstName,
  free,
  go,
  L_,
  legs,
  MIN,
  outOf,
  period,
  person,
  reseated,
  say,
  seated,
  seatOf,
  task,
  wait,
} from "./basis.js";
import { sober } from "./food.js";
import { above } from "./layout.js";
import { between, pick, rnd } from "./people.js";
import { canGoUp } from "./toilets.js";

const bare = (p) => !(p.have && !p.have.trash);
const quiet = (p) => seated(p) && !p.ill && !p.sick && !(p.scared > 0) && !(p.cry > 0);
// ---------- the crew ----------
// Before anybody boards they stand together by the door, and whoever is in charge goes through the flight with them. Then each looks over their own part
export function briefing(S) {
  if (S.briefed == null) {
    S.briefed = S.t;
    const L = L_(S),
      d = L.doors.find((d) => d.id == L.board[0]),
      twin = L.aisles > 1,
      list = S.crew.filter((c) => !c.deck && !above(c.x));
    if (list.length < 2) {
      S.briefed = -1e9;
      return;
    }
    const [lead, ...rest] = list,
      wide = Math.ceil(rest.length / 2);
    const at = (i) =>
      twin ? [d.x - 2 + (i % 2) * 38, L.W / 2 + (Math.floor(i / 2) - (wide - 1) / 2) * 44] : [d.x + 56 + i * 40, L.ay(0, d.x + 56 + i * 40)];
    task(lead, "brief", [go(...(twin ? [d.x - 42, L.W / 2] : [d.x, L.ay(0, d.x)]), 90), wait(1e9, "Going through the flight with the crew", "", 0)]);
    rest.forEach((c, i) =>
      task(c, "brief", [
        go(...at(i), 90),
        wait(
          1e9,
          pick(S, [
            "Listening to the briefing",
            "Hearing who works where today",
            "Hearing about the weather on the way",
            "Answering a question about the emergency exits",
          ]),
          "",
          180,
        ),
      ]),
    );
    say(S, "The crew gather at the front for their briefing");
  } else if (S.briefed > 0 && S.t > S.briefed + 150) endBriefing(S);
  else if (S.briefed == 0 && S.t > 150) endBriefing(S);
}
export function endBriefing(S) {
  if (S.briefed == null) S.briefed = -1e9;
  for (const c of S.crew) if (c.job == "brief") task(c, "", []);
}
// On a long flight they eat too, once everybody else has: one in four at a time, on their own seats with the curtain drawn. Gives whether this one does now
export function eats(S, c) {
  if (!(S.total > 230) || S.stage != "cruise" || S.svc || S.fine?.k || S.toGo < 75 || c.deck || above(c.x)) return false;
  const times = S.total > 560 ? 2 : 1;
  if ((c.ate || 0) >= times || (c.ate && S.toGo > S.total * 0.42)) return false;
  if (!S.done.some((k) => /^(meal|snack|shop)/.test(k)) || S.crew.filter((q) => q.job == "meal").length >= Math.max(1, Math.floor(S.crew.length / 4)))
    return false;
  const j = L_(S).jumps[c.id];
  if (!j || above(j.x)) return false;
  task(c, "meal", [
    go(j.x, j.y),
    wait(
      between(S, 9, 16) * MIN,
      pick(S, [
        "Eating a crew meal, with the curtain drawn",
        "Eating what was left of the passengers' meals",
        "Eating something from home out of a box",
        "Having a proper meal at last",
      ]),
      "sit",
      j.rot,
    ),
    { done: "ate" },
  ]);
  if (!S.fed) {
    S.fed = true;
    say(S, "The crew take turns to have something to eat");
  }
  return true;
}
// where a curtain is drawn while somebody eats: across the aisle, between them and the nearest row
export function curtains(S) {
  const L = L_(S),
    out = [];
  for (const c of S.crew)
    if (c.job == "meal" && c.item == "sit" && !c.path.length) {
      const r = L.rows.reduce((a, b) => (Math.abs(b.x - c.x) < Math.abs(a.x - c.x) ? b : a)),
        way = Math.sign(r.x - c.x) || 1,
        x = c.x + way * Math.max(30, Math.min(74, Math.abs(r.x - c.x) - (way > 0 ? 62 : 46))),
        a = L.near(c.x, c.y);
      if (!out.some((q) => q[2] == a && Math.abs(q[0] - x) < 60)) out.push([x, L.ay(a, x), a]);
    }
  return out;
}
// between two rounds somebody goes along with a bag for what has been left. Gives what to do, or nothing
export function litterRound(S, mine) {
  const L = L_(S),
    list = S.people
      .filter((p) => seated(p) && p.have?.trash && mine(p))
      .sort((a, b) => a.x - b.x)
      .slice(0, 6);
  if (list.length < 2) return null;
  return list.flatMap((p) => {
    const s = seatOf(S, p);
    return [
      { ...go(legs(s), L.ay(s.a, legs(s)), 60), act: "Collecting rubbish by hand" },
      wait(between(S, 4, 8), `Taking the rubbish from ${p.seat}`, "", face(s)),
      { done: "cleared", id: p.id },
    ];
  });
}
const CHATS = [
  "about the city they both grew up in",
  "about where to eat in {to}",
  "about the flight so far",
  "about a grandchild, with pictures",
  "about how long they have been flying",
  "about the weather in {to}",
  "about the best seat on this aircraft",
];
// a few words with somebody who would like that
export function chatWith(S, mine) {
  const L = L_(S),
    list = S.people.filter(
      (p) =>
        quiet(p) &&
        !p.child &&
        mine(p) &&
        bare(p) &&
        ["rest", "window", "mag", "watch", "talk"].includes(p.k) &&
        ["chatty", "kind", "first", "curious", "joker", "frequent"].includes(p.trait) &&
        !(p.chatted > S.t),
    );
  if (!list.length) return null;
  const p = pick(S, list),
    s = seatOf(S, p),
    secs = between(S, 40, 110);
  p.chatted = S.t + 90 * MIN;
  p.k = "talk";
  p.act = "Talking with one of the crew";
  p.left = secs + 25;
  return [
    { ...go(legs(s), L.ay(s.a, legs(s)), 75), act: "Walking through the cabin" },
    wait(secs, `Talking with ${firstName(p)} in ${p.seat} ${pick(S, CHATS).replace("{to}", S.cfg.to || "the city")}`, "", face(s)),
    { done: "calm", id: p.id, chat: true },
  ];
}
// ---------- something from the galley ----------
export function galleyTrip(S, p) {
  const L = L_(S),
    spot = L.stretch(p.x, rnd(S), rnd(S)),
    night = asleepNow(S),
    small = rnd(S) < (night ? 0.45 : 0.25) && !budget(S),
    what = small
      ? pick(S, ["a packet of biscuits", "a banana", "some crackers and cheese", "a small bar of chocolate"])
      : pick(
          S,
          night || p.age < 18
            ? ["a glass of water", "a glass of water", "an orange juice", "a mint tea"]
            : S.hour < 11.5
              ? ["a glass of water", "an orange juice", "a cup of coffee", "a cup of tea"]
              : sober(S, [
                  "a glass of water",
                  "an orange juice",
                  "a cup of coffee",
                  "a cup of tea",
                  "a tomato juice",
                  "a gin and tonic",
                  "a glass of white wine",
                ]),
        );
  return {
    get: what,
    going: "Going to the galley for something",
    there: pick(S, [
      `Asking the crew for ${what}`,
      `Talking with the crew while they find ${what}`,
      `Talking to somebody else who is waiting, and asking for ${what}`,
    ]),
    secs: between(S, 35, 170),
    to: spot.to,
    face: spot.face,
  };
}
// and back in their seat with it
export function broughtBack(S, p) {
  const what = p.get;
  p.get = null;
  if (!what || S.secure || (p.have && !p.have.trash)) return false;
  p.have = { k: "drinks", what, left: between(S, 5, 11) * MIN, trash: false };
  p.had.push(what);
  const eat = /biscuit|banana|crackers|chocolate/.test(what);
  p.need += eat ? 1 : 8;
  Object.assign(p, {
    on: null,
    k: "drink",
    act: `${eat ? "Eating" : "Drinking"} ${what} from the galley`,
    left: p.have.left,
    tray: true,
    rec: false,
  });
  cheer(p, 1, "The crew found them something in the galley");
  return true;
}
// ---------- a better seat ----------
// A pair or two on most flights booked too late to sit together: one of them has somebody else's seat, a few rows away
export function apart(S) {
  const L = L_(S),
    R = { seed: S.seed ^ 0x2ac91b },
    sizes = new Map();
  for (const p of S.people) sizes.set(p.group, (sizes.get(p.group) || 0) + 1);
  const ok = (p) => {
    const s = L.byId[p.seat];
    return !p.child && !p.wheel && !p.lap && p.tie == null && !p.late && !p.never && !s.exit && !s.suite && ["eco", "plus"].includes(s.cls);
  };
  let n = Math.round(rnd(R) * Math.max(1, S.people.length / 75));
  const pairs = S.people.filter((p) => p.kind == "couple" && ok(p)),
    ones = S.people.filter((p) => sizes.get(p.group) == 1 && ok(p));
  while (n-- > 0 && pairs.length && ones.length) {
    const p = pairs.splice(Math.floor(rnd(R) * pairs.length), 1)[0],
      s = L.byId[p.seat],
      q = ones.find((q) => {
        const o = L.byId[q.seat];
        return o.cls == s.cls && Boolean(o.smoke) == Boolean(s.smoke) && Math.abs(o.row - s.row) > 1 && Math.abs(o.row - s.row) < 9;
      });
    if (!q) continue;
    ones.splice(ones.indexOf(q), 1);
    for (let i = pairs.length - 1; i >= 0; i--) if (pairs[i].group == p.group) pairs.splice(i, 1);
    [p.seat, q.seat] = [q.seat, p.seat];
    p.parted = true;
  }
}
// Once the sign is off: some of those squeezed in between strangers go to a row that is free, and now and then somebody gives theirs up so that two who
// travel together sit together. [who, where to, when, what is said of it]
function plan(S) {
  const L = L_(S),
    R = { seed: S.luck ^ 0x19a5f3 },
    r = () => rnd(R),
    moves = [],
    used = new Set(),
    at = new Map(S.people.filter((p) => p.st != "gone").map((p) => [p.seat, p])),
    blocks = new Map(),
    key = (s) => s.row + s.blk[0];
  for (const s of L.seats) if (!s.suite && ["eco", "plus"].includes(s.cls)) blocks.set(key(s), [...(blocks.get(key(s)) || []), s]);
  const ok = (p) =>
      p.st == "seat" && !p.child && !p.wheel && !p.lap && p.tie == null && !p.nervous && blocks.has(key(L.byId[p.seat])) && !L.byId[p.seat].exit,
    mates = new Map();
  for (const p of S.people) if (p.st != "gone") mates.set(p.group, [...(mates.get(p.group) || []), p]);
  // (those who would sit together: the first two found who do not, and who has the seat beside one of them)
  const next = (a, b) => key(a) == key(b) && Math.abs(a.y - b.y) < (a.sp || 50) * 1.4;
  if (r() < 0.75)
    outer: for (const list of mates.values())
      if (list.length > 1 && list.every((p) => p.st == "seat" && !p.lap && !p.wheel))
        for (const p of list) {
          const s = L.byId[p.seat];
          if ((p.child && p.age < 6) || list.some((q) => q != p && key(L.byId[q.seat]) == key(s))) continue;
          for (const q of list)
            if (q != p) {
              const o = L.byId[q.seat],
                there = S.people.find((x) => x.group != p.group && ok(x) && mates.get(x.group).length == 1 && next(L.byId[x.seat], o));
              if (!there || L.byId[there.seat].cls != s.cls || s.exit || s.smoke != L.byId[there.seat].smoke) continue;
              const nice = (x) => x.window || x.aisle;
              if (nice(L.byId[there.seat]) && !nice(s) && r() < 0.6) {
                moves.push([
                  there.id,
                  null,
                  between(R, 2, 6),
                  `${there.name} in ${there.seat} is asked to swap with ${p.seat}, and would rather keep the ${L.byId[there.seat].window ? "window" : "aisle"}`,
                ]);
                used.add(there.id);
                break outer;
              }
              const t = between(R, 2, 7);
              moves.push(
                [there.id, p.seat, t, `${there.name} swaps ${there.seat} for ${p.seat}, so that ${firstName(p)} can sit beside ${firstName(q)}`],
                [p.id, there.seat, t, ""],
              );
              used.add(there.id);
              used.add(p.id);
              break outer;
            }
        }
  const most = Math.max(1, Math.round(S.people.length * 0.04 * (budget(S) ? 0.5 : 1)));
  let n = 0,
    told = 0;
  const empty = [...blocks.values()].filter((b) => b.length > 1 && b.every((s) => !at.has(s.id) && !s.exit)),
    taken = new Set();
  for (const p of [...S.people]
    .map((p) => [r(), p])
    .sort((a, b) => a[0] - b[0])
    .map((x) => x[1])) {
    if (n >= most) break;
    if (used.has(p.id) || !ok(p)) continue;
    const list = mates.get(p.group),
      s = L.byId[p.seat],
      near = blocks.get(key(s));
    if (list.length > 2 || list.some((q) => !ok(q) || used.has(q.id))) continue;
    if (near.filter((o) => at.has(o.id) && at.get(o.id).group != p.group).length < 1) continue;
    const row = empty
      .filter((b) => !taken.has(b) && b[0].cls == s.cls && Boolean(b[0].smoke) == Boolean(s.smoke) && b.length > list.length)
      .sort((a, b) => b.length - a.length || Math.abs(a[0].x - s.x) - Math.abs(b[0].x - s.x))[0];
    if (!row) continue;
    if (r() > (list.length == 2 ? 0.35 : 0.6)) continue;
    taken.add(row);
    const t = between(R, 1, 14),
      line = [...row].sort((a, b) => b.window - a.window || a.y - b.y);
    list.forEach((q, i) => {
      moves.push([
        q.id,
        line[i].id,
        t + i * 0.15,
        !i && !told++ ? `${q.name}${list.length == 2 ? ` and ${firstName(list[1])}` : ""} moved from ${q.seat} to a free row, ${line[i].row}` : "",
      ]);
      used.add(q.id);
    });
    n += list.length;
  }
  return moves.map(([id, to, m, text]) => ({ id, to, at: S.t + m * MIN, text }));
}
function moving(S) {
  const L = L_(S);
  if (!S.moves) {
    if (S.free && !S.belts && !S.rough && !S.secure && ["climb", "cruise"].includes(S.stage) && S.t - S.free > 40 && S.toGo > 50) S.moves = plan(S);
    return;
  }
  for (const m of [...S.moves]) {
    if (S.t < m.at) continue;
    const p = person(S, m.id),
      pair = m.to && S.moves.find((o) => o != m && person(S, o.id)?.seat == m.to && o.to == p.seat),
      all = pair ? [m, pair] : [m],
      drop = () => (S.moves = S.moves.filter((x) => !all.includes(x)));
    if (S.t > m.at + 15 * MIN || S.secure || S.told[40] || S.toGo < 45) {
      drop();
      continue;
    }
    if (
      !canGoUp(S) ||
      all.some((o) => {
        const q = person(S, o.id),
          s = seatOf(S, q);
        return !quiet(q) || q.k == "sleep" || !bare(q) || (q.tray && q.laid) || S.carts.some((c) => c.a == s.a && Math.abs(c.x - s.x) < 300);
      })
    )
      continue;
    if (!m.to) {
      p.k = "rest";
      p.act = "Explaining, politely, about the seat";
      p.left = 50;
      if (m.text) say(S, m.text, "life");
      drop();
      continue;
    }
    if (!pair && S.people.some((q) => q.seat == m.to && q.st != "gone")) {
      drop();
      continue;
    }
    const go_ = all.map((o) => [person(S, o.id), o.to]),
      ways = go_.map(([q, to]) => {
        const s = seatOf(S, q);
        return [...outOf(S, q), ...L.home({ x: legs(s), y: L.ay(s.a, legs(s)) }, L.byId[to])];
      });
    go_.forEach(([q, to], i) => {
      Object.assign(q, {
        seat: to,
        st: "back",
        path: ways[i],
        k: "",
        on: null,
        have: null,
        tray: false,
        laid: false,
        rec: false,
        rush: 0,
        fetch: 0,
        act: pair ? "Changing seats" : "Moving to a free row",
      });
      if (pair) cheer(q, 3, i ? "Somebody swapped seats so that they could sit together" : "Did somebody a good turn");
      else cheer(q, 4, "Found a row with more room");
    });
    reseated(S);
    for (const o of all) if (o.text) say(S, o.text, "life");
    drop();
    return;
  }
}
// ---------- on each other's nerves ----------
// Seldom: on about one short flight in eight and not quite every other long one, and never more than once. Whether, and what, is settled by a chance of its own
const NERVES = {
  kicks(S) {
    const p = some(S, (p) => p.child && p.age > 2 && p.age < 10 && quiet(p) && p.k != "sleep" && ahead(S, p)),
      q = p && ahead(S, p);
    if (!p) return;
    q.k = "rest";
    q.act = "Feeling small kicks in the back of the seat";
    q.left = 150;
    q.mood -= 5;
    q.why = "The seat was kicked from behind";
    p.act = "Kicking the seat in front without noticing";
    p.k = "rest";
    p.left = 120;
    return [
      p,
      `${firstName(p)} in ${p.seat} keeps kicking the seat of ${q.seat}`,
      `Asking ${firstName(p)} in ${p.seat} to keep those feet still`,
      () => {
        p.act = "Sitting on both feet";
        p.k = "rest";
        p.left = 90;
      },
    ];
  },
  armrest(S) {
    const p = some(S, (p) => !p.child && quiet(p) && p.k != "sleep" && bare(p) && beside(S, p).some((q) => stranger(p, q))),
      q = p && beside(S, p).find((q) => stranger(p, q));
    if (!p) return;
    for (const [a, b] of [
      [p, q],
      [q, p],
    ]) {
      a.k = "rest";
      a.act = `Not giving up the armrest to ${b.seat}`;
      a.left = 240;
      a.mood -= 3;
      a.why = "A quiet battle over the armrest";
    }
    return [p, `${p.seat} and ${q.seat} are in a quiet battle over the armrest`, null];
  },
  recline(S) {
    const q = some(
        S,
        (q) =>
          quiet(q) &&
          !q.child &&
          q.tray &&
          q.k == "eat" &&
          ahead(S, q) &&
          !ahead(S, q).child &&
          ahead(S, q).group != q.group &&
          bare(ahead(S, q)) &&
          !seatOf(S, ahead(S, q)).suite &&
          !seatOf(S, ahead(S, q)).fixed,
      ),
      p = q && ahead(S, q);
    if (!q || budget(S)) return;
    p.rec = true;
    p.act = "Leaning back, and not looking round";
    p.k = "rest";
    p.left = 200;
    p.tray = false;
    q.mood -= 5;
    q.why = "The seat ahead came back during the meal";
    return [
      p,
      `${p.seat} leans back while ${q.seat} is still eating`,
      `Asking ${firstName(p)} in ${p.seat} to sit up until the meal is over`,
      () => {
        p.rec = false;
        p.k = "rest";
        p.act = "Putting the seat up again";
        p.left = 60;
      },
    ];
  },
};
const some = (S, f) => {
  const l = S.people.filter(f);
  return l.length ? pick(S, l) : null;
};
const stranger = (p, q) => q.group != p.group && !q.child && quiet(q) && q.k != "sleep" && bare(q);
const beside = (S, p) => {
  const s = seatOf(S, p);
  return S.people.filter((q) => {
    const o = q != p && seated(q) && seatOf(S, q);
    return o && o.row == s.row && o.blk == s.blk && Math.abs(o.y - s.y) < (s.sp || 50) * 1.3;
  });
};
const ahead = (S, p) => {
  const s = seatOf(S, p);
  return S.people.find(
    (q) =>
      quiet(q) &&
      q.group != p.group &&
      q.k != "sleep" &&
      !q.child &&
      p.x - q.x > 55 &&
      p.x - q.x < 110 &&
      Math.abs(q.y - p.y) < 20 &&
      seatOf(S, q).cls == s.cls,
  );
};
function nerves(S, dt) {
  if (S.nerve == null) {
    if (S.stage != "cruise" || !(S.total > 60)) return;
    const R = { seed: S.luck ^ 0x6b1d27 };
    S.nerve = rnd(R) < (S.total < 110 ? 0.12 : S.total < 260 ? 0.22 : 0.42) ? pick(R, Object.keys(NERVES)) : "";
    return;
  }
  const V = S.nerve;
  if (V && !S.vexed) {
    if (S.stage != "cruise" || S.belts || S.rough || S.secure || S.told[40] || rnd(S) > dt / (V == "recline" ? 60 : 900)) return;
    const x = NERVES[V](S);
    if (!x) return;
    const [p, text, ask, after] = x;
    say(S, text, "life");
    S.vexed = { who: p.id, until: S.t + between(S, 60, 150), ask, n: 0 };
    // (most of it is settled without anybody: a look, or a word)
    if (!ask || rnd(S) < 0.45) {
      S.vexed.ask = null;
      if (after) S.vexed.at = S.t + between(S, 50, 120);
    }
  } else if (S.vexed && !S.vexed.over) {
    const X = S.vexed,
      p = person(S, X.who);
    if (X.at && S.t > X.at) {
      X.over = true;
      if (seated(p)) {
        if (V == "recline") p.rec = false;
        p.k = "rest";
        p.act = pick(S, ["Saying sorry, with a look", "Pretending that nothing happened"]);
        p.left = 50;
      }
      return;
    }
    if (!X.ask) {
      if (!X.at) X.over = true;
      return;
    }
    if (S.t < X.until) return;
    const L = L_(S),
      s = seatOf(S, p),
      c = S.crew
        .filter(
          (c) =>
            !c.cart && !c.hidden && !c.deck && (c.job == "idle" || free(c)) && !["service", "hand", "jump", "bunk", "deck", "meal"].includes(c.job),
        )
        .sort((a, b) => Math.abs(a.x - s.x) - Math.abs(b.x - s.x))[0];
    if (!c || S.rough || S.secure || ++X.n > 400) {
      if (X.n > 400 || S.secure) X.over = true;
      return;
    }
    X.over = true;
    task(c, "call", [
      { ...go(legs(s), L.ay(s.a, legs(s)), 90), act: `On the way to ${p.seat}` },
      wait(between(S, 25, 50), X.ask, "", face(s)),
      { done: "settled", id: p.id, how: V },
    ]);
  }
}
export function settledIt(S, id, how) {
  const p = person(S, id);
  if (!seated(p)) return;
  if (how == "recline") p.rec = false;
  p.on = null;
  p.k = "rest";
  p.act = how == "recline" ? "Putting the seat up again" : "Sitting on both feet";
  p.left = 80;
}
// ---------- getting ready for the night ----------
// The first time somebody settles down to sleep on a flight through the night, in a seat that does not lie flat: some brush their teeth first, and most do
// something or other. mask is 1 for something over the eyes, and neck 1 for a pillow round the neck. Gives whether they are at it
export function forTheNight(S, p) {
  if (p.settled || p.child || !(S.total > 290) || S.stage != "cruise" || seatOf(S, p).suite || p.k == "sleep") return false;
  p.settled = true;
  const own = period(S) ? 0.5 : 1;
  p.mask = rnd(S) < 0.34 * own ? 1 : 0;
  p.neck = !period(S) && rnd(S) < 0.3 ? 1 : 0;
  const teeth = rnd(S) < 0.34 && canGoUp(S) && S.toGo > 120;
  p.k = "rest";
  p.on = {
    k: "sleep",
    act: p.mask
      ? "Asleep behind an eye mask"
      : p.neck
        ? "Asleep, with a pillow round the neck"
        : pick(S, ["Asleep under the blanket", "Asleep, shoes off"]),
    left: between(S, 55, 170) * MIN,
  };
  if (teeth) {
    p.brush = true;
    p.rush = S.t + between(S, 8, 70);
    p.act = "Getting a toothbrush out of a bag";
    p.left = 170;
  } else {
    p.act = p.mask
      ? "Looking for an eye mask"
      : p.neck
        ? "Blowing up a neck pillow"
        : pick(S, [
            "Taking the shoes off for the night",
            "Setting an alarm",
            "Unfolding the blanket",
            "Turning the reading light off",
            "Folding a jumper into a pillow",
          ]);
    p.left = between(S, 35, 90);
  }
  p.short = false;
  return true;
}
export function aboardStep(S, dt) {
  S.around = (S.around || 0) + dt;
  if (S.around < 1) return;
  dt = S.around;
  S.around = 0;
  moving(S);
  nerves(S, dt);
}
