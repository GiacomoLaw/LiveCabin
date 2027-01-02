// At the gate: bags, doors, waiting, pushing back and the turnaround
import assert from "node:assert/strict";
import { stageName } from "../../web/js/stages.js";
import { action, press, step, summary } from "../../web/js/cabin.js";
import { create, nextFlight } from "../../web/js/flight.js";
import { COMPS, startLoading, stepHold, weights } from "../../web/js/hold.js";
import { demoAt } from "../../web/js/feed.js";
import { test, fly, booked, doorsShut, said } from "./helpers.mjs";

test("everything that is loaded has a place of its own inside its compartment, and none is left out", () => {
  for (const cfg of [
    { pax: 180, layout: "eco", cargo: 1500 },
    { pax: 156, bags: 280, cargo: 0 },
    { pax: 150, load: "uld", cargo: 2000 },
    { pax: 5, bags: 0, cargo: 0 },
  ]) {
    const S = create({ seed: 11, ...cfg }, 0),
      H = S.hold,
      places = new Set();
    if (cfg.bags && cfg.load != "uld") assert.equal(H.items.filter((x) => x.who && x.what != "Pushchair" && !x.pet).length, cfg.bags);
    for (const x of H.items) {
      const c = COMPS.find((c) => c.id == x.comp),
        k = [x.comp, x.to.x, x.to.y, x.to.k].join();
      assert.ok(!places.has(k));
      places.add(k);
      assert.ok(x.to.x > c.x0 && x.to.x < c.x1);
    }
    startLoading(S);
    let t = 0;
    for (; H.st == "loading" && t < 7200; t++) stepHold(S, 1, () => {}, {});
    assert.equal(H.st, "stowed");
    assert.equal(weights(S).n, H.items.length);
    console.log(cfg, `${H.items.length} pieces, ${weights(S).kg} kg, ${(t / 60).toFixed(1)} min`);
  }
});

test("whoever has a cabin bag stops to put it in a bin with room, and nobody waits in a long line for the toilet", () => {
  for (const [layout, pax] of [
    ["eco", 180],
    ["ba", 156],
    ["saa", 138],
  ]) {
    const S = create({ seed: 4, pax, layout }, 0),
      stopped = new Set();
    let further = 0;
    press(S, "board");
    while (S.stage != "ready" && S.t < 7200) {
      step(S, 1, demoAt(0));
      for (const p of S.people) if (p.st == "stow" && !p.path.length && p.bag) stopped.add(p.id);
    }
    assert.equal(S.stage, "ready");
    const with_ = S.people.filter((p) => p.bag);
    assert.ok(
      with_.every((p) => stopped.has(p.id)),
      "each of them stops",
    );
    assert.ok(Object.values(S.bins).every((n) => n <= 2));
    further = with_.filter((p) => p.bin && p.bin != +p.seat.slice(0, -1)).length;
    assert.ok(further > 0 && further < with_.length / 2, `${further} of ${with_.length} go further along`);
  }
  let long = 0,
    n = 0,
    gone = new Set();
  fly({ seed: 6, pax: 170, layout: "eco" }, 95, (S) => {
    if (["climb", "cruise", "descent"].includes(S.stage)) {
      n++;
      if (summary(S).queue > 3) long++;
      for (const p of S.people) if (p.st == "lav") gone.add(p.id);
    }
  });
  assert.ok(long < n * 0.23 && gone.size > 8 && gone.size < 60, `${long} of ${n} s, ${gone.size} went`);
});

test("a turnaround cleans, caters and loads, then the same crew fly the next flight, more than once", () => {
  for (const [layout, service, given] of [
    ["ba", "full", 60],
    ["eco", "budget", 60],
    ["saa", "full", 2400],
  ]) {
    let { S } = fly({ seed: 12, pax: 120, layout, service, dep: "EGKK", to: "Nice" }, 95);
    const crew = S.crew.map((c) => c.name).join();
    for (let leg = 1; leg <= 2; leg++) {
      const gate = { ...demoAt(1e6), engines: false },
        from = S.t;
      assert.equal(action(S)[0], "turn");
      press(S, "turn");
      assert.equal(S.stage, "turn");
      const litter = S.turn.litter.length;
      let most = 0,
        full = 0;
      assert.ok(litter > 20);
      while (S.stage == "turn" && S.t - from < 7200) {
        if (S.t - from >= given && !S.turn.next)
          nextFlight(S, { pax: 90 + leg, dep: "LFMN", from: "Nice", to: "London", number: `BA${leg}`, cargo: 500 });
        step(S, 1, gate);
        if (S.turn) {
          most = Math.max(most, S.turn.staff.length);
          full = Math.max(full, S.turn.trolleys);
        }
        for (const p of [...S.crew, ...(S.turn?.staff || [])]) assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y));
      }
      console.log(layout, service, "leg", leg, "turnaround", ((S.t - from) / 60).toFixed(1), "min, trolleys", full, "helpers", most);
      assert.equal(S.stage, "waiting");
      assert.equal(S.turn, null);
      assert.ok(S.t - from > 6 * 60 && S.t - from < 55 * 60);
      assert.equal(S.people.length, 90 + leg);
      assert.ok(S.people.every((p) => p.st == "out"));
      assert.equal(S.crew.map((c) => c.name).join(), crew);
      assert.equal(full, service == "budget" ? 5 : 11);
      assert.ok(!S.door["1R"] && !S.door["4R"] && !S.flown && !S.done.length);
      // and off again
      press(S, "board");
      for (let i = 0; S.stage != "ready" && i < 7200; i++) step(S, 1, demoAt(0));
      assert.equal(summary(S).on, 90 + leg);
      const seen = new Set();
      for (let m = 0; S.stage != "empty" && m < 200; m += 1 / 60) {
        step(S, 1, demoAt(m, 95));
        seen.add(S.stage);
        const a = action(S);
        if (a?.[0] && a[0] != "turn") press(S, a[0]);
      }
      assert.ok(
        ["taxi", "climb", "cruise", "descent", "leaving", "empty"].every((x) => seen.has(x)),
        [...seen].join(),
      );
      assert.ok(S.done.length && S.log.every((x) => !/undefined|NaN/.test(x.text)));
    }
  }
  // moved off in the middle of it
  const { S } = fly({ seed: 3, pax: 80 }, 95);
  press(S, "turn");
  for (let i = 0; i < 100; i++) step(S, 1, demoAt(1e6));
  step(S, 1, demoAt(5));
  assert.equal(S.stage, "turn", "not without a flight");
  nextFlight(S, { pax: 70, to: "Rome" });
  step(S, 1, demoAt(5));
  assert.equal(S.stage, "taxi");
  assert.equal(summary(S).on, 70);
  assert.equal(S.hold.st, "stowed");
});

test("wheelchairs first on and last off, babies on laps, latecomers, and the bags of those who never come are taken off", () => {
  let wheels = 0,
    laps = 0,
    late = 0,
    never = 0,
    crowds = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const S = booked({ seed }),
      of = (f) => S.people.filter(f).length;
    wheels += of((p) => p.wheel);
    laps += of((p) => p.lap);
    late += of((p) => p.late);
    never += of((p) => p.never);
    crowds += S.crowd ? 1 : 0;
  }
  assert.ok(
    wheels > 10 && wheels < 120 && laps > 10 && laps < 140 && late > 15 && late < 120 && never > 8 && never < 45 && crowds > 8 && crowds < 40,
    [wheels, laps, late, never, crowds].join(),
  );
  for (const load of ["loose", "uld"]) {
    let seed = 1,
      S;
    do S = booked({ seed: seed++, load });
    while (!(
      S.people.some((p) => p.never && S.hold.items.some((x) => load == "uld" || x.who == p.id)) &&
      S.people.some((p) => p.late) &&
      S.people.some((p) => p.wheel)
    ));
    const never = S.people.filter((p) => p.never),
      all = S.people.length;
    doorsShut(S);
    assert.ok(never.every((p) => p.st == "gone"));
    assert.equal(S.people.filter((p) => p.st == "seat").length, all - never.length);
    assert.ok(said(S, new RegExp(`Headcount: ${all - never.length}`)) && said(S, /armed and cross-checked/) && !S.hold.off);
    if (load == "loose") assert.ok(S.hold.items.filter((x) => never.some((p) => p.id == x.who)).every((x) => x.st == "out"));
    else assert.ok(S.hold.items.every((x) => x.st == "in"));
    let m = 2,
      order = [];
    while (S.stage != "empty" && m < 200) {
      m += 1 / 30;
      const was = new Set(S.people.filter((p) => p.st == "gone").map((p) => p.id));
      step(S, 2, demoAt(m, 80));
      for (const p of S.people) if (p.st == "gone" && !was.has(p.id)) order.push(p);
      const a = action(S);
      if (a?.[0] && S.stage != "empty") press(S, a[0]);
    }
    assert.equal(S.stage, "empty");
    assert.ok(order.at(-1).wheel);
    assert.ok(said(S, /disarmed and cross-checked/));
  }
  // moving off at once leaves nobody standing, and those who never came behind
  let seed = 1,
    S;
  do S = booked({ seed: seed++ });
  while (!S.people.some((p) => p.never));
  press(S, "board");
  for (let i = 0; i < 300; i++) step(S, 1, demoAt(0, 95));
  for (let i = 0; i < 30; i++) step(S, 1, demoAt(5, 95));
  assert.equal(S.stage, "taxi");
  assert.ok(S.people.every((p) => p.st == (p.never ? "gone" : "seat")));
});

test("a long wait at the gate brings a word from the flight deck, water, and a worse mood; a short one does not", () => {
  const S = doorsShut(booked({ seed: 3 })),
    mood = summary(S).mood,
    sit = (mins) => {
      for (let i = 0; i < mins * 60; i++) step(S, 1, demoAt(0, 95));
    };
  sit(8);
  assert.ok(!said(S, /sorry for the wait/));
  assert.equal(summary(S).mood, mood);
  sit(6);
  assert.ok(said(S, /sorry for the wait/));
  sit(25);
  assert.ok(S.people.filter((p) => p.had.includes("a cup of water")).length > 40);
  assert.ok(summary(S).mood < mood - 1);
  sit(15);
  assert.ok(S.people.filter((p) => p.have?.trash).length < 6, "cups are collected");
  let m = 2;
  while (S.stage != "climb" && m < 40) {
    m += 1 / 60;
    step(S, 1, demoAt(m, 95));
    const a = action(S);
    if (a?.[0]) press(S, a[0]);
  }
  assert.ok(S.secured || S.free);
  assert.ok(S.people.every((p) => ["seat", "gone"].includes(p.st)));
});

test("the cabin gets hot at the gate without its APU, rain is noticed, and X-Plane saying nothing changes nothing", () => {
  const S = doorsShut(booked({ seed: 3 })),
    env = (more) => ({ ...demoAt(0, 95), out: 33, rain: 0, apu: true, ...more });
  for (let i = 0; i < 60; i++) step(S, 1, env());
  assert.ok(Math.abs(S.warm - 22) < 1);
  for (let i = 0; i < 1500; i++) step(S, 1, env({ apu: false }));
  assert.ok(S.warm > 27 && said(S, /getting hot/));
  for (let i = 0; i < 1800; i++) step(S, 1, env({ rain: 0.5 }));
  assert.ok(S.warm < 24 && said(S, /raining/));
  // (an aircraft that never says its APU runs is not thought to be without air)
  const T = doorsShut(booked({ seed: 3 }));
  T.apu = false;
  for (let i = 0; i < 2400; i++) step(T, 1, env({ apu: false }));
  assert.ok(Math.abs(T.warm - 22) < 1);
  const U = doorsShut(booked({ seed: 3 }));
  for (let i = 0; i < 60; i++) step(U, 1, { ...env(), out: null });
  assert.equal(U.out, null);
});

test("pushed back, they are on their way: no longer waiting, and the safety demonstration begins", () => {
  const S = create({ seed: 8, pax: 130, layout: "a320", dep: "EGLL" }, 0),
    env = (more) => ({ ...demoAt(0, 120), engines: false, ...more });
  press(S, "board");
  while (S.stage != "ready") step(S, 2, env({}));
  for (let i = 0; i < 200; i++) step(S, 2, env({}));
  assert.ok(!S.demo && !S.pushed);
  for (let i = 0; i < 20; i++) step(S, 2, env({ push: true, gs: 2 }));
  assert.equal(S.stage, "ready");
  assert.ok(S.pushed && S.pushing && S.demo && !S.demo.over);
  assert.equal(stageName(S), "Pushing back");
  for (let i = 0; i < 60; i++) step(S, 2, env({ push: true, gs: 0, engines: true }));
  assert.equal(stageName(S), "Pushed back");
  assert.ok(S.log.some((x) => /engines are started/.test(x.text)));
  // moving before everybody is on board: they are hurried, as on the way to the runway
  const T = create({ seed: 8, pax: 130, layout: "a320" }, 0);
  press(T, "board");
  for (let i = 0; i < 100; i++) step(T, 2, env({}));
  assert.equal(T.stage, "boarding");
  step(T, 1, env({ push: true, gs: 2 }));
  assert.equal(T.stage, "ready");
  assert.ok(T.people.every((p) => ["seat", "gone"].includes(p.st)));
});

test("it says once when it is good to go, and nothing goes into the hold once it moves", () => {
  const env = (more) => ({ ...demoAt(0, 120), engines: false, ...more });
  for (const layout of ["a320", "ba77w"]) {
    const S = create({ seed: 8, pax: 120, layout, dep: "EGLL", cargo: 2500, real: true }, 0);
    press(S, "board");
    let told = 0,
      i = 0;
    for (; i < 9000 && !(S.go && S.t > S.go + 120); i++) {
      step(S, 1, env({}));
      for (const e of S.events.splice(0))
        if (e.ready) {
          told++;
          assert.equal(S.stage, "ready");
          assert.equal(S.hold.st, "stowed");
          assert.equal(S.close.st, "done");
          assert.ok(S.people.every((p) => ["seat", "gone", "lav"].includes(p.st) || p.hidden));
        }
    }
    assert.equal(told, 1, layout);
    assert.equal(S.log.filter((x) => /^Good to go/.test(x.text)).length, 1);
    const n = weights(S).n;
    for (let k = 0; k < 100; k++) step(S, 1, env({ push: true, gs: 2 }));
    assert.equal(weights(S).n, n);
    assert.ok(!S.hold.left && !S.log.some((x) => /left behind/.test(x.text)));
    // pushed back too soon: what is in stays, and the rest is not put in, then or later
    const T = create({ seed: 8, pax: 120, layout, dep: "EGLL", cargo: 2500, real: true }, 0);
    press(T, "board");
    while (T.hold.items.filter((x) => x.st == "in").length < 4) step(T, 1, env({}));
    const all = T.hold.items.length;
    step(T, 1, env({ push: true, gs: 2 }));
    const on = T.hold.items.length;
    assert.ok(on >= 4 && on < all);
    assert.equal(T.hold.left, all - on);
    for (let m = 1; m < 30; m += 1 / 30) {
      step(T, 2, demoAt(m, 120));
      T.events.length = 0;
    }
    assert.equal(T.hold.items.length, on);
    assert.ok(
      !T.go && T.log.some((x) => x.text.includes(`${all - on} pieces were left behind`)) && !T.log.some((x) => /hurried into the hold/.test(x.text)),
    );
  }
  // opened on the way to the runway, all of it is on board
  const L = create({ seed: 3, pax: 100, layout: "a320", dep: "EGLL", cargo: 900, real: true }, 0);
  step(L, 1, demoAt(6, 120));
  step(L, 1, demoAt(6.1, 120));
  assert.equal(L.hold.st, "stowed");
  assert.ok(L.hold.items.length && !L.hold.left);
});
