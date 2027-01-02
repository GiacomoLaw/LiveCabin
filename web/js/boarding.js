// Getting on and getting off
import {
  aboard,
  budget,
  empty,
  face,
  firstName,
  L_,
  legs,
  little,
  outOf,
  past,
  queues,
  say,
  seated,
  seatOf,
  sweepOps,
  task,
  toSeat,
  walk,
} from "./basis.js";
import { closeNow, missingStep } from "./events.js";
import { hurried, staysPut } from "./members.js";
import { carer, inTow, ledAlong, room, takeAlong } from "./minders.js";
import { between, rnd } from "./people.js";
import { relax, sit } from "./seat.js";

const zones = (S, L) => {
  const eco = L.rows.filter((r) => r.cls == "eco").map((r) => r.n),
    n = eco.length > 24 || L.aisles > 1 ? 3 : 2,
    each = Math.ceil(eco.length / n);
  return Array.from({ length: n }, (_, i) => eco.slice(i * each, (i + 1) * each))
    .filter((x) => x.length)
    .reverse();
};
const PART = { first: "First", club: "Club", biz: "Business", plus: "World Traveller Plus" };
export function waveOf(S, L, p) {
  const with_ = S.people.filter((q) => q.group == p.group),
    s = seatOf(S, p);
  if (with_.some((q) => q.wheel || q.lap)) return 0;
  if (budget(S)) return rnd(S) < 0.18 ? 1 : 2;
  if (with_.some((q) => (q.child && q.age < 5) || q.age > 75)) return 0;
  // (the highest members go with the first of the cabins at the front)
  if (with_.some((q) => q.tier > 1)) {
    const i = ["first", "club", "biz", "plus"].findIndex((c) => L.rows.some((r) => r.cls == c));
    if (i >= 0) return i + 1;
  }
  const at = ["first", "club", "biz", "plus"].indexOf(s.cls);
  return at >= 0 ? at + 1 : 5 + zones(S, L).findIndex((z) => z.includes(s.row));
}
export function waveName(S, w) {
  const L = L_(S);
  if (!w) return "families with small children, and anyone who needs more time";
  if (budget(S)) return w == 1 ? "those with priority boarding" : "everybody else";
  const there = [1, 2, 3, 4].filter((i) => L.rows.some((r) => r.cls == ["first", "club", "biz", "plus"][i - 1])),
    n = w < 5 ? there.indexOf(w) + 1 : there.length + w - 4;
  const also = w < 5 && n == 1 && S.people.some((p) => p.tier > 1) ? ", and the highest members" : "";
  if (w < 5)
    return `group ${n}, ${L.names?.[["first", "club", "biz", "plus"][w - 1]] || (w == 3 && L.suites ? "Club" : PART[["first", "club", "biz", "plus"][w - 1]])}${also}`;
  const z = zones(S, L)[w - 5];
  return `group ${n}, rows ${z[0]} to ${z.at(-1)}`;
}
// the row whose overhead bin a bag goes in, on their own side: each takes two bags a row, and coats and small things besides
function binFor(S, s) {
  const R = L_(S).rows,
    i = R.findIndex((r) => r.n == s.row),
    side = s.blk;
  for (const d of [0, 1, -1, 2, -2, 3, -3, 4, -4]) if (R[i + d] && (S.bins[R[i + d].n + side] || 0) < 2) return R[i + d].n;
  return null;
}
export function boarding(S, dt) {
  dt *= S.cfg.quick ? 2.5 : 1;
  // the next group is called once the one before has nearly all come through
  if (S.order.length && S.people[+S.order[0].slice(1)].wave != null) {
    const left = S.order.filter((id) => S.people[+id.slice(1)].wave <= (S.wave ?? -1)).length;
    if (left < (S.wave == null ? 1 : 5)) {
      const next = Math.min(...S.order.map((id) => S.people[+id.slice(1)].wave).filter((w) => w > (S.wave ?? -1)));
      if (Number.isFinite(next)) {
        S.wave = next;
        say(S, `Now boarding: ${waveName(S, next)}`);
      }
    }
  }
  const L = L_(S),
    [near, far] = L.board,
    aisle = S.people.filter((p) => ["in", "stow", "shuffle"].includes(p.st) && L.inAisle(p));
  // the next through each door, a few seconds after the last
  for (const [door, k] of [
    [near, 0],
    [far, 1],
  ]) {
    if (!S.door[door]) continue;
    S.next ||= [0, 0];
    S.next[k] -= dt;
    const x = L.doors.find((d) => d.id == door).x,
      in0 = L.ay(0, x);
    if (
      S.next[k] > 0 ||
      S.people.some((p) => p.st == "in" && Math.abs(p.x - x) < 45 && (p.y > in0 + 20 || (L.inAisle(p) && Math.abs(p.y - in0) < 40)))
    )
      continue;
    const i = S.order.findIndex((id) => {
      const p = S.people[+id.slice(1)];
      return (
        (p.wave ?? -1) <= (S.wave ?? 99) &&
        !(little(p) && carer(S, p)?.st == "out" && S.order.includes(p.carer)) &&
        (!S.door[far] || L.second(seatOf(S, p).x) == Boolean(k))
      );
    });
    if (i < 0) continue;
    const p = S.people[+S.order.splice(i, 1)[0].slice(1)],
      s = seatOf(S, p);
    Object.assign(p, {
      st: "in",
      x,
      y: L.W + 60,
      act: p.wheel
        ? "Brought on board in a wheelchair"
        : p.late
          ? "Hurrying on board, out of breath"
          : p.lap
            ? `Coming on board with ${p.lap.name}, who is ${p.lap.months} months old`
            : p.wave == 0 && p.age > 75
              ? "Coming on board, with time to spare"
              : "Coming on board",
      path: [[x, in0], ...L.go(0, x, s.a, legs(s))],
    });
    const small_ = S.people.filter((q) => little(q) && q.st == "out" && carer(S, q) == p && S.order.includes(q.id));
    if (small_.length) {
      S.order = S.order.filter((id) => !small_.some((q) => q.id == id));
      takeAlong(S, p, small_);
      const by = small_.map(firstName).join(" and ");
      if (!p.wheel && !p.late)
        p.act = small_[0].arms ? `Coming on board, carrying ${by}` : p.bag ? `Coming on board with ${by}` : `Coming on board with ${by} by the hand`;
    }
    // (within Japan people are used to it: they come close together, with little to put away)
    S.next[k] = L.brisk ? between(S, 2.2, 3.8) : between(S, 4.5, 9);
  }
  for (const p of S.people) {
    if (p.st == "in") {
      if (walk(p, dt, p.wheel ? 40 : p.late ? 105 : p.age > 75 ? 46 : p.child || p.age > 70 || inTow(S, p).length ? 58 : 76, room(aisle, p))) {
        const s = seatOf(S, p),
          over = past(S, p, s).length;
        p.st = "stow";
        p.left = (p.bag ? between(S, 8, 24) * (L.brisk ? 0.5 : 1) : 3) + over * between(S, 3, 6) + (p.wheel ? between(S, 40, 75) : 0);
        p.act = p.wheel ? "Moving across from the wheelchair, with help" : "Finding the seat";
        if (p.bag) {
          const n = binFor(S, s);
          p.bin = n;
          if (n == null) {
            p.act = "Putting a bag under the seat in front, the bins are full";
            p.left = between(S, 6, 12);
          } else {
            const k = n + s.blk;
            S.bins[k] = (S.bins[k] || 0) + 1;
            p.act = "Putting a bag in the overhead bin";
            // (theirs is full: on to the nearest with room, and back again)
            if (n != s.row) {
              p.act = `No room above row ${s.row}, looking further along`;
              p.path = L.go(s.a, p.x, s.a, legs(L.rows.find((r) => r.n == n)));
            }
          }
          p.rot = face(s);
        }
      }
    } else if (p.st == "stow" && p.path.length) {
      const aft = p.path[0][0] > p.x;
      if (walk(p, dt, 62, aft == Boolean(S.door[far] && L.second(p.x)) ? 1e9 : room(aisle, p))) {
        p.act = `Putting a bag in the bin above row ${p.bin}`;
        p.rot = face(seatOf(S, p));
      }
    } else if (p.st == "stow" && (p.left -= dt) <= 0) {
      p.st = "shuffle";
      p.path = toSeat(S, p).slice(p.bin != null && p.bin != seatOf(S, p).row ? 0 : -2);
      p.act = "Taking the seat";
    } else if (p.st == "shuffle" && walk(p, dt, 55)) {
      sit(S, p);
      relax(S, p);
    }
  }
  ledAlong(S, dt);
  missingStep(S, dt);
  if (!S.order.length && !S.missing?.length && S.people.every((p) => seated(p) || p.st == "gone")) {
    S.stage = "ready";
    say(S, `Boarding complete, ${aboard(S).length} on board`, "mark");
    S.greet = S.t + 6;
  }
}
export function leaving(S, dt) {
  dt *= S.cfg.quick ? 2 : 1;
  const L = L_(S),
    [near, far] = L.board,
    moving = S.people.filter((p) => ["stand", "off"].includes(p.st)),
    aisle = moving.filter(L.inAisle);
  const open = S.stage == "leaving";
  for (const p of S.people) {
    if (seated(p)) {
      // the aisle seat first, then whoever is next to it, once there is room to stand
      const s = seatOf(S, p),
        with_ = little(p) && carer(S, p),
        waits = past(S, p, s).some((q) => !q.wheel && !(little(q) && carer(S, q)));
      const run = hurried(S, p);
      if (staysPut(S, p)) {
        p.k = "";
        p.act = "Staying seated, to let the others off first";
        continue;
      }
      p.k = "";
      p.act = run ? "Ready to run for the next flight" : waits || !open ? "Waiting to get off" : "Getting ready to leave";
      // (whoever came in a wheelchair is helped off last)
      if (p.wheel && S.people.some((q) => !q.wheel && q.st != "gone")) {
        p.act = "Waiting for the wheelchair";
        continue;
      }
      // (the small ones stay where they are until somebody takes them)
      if (with_ && with_.st != "gone") {
        p.act = "Waiting to be taken off";
        continue;
      }
      if (!run && (waits || (!open && !(s.aisle && p.sleepy < 0.5)))) continue;
      const bin = p.bag && p.bin && p.bin != s.row ? L.rows.find((r) => r.n == p.bin) : null,
        back = bin && bin.x > s.x + 20 ? bin.x : 0;
      // (theirs is further back: against everybody coming the other way there is no getting to it)
      if (
        !run &&
        back &&
        open &&
        S.people.some(
          (q) =>
            q != p &&
            q.st != "gone" &&
            !q.wheel &&
            q.group != p.group &&
            q.x > s.x + 10 &&
            q.x < back + 90 &&
            (q.st != "seat" || !(q.bag && q.bin > seatOf(S, q).row)) &&
            L.near(q.x, q.y) == s.a,
        )
      ) {
        p.act = "Waiting for the aisle to clear: their bag is further back";
        continue;
      }
      if (aisle.some((q) => Math.abs(q.x - legs(s)) < 42 && L.near(q.x, q.y) == s.a)) continue;
      if (rnd(S) > dt * 0.5) continue;
      Object.assign(p, {
        st: "stand",
        path: back && open ? [...outOf(S, p), ...L.go(s.a, legs(s), s.a, legs(bin))] : outOf(S, p),
        left: p.bag ? between(S, 8, 24) + (bin && !back ? 8 : 0) : 2,
        act:
          back && open
            ? `Going back for a bag above row ${p.bin}`
            : p.bag
              ? p.bin && p.bin != s.row
                ? `Reaching along for a bag above row ${p.bin}`
                : "Getting a bag down"
              : "Standing in the aisle",
      });
      aisle.push(Object.assign(p, {}));
      p.held = legs(s);
    } else if (p.st == "stand") {
      if (!walk(p, dt, 50)) continue;
      p.left -= dt;
      p.rot = p.bag && p.left > 0 ? face(seatOf(S, p)) : 180;
      if (p.left <= 0 && p.bag) p.act = "Waiting in the aisle with a bag";
      if (p.left > 0 || !open) continue;
      const x = L.doors.find((d) => d.id == (S.door[far] && L.second(p.x) ? far : near)).x;
      const kids = S.people.filter((q) => little(q) && q.st == "seat" && carer(S, q) == p);
      if (kids.length) takeAlong(S, p, kids);
      p.st = "off";
      p.act = kids.length ? `Leaving the aircraft with ${kids.map(firstName).join(" and ")}` : "Leaving the aircraft";
      p.path = [...L.go(L.near(p.x, p.y), p.x, 0, x), [x, L.W + 70]];
    }
    // (nobody goes through the door on the heels of another: a step, a goodbye, a bag that catches)
    else if (p.st == "off" && p.path.length == 1 && !p.through) {
      const d = p.path[0][0];
      S.gate ||= {};
      if (S.t < (S.gate[d] || 0)) continue;
      S.gate[d] = S.t + (between(S, 1.9, 3.5) + (p.age > 72 ? 2.5 : 0) + (inTow(S, p).length ? 2.5 : 0)) / (S.cfg.quick ? 2 : 1);
      p.through = true;
    } else if (p.st == "off" && walk(p, dt, p.wheel ? 42 : p.child || p.age > 70 ? 60 : 82, room(aisle, p))) {
      p.st = "gone";
      p.act = "Off the aircraft";
    }
  }
  ledAlong(S, dt);
  if (open && S.people.every((p) => p.st == "gone")) {
    S.stage = "empty";
    say(S, "Everyone is off. The crew check the cabin", "mark");
    for (const c of S.crew) task(c, "tidy", sweepOps(S, c, "Checking the seats for anything left behind", 45));
  }
}
// everyone in their places at once: the aircraft moved off before they were, or the page was opened in the air
export function settle(S) {
  if (S.cfg.real && !S.flown) closeNow(S);
  for (const p of S.people)
    if (!["seat", "gone"].includes(p.st)) {
      sit(S, p);
      relax(S, p);
    }
  S.order = [];
  S.q = queues(S);
  S.lavs = empty(S);
}
