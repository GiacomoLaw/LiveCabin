// Whoever is out of their seat: in line, in the toilet, in the lounge, and on the way back
import { broughtBack } from "./aboard.js";
import { airlineOf } from "./airlines.js";
import { byTray, cheer, L_, MIN, seatOf, walk } from "./basis.js";
import { sober } from "./food.js";
import { ledAlong } from "./minders.js";
import { between, pick, rnd } from "./people.js";
import { relax, sit } from "./seat.js";
import { canGoUp, lavsOf, loungeOf, waitAt } from "./toilets.js";

// (whoever gets there first is first, and not whoever got up first: a toilet is only taken by somebody who is standing by it)
function arrive(S, L, p) {
  if (p.there == p.to) return;
  const q = S.q[p.to],
    n = q.filter((x) => S.people[+x.slice(1)].there == p.to).length,
    [x, y] = L.banks[p.to].spot(n);
  if (Math.hypot(p.x - x, p.y - y) > 110 && !lavsOf(L, p.to).some((l) => Math.hypot(p.x - l.way[0][0], p.y - l.way[0][1]) < 130)) return;
  p.there = p.to;
  p.since_ = S.t;
  q.splice(q.indexOf(p.id), 1);
  q.splice(n, 0, p.id);
}
export function walkers(S, dt) {
  const L = L_(S);
  ledAlong(S, dt);
  for (const p of S.people) {
    if (!["up", "lav", "back", "roam"].includes(p.st)) continue;
    // told to sit down: whoever is in the lavatory finishes first
    if (p.st == "up" && !canGoUp(S)) {
      S.q[p.to] = S.q[p.to].filter((x) => x != p.id);
      goBack(S, p);
      p.act = "Going back, the seatbelt sign is on";
    }
    // stepping out of the way of a trolley
    if (p.path.length && L.inAisle(p)) {
      const dir = Math.sign(p.path[0][0] - p.x),
        c = S.carts.find((c) => c.a == L.near(p.x, p.y) && (c.x - p.x) * dir > 0 && Math.abs(c.x - p.x) < 150);
      if (c && (p.aside = (p.aside || 0) + dt) < 14) {
        p.act = byTray(S, "Waiting to get past the trolley", "Waiting to get past the crew");
        continue;
      }
    } else p.aside = 0;
    if (p.st == "roam" && p.chair != null) {
      upstairs(S, L, p, dt);
      continue;
    }
    if (p.st == "roam") {
      if (!canGoUp(S)) {
        goBack(S, p);
        p.act = "Going back, the seatbelt sign is on";
        continue;
      }
      if (!walk(p, dt, 66)) continue;
      if (p.then) {
        p.act = p.then;
        p.then = null;
        p.rot = p.face;
      }
      // (out of the way of a trolley coming by)
      if ((p.left -= dt) <= 0 || S.carts.some((c) => c.a == L.near(p.x, p.y) && Math.abs(c.x - p.x) < 170)) {
        cheer(p, 2);
        goBack(S, p);
      }
      continue;
    }
    if (p.st == "up") {
      arrive(S, L, p);
      // (tired of waiting, and there is one free somewhere else)
      if (p.there == p.to && !p.takes && S.t - p.since_ > 25 && !p.path.length) {
        p.since_ = S.t;
        const k = L.bankOf(seatOf(S, p)).find(
          (k) => k != p.to && !S.q[k].length && lavsOf(L, k).some((l) => !S.lavs[l.id]) && waitAt(S, L, p, k) < 60,
        );
        if (k) {
          S.q[p.to] = S.q[p.to].filter((x) => x != p.id);
          S.q[k].push(p.id);
          Object.assign(p, { to: k, there: null, act: "Going to one that is free" });
        }
      }
      const q = S.q[p.to],
        i = q.indexOf(p.id),
        lav =
          i == 0 &&
          p.there == p.to &&
          lavsOf(L, p.to)
            .filter((l) => !S.lavs[l.id])
            .sort((a, b) => Math.hypot(a.way[0][0] - p.x, a.way[0][1] - p.y) - Math.hypot(b.way[0][0] - p.x, b.way[0][1] - p.y))[0];
      if (lav) {
        q.shift();
        p.there = null;
        S.lavs[lav.id] = p.id;
        Object.assign(p, {
          st: "lav",
          lav: lav.id,
          act: p.brush ? "Brushing their teeth" : "In the lavatory",
          left: between(S, 80, 240) + (p.takes ? 90 : 0) + (p.brush ? 50 : 0),
          path: [...L.to(p, ...lav.way[0]), ...lav.way.slice(1)],
        });
        continue;
      }
      if (p.out && p.path.length < 2) p.out = false;
      if (!p.out) {
        const [x, y] = L.banks[p.to].spot(i),
          end = p.path.at(-1) || [p.x, p.y];
        if (Math.abs(end[0] - x) + Math.abs(end[1] - y) > 2) p.path = L.to(p, x, y);
      }
      if (walk(p, dt, 72) && i >= 0) {
        p.act = i ? `Queuing for the lavatory, ${i + 1}${i == 1 ? "nd" : i == 2 ? "rd" : "th"} in line` : "Waiting for the lavatory";
        p.rot = L.banks[p.to].rot;
      }
    } else if (p.st == "lav") {
      if (!walk(p, dt, 60)) continue;
      p.hidden = true;
      if ((p.left -= dt) > 0) continue;
      S.lavs[p.lav] = null;
      p.hidden = false;
      p.need = between(S, 0, 12);
      p.brush = false;
      if (p.pj == "to") {
        p.pj = "on";
        p.day = p.top;
        p.top = airlineOf(S.cfg).pyjamas || "#8d97a8";
      } else if (p.pj == "off") {
        p.pj = "done";
        p.top = p.day;
      }
      if (p.takes) {
        const kid = S.people[+p.takes.slice(1)];
        kid.need = between(S, 0, 12);
        p.takes = null;
      }
      cheer(p, 1);
      const [x, y] = L.lavs.find((l) => l.id == p.lav).way[0];
      goBack(S, p);
      p.path = [[x, y], ...L.home({ x, y }, seatOf(S, p))];
    } else if (walk(p, dt, 72)) {
      sit(S, p);
      if (!(p.get && broughtBack(S, p))) relax(S, p);
    }
  }
}
// Up the stairs, a chair and a drink in the lounge, and down again. up is how far they have got
function upstairs(S, L, p, dt) {
  const U = loungeOf(L),
    here = Boolean(L.lounge),
    chair = U.seats[p.chair],
    stop = !canGoUp(S);
  if (p.up < 4 && stop && p.up != 1) {
    p.up = 4;
    p.act = here ? "Going back, the seatbelt sign is on" : "Coming down, the seatbelt sign is on";
    p.k = "";
    p.path = [U.head];
  }
  if (p.up == 1) {
    if (stop) {
      p.chair = null;
      goBack(S, p);
      p.act = "Going back, the seatbelt sign is on";
      return;
    }
    if (!walk(p, dt, 66)) return;
    [p.x, p.y] = U.head;
    p.deck = here ? 0 : 1;
    p.up = 2;
    p.path = [[chair.x, chair.y]];
    p.act = "Finding a chair in the lounge";
  } else if (p.up == 2) {
    if (!walk(p, dt, 55)) return;
    p.up = 3;
    p.rot = chair.rot;
    p.next = 0;
    if (here || S.crew.some((c) => c.deck))
      p.had.push(
        pick(S, sober(S, ["a dry martini", "a whisky and soda", "a glass of champagne", "a gin and tonic", "a ginger ale", "a Bloody Mary"])),
      );
  } else if (p.up == 3) {
    if ((p.left -= dt) <= 0) {
      p.up = 4;
      p.k = "";
      p.act = here ? "Going back to the seat" : "Going back downstairs";
      p.path = [U.head];
      cheer(p, 5, here ? "Time in the lounge" : "Time in the lounge upstairs");
      return;
    }
    if ((p.next -= dt) > 0) return;
    p.next = between(S, 2, 6) * MIN;
    const smokes = p.smoker && (!p.packed || rnd(S) < 0.6);
    p.packed = smokes;
    p.k = smokes ? "smoke" : pick(S, ["drink", "talk", "talk", "mag"]);
    p.act = {
      smoke: pick(S, ["Smoking in the lounge", "Smoking over a drink in the lounge", "Lighting somebody's cigarette in the lounge"]),
      drink: "Having a drink in the lounge",
      talk: pick(S, [
        "Talking business in the lounge",
        ...(here
          ? ["Swapping stories across the table", "Comparing notes on hotels", "Dealing a hand of cards"]
          : ["Swapping stories at the bar", "Comparing notes on Tokyo hotels", "Laughing at the bar's jokes"]),
      ]),
      mag: "Leafing through a magazine in the lounge",
    }[p.k];
    if (smokes) p.crave = 0;
  } else if (walk(p, dt, 55)) {
    [p.x, p.y] = U.foot;
    p.deck = 0;
    p.chair = null;
    p.up = 0;
    goBack(S, p);
  }
}
function goBack(S, p) {
  p.there = null;
  p.st = "back";
  p.act = "Going back to the seat";
  p.path = L_(S).home(p, seatOf(S, p));
}
