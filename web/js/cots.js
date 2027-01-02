// Cots for the smallest, on the wall ahead of the seats behind it: where there are any, who is given the seats there, and how one of the crew puts
// it up once the seatbelt sign is off and takes it down again before the landing. p.lap is the baby on somebody's lap, and p.lap.cot how far it is:
// nothing, "up" with nobody in it, "in" with the baby in it, and "away" once it has been taken down
import { free, go, L_, MIN, say, task, wait } from "./basis.js";
import { between } from "./people.js";

// those of the cabins drawn by hand, by row; the others are where there is a wall ahead of the seats in the middle
const ROWS = { ba77w: [30, 40], ba772: [20, 25], b747: [20, 27], rp747: [27], jal747: [41] };
// the places there are, each ahead of a seat: { seat, row, x, y }. None on a narrow aircraft, or on one that only makes short flights
export function cotsOf(L) {
  if (L.cots) return L.cots;
  const out = [],
    own = L.cotRows || {};
  if (L.aisles > 1 && !L.brisk)
    for (const r of L.rows) {
      const mine = L.seats.filter((s) => s.row == r.n),
        mid = mine.filter((s) => s.blk[0] == "M").sort((a, b) => b.y - a.y),
        bed = mine.some((s) => s.suite),
        add = (s, y = s.y) => out.push({ seat: s.id, row: r.n, x, y });
      // (on the back of what stands ahead of the seats, over the knees of whoever sits there)
      const wall = L.built
          ? [
              ...L.walls.map((v) => v + 8),
              ...L.boxes.filter((b) => b[2] < L.W / 2 + 20 && b[2] + b[4] > L.W / 2 - 20).map((b) => b[1] + b[3]),
              ...L.lavs.filter((l) => l.y < L.W / 2 + 60 && l.y + l.h > L.W / 2 - 60).map((l) => l.x + l.w),
            ]
              .filter((v) => r.x - v > 20 && r.x - v < 115)
              .sort((a, b) => b - a)[0]
          : ROWS[L.id]?.includes(r.n)
            ? r.x - 66
            : null,
        x = wall != null ? Math.max(wall + 17, r.x - (bed ? 82 : 60)) : r.x - 56;
      if (L.cotRows) {
        for (const l of own[r.n] || "") {
          const s = L.byId[r.n + l];
          if (s) add(s);
        }
        continue;
      }
      if (bed || ["first", "biz"].includes(r.cls) || !mid.length) continue;
      if (wall == null) continue;
      if (mid.length > 3) {
        add(mid[0], mid[0].y - 14);
        add(mid.at(-1), mid.at(-1).y + 14);
      } else add(mid[mid.length >> 1], mid.length == 2 ? (mid[0].y + mid[1].y) / 2 : undefined);
    }
  return (L.cots = out);
}
// Whoever has a baby small enough for one is given the seats there, with those they travel with; and who would have had them sits where they would have
export function seatBabies(S) {
  const L = L_(S),
    all = cotsOf(L),
    used = [];
  if (!all.length || (S.cfg.mins && S.cfg.mins < 180)) return;
  const at = new Map(S.people.map((p) => [p.seat, p])),
    groupOf = (p) => S.people.filter((q) => q.group == p.group);
  for (const p of S.people)
    if (p.lap && p.lap.months <= 9) {
      const mates = [p, ...groupOf(p).filter((q) => q != p)],
        n = mates.length;
      place: for (const c of all) {
        const s = L.byId[c.seat];
        if (s.cls != L.byId[p.seat].cls || s.smoke || used.some((u) => u.row == c.row && Math.abs(u.y - c.y) < 82)) continue;
        // (next to each other in the same seats, one of them being that one)
        const block = L.seats.filter((o) => o.row == s.row && o.blk[0] == s.blk[0]).sort((a, b) => b.y - a.y),
          i = block.indexOf(s);
        for (let k = Math.max(0, i - n + 1); k <= i && k + n <= block.length; k++) {
          const want = block.slice(k, k + n),
            there = want.map((o) => at.get(o.id)).filter((q) => q && q.group != p.group);
          if (there.some((q) => q.wheel || q.lap || q.smoker || groupOf(q).some((o) => !want.some((w) => w.id == o.seat)))) continue;
          const from = mates.map((q) => q.seat).filter((id) => !want.some((w) => w.id == id)),
            seats = [s, ...want.filter((o) => o != s)];
          for (const q of [...mates, ...there]) at.delete(q.seat);
          mates.forEach((q, j) => {
            q.seat = seats[j].id;
            at.set(q.seat, q);
          });
          there.forEach((q, j) => {
            q.seat = from[j];
            at.set(q.seat, q);
          });
          p.lap.at = [c.x, c.y];
          used.push(c);
          break place;
        }
      }
    }
}
const can = (S) => ["climb", "cruise"].includes(S.stage) && S.free && !S.rough && !S.secure && !S.told[40];
// somebody of the crew who has nothing pressing, the nearest
function comes(S, p, act, doing, done) {
  const L = L_(S),
    s = L.byId[p.seat],
    c = S.crew
      .filter((c) => !c.cart && !c.hidden && !c.deck && (c.job == "idle" || free(c)) && !["service", "hand", "jump", "bunk", "deck"].includes(c.job))
      .sort((a, b) => Math.abs(a.x - s.x) - Math.abs(b.x - s.x))[0];
  if (!c) return false;
  task(c, "call", [
    { ...go(s.x - 20, L.ay(s.a, s.x - 20), 80), act },
    wait(between(S, 35, 60), doing, "", s.side > 0 ? 90 : 270),
    { done, id: p.id },
  ]);
  return true;
}
export function cotFitted(S, id, up) {
  const p = S.people[+id.slice(1)],
    b = p?.lap;
  if (!b) return;
  b.cot = up ? "up" : "away";
  b.next = S.t + between(S, 1, 6) * MIN;
  b.sent = 0;
}
const out = (S, p, act) => {
  p.lap.cot = "up";
  p.lap.next = S.t + between(S, 8, 25) * MIN;
  if (p.st == "seat" && p.k != "sleep" && !(p.cry > 0)) {
    p.act = act;
    p.k = "rest";
    p.left = Math.max(p.left, 60);
  }
};
export function cotStep(S) {
  for (const p of S.people) {
    const b = p.lap;
    if (!b?.at || b.cot == "away") continue;
    const here = p.st == "seat";
    // (on a short flight it is not worth it)
    if (!b.cot) {
      if (
        can(S) &&
        !S.belts &&
        here &&
        !S.svc &&
        S.total > 170 &&
        S.toGo > 80 &&
        S.t - S.free > 4 * MIN &&
        !(b.sent > S.t - 240) &&
        comes(S, p, `Bringing a cot for ${b.name}`, `Fitting the cot at ${p.seat}`, "cot")
      )
        b.sent = S.t;
      continue;
    }
    if (b.cot == "in") {
      if (p.cry > 0) out(S, p, `Lifting ${b.name} out of the cot`);
      else if (S.belts || S.rough) {
        if (here) out(S, p, `Holding ${b.name}, until the seatbelt sign is off again`);
      } else if (!can(S)) {
        if (here) out(S, p, `Holding ${b.name} for the landing`);
      } else if (S.t > b.next && here && p.k != "sleep") out(S, p, `${b.name} is awake, and wants to see everything`);
      continue;
    }
    if (can(S)) {
      if (!S.belts && here && !(p.cry > 0) && S.t > b.next && p.k != "sleep" && !p.have) {
        b.cot = "in";
        b.next = S.t + between(S, 35, 130) * MIN;
        p.k = "rest";
        p.act = `Putting ${b.name} down in the cot`;
        p.left = 50;
        if (!b.told) {
          b.told = true;
          say(S, `${b.name}, ${b.months} months old, is asleep in a cot at ${p.seat}`, "life");
        }
      }
    }
    // taken down before the landing; and if everybody is too busy, by whoever does the last check
    else if (S.secure || S.told[40]) {
      b.down ??= S.t;
      if (S.t - b.down > 5 * MIN) b.cot = "away";
      else if (
        !S.rough &&
        !S.secure &&
        !(b.sent > S.t - 200) &&
        comes(S, p, `On the way to ${p.seat}`, "Taking the cot down for the landing", "cotaway")
      )
        b.sent = S.t;
    } else if (!["climb", "cruise", "descent", "approach"].includes(S.stage)) b.cot = "away";
  }
}
