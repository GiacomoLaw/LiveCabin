import { airlineOf, HIM, wears } from "./airlines.js";
import { nameAll } from "./origins.js";
import { mixOf } from "./trips.js";

// Who is on board: names, ages, who travels with whom, and what they like to do.
const FIRST =
  "Amelia Oliver Isla George Ava Noah Mia Arthur Freya Leo Grace Theo Ella Jack Sofia Luca Marta Pablo Lucia Mateo Emma Louis Chloe Hugo Lena Felix Hanna Jonas Giulia Marco Chiara Paolo Aisha Omar Priya Arjun Yuki Haruto Mei Wei Zoe Adam Ines Tomas Klara Emil Nora Erik Fatima Yusuf Alice Henry Rosa Diego Anya Ivan Ruth Samuel Orla Finn".split(
    " ",
  );
const LAST =
  "Hughes Carter Bennett Shaw Rossi Ferrari Moreau Lefevre Garcia Torres Schmidt Weber Novak Kowalski Jensen Lindgren Murphy Walsh Khan Patel Sharma Tanaka Sato Chen Wong Okafor Mensah Silva Costa Dubois Keller Fischer Ward Ellis Price Marsh Reid Fox Lowe Grant".split(
    " ",
  );
const TOPS = [
  "#5b7db1",
  "#8a4f4f",
  "#4f7a5e",
  "#b58a4a",
  "#6d5a8c",
  "#3f4a5c",
  "#a65f7b",
  "#d0c5ae",
  "#2f6f78",
  "#77818f",
  "#c46f4a",
  "#e4e0d6",
  "#40566f",
  "#93a06a",
];
const HAIR = ["#2b211b", "#4a3426", "#6e4a2c", "#b08a4f", "#1b1a1c", "#8b8782", "#d8d2c6", "#7a3b22"];
const SKIN = ["#f0c9a8", "#e2b48f", "#c98f66", "#a06a45", "#744a31", "#f5d7bd"];
export const rnd = (S) => {
  S.seed = (S.seed + 0x6d2b79f5) | 0;
  let t = Math.imul(S.seed ^ (S.seed >>> 15), 1 | S.seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
export const pick = (S, list) => list[Math.floor(rnd(S) * list.length)];
export const between = (S, a, b) => a + (b - a) * rnd(S);
const size = (S, T) => {
  const r = rnd(S),
    i = (T.size || [0.4, 0.74, 0.86, 0.96]).findIndex((x) => r < x);
  return i < 0 ? 5 : i + 1;
};
// Fills the cabin with groups who sit together where they can
export function passengers(S, L, count) {
  const blocks = new Map();
  for (const s of L.seats) {
    // (the seats between two aisles are all together)
    const k = s.row + s.blk[0];
    blocks.set(k, [...(blocks.get(k) || []), s]);
  }
  const free = [...blocks.values()].map((list) =>
    list.sort((a, b) => (list[0].blk[0] == "M" ? b.y - a.y : Math.abs(b.y - L.ay(b.a, b.x)) - Math.abs(a.y - L.ay(a.a, a.x)))),
  );
  const smoky = S.cfg?.smoking && L.seats.some((s) => s.smoke);
  const people = [];
  let left = Math.min(count, L.seats.length),
    group = 0;
  while (left > 0) {
    // (all of them in the one class: first whose it is, by how many seats it has left, and no more of them than it has)
    const spare = free.flat(),
      cls = pick(S, spare).cls,
      mine = free.filter((b) => b[0]?.cls == cls),
      T = mixOf(S, cls),
      g = Math.min(left, size(S, T), spare.filter((s) => s.cls == cls).length);
    group++;
    const surname = pick(S, LAST),
      family = g >= 3 && rnd(S) < (T.family ?? 0.75),
      team = T.team && g > 1 && !family && rnd(S) < T.team,
      kind = g == 1 ? (rnd(S) < (T.work ?? 0.4) ? "work" : "alone") : team ? "work" : family ? "family" : g == 2 ? "couple" : "friends",
      // (those who asked for a smoking seat mostly booked while there were any)
      smokes = smoky && kind != "family" && rnd(S) < 0.46 && (mine.reduce((n, b) => n + (b[0]?.smoke ? b.length : 0), 0) >= g || rnd(S) < 0.25),
      seats = [];
    while (seats.length < g) {
      const want = g - seats.length,
        near = seats[0],
        right = smoky ? mine.filter((b) => b.length && Boolean(b[0].smoke) == smokes) : mine,
        rows = right.some((b) => b.length) ? right : mine,
        fits = rows.filter((b) => b.length && (!near || Math.abs(b[0].row - near.row) <= 1)),
        pool = fits.length ? fits : rows.filter((b) => b.length),
        best = pool.filter((b) => b.length >= want);
      const block = pick(S, best.length ? best : pool);
      seats.push(...block.splice(0, want));
    }
    seats.forEach((seat, i) => {
      const child = family && i >= 2 && !seat.exit,
        age = child
          ? Math.floor(between(S, 1, ["holiday", "home", "ski"].includes(S.cfg.trip) && S.cfg.term ? 6 : 14))
          : Math.floor(between(S, kind == "family" ? 28 : 19, kind == "family" ? 48 : 78)),
        nervous = !child && rnd(S) < 0.09;
      people.push({
        id: "p" + people.length,
        seat: seat.id,
        name: `${pick(S, FIRST)} ${family || (kind == "couple" && rnd(S) < 0.6) ? surname : pick(S, LAST)}`,
        age,
        child,
        group,
        kind,
        nervous,
        ...(smoky ? { smoker: !child && (smokes ? rnd(S) < 0.84 : kind == "family" && rnd(S) < 0.06) } : {}),
        bag: child ? false : rnd(S) < (T.bag ?? 0.72),
        sleepy: rnd(S),
        need: between(S, 0, 45),
        mood: Math.round(between(S, 62, 84)),
        why: "",
        top: pick(S, TOPS),
        hair: age > 62 ? pick(S, ["#8b8782", "#d8d2c6"]) : pick(S, HAIR),
        skin: pick(S, SKIN),
        long: rnd(S) < 0.45,
        st: "out",
        x: 0,
        y: 0,
        rot: 180,
        path: [],
        act: "",
        k: "",
        left: 0,
        had: [],
        asleep: 0,
      });
    });
    left -= g;
  }
  const R = { seed: S.seed ^ 0x3c6ef3 };
  nameAll(people, S.cfg || {}, () => rnd(R));
  return people;
}
export function crewOf(S, L) {
  const A = airlineOf(S.cfg),
    names = A.first?.split(" ") || FIRST,
    last = A.last?.match(/van \w+|\S+/g) || LAST,
    used = new Set();
  return L.team.map((T, i) => {
    let name = pick(S, names);
    for (let k = 0; used.has(name) && k < names.length; k++) name = names[(names.indexOf(name) + 1) % names.length];
    used.add(name);
    const him = HIM.has(name),
      long = rnd(S) < (him ? 0.05 : 0.8);
    return {
      id: T.id,
      crew: true,
      name: `${name} ${pick(S, last)}`,
      role: T.role,
      zone: T.zone,
      ...wears(A, i, him),
      hair: pick(S, A.hair || HAIR.slice(0, 5)),
      skin: pick(S, A.skin || SKIN),
      long,
      x: 0,
      y: 0,
      rot: 180,
      path: [],
      ops: [],
      job: "",
      act: "Getting the cabin ready",
      st: "seated",
    };
  });
}
