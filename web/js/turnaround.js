// Between two flights: the cabin is cleaned, both galleys are catered from a truck, the water and toilets are seen to, the old bags come
// off and the new ones go on, and the crew check it all. Then the same aircraft and crew board the next flight. As with the rest it is
// plain data in S.turn, moved on by turnStep.
import { budget, free, go, L_, say, sweepOps, task, wait } from "./basis.js";
import { startLoading } from "./hold.js";
import { messOf } from "./members.js";

const WATER = 360;
const FAR = 760;
const doorX = (S, id) => L_(S).doors.find((d) => d.id == id).x;
const helper = (id, name, top, x, y) => ({
  id,
  crew: true,
  staff: true,
  vest: true,
  name,
  role: name,
  top,
  hair: "#3a2a20",
  skin: ["#c98f66", "#8a5a3a", "#e2b48f", "#744a31"][id.charCodeAt(1) % 4],
  long: false,
  x,
  y,
  rot: 270,
  path: [],
  ops: [],
  job: "work",
  act: "Coming on board",
  item: "",
  st: "",
});
export function beginTurn(S) {
  const L = L_(S),
    few = budget(S);
  S.stage = "turn";
  S.door[L.board[0]] = true;
  S.turn = {
    at: S.t,
    litter: S.mess || messOf(S),
    cleaned: 0,
    rows: L.rows.length,
    staff: [],
    stop: 0,
    truck: null,
    trolleys: 0,
    // the trolleys to change at each galley: fewer where only a bar is carried
    stops: L.cater.map((c) => [c.door, few ? c.few : c.n]),
    water: 0,
    next: false,
    hold: null,
    checked: 0,
    checking: false,
    ready: false,
  };
  const door = doorX(S, L.board[0]),
    hands = few ? S.crew.length : 4 * L.aisles,
    // each has a stretch of one aisle, and the seats that are reached from it
    share = (i) => {
      const a = i % L.aisles,
        z = Math.floor(i / L.aisles),
        of = Math.ceil(hands / L.aisles),
        rows = L.rows.filter((r) => L.seats.some((s) => s.row == r.n && s.a == a)),
        n = Math.ceil(rows.length / of);
      return [a, rows.slice(z * n, (z + 1) * n)];
    };
  // (a row with more in it takes longer)
  const piles = {};
  for (const id of S.turn.litter) {
    const s = L.byId[id];
    if (s) {
      const k = s.row * 2 + s.a;
      piles[k] = (piles[k] || 0) + 1;
    }
  }
  const much = (r, a) => 0.62 + 0.16 * Math.min(8, piles[r.n * 2 + a] || 0);
  const rowsOf = (i, secs) => {
    const [a, rows] = share(i);
    return rows.flatMap((r) => [
      { ...go(r.x - 28, L.ay(a, r.x - 28)), act: `Cleaning row ${r.n}` },
      wait(secs * much(r, a), `Cleaning row ${r.n}`, "clean", 90),
      wait(secs * much(r, a), `Cleaning row ${r.n}`, "clean", 270),
      { done: "row", id: r.n, a },
    ]);
  };
  S.turn.jobs = Array.from({ length: hands }, (_, i) => share(i)[1].length).reduce((a, b) => a + b, 0);
  S.turn.did = 0;
  if (few) {
    // the crew of a budget airline do it themselves
    say(S, "Turnaround started: the crew tidy the cabin themselves", "mark");
    S.crew.forEach((c, i) => task(c, "clean", rowsOf(i, 11)));
  } else {
    say(S, "Turnaround started: the cleaners are on their way", "mark");
    const lav = (id) => {
      const l = L.lavs.find((l) => l.id == id);
      return [
        go(...l.way[0]),
        wait(
          L.lavs.length > 3 ? 55 : 90,
          `Cleaning the ${l.name} toilet`,
          "clean",
          l.way[1][1] == l.way[0][1] ? 0 : l.way[1][1] > l.way[0][1] ? 90 : 270,
        ),
      ];
    };
    for (let i = hands - 1, k = 0; i >= 0; i--, k++) {
      const c = helper("k" + i, "Cleaner", "#2f6f78", door, L.W + 50 + k * 42),
        [a, rows] = share(i),
        x0 = rows[0].x - 28,
        x1 = rows[rows.length - 1].x - 28;
      task(c, "work", [
        wait(20 + k * 5, "Coming on board"),
        ...rowsOf(i, 15),
        ...(L.toClean[i] || []).flatMap(lav),
        go(x1, L.ay(a, x1)),
        { ...go(x0, L.ay(a, x0), 15), act: "Vacuuming the aisle", item: "vacuum" },
        go(door, L.ay(0, door)),
        go(door, L.W + 80),
        { done: "off" },
      ]);
      S.turn.staff.push(c);
    }
  }
  if (S.hold.st == "stowed" && !S.hold.items.length) S.hold.st = "off";
}
// one stop of the catering truck: the used trolleys out and full ones in, one at a time
function catering(S, dt) {
  const T = S.turn,
    stop = T.stops[T.stop];
  if (!stop) return;
  const [door, n] = stop,
    x = doorX(S, door),
    C = L_(S).cater[T.stop],
    name = C.name;
  T.truck ||= { door, y: FAR, st: "come", wait: 30 };
  const t = T.truck;
  if (t.st == "come") {
    t.y = Math.max(0, t.y - 45 * dt);
    if (t.y == 0 && (t.wait -= dt) <= 0) {
      t.st = "in";
      S.door[door] = true;
      say(S, `The catering truck is at the ${name} galley`);
      const at = C.at,
        c = helper("c0", "Caterer", "#8a4f4f", x, -150),
        out = [
          [x, 40],
          [x, -120],
        ],
        into = [[x, 40], at],
        ops = [];
      for (let i = 0; i < n; i++)
        ops.push(
          { walk: into, act: "Going in for a used trolley" },
          wait(16, "Taking out a used trolley", "", C.rot),
          { walk: out, act: "Taking out a used trolley", item: "trolley" },
          wait(12, "Changing it for a full one", "", 270),
          { walk: into, act: "Bringing in a full trolley", item: "trolley" },
          wait(16, "Stowing a full trolley", "galley", C.rot),
          { done: "trolley" },
        );
      ops.push({ walk: out, act: "Finished here" }, { done: "off" });
      task(c, "work", ops);
      T.staff.push(c);
    }
  } else if (t.st == "in") {
    if (!T.staff.some((c) => c.id == "c0")) {
      t.st = "go";
      t.wait = 20;
      S.door[door] = false;
      say(S, `The ${name} galley is catered, ${n} ${n == 1 ? "trolley" : "trolleys"} changed`);
    }
  } else if ((t.wait -= dt) <= 0 && (t.y += 45 * dt) >= FAR) {
    T.truck = null;
    T.stop++;
  }
}
// told when one of them has finished something
export function turnDone(S, c, o) {
  const T = S.turn;
  if (!T) return;
  if (o.done == "row") {
    const L = L_(S);
    T.did++;
    T.cleaned = T.did >= T.jobs ? T.rows : Math.floor((T.did / T.jobs) * T.rows);
    T.litter = T.litter.filter((id) => !(L.byId[id].row == o.id && L.byId[id].a == o.a));
    if (T.did == T.jobs) say(S, "The cabin is clean");
  }
  if (o.done == "trolley") T.trolleys++;
  if (o.done == "checked") T.checked++;
  if (o.done == "off") T.staff = T.staff.filter((x) => x != c);
}
export const catered = (T) => T.stop >= T.stops.length;
export const trolleysOf = (T) => T.stops.reduce((a, s) => a + s[1], 0);
// whether there is still something being done
export const turnBusy = (S) => S.stage == "turn" && !(S.turn.ready && ["off", "stowed"].includes(S.hold.st) && !S.turn.hold);
export function turnStep(S, dt) {
  const T = S.turn;
  catering(S, dt);
  if (T.water < WATER && (T.water += dt) >= WATER) say(S, "The water is filled and the toilets are emptied");
  // the new bags go on as soon as the old ones are off
  if (T.hold && S.hold.st == "off") {
    S.hold = T.hold;
    T.hold = null;
    if (startLoading(S)) say(S, "The bags for the next flight are being loaded");
  }
  const done = T.cleaned >= T.rows && !T.staff.length && catered(T);
  if (done && !T.checking && S.crew.every((c) => free(c) || c.job != "clean")) {
    T.checking = true;
    for (const c of S.crew) task(c, "check", [...sweepOps(S, c, "Checking the cabin is ready", 9), { done: "checked" }]);
  }
  if (T.checking && !T.ready && T.checked >= S.crew.length && T.water >= WATER) {
    T.ready = true;
    say(S, T.next ? "The cabin is ready for boarding" : "The cabin is ready, and waits for its next flight", "mark");
  }
  if (T.ready && T.next && !T.hold) {
    S.stage = "waiting";
    S.turn = null;
    for (const c of S.crew) task(c, "", []);
    return;
  }
  for (const c of S.crew)
    if (free(c)) {
      const post = L_(S).posts[c.id],
        j = L_(S).jumps[c.id];
      task(
        c,
        "break",
        !T.ready && c.id == "cc1" && !catered(T)
          ? [go(post.x, post.y), wait(60, "Checking the catering against the list", "galley", post.rot)]
          : [
              go(j.x, j.y),
              wait(60, c.id == "cc2" ? "Reading through the next flight's passengers" : "Having a break before the next flight", "sit", j.rot),
            ],
      );
    }
}
// moved off before it was all done
export function endTurn(S) {
  if (S.turn.hold) S.hold = S.turn.hold;
  S.turn = null;
  S.door = {};
  for (const c of S.crew) task(c, "", []);
}
