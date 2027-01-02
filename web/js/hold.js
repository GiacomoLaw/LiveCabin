// The hold under the cabin: bags and cargo brought out on dollies, up the loaders at the doors on the right-hand side,
// stowed from the far end of each compartment towards its door, and taken off again at the other end.
import { L_ } from "./basis.js";
import { LAYOUTS } from "./layout.js";
import { between, pick, rnd } from "./people.js";
import { checkedOf, tripOf } from "./trips.js";

export const TOP = 58;
export const BOTTOM = 312; // the sides of the hold, in the cabin's own centimetres
export const LOADS = { loose: "Loose bags, by belt loader", uld: "Containers (LD3-45), by high loader" };
export const COMPS = [
  { id: "fwd", name: "Forward hold", no: "1", x0: 384, x1: 872, door: 480, w: 182 },
  { id: "aft", name: "Aft hold", no: "3 and 4", x0: 1436, x1: 2180, door: 1760, w: 182 },
  { id: "bulk", name: "Bulk hold", no: "5", x0: 2200, x1: 2476, door: 2392, w: 95 },
];
// the 747's: containers two abreast in the lower holds, which is all they took, and the loose things in the bulk hold behind
export const COMPS747 = [
  { id: "fwd", name: "Forward hold", no: "1 and 2", x0: 1080, x1: 2370, door: 1240, w: 264 },
  { id: "aft", name: "Aft hold", no: "3 and 4", x0: 3180, x1: 4310, door: 4170, w: 264 },
  { id: "bulk", name: "Bulk hold", no: "5", x0: 4350, x1: 4810, door: 4640, w: 112 },
];
// and the 777s' in the same way
const at777 = (f1, a0, a1, b0, b1) => [
  { id: "fwd", name: "Forward hold", no: "1 and 2", x0: 900, x1: f1, door: 1060, w: 264 },
  { id: "aft", name: "Aft hold", no: "3 and 4", x0: a0, x1: a1, door: a1 - 160, w: 264 },
  { id: "bulk", name: "Bulk hold", no: "5", x0: b0, x1: b1, door: b0 + 200, w: 112 },
];
export const HOLDS = { a320: COMPS, b747: COMPS747, b77w: at777(2440, 3980, 5280, 5310, 5690), b772: at777(2020, 3450, 4410, 4440, 4820) };
// which there are, and the sides of the hold
const kindOf = (S) => LAYOUTS[S.cfg.layout]?.aircraft || "a320";
const jumbo = (S) => L_(S).aisles > 1;
export const compsOf = (S) => HOLDS[kindOf(S)] || L_(S).holds;
// the containers: how far apart, how deep and how long, and the letters on them. The regional ones carry everything loose
const canOf = (S) => L_(S).can || (jumbo(S) ? [160, 246, 236, kindOf(S) == "b747" ? "AVE" : "AKE"] : [160, 254, 236, "AKH"]);
export const sides = (S) => ({ a320: [TOP, BOTTOM], b747: [58, 552] })[kindOf(S)] || L_(S).sides || (L_(S).kin ? [TOP, BOTTOM] : [48, 542]);
const COLOURS = ["#28313f", "#28313f", "#3b4a66", "#7b2f39", "#56606e", "#2f6f78", "#a0523d", "#6d5a8c", "#b58a4a", "#d0c5ae", "#4f7a5e", "#c46f4a"];
const FREIGHT = ["Mail", "Machine parts", "Fresh flowers", "Medical supplies", "Seafood on ice", "Newspapers", "Electronics", "Clothing"];
export const DOLLY = -205; // where the dollies stand, out from the door
// the places in a compartment, the ones furthest from its door first, three high for loose bags
function slots(c, wide, deep, high, [TOP, BOTTOM]) {
  if (!c) return [];
  const out = [],
    n = Math.floor((c.x1 - c.x0) / wide),
    m = Math.floor((BOTTOM - TOP) / deep);
  for (let i = 0; i < n; i++)
    for (let j = 0; j < m; j++)
      for (let k = 0; k < high; k++) out.push({ x: c.x0 + (i + 0.5) * ((c.x1 - c.x0) / n), y: TOP + (j + 0.5) * ((BOTTOM - TOP) / m), k });
  // (stacked column by column, with the lower ones in first)
  return out.sort((a, b) => Math.round(Math.abs(b.x - c.door) - Math.abs(a.x - c.door)) || b.y - a.y || a.k - b.k);
}
export function load(S) {
  const T = tripOf(S),
    cfg = S.cfg,
    big = jumbo(S),
    at = sides(S),
    comp = (id) => compsOf(S).find((c) => c.id == id),
    items = [],
    uld = big || (cfg.load == "uld" && Boolean(L_(S).kin)),
    can = canOf(S),
    add = (x) => items.push({ id: "h" + items.length, st: "wait", path: [], ...x });
  // most grown-ups check a bag in, and some of them something odder
  const adults = S.people.filter((p) => !p.child),
    want = cfg.bags ?? Math.round(adults.length * checkedOf(S)),
    order = adults
      .map((p) => [rnd(S) + (cfg.mins && p.kind == "work" ? 0.45 : 0), p])
      .sort((a, b) => a[0] - b[0])
      .map((x) => x[1]),
    bags = [];
  for (let i = 0; i < want && adults.length; i++) {
    const p = order[i % order.length],
      odd = i < order.length && rnd(S) < (T.odd?.[0] ?? 0.035);
    bags.push({
      what: odd
        ? pick(S, T.odd?.[1] || ["Golf clubs", "Guitar case", "Pair of skis", "Surfboard bag"])
        : pick(S, ["Suitcase", "Suitcase", "Suitcase", "Holdall", "Rucksack"]),
      odd,
      kg: Math.round(between(S, 9, 23)),
      who: p.id,
      colour: pick(S, COLOURS),
      w: 56,
      h: 38,
    });
  }
  const last = S.people
    .filter((p) => (p.child && p.age < 4) || p.lap)
    .map((p) => ({ what: "Pushchair", odd: true, kg: Math.round(between(S, 6, 11)), who: p.id, colour: "#56606e", w: 58, h: 36 }));
  if (S.people.length > 40 && rnd(S) < 0.3) {
    const p = pick(S, adults);
    last.push({
      what: pick(S, ["Dog in a travel crate", "Cat in a carrier"]),
      pet: true,
      odd: true,
      kg: Math.round(between(S, 8, 32)),
      who: p.id,
      colour: "#b9bec6",
      w: 58,
      h: 42,
    });
  }
  const cargo = [];
  for (let kg = Math.max(0, cfg.cargo ?? 900); kg > 0;) {
    const n = Math.min(kg, Math.round(between(S, 45, 120)));
    cargo.push({ what: pick(S, FREIGHT), cargo: true, kg: Math.max(1, n), colour: pick(S, ["#b98d57", "#c9a26d", "#a57b48"]), w: 58, h: 44 });
    kg -= n;
  }
  if (uld) {
    // the containers are packed in the terminal, cargo in the forward ones
    const place = [
        ...slots(comp("aft"), can[0], can[1], 1, at).map((s) => ["aft", s]),
        ...slots(comp("fwd"), can[0], can[1], 1, at).map((s) => ["fwd", s]),
      ],
      cans = [];
    const fill = (list, what, most) => {
      for (let i = 0; i < list.length;) {
        const inside = [];
        let kg = 0;
        while (i < list.length && inside.length < most && kg + list[i].kg < 1500) {
          kg += list[i].kg;
          inside.push(list[i++]);
        }
        if (!inside.length) inside.push(list[i++]);
        cans.push({ what, n: inside.length, kg: 80 + inside.reduce((a, x) => a + x.kg, 0), cargo: what != "Bags" });
      }
    };
    fill(
      bags.filter((b) => !b.odd),
      "Bags",
      38,
    );
    fill(cargo, "Cargo", 24);
    // (in the big ones the cargo goes forward and the bags aft, to balance)
    if (big) {
      const fwd = place.filter((x) => x[0] == "fwd"),
        aft = place.filter((x) => x[0] == "aft"),
        ordered = cans.map((c) => (c.cargo ? fwd.shift() || aft.shift() : aft.shift() || fwd.shift()));
      place.splice(0, place.length, ...ordered.filter(Boolean));
    }
    cans
      .slice(0, place.length)
      .forEach((c, i) =>
        add({
          ...c,
          uld: true,
          colour: "#aeb7c2",
          w: 146,
          h: can[2],
          comp: place[i][0],
          to: place[i][1],
          code: `${can[3]} ${10000 + Math.floor(rnd(S) * 89999)}`,
        }),
      );
    last.unshift(...bags.filter((b) => b.odd));
  } else {
    // two thirds of the bags go aft, the cargo and the rest forward
    const fwd = slots(comp("fwd"), 61, 50, 3, at),
      aft = slots(comp("aft"), 61, 50, 3, at),
      put = (x, first, other) => {
        const at = first.shift(),
          to = at || other.shift();
        if (to) add({ ...x, comp: at ? (first == fwd ? "fwd" : "aft") : first == fwd ? "aft" : "fwd", to });
      };
    for (const x of cargo) put(x, fwd, aft);
    bags.forEach((b, i) => put(b, i % 3 ? aft : fwd, i % 3 ? fwd : aft));
  }
  // (what goes in last has a place of its own behind, or on the smaller ones what is left of the aft hold)
  const own = comp("bulk") ? "bulk" : "aft",
    bulk = slots(comp(own), 64, 50, own == "bulk" ? 2 : 3, at).filter(
      (s) => own == "bulk" || !items.some((x) => x.comp == "aft" && x.to.x == s.x && x.to.y == s.y && x.to.k == s.k),
    );
  for (const x of last) if (bulk.length) add({ ...x, comp: own, to: bulk.shift() });
  return { st: "wait", items, next: {}, doors: {}, uld };
}
export function startLoading(S) {
  if (S.hold.st != "wait") return false;
  S.hold.st = "loading";
  for (const c of compsOf(S)) S.hold.doors[c.id] = S.hold.items.some((x) => x.comp == c.id);
  return true;
}
function carry(x, dt, speed) {
  let left = speed * dt;
  while (x.path.length && left > 0) {
    const [a, b] = x.path[0],
      d = Math.hypot(a - x.x, b - x.y),
      can = Math.min(left, d);
    if (d > 0) {
      x.x += ((a - x.x) / d) * can;
      x.y += ((b - x.y) / d) * can;
    }
    if (can >= d - 1e-6) x.path.shift();
    else break;
    left -= can;
  }
  return !x.path.length;
}
// The bags of whoever did not turn up come off again before the aircraft may leave. From a container, that is brought back out and opened
export function offload(S, who, say) {
  const H = S.hold,
    list = H.uld ? H.items.filter((x) => x.uld && !x.cargo).slice(-1) : H.items.filter((x) => who.includes(x.who));
  if (!list.length) return say("They had checked nothing in");
  H.off = { list: list.map((x) => x.id), n: list.length };
  say(
    H.uld
      ? "The container with their bags in has to come out"
      : `${list.length == 1 ? "Their bag has" : `Their ${list.length} bags have`} to come off`,
  );
}
function pullOff(S, dt, say) {
  const H = S.hold,
    O = H.off,
    x = H.items.find((x) => x.id == O.list[0]),
    c = x && compsOf(S).find((c) => c.id == x.comp),
    mid = (sides(S)[0] + sides(S)[1]) / 2;
  if (!x || !c) {
    H.off = null;
    return;
  }
  H.doors = { [c.id]: true };
  const b = [c.door, mid - (x.uld ? 0 : 70)],
    a = [c.door, DOLLY],
    to = [x.to.x, x.to.y];
  if (!O.st) {
    O.st = "out";
    O.wait = 25;
    x.st = "in";
  }
  if ((O.wait -= dt) > 0) return;
  if (x.st == "in" && O.st == "out") {
    x.st = "go";
    x.path = [[to[0], b[1]], b, a];
  }
  if (!carry(x, dt, x.uld ? 16 : 62)) return;
  if (O.st == "out" && x.uld) {
    O.st = "back";
    O.wait = 90;
    x.n--;
    x.kg -= 16;
    x.path = [b, [to[0], b[1]], to];
    return;
  }
  x.st = x.uld ? "in" : "out";
  O.list.shift();
  O.st = null;
  if (O.list.length) return;
  H.off = null;
  H.doors = {};
  say(x.uld ? "The bag is out, and the hold is closed again" : `${O.n == 1 ? "The bag is" : "The bags are"} off, and the hold is closed again`);
}
// The aircraft moves: the hold is closed, and nothing more goes in. What was not in yet is left behind. (Where loading never began, as when this was
// opened on the way to the runway, all of it is on board)
export function shut(S, say, all = S.hold.st == "wait") {
  const H = S.hold;
  if (!["wait", "loading"].includes(H.st)) return;
  const left = all ? [] : H.items.filter((x) => x.st == "wait" || (x.st == "go" && x.path.length > 1));
  H.items = H.items.filter((x) => !left.includes(x));
  for (const x of H.items) Object.assign(x, { st: "in", x: x.to.x, y: x.to.y, path: [] });
  Object.assign(H, { st: "stowed", doors: {}, off: null, left: left.length });
  if (left.length) say(`The hold is closed. ${left.length == 1 ? "One piece was" : `${left.length} pieces were`} left behind`, "mark");
}
// moves the loading on. say(text, kind) writes in the log; moving is whether the aircraft has left the gate
export function stepHold(S, dt, say, { moving, parked }) {
  const H = S.hold;
  if (moving && ["wait", "loading"].includes(H.st)) return shut(S, say);
  if (H.st == "stowed" && parked) {
    if ((H.wait = (H.wait || 0) + dt) < 45) return;
    H.st = "unloading";
    H.next = {};
    for (const c of compsOf(S)) H.doors[c.id] = H.items.some((x) => x.comp == c.id);
    if (H.items.length) say("The hold doors are open and the bags are coming off", "mark");
  }
  if (H.off && H.st == "stowed") pullOff(S, dt * (S.cfg.quick ? 2.5 : 1), say);
  if (H.st != "loading" && H.st != "unloading") return;
  dt *= S.cfg.quick ? 2.5 : 1;
  const on = H.st == "loading";
  for (const c of compsOf(S)) {
    if (!H.doors[c.id]) continue;
    H.next[c.id] = (H.next[c.id] ?? (on ? 12 : 4)) - dt;
    const mine = H.items.filter((x) => x.comp == c.id),
      waiting = mine.filter((x) => x.st == (on ? "wait" : "in"));
    if (H.next[c.id] <= 0 && waiting.length && !(waiting[0].uld && mine.some((x) => x.st == "go"))) {
      const x = on ? waiting[0] : waiting[waiting.length - 1],
        a = [c.door, DOLLY],
        b = [c.door, (sides(S)[0] + sides(S)[1]) / 2 - (x.uld ? 0 : 70)],
        to = [x.to.x, x.to.y];
      if (on) Object.assign(x, { x: a[0], y: a[1] });
      x.st = "go";
      x.path = on ? [b, [to[0], b[1]], to] : [[to[0], b[1]], b, a];
      H.next[c.id] = x.uld ? 130 : between(S, 9, 17);
    }
    let busy = false;
    for (const x of mine)
      if (x.st == "go") {
        busy = true;
        if (carry(x, dt, x.uld ? 10 : 78)) x.st = on ? "in" : "out";
      }
    if (!busy && !waiting.length) {
      H.doors[c.id] = false;
      say(`${c.name} ${on ? "loaded" : "empty"}, door closed`);
    }
  }
  if (compsOf(S).every((c) => !H.doors[c.id])) {
    H.st = on ? "stowed" : "off";
    H.wait = 0;
    if (H.items.length)
      say(
        on ? `Loading complete, ${Math.round(weights(S).kg).toLocaleString("en-GB")} kg in the hold` : "Everything is off, on its way to the belt",
        "mark",
      );
  }
}
export function weights(S) {
  const H = S.hold,
    r = { kg: 0, all: 0, n: 0, of: H.items.length, by: {} };
  for (const c of compsOf(S)) r.by[c.id] = 0;
  for (const x of H.items) {
    r.all += x.kg;
    if (x.st == "in") {
      r.kg += x.kg;
      r.n++;
      r.by[x.comp] += x.kg;
    }
  }
  return r;
}
export const whereIs = (x) =>
  ({
    wait: "On the dolly, waiting to go in",
    go: "On the loader",
    in: `Stowed in the ${{ fwd: "forward", aft: "aft", bulk: "bulk" }[x.comp]} hold`,
    out: "Off the aircraft",
  })[x.st];
