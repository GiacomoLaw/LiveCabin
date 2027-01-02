// What there is to eat and drink, and how it is brought
import assert from "node:assert/strict";
import { action, press, step } from "../../web/js/cabin.js";
import { create } from "../../web/js/flight.js";
import { menuOf } from "../../web/js/food.js";
import { fineMenu, ALCOHOL, dry, kitchen, meatless, menuFrom, three } from "../../web/js/menus.js";
import { layout } from "../../web/js/layout.js";
import { demoAt } from "../../web/js/feed.js";
import { test, fly } from "./helpers.mjs";

test("a budget airline sells its food and drinks, and nothing is given away", () => {
  for (const [total, second] of [
    [108, false],
    [210, true],
  ]) {
    const { S } = fly({ seed: 5, pax: 170, layout: "eco", service: "budget" }, total),
      fed = S.people.filter((p) => p.had.length).length;
    assert.deepEqual(S.done.slice(0, 3), ["shop", "collect", "gifts"]);
    assert.equal(S.done.includes("shop2"), second);
    assert.ok(!S.done.some((k) => ["drinks", "snack", "snack2", "meal", "tea", "duty"].includes(k)), String(S.done));
    assert.ok(fed > 170 * 0.2 && fed < 170 * 0.65, `${fed} bought something`);
    assert.ok(S.log.some((x) => /for sale finished, \d+ sold/.test(x.text)));
  }
});

test("what is served depends on where the flight leaves from", () => {
  for (const [icao, k] of [
    ["EGLL", "british"],
    ["FACT", "southAfrican"],
    ["FQMA", "southAfrican"],
    ["HKJK", "african"],
    ["DNMM", "african"],
    ["LTFM", "turkish"],
    ["LFMN", "french"],
    ["OMDB", "arab"],
    ["OPKC", "indian"],
    ["VIDP", "indian"],
    ["ZBAA", "chinese"],
    ["RJTT", "japanese"],
    ["YSSY", "oceanian"],
    ["NZAA", "oceanian"],
    ["KJFK", "american"],
    ["SBGR", "latin"],
    ["UKBB", "central"],
    ["", ""],
    [undefined, ""],
  ])
    assert.equal(kitchen(icao), k, String(icao));
  assert.notEqual(menuFrom("EGLL"), menuFrom("LFPG"));
  assert.ok(dry("OERK") && !dry("OMDB"));
  const S = create({ seed: 2, pax: 160, layout: "saa", dep: "FACT", from: "Cape Town", to: "Johannesburg" }, 0),
    env = (hour) => ({ ...demoAt(45), belts: false, toGo: 200, total: 240, hour });
  for (let i = 0; i < 6000; i++) step(S, 1, env(19));
  const had = new Set(S.people.flatMap((p) => p.had));
  assert.ok(menuFrom("FACT").meal.some((x) => had.has(x)) && fineMenu("FACT").main.some((x) => had.has(x)) && !had.has("lasagne"), [...had].join());
  assert.ok(S.log.some((x) => /^(On the menu|In economy) from Cape Town: /.test(x.text)));
  for (const service of ["full", "budget"]) {
    const T = create({ seed: 2, pax: 160, layout: "eco", service, dep: "OERK" }, 0);
    for (let i = 0; i < 6000; i++) step(T, 1, env(19));
    const all = T.people.flatMap((p) => p.had);
    assert.ok(all.length > 30 && !all.some((x) => ALCOHOL.test(x)), service);
  }
  S.hour = 8;
  assert.ok(menuOf(S, "meal").every((x) => menuFrom("FACT").breakfast.includes(x)));
});

test("every meal has three to choose from, one without meat, and each person has one of them", () => {
  const places = [
    "EGLL",
    "LFPG",
    "LEMD",
    "LIRF",
    "LGAV",
    "EDDF",
    "EHAM",
    "ESSA",
    "EPWA",
    "LTFM",
    "OMDB",
    "GMMN",
    "FAOR",
    "HKJK",
    "VIDP",
    "WSSS",
    "ZBAA",
    "RJTT",
    "YSSY",
    "KJFK",
    "MMMX",
    "SBGR",
    "",
  ];
  for (const at of places) {
    const m = menuFrom(at);
    for (const k of ["breakfast", "meal", "early", "snack"]) {
      const l = three(m[k], Math.random);
      assert.equal(new Set(l).size, 3, `${at} ${k}`);
      assert.ok(l.some(meatless), `${at} ${k}: ${l}`);
    }
  }
  for (const layout of ["ba", "eco", "saa"])
    for (const [total, k] of [
      [100, "snack"],
      [230, "meal"],
    ]) {
      const S = create({ seed: 31, pax: 138, layout, dep: "EGLL", from: "London" }, 0),
        env = { ...demoAt(45), belts: false, toGo: total, total: total + 20, hour: 13 };
      for (let i = 0; i < 9000 && !S.done.includes(k); i++) step(S, 1, env);
      assert.ok(S.done.includes(k));
      for (const list of Object.values(S.trio)) {
        assert.equal(list.length, 3);
        assert.ok(list.every((x) => x.left >= 0));
        assert.ok(list.filter((x) => x.n).length >= 2);
      }
      const all = Object.values(S.trio).flat(),
        served = all.reduce((a, x) => a + x.n, 0),
        tray = new Set(all.map((x) => x.what));
      assert.equal(
        served,
        S.people.reduce((a, p) => a + p.had.filter((x) => tray.has(x)).length, 0),
      );
      // (the front has a menu of its own)
      assert.ok(served > (layout == "eco" ? 90 : 60), `${layout} ${served}`);
      if (layout == "saa" || total == 230)
        console.log(
          S.log
            .filter((x) => /^(Served|On the menu|In )/.test(x.text) && x.text != "In the cruise")
            .map((x) => x.text)
            .reverse()
            .join(" | "),
        );
    }
});

test("the front has a menu of its own, neighbours in the centre talk, and crying is told of only now and then", async () => {
  for (const icao of ["EGLL", "LFPG", "OMDB", "VIDP", "RJTT", "KJFK", "FAOR", "SBGR", ""]) {
    const m = fineMenu(icao, false);
    for (const k of ["starter", "main", "pudding"]) assert.equal(new Set(m[k]).size, 3);
    assert.ok(!m.main.some((x) => menuFrom(icao).meal.includes(x)), icao);
  }
  assert.notDeepEqual(fineMenu("EGLL").main, fineMenu("RJTT").main);
  const L = layout("ba77w"),
    total = 480,
    S = create({ seed: 9, pax: 250, layout: "ba77w", both: true, dep: "RJTT", from: "Tokyo", to: "London", cargo: 0 }, 0),
    pairs = new Set();
  press(S, "board");
  while (S.stage != "ready" && S.t < 7200) step(S, 1, demoAt(0, total));
  for (let m = 0; m < total; m += 1 / 60) {
    step(S, 1, demoAt(m, total));
    const a = action(S);
    if (a?.[0]) press(S, a[0]);
    if (Math.round(m * 60) % 60 == 0)
      for (const p of S.people)
        if (p.k == "talk" && L.byId[p.seat].suite && /[EF]$/.test(p.seat)) {
          const o = S.people.find((q) => q.seat == p.seat.replace(/[EF]$/, (x) => (x == "E" ? "F" : "E")));
          if (o?.k == "talk") pairs.add(L.byId[p.seat].row);
        }
  }
  assert.ok(pairs.size >= 3, `rows talking ${[...pairs]}`);
  assert.ok(S.people.filter((p) => L.byId[p.seat].suite).some((p) => p.had.some((x) => fineMenu("RJTT").main.includes(x))));
  const cries = S.log.filter((x) => /is crying/.test(x.text)).length;
  console.log("rows talking across the centre", pairs.size, "crying told of", cries);
  assert.ok(cries <= 8);
});

test("boarding is by group, and trolleys come from a galley one behind the other", () => {
  for (const [id, service] of [
    ["ba77w", "full"],
    ["ba772", "full"],
    ["ba", "full"],
    ["saa", "full"],
    ["eco", "budget"],
    ["ba", "budget"],
  ]) {
    const L = layout(id),
      wide = L.aisles > 1,
      S = create({ seed: 4, pax: wide ? 225 : 135, layout: id, service, both: wide, dep: "EGLL", from: "London", to: "Rome", cargo: 0 }, 0),
      came = [],
      total = 170;
    let out = 0;
    press(S, "board");
    while (S.stage != "ready" && S.t < 7200) {
      step(S, 1, demoAt(0, total));
      for (const p of S.people)
        if (p.st != "out" && !p.came) {
          p.came = true;
          came.push(p);
          assert.ok(p.wave <= S.wave);
        }
    }
    assert.equal(S.stage, "ready");
    assert.ok(S.t < (wide ? 45 : 40) * 60, `${id} ${S.t / 60}`);
    const calls = S.log
      .filter((x) => x.text.startsWith("Now boarding: "))
      .map((x) => x.text.slice(14))
      .reverse();
    assert.ok(calls.length >= (service == "budget" ? 2 : 3), calls.join());
    assert.ok(!calls.some((x) => /undefined|NaN/.test(x)));
    // each group stays together, and the later ones do come later
    const mean = (w) => {
        const at = came
          .map((p, i) => [p.wave, i])
          .filter((x) => x[0] == w)
          .map((x) => x[1]);
        return at.reduce((a, b) => a + b, 0) / at.length;
      },
      waves = [...new Set(came.map((p) => p.wave))].sort((a, b) => a - b);
    for (let i = 1; i < waves.length; i++) assert.ok(mean(waves[i]) > mean(waves[i - 1]));
    if (id == "ba77w" || service == "budget" || id == "ba") console.log(id, service, "boards in", (S.t / 60).toFixed(0), "min:", calls.join(" | "));
    for (let m = 0; m < total; m += 1 / 60) {
      step(S, 1, demoAt(m, total));
      const a = action(S);
      if (a?.[0]) press(S, a[0]);
      for (const c of S.carts) {
        if (c.x != c.home) out++;
        for (const o of S.carts)
          if (o != c && o.a == c.a && o.home == c.home && o.x != o.home && c.x != c.home)
            assert.ok(Math.abs(o.x - c.x) > 100, `${id} ${m} ${c.id} ${o.id}`);
      }
      if (wide) assert.ok(S.carts.every((c) => c.home > L.doors.at(-1).x));
    }
    assert.ok(out > 600);
    assert.equal(S.carts.length, 0);
    const front = S.people.filter((p) => L.byId[p.seat].cls != "eco" && L.byId[p.seat].cls != "plus");
    if (service == "full") {
      assert.ok(S.fine.done.length >= 2, String(S.fine.done));
      assert.ok(front.filter((p) => p.had.length).length > front.length * 0.8);
    } else assert.ok(!S.fine);
  }
});

test("a full cabin of 514 costs next to nothing to work out, even with every trolley out", () => {
  const L = layout("ana773"),
    S = create({ seed: 4, pax: 514, layout: "ana773", both: true, dep: "RJTT", from: "Tokyo", to: "Sapporo", cargo: 0 }, 0);
  press(S, "board");
  while (S.stage != "ready") step(S, 2, demoAt(0, 200));
  let m = 0;
  while (!S.carts.some((c) => c.i > 2) && m < 120) {
    m += 1 / 30;
    step(S, 2, demoAt(m, 200));
    const a = action(S);
    if (a?.[0]) press(S, a[0]);
  }
  const a = performance.now();
  for (let i = 0; i < 2000; i++) step(S, 1 / 60, demoAt(m, 200));
  // (about a tenth of a millisecond; it was fifteen times that when every seat was looked through for every trolley)
  assert.ok((performance.now() - a) / 2000 < 0.6, "too slow");
});

test("in Business the tables are laid first, and no food is on one for minutes after", () => {
  const S = create({ seed: 9, pax: 250, layout: "cx77w", dep: "VHHH", to: "London" }, 0),
    laid = {},
    first = {};
  let bare = 0;
  press(S, "board");
  while (S.stage != "ready") step(S, 2, demoAt(0, 540));
  for (let m = 0; m < 200; m += 1 / 30) {
    step(S, 2, demoAt(m, 540));
    const a = action(S);
    if (a?.[0]) press(S, a[0]);
    if (S.fine?.k != "dinner") continue;
    for (const p of S.people) {
      if (parseInt(p.seat) > 26) continue;
      if (p.laid) laid[p.id] ??= S.t;
      if (p.have?.k == "meal" && !(p.id in first)) {
        first[p.id] = S.t;
        if (!(p.id in laid)) bare++;
      }
    }
  }
  const waits = Object.keys(first)
    .filter((id) => laid[id])
    .map((id) => (first[id] - laid[id]) / 60);
  console.log(
    "served",
    waits.length,
    "minutes from laid to served",
    Math.min(...waits).toFixed(1),
    "to",
    Math.max(...waits).toFixed(1),
    "dinner done",
    S.fine.done.join(),
  );
  assert.ok(waits.length > 25 && Math.min(...waits) >= 2.4 && bare == 0 && S.fine.done.includes("dinner"));
});

test("somebody who drinks too much is told so, then refused, and it ends; never where no alcohol is loaded", () => {
  let some = 0,
    dealt = 0;
  for (let i = 1; i <= 40; i++) {
    const S = create({ seed: Math.imul(i, 0x9e3779b1) >>> 1, pax: 150, layout: "a320", dep: i % 5 ? "EGLL" : "OEJN", to: "Rome" }, 0),
      F = create({ seed: 1, pax: 150, layout: "a320" }, 0);
    // (only the flights that have one are flown to the end)
    F.people = S.people;
    press(S, "board");
    while (S.stage != "ready") step(S, 5, demoAt(0, 300));
    for (let m = 0; m < 14; m += 1 / 12) {
      step(S, 5, demoAt(m, 300));
      const a = action(S);
      if (a?.[0]) press(S, a[0]);
    }
    if (!(i % 5)) {
      assert.ok(!S.rowdy?.id);
      continue;
    }
    if (!S.rowdy?.id || some > 4) continue;
    some++;
    S.rowdy.end = some == 1 ? 0.97 : 0.3;
    for (let m = 14; m < 400 && S.stage != "empty"; m += 1 / 12) {
      step(S, 5, demoAt(m, 300));
      const a = action(S);
      if (a?.[0] && a[0] != "turn") press(S, a[0]);
    }
    assert.equal(S.stage, "empty");
    if (S.rowdy.lvl == 4) dealt++;
    if (S.rowdy.met) assert.ok(S.rowdy.gone);
  }
  console.log("flights with one", some, "dealt with", dealt);
  assert.ok(some >= 1 && some <= 12 && dealt >= some - 1);
});

test("in First nobody eats a sandwich from home, or works out who owes what", () => {
  const S = create({ seed: 21, layout: "rp747", pax: 300, dep: "EGLL", to: "Tokyo" }, 0),
    L = layout("rp747");
  press(S, "board");
  while (S.stage != "ready") step(S, 5, demoAt(0, 400));
  for (let m = 0; m < 400; m += 1 / 12) {
    step(S, 5, demoAt(m, 400));
    const a = action(S);
    if (a?.[0] && a[0] != "turn") press(S, a[0]);
    for (const p of S.people)
      if (!p.child && ["first", "biz"].includes(L.byId[p.seat].cls))
        assert.doesNotMatch(p.act, /from home|owes what|which train|Sharing a bag of sweets|Peeling an orange/);
  }
});
