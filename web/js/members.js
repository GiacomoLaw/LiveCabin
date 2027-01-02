// Who flies a lot, and what it gets them; something for the children to do; those with the next flight to catch, off before everybody else; and
// the state the cabin is left in, with what was left behind in it. Plain data in S and in the passengers, moved on by membersStep (cabin.js)
import { pa } from "./announcements.js";
import { budget, cheer, face, firstName, free, go, L_, legs, MIN, period, person, reseated, say, seated, seatOf, task, wait } from "./basis.js";
import { between, pick, rnd } from "./people.js";

// ---------- those who fly a lot ----------
const TIERS = ["", "Silver", "Gold", "Platinum"];
const ORDER = ["first", "biz", "plus", "eco"];
const CLASS = { first: "First", biz: "Business", plus: "Premium Economy", eco: "Economy" };
const className = (S, cls) => {
  const L = L_(S);
  return L.names?.[cls] || (L.suites ? { biz: "Club", plus: "World Traveller Plus", eco: "World Traveller" }[cls] : "") || CLASS[cls] || "Business";
};
// Who is a member, and how high up: most of those who fly every week, some who fly for work, and few of the others. None on a budget airline. (By chances
// of their own, so that the rest of the flight is as it would have been)
export function memberships(S) {
  if (budget(S) || period(S)) return;
  const R = { seed: S.seed ^ 0x4d3c19 };
  for (const p of S.people) {
    const x = rnd(R);
    if (p.child || p.age < 21 || p.tie != null) continue;
    const [top, gold, silver] =
      p.trait == "frequent" ? [0.16, 0.5, 0.85] : p.kind == "work" ? [0.02, 0.1, 0.3] : p.trait == "first" ? [0, 0, 0] : [0.003, 0.02, 0.08];
    p.tier = x < top ? 3 : x < gold ? 2 : x < silver ? 1 : 0;
  }
  moveUp(S, R);
}
// Seats that are still free further forward go to them, before anybody boards: the highest members first, a class at a time, and whoever they travel with
// comes along if there is a seat for both. No more than about half of what is free is given away, and in First they are as good as never given away
function moveUp(S, R) {
  const L = L_(S),
    there = ORDER.filter((c) => L.seats.some((s) => s.cls == c)),
    size = new Map();
  if (there.length < 2) return;
  for (const p of S.people) size.set(p.group, [...(size.get(p.group) || []), p]);
  for (let i = 0; i < there.length - 1; i++) {
    const cls = there[i],
      from = there[i + 1],
      taken = new Set(S.people.map((p) => p.seat)),
      spare = L.seats.filter((s) => s.cls == cls && !taken.has(s.id) && !s.exit);
    let left = Math.min(
      Math.max(0, spare.length - (spare.length > 5 ? 2 : 1)),
      cls == "first" ? (rnd(R) < 0.25 ? 1 : 0) : Math.max(2, Math.round(spare.length * 0.45)),
    );
    const list = S.people
      .filter((p) => p.tier > (cls == "first" ? 2 : 0) && !p.raised && L.byId[p.seat].cls == from && !p.wheel && !p.lap && !p.parted)
      .map((p) => [p.tier * 10 + (p.kind == "work" ? 2 : 0) + rnd(R), p])
      .sort((a, b) => b[0] - a[0])
      .map((x) => x[1]);
    for (const p of list) {
      const with_ = size.get(p.group),
        n = with_.length;
      if (left < 1) break;
      if (n > 2 || n > left || p.raised || with_.some((q) => q.child || q.wheel || q.lap || q.parted || L.byId[q.seat].cls != from)) continue;
      // (those with a silver card only where there is plenty of room)
      if (p.tier == 1 && left < 4) continue;
      const fits = spare.filter((s) => Boolean(s.smoke) == Boolean(L.byId[p.seat].smoke)),
        a =
          n == 2
            ? fits.find((s) => fits.some((o) => o != s && o.row == s.row && Math.abs(o.y - s.y) < 125))
            : [...fits].sort((a, b) => b.window - a.window || a.x - b.x)[0];
      if (!a) continue;
      const seats = n == 2 ? [a, fits.find((o) => o != a && o.row == a.row && Math.abs(o.y - a.y) < 125)] : [a];
      [p, ...with_.filter((q) => q != p)].forEach((q, j) => {
        q.raised = { from, seat: q.seat };
        q.seat = seats[j].id;
        spare.splice(spare.indexOf(seats[j]), 1);
        cheer(q, 10, `Moved up to ${className(S, cls)}`);
        q.like =
          q.tier > 2
            ? "Is moved up so often that the crew know why"
            : pick(R, [
                "Was moved up at the gate, and has told three people already",
                "Was moved up at the gate, and cannot quite believe it",
                "Was moved up at the gate, and keeps pressing the seat's buttons",
              ]);
      });
      left -= n;
    }
  }
  const up = S.people.filter((p) => p.raised && p.tier);
  if (up.length) {
    reseated(S);
    S.raised = up.length;
  }
}
export function tellOfThem(S) {
  const up = S.people.filter((p) => p.raised),
    by = {};
  for (const p of up) (by[className(S, L_(S).byId[p.seat].cls)] ||= []).push(p);
  for (const c in by) {
    const list = by[c],
      n = list.length;
    say(
      S,
      n == 1
        ? `${list[0].name}, a ${TIERS[list[0].tier || 1]} member, is moved up to ${c}, ${list[0].seat}`
        : `${n} are moved up to ${c}, where there were seats free: ${n < 4 ? list.map((p) => `${p.name}, ${p.seat}`).join("; ") : "the highest members first"}`,
    );
  }
}
export const memberOf = (p) => (!p.crew && p.tier ? `${TIERS[p.tier]} member` : "");
// Where somebody sat before they were moved up, and why it was them: for the card they hold, or for the one of whoever they travel with
export function upgraded(S, p) {
  if (p.crew || !p.raised) return "";
  const was = `Upgraded from ${className(S, p.raised.from)} (${p.raised.seat})`,
    holder = S.people.filter((q) => q.raised && q.tier && (q == p || q.group == p.group)).sort((a, b) => b.tier - a.tier || (b == p) - (a == p))[0];
  if (!holder) return `${was}, with seats free in ${className(S, seatOf(S, p).cls)}`;
  return holder == p
    ? `${was} as a ${TIERS[p.tier]} member, with seats free in ${className(S, seatOf(S, p).cls)}`
    : `${was} with ${holder.name}, a ${TIERS[holder.tier]} member`;
}
// what those who have never sat there do first
function admiring(S) {
  for (const p of S.people)
    if (p.raised && !p.raised.seen && seated(p) && !(p.tier > 2) && !p.have && rnd(S) < 0.05 && p.k != "sleep") {
      p.raised.seen = true;
      if (period(S)) continue;
      p.on = null;
      p.k = "pictures";
      p.act = pick(S, [
        "Taking a photo of the seat",
        "Trying every button on the seat",
        "Sending somebody a picture of the legroom",
        "Looking through everything that comes with the seat",
      ]);
      p.left = between(S, 60, 150);
    }
}
// ---------- for the children ----------
// On a long flight, once the crew are up, each from three to eleven is given a packet with crayons, a map to colour in and puzzles
function packs(S) {
  if (S.packed || budget(S) || !S.free || S.belts || S.rough || S.secure || S.svc || !(S.total > 175) || S.t - S.free < 5 * MIN || S.toGo < 80)
    return;
  const L = L_(S),
    list = S.people.filter((p) => p.child && p.age > 2 && p.age < 12 && seated(p) && p.k != "sleep" && !(p.cry > 0) && !p.pack);
  if (!list.length) {
    if (S.t - S.free > 40 * MIN) S.packed = true;
    return;
  }
  const c = S.crew
    .filter(
      (c) => !c.cart && !c.hidden && !c.deck && (c.job == "idle" || free(c)) && !["service", "hand", "jump", "bunk", "deck", "meal"].includes(c.job),
    )
    .sort((a, b) => Math.abs(a.x - list[0].x) - Math.abs(b.x - list[0].x))[0];
  if (!c) return;
  const mine = list
    .filter((p) => seatOf(S, p).a == seatOf(S, list[0]).a)
    .sort((a, b) => a.x - b.x)
    .slice(0, 8);
  task(
    c,
    "call",
    mine.flatMap((p) => {
      const s = seatOf(S, p);
      p.pack = 1;
      return [
        { ...go(legs(s), L.ay(s.a, legs(s)), 75), act: "Taking activity packs to the children", item: "serve" },
        wait(between(S, 7, 15), `Giving ${firstName(p)} in ${p.seat} an activity pack`, "serve", face(s)),
        { done: "pack", id: p.id },
      ];
    }),
  );
  if (!S.toys) {
    S.toys = true;
    say(S, "The children are given activity packs");
  }
}
export function packGiven(S, id) {
  const p = person(S, id);
  p.pack = 2;
  cheer(p, 6, "Got an activity pack");
  for (const q of S.people) if (q.group == p.group && !q.child) cheer(q, 2, "The children had something to do");
  if (!seated(p) || p.k == "sleep" || (p.have && !p.have.trash)) return;
  p.k = p.age < 9 ? "read" : "sudoku";
  p.act =
    p.age < 9
      ? pick(S, [
          "Colouring in the map from the activity pack",
          "Drawing a very long aeroplane with the new crayons",
          "Trying all of the new crayons",
        ])
      : pick(S, ["Doing the puzzles in the activity pack", "Saying the activity pack is for babies, and doing the maze"]);
  p.left = between(S, 8, 16) * MIN;
  p.on = { k: p.k, act: p.act, left: between(S, 14, 35) * MIN };
}
// ---------- the next flight to catch ----------
export const LET_OFF =
  "Ladies and gentlemen, some of our passengers have only a few minutes to reach their next flight. Please stay in your seats for a moment, and let them leave first. Thank you.";
// Once it has parked: those who have the least time, and whoever they travel with. Not on every flight, and nearly always after a long wait on the way
export function hurryOff(S) {
  const R = { seed: S.luck ^ 0x71c2e5 },
    late = (S.tally?.held || 0) > 12 * MIN || S.diverted;
  if (S.hurry || !S.cfg.real || S.diverted || S.people.length < 50) return;
  const all = [...new Map(S.people.filter((p) => p.tight && p.st != "gone" && !p.wheel).map((p) => [p.group, p])).values()]
    .map((p) => [rnd(R), p.group])
    .sort((a, b) => a[0] - b[0]);
  S.hurry = { over: true, ids: [] };
  if (!all.length || rnd(R) > (late ? 0.95 : 0.5)) return;
  const most = Math.max(2, Math.round(S.people.length * (late ? 0.07 : 0.045))),
    ids = [];
  for (const [, g] of all) {
    const list = S.people.filter((p) => p.group == g && p.st != "gone");
    if (list.length < 5 && ids.length + list.length <= most) ids.push(...list.map((p) => p.id));
  }
  if (!ids.length) return;
  S.hurry = { ids, say: S.t + 9 };
}
export const hurried = (S, p) => Boolean(S.hurry && !S.hurry.over && S.hurry.ids.includes(p.id));
// whether somebody else stays where they are meanwhile: about nine in ten do as they are asked
export const staysPut = (S, p) => Boolean(S.hurry && !S.hurry.over && !S.hurry.ids.includes(p.id) && ((p.sleepy * 997) % 1 > 0.1 || p.child));
function hurrying(S) {
  const H = S.hurry;
  if (!H || H.over) return;
  if (H.say && S.t > H.say) {
    H.say = 0;
    pa(
      S,
      `${H.ids.length == 1 ? "One passenger has" : `${H.ids.length} passengers have`} a tight connection: everybody else is asked to stay seated`,
      LET_OFF,
    );
  }
  if (S.stage == "leaving") {
    H.from ??= S.t;
    const left = H.ids.filter((id) => person(S, id).st != "gone");
    if (!left.length || S.t - H.from > 4.5 * MIN) {
      H.over = true;
      for (const id of H.ids) cheer(person(S, id), 7, "Let off first, to catch the next flight");
      say(S, left.length ? "Everybody else gets up now" : "Those with a connection are on their way, and everybody else gets up");
    }
  } else if (S.stage != "parked") H.over = true;
}
// ---------- what is left of it all ----------
const FOUND = [
  ["a phone", 5],
  ["a pair of glasses", 5],
  ["a book, with two chapters to go", 4],
  ["a pair of headphones", 4],
  ["a scarf", 3],
  ["a charger", 4],
  ["a jacket", 3],
  ["a passport", 1],
  ["one shoe", 1],
  ["a set of keys", 2],
  ["a bag of duty free", 2],
  ["a neck pillow", 3],
  ["a wallet", 2],
];
const KIDS = ["a soft rabbit", "a toy digger", "a very small shoe", "a half-finished drawing"];
const THEN = /phone|headphones|charger|neck pillow/;
// How much is lying about, and where: by how long they were on board, what kind of flight it was, and who sat there. A seat is in it once for each thing
export function messOf(S) {
  const long = S.airAt != null && S.touch ? S.total || 90 : 90,
    base =
      (long < 75 ? 0.28 : long < 170 ? 0.45 : long < 340 ? 0.7 : 1.05) *
      ({ business: 0.55, holiday: 1.35, home: 1.35, ski: 1.15, festive: 1.25 }[S.cfg.trip] || 1) *
      (budget(S) ? 1.1 : 1),
    out = [];
  for (const p of S.people) {
    if (p.never) continue;
    const n = base * (p.child ? (p.age < 9 ? 2.3 : 1.5) : p.trait == "organised" ? 0.3 : p.trait == "kind" ? 0.5 : 1);
    for (let i = 0; i < 4; i++) if (rnd(S) < n * [0.85, 0.35, 0.15, 0.06][i]) out.push(p.seat);
  }
  return out;
}
const stateOf = (S, mess) => {
  const n = mess.length / Math.max(1, S.people.length);
  return n < 0.3
    ? "The cabin has been left tidy"
    : n < 0.75
      ? "The usual papers and cups are left in the cabin"
      : n < 1.3
        ? "The cabin has been left in a mess"
        : "There are crumbs, crayons and blankets everywhere";
};
function afterwards(S) {
  if (S.stage == "empty" && !S.mess) {
    S.mess = messOf(S);
    say(S, stateOf(S, S.mess));
    const R = { seed: S.luck ^ 0x5ea91 },
      n = Math.min(3, Math.floor(rnd(R) * (0.9 + S.people.length * 0.0075))),
      list = S.people.filter((p) => !p.never),
      total = FOUND.reduce((a, x) => a + x[1], 0);
    S.finds = [];
    for (let i = 0; i < n && list.length; i++) {
      const p = list.splice(Math.floor(rnd(R) * list.length), 1)[0];
      let r = rnd(R) * total,
        what = FOUND.find((x) => (r -= x[1]) < 0)[0];
      if (p.child) what = pick(R, KIDS);
      else if (period(S) && THEN.test(what)) what = "a hat";
      const who = firstName(pick(R, S.crew)),
        at = S.t + between(R, 12, 42) + i * 14,
        back = rnd(R) < (/passport|phone|wallet|rabbit/.test(what) ? 0.55 : 0.2);
      S.finds.push(
        { at, text: `${who} finds ${what} at ${p.seat}` },
        {
          at: at + between(R, 70, 200),
          text: back
            ? `${p.name} comes running back for ${what.replace(/^an? |^one /, "the ").replace(/,.*/, "")}`
            : `${what
                .replace(/,.*/, "")
                .replace(/^an? |^one /, "The ")
                .replace(/^./, (c) => c.toUpperCase())} from ${p.seat} goes to lost property`,
        },
      );
    }
  }
  if (S.finds?.length && ["empty", "turn"].includes(S.stage))
    for (const f of [...S.finds].sort((a, b) => a.at - b.at))
      if (S.t >= f.at) {
        S.finds = S.finds.filter((x) => x != f);
        say(S, f.text, "life");
      }
}
export function membersStep(S, dt) {
  S.round = (S.round || 0) + dt;
  if (S.round < 1) return;
  S.round = 0;
  if (S.raised && !["empty", "turn", "leaving"].includes(S.stage)) admiring(S);
  if (["climb", "cruise"].includes(S.stage)) packs(S);
  hurrying(S);
  afterwards(S);
}
