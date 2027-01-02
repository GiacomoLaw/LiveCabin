// The pilots: at the controls, out to the toilet with one of the crew on the flight deck while they are gone, and on a long flight taking turns
// to rest. Plain data in S.pilots, moved on by pilotStep (cabin.js). place is where each belongs: 0 and 1 at the controls, 2 and 3 on the
// seats behind them, "eng" the flight engineer's, and "rest" in the bunk
import { airlineOf, HIM } from "./airlines.js";
import { free, go, L_, MIN, say, task, UP, wait, walk } from "./basis.js";
import { above, ABOVE } from "./layout.js";
import { cast } from "./lines.js";
import { between, pick, rnd } from "./people.js";

const HAIR = ["#2b211b", "#4a3426", "#6e4a2c", "#1b1a1c", "#8b8782", "#3a2a20"];
const SKIN = ["#f0c9a8", "#e2b48f", "#c98f66", "#a06a45", "#f5d7bd"];
const GIRLS = ["Charlotte", "Helen", "Anna", "Claire", "Laura", "Ruth", "Maria", "Nina"];
const BOYS = ["James", "Daniel", "Mark", "Peter", "Andrew", "Simon", "Martin", "Stefan"];
const LAST = ["Harding", "Lloyd", "Weber", "Marsh", "Novak", "Reid", "Keller", "Ellis"];
const LIKE = [
  "Has flown this route more often than they can count",
  "Used to fly gliders, and still does",
  "Always has a good word for the crew",
  "Writes the weather down by hand",
  "Never lands without a coffee first",
  "Has wanted to do this since the age of six",
  "Takes a photograph of every sunrise",
  "Knows the name of every mountain on the way",
];
// how many there are: two, one more on a flight of over eight hours, and a second crew on one of over thirteen
const relief = (S) => (L_(S).aisles > 1 && S.cfg.mins > 780 ? 2 : L_(S).aisles > 1 && S.cfg.mins > 480 ? 1 : 0);
// where the seats are, the door, and the way out to it
function deckOf(L) {
  if (L.flightDeck) return L.flightDeck;
  if (L.upper)
    return (L.flightDeck = {
      deck: 1,
      mid: 305,
      at: { 0: [514, 367, 180], 1: [514, 243, 180], eng: [640, 210, 270], 2: [684, 401, 180], 3: [684, 401, 180] },
      lane: 590,
      door: [780, 305],
    });
  const [[x, a], [, b]] = L.pilots,
    m = (a + b) / 2,
    far = L.cockpit[0] - 36;
  return (L.flightDeck = {
    deck: 0,
    mid: m,
    at: {
      0: [x, a, 180],
      1: [x, b, 180],
      2: [Math.min(x + 92, far), m + 64, 180],
      3: [Math.min(x + 92, far), m - 64, 180],
      ...(L.engineer ? { eng: [x + 68, m - 56, 270] } : {}),
    },
    lane: x + 50,
    door: [L.cockpit[0], L.cockpit[1]],
  });
}
export function flightCrew(S) {
  // (by chances of their own, so that the rest of the flight is as it would have been)
  const R = { seed: (S.seed ^ 0x51f7a3) | 0 },
    L = L_(S),
    A = airlineOf(S.cfg),
    own = A.first?.split(" "),
    last = A.last?.match(/van \w+|\S+/g) || LAST,
    D = deckOf(L),
    used = new Set(S.crew.map((c) => c.name)),
    her = own?.filter((n) => !HIM.has(n)),
    him = own?.filter((n) => HIM.has(n));
  const roles = [
      "Captain",
      "First officer",
      ...(L.upper || L.engineer ? ["Flight engineer"] : []),
      ...["Relief pilot", "Relief pilot"].slice(0, relief(S)),
    ],
    list = [];
  const woman =
    cast({ deck: true, him: HIM.has(S.crew[0]?.name.split(" ")[0]), us: ["rp747", "aa990"].includes(S.cfg.layout), seed: S.luck ?? S.seed })[1] ==
    "f";
  roles.forEach((role, i) => {
    const f = i ? rnd(R) < 0.2 : woman,
      names = f ? (her?.length ? her : GIRLS) : him?.length ? him : BOYS;
    let name;
    for (let k = 0; k < 20; k++) {
      name = `${pick(R, names)} ${pick(R, last)}`;
      if (!used.has(name)) break;
    }
    used.add(name);
    const place = role == "Flight engineer" ? "eng" : role == "Relief pilot" ? i - (L.upper || L.engineer ? 1 : 0) : i,
      [x, y, rot] = D.at[place];
    list.push({
      id: "pi" + i,
      crew: true,
      pilot: true,
      name,
      role,
      years: Math.round(role == "Captain" ? between(R, 14, 33) : between(R, 2, 15)),
      trait: pick(R, LIKE),
      top: "#e9ecf2",
      hair: pick(R, HAIR),
      skin: pick(R, SKIN),
      long: f,
      x,
      y,
      rot,
      deck: D.deck,
      place,
      path: [],
      route: [],
      item: "sit",
      act: "",
      hidden: false,
      next: 0,
    });
  });
  return list;
}
const short = (p) =>
  p.role == "Captain"
    ? "the captain"
    : p.role == "First officer"
      ? "the first officer"
      : p.role == "Flight engineer"
        ? "the flight engineer"
        : "the relief pilot";
const Short = (p) => short(p).replace("the ", "The ");
const seatedAct = (S, p) =>
  p.place === "rest"
    ? "Asleep in the pilots' bunk"
    : p.place === 2 || p.place === 3
      ? "Keeping an eye on things from the seat behind"
      : p.place == "eng"
        ? "Watching the engines and the fuel"
        : ["waiting", "boarding"].includes(S.stage)
          ? "Setting up for the flight"
          : S.stage == "ready"
            ? "Ready to go"
            : ["taxi", "taxiin"].includes(S.stage)
              ? "Taxiing"
              : S.stage == "takeoff"
                ? "Taking off"
                : S.stage == "climb"
                  ? "Watching the climb"
                  : S.stage == "cruise"
                    ? p.place
                      ? "Talking to the next controller"
                      : "Keeping an eye on the flight"
                    : S.stage == "descent"
                      ? "On the way down"
                      : S.stage == "approach"
                        ? "Flying the approach"
                        : "Finishing the paperwork";
const settled = (S, p) => {
  const D = deckOf(L_(S)),
    at = D.at[p.place];
  p.route = [];
  p.path = [];
  p.deck = D.deck;
  p.hidden = p.place === "rest";
  [p.x, p.y, p.rot] = at || [...D.door, 180];
  p.item = at ? "sit" : "";
  p.act = seatedAct(S, p);
};
// a route is a line of paths, and between them { to, deck } where the stairs are taken
function onWay(p, dt) {
  while (true) {
    if (p.path.length) {
      if (!walk(p, dt, 78)) return false;
      dt = 0;
    }
    const r = p.route.shift();
    if (!r) return true;
    if (r.to) {
      [p.x, p.y] = r.to;
      p.deck = r.deck;
    } else p.path = r.map((x) => [...x]);
  }
}
const send = (p, act, ...route) => {
  p.item = "";
  p.act = act;
  p.path = [];
  p.route = route.filter((r) => r.to || r.length);
};
const toDoor = (D) => [[D.lane, D.mid], D.door];
const toSeat = (D, n) => [[D.lane + (n > 1 ? 20 : 0), D.mid], D.at[n].slice(0, 2)];
// ---------- a few minutes away ----------
// the toilet nearest the flight deck, and the way there
function lavFor(L) {
  const up = L.upper && L.lavs.find((l) => above(l.x));
  if (up) return up;
  const x = L.cockpit[0];
  return L.lavs.filter((l) => !above(l.x)).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0];
}
function wayTo(L, l) {
  const D = deckOf(L),
    up = above(l.x),
    way = l.way.map(([x, y]) => [x - (up ? ABOVE : 0), y]);
  if (up) return [[...toDoor(D), L.upper.head, ...way]];
  const from = L.upper ? L.upper.foot : L.cockpit,
    on = [...L.to({ x: from[0], y: from[1] }, ...way[0]), ...way.slice(1)];
  return L.upper ? [[...toDoor(D), L.upper.head], { to: L.upper.foot, deck: 0 }, on] : [[...toDoor(D), ...on]];
}
function wayBack(L, l, n) {
  const D = deckOf(L),
    up = above(l.x),
    [w, ...rest] = l.way.map(([x, y]) => [x - (up ? ABOVE : 0), y]);
  if (up) return [[w, L.upper.head, D.door, ...toSeat(D, n)]];
  const home = L.to({ x: w[0], y: w[1] }, ...(L.upper ? L.upper.foot : L.cockpit));
  return L.upper ? [[w, ...home], { to: L.upper.head, deck: 1 }, [D.door, ...toSeat(D, n)]] : [[w, ...home, ...toSeat(D, n)]];
}
const calm = (S) => S.stage == "cruise" && S.free && !S.belts && !S.rough && !S.secure && !S.told[40] && S.toGo > 50;
function outings(S, L) {
  const O = S.outing;
  if (!O) {
    // (nobody is out with a trolley or with plates, and everyone is where they belong)
    if (!calm(S) || S.svc || S.carts.length || S.fine?.k || S.shift || S.pilots.some((p) => p.route.length || p.path.length)) return;
    const p = S.pilots.find((p) => p.place !== "rest" && S.t > p.next);
    if (!p) return;
    const lav = lavFor(L);
    if (!lav || S.lavs[lav.id]) return;
    const c = S.crew
      .filter(
        (c) =>
          !c.cart && !c.hidden && !c.deck && (c.job == "idle" || free(c)) && !["service", "hand", "jump", "bunk", "deck", "call"].includes(c.job),
      )
      .sort((a, b) => Math.abs(a.x - L.cockpit[0]) - Math.abs(b.x - L.cockpit[0]))[0];
    if (!c) return;
    task(c, "deck", [
      { ...go(...L.cockpit, 85), act: "Asked to come to the flight deck" },
      wait(1e9, `On the flight deck, while ${short(p)} is out`, L.upper ? "up" : "", 180),
    ]);
    S.outing = { who: p.id, c: c.id, lav: lav.id, st: 1, t: 0 };
    return;
  }
  const p = S.pilots.find((q) => q.id == O.who),
    c = S.crew.find((q) => q.id == O.c),
    lav = L.lavs.find((l) => l.id == O.lav),
    over = S.belts || S.rough || S.secure,
    home = () => {
      O.st = 4;
      send(p, "Going back to the flight deck", ...wayBack(L, lav, p.place));
    };
  const done = () => {
    if (c?.job == "deck") task(c, "", []);
    p.next = S.t + between(S, 110, 210) * MIN;
    for (const q of S.pilots) q.next = Math.max(q.next, S.t + between(S, 18, 40) * MIN);
    S.outing = null;
  };
  if (O.st == 1) {
    if (over || c.job != "deck") return done();
    if (c.path.length || !(c.ops[0]?.wait > 0)) return;
    // (until whoever is in there has come out, and not forever)
    if (S.lavs[lav.id]) {
      if ((O.t += O.dt) > 600) done();
      return;
    }
    S.lavs[lav.id] = p.id;
    O.st = 2;
    send(p, "Out of the flight deck for a few minutes", ...wayTo(L, lav));
    say(S, `${Short(p)} is out for a few minutes, and ${c.name.split(" ")[0]} is on the flight deck meanwhile`, "life");
  } else if (O.st == 2) {
    if (onWay(p, O.dt)) {
      p.hidden = true;
      p.act = "In the lavatory";
      O.st = 3;
      O.t = between(S, 90, 190);
    }
  } else if (O.st == 3) {
    if (over) O.t = Math.min(O.t, 20);
    if ((O.t -= O.dt) <= 0) {
      p.hidden = false;
      S.lavs[lav.id] = null;
      home();
    }
  } else if (onWay(p, O.dt)) {
    settled(S, p);
    done();
  }
}
// ---------- taking turns ----------
// whose turn it is to rest: with three, one after another with the captain in the middle; with four, two and two
function resting(S) {
  const list = S.pilots.filter((p) => p.place !== "eng"),
    n = list.length;
  if (n < 3 || !UP.includes(S.stage) || !(S.total > 400)) return [];
  const e = S.total - S.toGo,
    from = 35,
    to = S.total - 75;
  if (e < from || e > to) return [];
  const turns =
    n == 3
      ? [[2], [0], [1]]
      : [
          [2, 3],
          [0, 1],
        ];
  return turns[Math.min(turns.length - 1, Math.floor(((e - from) / (to - from)) * turns.length))].map((i) => list[i].id);
}
function places(S, rest) {
  const list = S.pilots.filter((p) => p.place !== "eng"),
    here = list.filter((p) => !rest.includes(p.id)),
    out = {},
    spare = here.filter((p) => p != list[0] && p != list[1]);
  for (const i of [0, 1]) {
    const p = here.includes(list[i]) ? list[i] : spare.shift();
    if (p) out[p.id] = i;
  }
  spare.forEach((p, i) => (out[p.id] = 2 + i));
  for (const id of rest) out[id] = "rest";
  return out;
}
function turns(S, L) {
  const D = deckOf(L),
    T = S.shift,
    move = (p, n, act) => {
      const was = p.place;
      p.place = n;
      p.hidden = false;
      send(p, act, n === "rest" ? toDoor(D) : was === "rest" ? toSeat(D, n) : [[D.lane, D.mid], D.at[n].slice(0, 2)]);
    };
  if (!T) {
    if (S.outing || S.rough) return;
    const rest = resting(S),
      want = places(S, rest);
    if (S.pilots.every((p) => p.place === "eng" || want[p.id] === p.place)) return;
    // those who are back first, and behind the others until they have been told everything
    const back = S.pilots.filter((p) => p.place === "rest" && want[p.id] !== "rest"),
      spots = [2, 3].filter((n) => !S.pilots.some((p) => p.place === n));
    back.forEach((p, i) => move(p, spots[i] ?? 2, "Back from a rest"));
    S.shift = { want, left: back.length ? 150 : 5, st: 1 };
    return;
  }
  let all = true;
  for (const p of S.pilots)
    if (p.route.length || p.path.length) {
      if (onWay(p, T.dt)) settled(S, p);
      else all = false;
    }
  if (!all) return;
  if (T.st == 1) {
    for (const p of S.pilots) if (p.place !== "rest" && p.place !== "eng") p.act = "Going over how the flight is doing";
    if ((T.left -= T.dt) > 0) return;
    T.st = 2;
    const off = S.pilots.filter((p) => T.want[p.id] === "rest" && p.place !== "rest");
    for (const p of S.pilots) {
      const n = T.want[p.id];
      if (n != null && n !== p.place) move(p, n, n === "rest" ? "Going for a rest" : "Changing seats");
    }
    if (off.length)
      say(
        S,
        `${off.map(Short).join(" and ").replace("The relief pilot and The relief pilot", "The relief pilots").replace(" and The", " and the")} ${off.length > 1 ? "go" : "goes"} for a rest in the bunk`,
        "life",
      );
  } else {
    S.shift = null;
    for (const p of S.pilots) settled(S, p);
  }
}
// everyone back where they belong at once
function home(S) {
  const O = S.outing;
  if (O) {
    if (S.lavs[O.lav] == O.who) S.lavs[O.lav] = null;
    const c = S.crew.find((q) => q.id == O.c);
    if (c?.job == "deck") task(c, "", []);
  }
  S.outing = S.shift = null;
  const want = places(S, []);
  for (const p of S.pilots) {
    if (want[p.id] != null) p.place = want[p.id];
    settled(S, p);
  }
}
export function pilotStep(S, dt) {
  if (!S.pilots?.length) return;
  const L = L_(S);
  if (!UP.includes(S.stage)) {
    if (S.outing || S.shift || S.pilots.some((p) => p.place === "rest" || p.path.length)) home(S);
    if (S.deckOf != S.stage) {
      S.deckOf = S.stage;
      for (const p of S.pilots) settled(S, p);
    }
    return;
  }
  if (S.deckOf != S.stage) {
    S.deckOf = S.stage;
    for (const p of S.pilots) if (!p.path.length && !p.route.length && p.item == "sit") p.act = seatedAct(S, p);
    // (the first of them some time into the cruise, and not on a short flight)
    if (S.stage == "cruise")
      S.pilots.forEach((p, i) => {
        p.next ||= S.t + (S.total < 100 ? 1e9 : between(S, 25, 60) * MIN + i * 35 * MIN);
      });
  }
  if (S.outing) S.outing.dt = dt;
  if (S.shift) S.shift.dt = dt;
  turns(S, L);
  outings(S, L);
}
