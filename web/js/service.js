// The rounds with the trolleys, or by hand: what comes next, getting ready for it, and serving it row by row
import { pa, SERVED } from "./announcements.js";
import {
  budget,
  byHand,
  byTray,
  cheer,
  crew,
  free,
  go,
  handCrew,
  handed,
  inRow,
  L_,
  MIN,
  say,
  seated,
  seatOf,
  task,
  toJump,
  wait,
  byThen,
} from "./basis.js";
import { plateOf } from "./children.js";
import { choose, loadMeals, menuOf, SHOP, shopOf } from "./food.js";
import { between, pick, rnd } from "./people.js";
import { ranOut, tally } from "./review.js";
import { stir } from "./toilets.js";
import { isRowdy, tipple } from "./upsets.js";

// [what it is called, seconds at a full row of six, how many minutes what is given out lasts, seconds to get the trolley ready]
const SERVICES = {
  shop: ["Food and drinks for sale", 66, 16, 300],
  shop2: ["Second round of food and drinks for sale", 42, 16, 240],
  gifts: ["Gifts and scratch cards", 14, 0, 120],
  drinks: ["Drinks service", 58, 14, 300],
  snack: ["Drinks and snacks", 72, 18, 360],
  meal: ["Meal service", 84, 24, 420],
  tea: ["Tea and coffee", 42, 12, 240],
  snack2: ["Second snack", 66, 16, 360],
  meal2: ["Second meal", 84, 24, 420],
  duty: ["Duty free", 16, 0, 150],
  collect: ["Collecting rubbish", 22, 0, 90],
};
const given = (k) => !["gifts", "duty", "collect"].includes(k);
// about how many minutes a round takes: as long as the trolley with the most people to see
const rounds = (S) => {
  const L = L_(S),
    hand = byHand(S);
  return hand.length ? L.cartRuns || L.runs.filter((x) => !hand.includes(x)) : L.runs;
};
const working = (S) => {
  const hand = handCrew(S);
  return S.crew.filter((c) => !hand.includes(c.id));
};
const busiest = (S) => {
  const L = L_(S);
  return L.aisles == 1
    ? S.people.length / L.runs.length
    : (S.people.length / L.seats.length) * Math.max(...rounds(S).map((r) => L.seats.filter((s) => s.a == r.a && r.rows.includes(s.row)).length));
};
const lasts = (S, k) => (SERVICES[k][3] + 90 + busiest(S) * (SERVICES[k][1] / 6) * 1.2 * (L_(S).carried ? 1.5 : 1)) / 60;
// What to bring round next, if there is time for it: everything is to be over about 22 minutes before landing, when the cabin is made
// ready. What is handed out has to be eaten and collected again too, which counts towards the time it needs.
export function nextService(S, env) {
  const time = env.toGo - 22,
    long = env.total >= 150,
    did = (k) => S.done.includes(k),
    last = S.done.at(-1),
    fits = (...list) => time > list.reduce((a, k) => a + lasts(S, k) + (given(k) ? lasts(S, "collect") + 7 : 2), 0);
  // whatever was handed out is collected again
  if (last && given(last) && !(last == "drinks" && long && !did("meal") && !S.told[40] && fits("meal"))) return "collect";
  if (S.told[40]) return null;
  if (budget(S)) {
    if (!last) return fits("shop") ? "shop" : fits("shop2") ? "shop2" : null;
    if (!did("gifts") && fits("gifts")) return "gifts";
    return env.total > 150 && !did("shop2") && time < Math.max(60, env.total * 0.4) && fits("shop2") ? "shop2" : null;
  }
  if (!last) return long && !L_(S).packets && fits("drinks", "meal") ? "drinks" : fits("snack") ? "snack" : fits("drinks") ? "drinks" : null;
  if (last == "drinks") return "meal";
  if (did("meal") && !did("tea") && fits("tea")) return "tea";
  if (!did("duty") && env.total > 100 && fits("duty")) return "duty";
  if (env.total > 420 && !L_(S).packets && !did("meal2") && time < 130 && fits("meal2")) return "meal2";
  if (env.total > 280 && env.total <= 420 && !did("snack2") && time < 85 && fits("snack2")) return "snack2";
  return null;
}
// What there is to do in a galley before a service, each of them at something else along the counter; for a trolley they step back, and it
// stands between them and the counter. Whoever has no place at a galley goes over the service with the others
export const standsBack = (post) => go(post.x + (post.rot == 180 ? 30 : -30), post.y, 40);
function prepare_(S, c, k, secs) {
  if (k.startsWith("collect")) return [];
  const post = L_(S).posts[c.id],
    n = +c.id.slice(2),
    hot = /meal|snack|shop/.test(k),
    out = [];
  if (post.idle) return [wait(secs - 20, "Going over the service with the others", "", post.rot)];
  const list = [
    ...(hot ? ["Putting the trays in the oven", "Taking the trays out of the oven"] : []),
    ...(post.deep ? ["Loading the trolley"] : []),
    k == "tea" ? "Making coffee and tea" : "Filling the jugs",
    "Getting the glasses out",
    /duty|gifts/.test(k) ? "Counting the stock" : "Counting the trays",
    hot ? "Checking the list of special meals" : "Carrying ice from the drawer",
  ];
  for (let t = 0, i = n; t < secs - 30; i++) {
    const s = between(S, 24, 60),
      side = ((i % 3) - 1) * (post.free || 0),
      act = list[i % list.length];
    t += s + 3;
    out.push(
      act == "Loading the trolley" ? standsBack(post) : go(post.x + (post.rot % 180 ? side : 0), post.y + (post.rot % 180 ? 0 : side), 40),
      wait(s, act, "galley", post.rot),
    );
  }
  return out;
}
export function services(S, dt, env) {
  if (!S.free || S.secure || !["climb", "cruise"].includes(S.stage)) return;
  if (!S.svc) {
    if (S.rough || S.t < (S.svcAt ||= S.t + 100)) return;
    const k = nextService(S, env);
    if (!k) {
      if (!S.done.length && !S.short) {
        S.short = true;
        say(S, "Too short a flight for a service");
      }
      S.svcAt = S.t + 60;
      return;
    }
    if (working(S).some((c) => !free(c) && !["idle", "meal"].includes(c.job))) return;
    S.svc = { k, st: "prep", until: S.t + SERVICES[k][3] };
    const L = L_(S);
    working(S).forEach((c) =>
      task(c, "service", [
        go(L.posts[c.id].x, L.posts[c.id].y),
        ...prepare_(S, c, k, SERVICES[k][3]),
        ...(L.posts[c.id].deep && !L.posts[c.id].idle ? [standsBack(L.posts[c.id])] : []),
        wait(
          1e9,
          k.startsWith("collect")
            ? byTray(S, "Getting the rubbish trolley out", "Ready to collect the trays")
            : `${byTray(S, "The trolley", "The first trays")} ready, ${SERVICES[k][0].toLowerCase()}`,
          L.posts[c.id].deep && !L.posts[c.id].idle ? "galley" : "",
          L.posts[c.id].rot,
        ),
      ]),
    );
    say(S, `The crew get ready: ${SERVICES[k][0].toLowerCase()}`);
    return;
  }
  const v = S.svc,
    L = L_(S);
  if (v.st == "prep" && S.t >= v.until && !S.rough) {
    v.st = "run";
    S.carts = rounds(S).map((c) => ({ ...c, x: c.home, k: v.k, i: 0, n: 0, left: 0 }));
    for (const c of S.carts) for (const id of c.crew) Object.assign(crew(S, id), { cart: c.id, ops: [], path: [] });
    if (!v.k.startsWith("collect")) pa(S, SERVICES[v.k][0] + byTray(S, ": the trolleys are out", ": the crew come round"), SERVED[v.k]);
    else say(S, "The crew come round for rubbish");
    if (["meal", "meal2", "snack", "snack2"].includes(v.k)) {
      loadMeals(S, v.k);
      const from = S.cfg.from ? ` from ${S.cfg.from}` : "",
        of = (l) => `${l[0].what}, ${l[1].what} or ${l[2].what}`;
      const front =
          { ba: "Club", ba319: "Club", ba321: "Club", rp747: handed(S) ? "Business" : "First and Business" }[L.id] ||
          (L.suites ? (handed(S) ? "World Traveller Plus" : "First and Club") : L.names?.biz || "business"),
        rest = L.backName || (L.suites ? "World Traveller Plus and World Traveller" : "Business and Economy");
      if (S.trio.meal)
        say(
          S,
          `${S.trio.snack ? `In ${L.built && handed(S) ? L.names.plus || rest : front}` : handed(S) ? `In ${rest}` : "On the menu"}${from}: ${of(S.trio.meal)}`,
        );
      if (S.trio.snack)
        say(
          S,
          `${S.trio.meal ? (L.suites ? "In World Traveller" : L.names?.eco ? `In ${L.names.eco}` : "In economy") : "On the menu"}${from}: ${of(S.trio.snack)}`,
        );
    }
    // the lights come up for the one before landing, and most of those asleep wake
    if (["meal2", "snack2"].includes(v.k))
      for (const p of S.people)
        if (seated(p) && p.k == "sleep" && rnd(S) < 0.75) {
          p.on = null;
          p.left = Math.min(p.left, between(S, 5, 300));
        }
    if (["shop", "shop2"].includes(v.k)) {
      const list = [...new Set(menuOf(S, "snack"))];
      say(
        S,
        `${v.k.startsWith("shop") ? "On sale" : "On the menu"}${S.cfg.from ? ` from ${S.cfg.from}` : ""}: ${list.slice(0, -1).join(", ")} and ${list.at(-1)}`,
      );
    }
  }
  if (v.st != "run") return;
  for (const c of S.carts) cart(S, c, dt);
  if (S.carts.every((c) => c.home == c.x && c.back)) {
    if (S.carts.every((c) => c.i >= c.rows.length)) {
      if (v.k == "collect" && !S.told[40]) {
        S.rushed = S.t + 12 * MIN;
        stir(S, /^(meal|snack|shop)/.test(S.done.at(-1) || "") ? 17 : 6, 2, 330);
      }
      S.done.push(v.k);
      if (S.trio && ["meal", "meal2", "snack", "snack2"].includes(v.k)) {
        for (const l of [S.trio.meal, S.trio.snack])
          if (l) {
            const out = l.filter((x) => !x.left).map((x) => x.what);
            out.forEach((x) => ranOut(S, x));
            say(
              S,
              `Served: ${l.map((x) => `${x.n} × ${x.what.replace(/^(a|an|some) /, "")}`).join(", ")}${out.length ? `. ${out[0][0].toUpperCase() + out[0].slice(1)} ran out` : ""}`,
            );
          }
      }
      say(S, `${SERVICES[v.k][0]} finished${v.sold ? `, ${v.sold} sold` : ""}`, "mark");
      S.svc = null;
      S.svcAt =
        S.t +
        (v.k.startsWith("collect")
          ? 360
          : ["duty", "gifts"].includes(v.k)
            ? 600
            : v.k == "tea"
              ? 720
              : v.k == "drinks" && env.total >= 150
                ? 240
                : 540);
      S.carts = [];
      for (const x of working(S)) Object.assign(x, { cart: null, job: "", ops: [] });
    } else if (!S.rough) for (const c of S.carts) c.back = false;
  }
}
export function cart(S, c, dt) {
  // (too rough, and it is stowed: whoever had it sits down and belts in, and takes hold of it again when it is over)
  if (S.rough && c.back && c.x == c.home) {
    for (const id of c.crew) {
      const p = crew(S, id);
      if (p.cart == c.id || (p.job != "jump" && p.job != "bunk")) {
        p.cart = null;
        p.item = "";
        toJump(S, p, "Belted in, it is too rough to stand");
      }
    }
    return;
  }
  // (somebody who left it for a call bell takes hold of it again; with nobody at it, it stands still)
  for (const id of c.crew) {
    const p = crew(S, id);
    if (p.cart != c.id && (free(p) || p.job != "bell")) Object.assign(p, { cart: c.id, job: "service", ops: [], path: [] });
  }
  if (c.crew.every((id) => crew(S, id).cart != c.id)) return;
  const L = L_(S),
    away = c.i >= c.rows.length || S.rough,
    out = Math.sign(c.x - c.home),
    row = away ? null : L.rows.find((r) => r.n == c.rows[c.i]),
    to = away || c.fetch ? c.home : row.x - 30,
    d = to - c.x,
    far = !away && !c.i && Math.abs(d) > 250,
    pace = (away ? (S.rough ? 95 : 65) : L.carried ? 74 : far ? 70 : 42) * dt;
  // those that share a galley and an aisle leave it one after the other, the one with the furthest to go first, and wait behind each other on the way back
  if (
    !L.carried &&
    Math.abs(d) > 1 &&
    S.carts.some(
      (o) =>
        o != c &&
        o.a == c.a &&
        o.home == c.home &&
        (away
          ? !(o.back && o.x == o.home) && Math.abs(o.x - o.home) < Math.abs(c.x - c.home) && Math.abs(o.x - c.x) < 190
          : c.x == c.home && !o.back && S.carts.indexOf(o) < S.carts.indexOf(c) && o.i < o.rows.length && Math.abs(o.x - o.home) < 230),
    )
  ) {
    for (const id of c.crew)
      if (crew(S, id).cart == c.id) crew(S, id).act = away ? "Waiting to take the trolley back" : "Bringing a trolley out of the galley";
    return;
  }
  // (nor into the one ahead, which stands still while somebody has asked for its crew)
  if (
    !L.carried &&
    !away &&
    Math.abs(d) > 1 &&
    S.carts.some(
      (o) =>
        o != c &&
        o.a == c.a &&
        o.home == c.home &&
        o.x != o.home &&
        o.i < o.rows.length &&
        (o.x - c.x) * Math.sign(d) > 0 &&
        Math.abs(o.x - c.x) - pace < 125,
    )
  ) {
    for (const id of c.crew) if (crew(S, id).cart == c.id) crew(S, id).act = "Waiting behind the other trolley";
    return;
  }
  c.x = Math.abs(d) <= pace ? to : c.x + Math.sign(d) * pace;
  c.back = away && c.x == c.home;
  const [name, per, mins] = SERVICES[c.k],
    label = c.k.startsWith("collect") ? "Collecting rubbish" : name;
  c.crew.forEach((id, i) => {
    const p = crew(S, id);
    if (p.cart != c.id) return;
    const x = c.x + (L.carried ? [-30, 30, 78] : [-58, 58, 104])[i],
      g = x - p.x,
      m = 130 * dt;
    p.x += Math.abs(g) <= m ? g : Math.sign(g) * m;
    p.y += Math.max(-60 * dt, Math.min(60 * dt, L.ay(c.a, p.x) - p.y));
    p.rot = i ? 180 : 0;
    p.item = "serve";
    p.act = away ? (S.rough ? "Taking the trolley back, it is too rough" : "Taking the trolley back") : `${label}, row ${row.n}`;
    if (far) p.act = "Taking the trolley to the first row";
    if (L.carried) {
      const what = c.k.startsWith("collect") ? ["Taking the empty trays away", "Collecting the trays"] : ["Going back for more", label];
      p.act = away
        ? S.rough
          ? "Going back to the galley, it is too rough"
          : "Going back to the galley"
        : c.fetch
          ? what[0]
          : `${what[1]}, row ${row.n}`;
      p.item = c.fetch && !c.k.startsWith("collect") ? "" : "serve";
      p.rot = Math.abs(to - c.x) > 1 ? (to > c.x ? 0 : 180) : i % 2 ? 90 : 270;
    }
  });
  // (by hand they have as many as they can carry, and then it is back to the galley for the next row)
  if (c.fetch && !away) {
    if (c.x == c.home && (c.left += dt) > 12) {
      c.fetch = false;
      c.left = 0;
    }
    return;
  }
  // tables come down as a trolley with something on it gets close
  if (!away && given(c.k) && !c.k.startsWith("shop"))
    for (const n of c.rows.slice(c.i, c.i + 3))
      for (const p of inRow(S, c.a, n))
        if (seated(p) && !p.tray && p.k != "sleep" && !(p.scared > 0)) {
          p.tray = true;
          p.rec = false;
        }
  if (away || c.x != to) return;
  c.left += dt;
  const here = inRow(S, c.a, row.n).filter(seated),
    each = (per / 6) * (c.k == "snack" && row.cls != "eco" ? 1.4 : 1);
  while (c.n < here.length && c.left >= (c.n + 1) * each) serve(S, here[c.n++], c.k, mins);
  if (c.left >= Math.max(3, here.length * each + 1)) {
    c.i++;
    c.n = 0;
    c.left = 0;
    if (L.carried && c.i < c.rows.length && c.i % (/meal|snack/.test(c.k) ? 1 : 2) == 0) c.fetch = true;
  }
}
function serve(S, p, k, mins) {
  if (k.startsWith("collect")) {
    if (p.have?.trash) p.have = null;
    if (!p.have) p.tray = false;
    return;
  }
  if (p.k == "sleep" || p.scared > 0 || p.ill) return;
  if (k == "duty") {
    if (!p.child && rnd(S) < 0.06) {
      p.had.push("something from duty free");
      cheer(p, 2, "Happy with a duty free find");
      S.sales = (S.sales || 0) + 1;
    }
    return;
  }
  if (k == "gifts") {
    if (!p.child && rnd(S) < 0.05) {
      const what = pick(S, byThen(S, ["a scratch card", "a model aircraft", "perfume", "a phone charger"]));
      p.had.push(what);
      tally(S, "bought", what);
      S.svc.sold = (S.svc.sold || 0) + 1;
      cheer(p, 1, `Bought ${what}`);
    }
    return;
  }
  if (k.startsWith("shop")) {
    // most have brought their own or go without
    const dram = tipple(S, p, SHOP.drinks);
    if (!dram && (rnd(S) > (k == "shop" ? 0.42 : 0.2) || (p.child && p.age < 2))) return;
    const eat = !dram && rnd(S) < 0.5,
      what = dram || (!eat && p.child) ? pick(S, ["apple juice", "water"]) : pick(S, shopOf(S, eat));
    p.have = {
      k: eat ? "snack" : /^(tea|coffee|hot)/.test(what) ? "tea" : "drinks",
      what,
      left: between(S, mins * 0.6, mins * 1.2) * MIN,
      trash: false,
    };
    p.had.push(what);
    tally(S, "bought", what);
    p.k = eat ? "eat" : "drink";
    p.act = eat ? `Having ${what}` : `Drinking ${what}`;
    p.left = Math.min(p.have.left, (eat ? 15 : 5) * MIN);
    Object.assign(p, { tray: true, rec: false });
    p.need += eat ? 3 : 9;
    S.svc.sold = (S.svc.sold || 0) + 1;
    cheer(p, 1, `Bought ${what}`);
    return;
  }
  if (rnd(S) < 0.07 && !isRowdy(S, p)) return;
  // (a baby has what was brought along for them)
  if (p.child && p.age < 2) {
    if (rnd(S) < 0.4) return;
    const milk = ["drinks", "tea"].includes(k) || rnd(S) < 0.4,
      what = milk ? "a bottle of milk" : "a pouch of fruit";
    Object.assign(p, {
      have: { k: "drinks", what, left: between(S, 5, 12) * MIN, trash: false },
      k: milk ? "drink" : "eat",
      act: milk ? `Drinking ${what}` : `Being fed ${what}`,
    });
    p.had.push(what);
    p.left = p.have.left;
    return;
  }
  if (k == "meal2") k = "meal";
  // (at the front it is a proper meal where the back has snacks)
  if (k == "snack" && seatOf(S, p).cls != "eco") {
    k = "meal";
    mins = 24;
  }
  const own = k == "meal" && plateOf(S, p),
    plate = own ? { what: own } : ["meal", "meal2", "snack", "snack2"].includes(k) ? choose(S, p, k.replace("2", "")) : null;
  if (!plate && ["meal", "meal2", "snack", "snack2"].includes(k) && S.trio) return;
  const list = menuOf(S, k == "snack2" ? "snack" : k),
    what = plate
      ? plate.what
      : (["drinks"].includes(k) && tipple(S, p, list)) ||
        (p.child && ["drinks", "tea"].includes(k) ? pick(S, ["apple juice", "water"]) : pick(S, list));
  p.have = { k: k == "snack2" ? "snack" : k, what, left: between(S, mins * 0.6, mins * 1.2) * MIN, trash: false };
  p.had.push(what);
  tally(S, ["drinks", "tea"].includes(p.have.k) ? "drank" : "ate", what);
  p.k = k == "drinks" || k == "tea" ? "drink" : "eat";
  p.act = p.k == "eat" ? `Having ${what}` : `Drinking ${what}`;
  p.left = Math.min(p.have.left, (p.k == "eat" ? 15 : 5) * MIN);
  Object.assign(p, { tray: true, rec: false });
  // (whoever is in front puts their seat up for the meal)
  const s = seatOf(S, p),
    front = p.k == "eat" && S.people.find((q) => seated(q) && q.k != "sleep" && q.y == s.y && q.x < s.x && s.x - q.x < 110);
  if (front) front.rec = false;
  p.need += k == "tea" || k == "drinks" ? 9 : 5;
  if (plate?.wanted) {
    cheer(p, k == "meal" ? -4 : -2, `Wanted ${plate.wanted}, but it had run out`);
    return;
  }
  cheer(p, k == "meal" ? 4 : 2, k == "meal" ? "Enjoyed the meal" : "Pleased with the service");
}
