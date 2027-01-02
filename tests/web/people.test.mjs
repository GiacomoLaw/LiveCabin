// Who is on board and what they do: stories, children, getting up, the toilets and the call bells
import assert from "node:assert/strict";
import { action, press, step } from "../../web/js/cabin.js";
import { create, resume } from "../../web/js/flight.js";
import { menuFrom } from "../../web/js/menus.js";
import { about, mind } from "../../web/js/personality.js";
import { ageWords, stage } from "../../web/js/children.js";
import { layout } from "../../web/js/layout.js";
import { demoAt } from "../../web/js/feed.js";
import { test, fly } from "./helpers.mjs";

test("everyone is somebody, and things happen between them that make sense", () => {
  const seen = new Set();
  for (const seed of [1, 2, 3, 4]) {
    const S = create({ seed, pax: 156, to: "Nice" }, 0);
    for (const p of [...S.people, ...S.crew]) assert.doesNotMatch(about(S, p), /undefined|null|NaN|\{to\}|\.\.|^\W/);
    for (const p of S.people) if (/^Retired/.test(p.job)) assert.ok(p.age >= 60, `${p.job} ${p.age}`);
    assert.ok(new Set(S.people.map((p) => about(S, p))).size > 80, "no two rows the same");
    press(S, "board");
    let min = 0,
      n = 0;
    const acts = new Set();
    for (; S.stage != "empty" && n < 20000; n++) {
      const env = demoAt(S.stage == "boarding" || (S.stage == "ready" && !min) ? 0 : (min += 1 / 60), 95);
      if (S.stage == "ready") min += 1 / 60;
      step(S, 1, env);
      if (S.stage == "parked") press(S, "clear");
      if (n % 60 == 0)
        for (const p of S.people) {
          acts.add(p.act);
          assert.doesNotMatch(p.act + mind(S, p), /undefined|null|\{to\}/);
          assert.ok(p.mood >= 0 && p.mood <= 100);
          assert.ok(p.diary.length <= 10);
        }
    }
    const life = S.log.filter((x) => x.k == "life");
    assert.ok(life.length >= 1 && life.length <= 10, `${life.length} moments`);
    for (const x of life) seen.add(x.text.replace(/[A-Z]\w+/g, "*"));
    assert.ok(acts.size > 60, `${acts.size} things going on`);
    if (seed == 1) console.log(life.map((x) => x.text).join(" | "), acts.size);
    assert.ok(JSON.stringify(S).length < 6e5, "small enough to keep");
  }
  assert.ok(seen.size >= 5);
});

test("people get up for a reason and go back, and the food suits the hour", () => {
  for (const layout of ["ba", "saa", "eco"]) {
    const S = create({ seed: 12, pax: 130, layout, to: "Durban" }, 0),
      at = (hour, more) => ({ ...demoAt(45), belts: false, toGo: 300, total: 400, hour, ...more });
    step(S, 1, at(8));
    const up = new Set(),
      had = new Set();
    for (let i = 0; i < 9000; i++) {
      step(S, 1, at(8));
      for (const p of S.people) if (p.st == "roam" && !p.path.length) up.add(p.act.replace(/ (to talk to|a |some ).*/, ""));
    }
    for (const p of S.people) for (const x of p.had) had.add(x);
    assert.ok(up.size >= 2, `${layout}: ${[...up]}`);
    assert.ok(
      menuFrom("").breakfast.some((x) => had.has(x)),
      [...had].join(),
    );
    assert.ok(!had.has("beef stew with mash") && !had.has("a gin and tonic"));
    for (let i = 0; i < 400; i++) step(S, 1, at(8, { belts: true }));
    assert.equal(S.people.filter((p) => p.st != "seat").length, 0, "all back with the sign on");
  }
});

test("when the seatbelt sign goes off a few people get up, for the overhead bins and the toilet", () => {
  for (const layout of ["ba", "eco", "saa"]) {
    const bins = new Set(),
      lavs = new Set();
    let off = 0,
      first = 0,
      most = 0;
    // (over two flights, as one may have hardly anybody who needs to)
    for (const seed of [21, 24]) {
      off = 0;
      fly({ seed, pax: 135, layout }, 120, (S) => {
        if (S.stage == "climb" && !S.belts && !off) off = S.t;
        if (!off || S.t > off + 420) return;
        const up = S.people.filter((p) => p.st != "seat");
        if (up.length && !first) first = S.t - off;
        most = Math.max(most, up.length);
        for (const p of up)
          if (/overhead bin/.test(p.act) || /overhead bin/.test(p.then || "")) bins.add(seed + p.id);
          else if (["up", "lav"].includes(p.st)) lavs.add(seed + p.id);
      });
    }
    console.log(layout, "after the sign: first up", first, "s, to the bins", bins.size, "to the toilet", lavs.size, "most up at once", most);
    assert.ok(first < 90 && bins.size >= 1 && bins.size <= 40 && lavs.size >= 2 && lavs.size <= 60 && most <= 18);
  }
});

// Against what was seen of 1,540 passengers on ten flights across the United States (Hertzberg and others, PNAS, 2018): 38% never left their seat,
// 38% once, 13% twice; 43% by the window got up, 62% in the middle and 80% on the aisle; and half never went to the toilet
test("over four hours about as many people get up, and from the seats they do, as on real flights", () => {
  const L = layout("eco"),
    times = [0, 0, 0, 0],
    by = { window: [0, 0], aisle: [0, 0] };
  let all = 0,
    never = 0,
    film = [];
  for (const seed of [3, 12]) {
    const S = create({ seed, pax: 165, layout: "eco", service: "full", dep: "KJFK", from: "New York", to: "Seattle", cargo: 0 }, 0),
      T = S.people.map(() => ({ n: 0, lav: 0, seat: true, film: 0 }));
    press(S, "board");
    while (S.stage != "ready" && S.t < 7200) step(S, 1, demoAt(0, 240));
    for (let m = 0; S.stage != "taxiin" && m < 300; m += 1 / 60) {
      step(S, 1, demoAt(m, 240));
      const a = action(S);
      if (a?.[0]) press(S, a[0]);
      S.people.forEach((p, i) => {
        const q = T[i],
          seat = p.st == "seat";
        if (q.seat && !seat) q.n++;
        if (p.st == "lav") q.lav = 1;
        if (p.k == "film") q.film += 1 / 60;
        q.seat = seat;
      });
    }
    S.people.forEach((p, i) => {
      const q = T[i],
        s = L.byId[p.seat];
      all++;
      times[Math.min(3, q.n)]++;
      if (!q.lav) never++;
      if (q.film) film.push(q.film);
      const b = by[s.window ? "window" : s.aisle ? "aisle" : ""];
      if (b) {
        b[1]++;
        if (q.n) b[0]++;
      }
    });
  }
  const pct = (a, b = all) => Math.round((100 * a) / b);
  console.log(
    "got up 0, 1, 2, more:",
    times.map((n) => pct(n)).join(" "),
    "never to the toilet",
    pct(never),
    "window",
    pct(...by.window),
    "aisle",
    pct(...by.aisle),
  );
  assert.ok(pct(times[0]) >= 28 && pct(times[0]) <= 52);
  assert.ok(pct(times[1]) >= 28 && pct(times[1]) <= 52);
  assert.ok(pct(never) >= 38 && pct(never) <= 64);
  assert.ok(pct(...by.window) + 8 < pct(...by.aisle));
  // those who watch something stay with it
  assert.ok(film.sort((a, b) => a - b)[film.length >> 1] > 30, film[film.length >> 1]);
});

test("a toddler does and thinks what a toddler does, and a ten-year-old does not", () => {
  assert.deepEqual(
    [1, 2, 4, 5, 8, 9, 13, 16, 30].map((age) => stage({ age })),
    [1, 2, 2, 3, 3, 4, 4, 5, 0],
  );
  assert.match(ageWords({ id: "p7", age: 1 }), /^1\d months old|^2[0-3] months old/);
  const seen = {},
    minds = {};
  for (const seed of [3, 5]) {
    const S = create({ seed, pax: 290, layout: "cx77w", to: "Rome" }, 0);
    press(S, "board");
    while (S.stage != "ready") step(S, 2, demoAt(0, 200));
    for (let m = 0; m < 200; m += 1 / 15) {
      step(S, 4, demoAt(m, 200));
      const a = action(S);
      if (a?.[0]) press(S, a[0]);
      if (Math.round(m * 15) % 8 == 0)
        for (const p of S.people)
          if (p.child) {
            (seen[stage(p)] ||= new Set()).add(p.act);
            (minds[stage(p)] ||= new Set()).add(mind(S, p));
            if (p.age < 3) assert.ok(!["up", "lav", "queue"].includes(p.st), `${p.age} years old and off to the toilet alone`);
          }
    }
  }
  const all = (o, ks) => ks.flatMap((k) => [...(o[k] || [])]).join("\n");
  assert.doesNotMatch(all(minds, [1, 2, 3, 4]), /seat next to them|taxi|connection|cigarette|undefined/);
  assert.doesNotMatch(all(seen, [1, 2]), /Reading (?!to)|email|phone|crossword|sudoku|connection|undefined/i);
  assert.doesNotMatch(all(seen, [4]), /Babbling|cartoon|toy car|Giggling|rattle/);
  if (process.env.SHOW) for (const k in seen) console.log(k, [...seen[k]].join(" / "), "\n   MIND", [...minds[k]].join(" / "));
});

test("a call bell is answered within minutes, whatever the crew are at", () => {
  for (const [layoutId, pax] of [
    ["a321", 180],
    ["b77w", 320],
  ]) {
    const S = create({ seed: 5, pax, layout: layoutId, dep: "EGLL", to: "Rome" }, 0),
      waits = [];
    press(S, "board");
    while (S.stage != "ready") step(S, 2, demoAt(0, 260));
    for (let m = 0; m < 215; m += 1 / 60) {
      step(S, 1, demoAt(m, 260));
      const a = action(S);
      if (a?.[0]) press(S, a[0]);
    }
    const T = S.tally;
    console.log(layoutId, "bells", T.calls, "average", (T.wait / T.calls / 60).toFixed(1), "min, too slow", T.slow);
    assert.ok(T.calls > 5 && T.wait / T.calls < 130 && T.slow <= T.calls * 0.06);
  }
});

test("nobody under six goes anywhere alone, and everybody upstairs in a 747 gets there and back", () => {
  const S = create({ seed: 3, pax: 340, layout: "b747", dep: "EGLL", to: "Rome" }, 0),
    up = S.people.filter((p) => /^8[1-4]/.test(p.seat));
  let taken = 0,
    fed = 0;
  assert.equal(layout("b747").seats.filter((s) => s.x > 6500).length, 16);
  const look = () => {
    for (const p of S.people)
      if (p.child && p.age < 6) {
        assert.ok(!["in", "stow", "up", "lav", "stand", "off"].includes(p.st), `${p.name}, ${p.age}, alone: ${p.st}`);
        if (p.st == "led" && S.stage == "cruise") taken++;
      }
  };
  press(S, "board");
  while (S.stage != "ready") {
    step(S, 2, demoAt(0, 240));
    look();
  }
  assert.ok(up.length > 8 && up.every((p) => p.st == "seat" && p.x > 7900));
  for (let m = 0; m < 310 && S.stage != "empty"; m += 1 / 30) {
    step(S, 2, demoAt(m, 240));
    const a = action(S);
    if (a?.[0] && a[0] != "turn") press(S, a[0]);
    look();
    if (m == 0 || S.stage == "cruise") fed = Math.max(fed, up.filter((p) => p.had.length).length);
  }
  assert.equal(S.stage, "empty");
  assert.ok(taken > 0 && fed > up.length * 0.7, `${fed} of ${up.length} upstairs were served`);
});

test("long rough air makes a few ill and one or two of them sick, and they get over it; smooth air does not", () => {
  const fly = (rough, seed) => {
    const S = create({ seed, pax: 160, layout: "a320", dep: "EGLL", to: "Rome" }, 0);
    let most = 0;
    press(S, "board");
    while (S.stage != "ready") step(S, 2, demoAt(0, 150));
    for (let m = 0; m < 240 && S.stage != "empty"; m += 1 / 30) {
      const e = demoAt(m, 150);
      step(S, 2, { ...e, bump: m > 60 && m < 60 + rough ? 0.24 : 0.01 });
      const a = action(S);
      if (a?.[0] && a[0] != "turn") press(S, a[0]);
      most = Math.max(most, S.people.filter((p) => p.ill).length);
    }
    assert.equal(S.stage, "empty");
    assert.ok(!S.people.some((p) => p.ill || p.well));
    return [most, S.tally.sick || 0];
  };
  const calm = fly(0, 12),
    long = fly(12, 12),
    awful = [1, 2, 3, 4, 5, 6].map((seed) => fly(30, seed));
  console.log("ill in smooth air", calm, "after 12 rough minutes", long, "after 30", awful.join(" | "));
  // (one in two hundred of those on board, in the survey that upsets.js names: one or two of them, however bad it is)
  assert.deepEqual(calm, [0, 0]);
  for (const [ill, sick] of [long, ...awful]) assert.ok(ill < 14 && sick <= 2, `${ill} ${sick}`);
  assert.ok(awful.some((x) => x[1]) && awful.reduce((a, x) => a + x[0], 0) >= 8);
});

test("everybody's story fits where they sit: only the rich in First, nobody badly paid in Business, and no group in two classes", () => {
  const LOW =
      /student|postgraduate|postman|barista|bus driver|lorry driver|plumber|electrician|gardener|hairdresser|paramedic|nurse|librarian|violin teacher|carpenter|lab technician|bookseller|waiter|ambulance|lift engineer|auditor|accountant|civil servant|shop owner$/i,
    RICH =
      /chief executive|banker|producer|hotel owner|fund manager|stockbroker|senior partner|fashion designer|concert pianist|developer|shipping|family bank|art collector|novelist|heir|vineyard|racehorse|racing driver|philanthropist|founder|opera singer|chairman|art dealer|jeweller|newspaper owner|record company/i,
    seen = { first: new Set(), biz: new Set() };
  const check = (S, what) => {
    const L = layout(S.cfg.layout),
      groups = {};
    for (const p of S.people) {
      const c = L.byId[p.seat].cls,
        k = c == "club" ? "biz" : c;
      (groups[p.group] ||= new Set()).add(k);
      assert.doesNotMatch(about(S, p), /undefined|,\S|\d/, what);
      if (p.child) continue;
      if (k == "first") assert.match(p.job, RICH, `${what} ${p.seat}`);
      if (k == "first" || k == "biz") {
        assert.doesNotMatch(p.job.replace("Department store owner", ""), LOW, `${what} ${p.seat}`);
        seen[k].add(p.job);
      }
      if (p.nervous) assert.doesNotMatch(p.job, /captain/i);
      if (/^Retired/.test(p.job)) assert.ok(p.age >= 60, `${what} ${p.job} ${p.age}`);
    }
    return groups;
  };
  for (const id of ["ba77w", "rp747", "sq77w", "ba", "b747", "a320"])
    for (let seed = 1; seed < 12; seed++)
      for (const g of Object.values(check(create({ seed, layout: id, pax: layout(id).seats.length - 9, to: "Rome", smoking: id == "rp747" }, 0), id)))
        assert.equal(g.size, 1, `${id}: a group in two classes`);
  assert.ok(seen.first.size > 20 && seen.biz.size > 20);
  // a flight that is on its way already: those in front are given one that fits, at the age they are
  const S = create({ seed: 5, layout: "ba77w", pax: 260, to: "Tokyo" }, 0);
  S.v = 13;
  for (const p of S.people)
    if (!p.child) {
      p.job = "Retired postman";
      p.age = Math.max(p.age, 62);
    }
  const ages = S.people.map((p) => p.age),
    R = resume(JSON.parse(JSON.stringify(S)));
  check({ ...R, people: R.people.filter((p) => layout("ba77w").byId[p.seat].cls != "eco") }, "resumed");
  assert.deepEqual(
    R.people.map((p) => p.age),
    ages,
  );
});

test("a toilet is only taken by somebody who is there, and nobody waits while one of theirs is free", () => {
  for (const [id, hour] of [
    ["rp747", 16],
    ["cx77w", 16],
  ]) {
    const L = layout(id),
      S = create({ seed: 3, pax: Math.round(L.seats.length * 0.85), layout: id, dep: "EGLL", to: "Tokyo", smoking: id == "rp747" }, 0),
      env = (m) => ({ ...demoAt(m, 420), hour: (hour + m / 60) % 24 }),
      took = {};
    let long = 0,
      idle = 0,
      visits = 0;
    press(S, "board");
    while (S.stage != "ready") step(S, 2, env(0));
    for (let m = 0; m < 300; m += 1 / 30) {
      step(S, 2, env(m));
      const a = action(S);
      if (a?.[0]) press(S, a[0]);
      if (S.stage != "cruise") continue;
      for (const l of L.lavs) {
        const p = S.lavs[l.id] && S.people[+S.lavs[l.id].slice(1)];
        if (p && !p.hidden) {
          took[l.id] = (took[l.id] || 0) + 2;
          long = Math.max(long, took[l.id]);
        } else {
          if (took[l.id]) visits++;
          took[l.id] = 0;
        }
      }
      for (const p of S.people)
        if (p.act == "Waiting for the lavatory" && L.lavs.some((l) => (l.bank || l.id) == p.to && !S.lavs[l.id])) {
          p.idle_ = (p.idle_ || 0) + 2;
          idle = Math.max(idle, p.idle_);
        } else p.idle_ = 0;
    }
    console.log(id, "visits", visits, "longest locked and empty", long, "s, longest wait with one free", idle, "s");
    assert.ok(visits > 40 && long < 45);
    assert.ok(idle <= 2, `${id}: somebody waited ${idle} s with one free`); // (one step: whoever was in it has only just come out)
  }
});
