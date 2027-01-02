// Whole flights, stage by stage: the calls before landing, rough air, going round
import { divert } from "../../web/js/events.js";
import assert from "node:assert/strict";
import { action, press, step, summary } from "../../web/js/cabin.js";
import { create } from "../../web/js/flight.js";
import { settle } from "../../web/js/boarding.js";
import { layout } from "../../web/js/layout.js";
import { weights } from "../../web/js/hold.js";
import { demoAt } from "../../web/js/feed.js";
import { test, fly, doorsShut, booked, said } from "./helpers.mjs";

const UP = ["climb", "cruise", "descent", "approach"];

test("a full flight goes through every stage, and everyone gets on, is served, and gets off", () => {
  for (const [cfg, total] of [
    [{ pax: 138, layout: "saa", both: true }, 130],
    [{ pax: 180, layout: "eco" }, 95],
    [{ pax: 150, layout: "ba", both: true }, 210],
    [{ pax: 120, layout: "ba", quick: true, load: "uld", cargo: 2500 }, 320],
  ]) {
    const seats = new Map();
    const { S, seen } = fly(cfg, total, (S) => {
      if (S.t % 30) return;
      const at = new Set();
      for (const p of S.people)
        if (p.st == "seat") {
          assert.ok(!at.has(p.seat));
          at.add(p.seat);
        }
      if (S.sat) return;
      // nobody is up in the lavatory queue once the cabin is secured
      if (S.stage == "takeoff") assert.equal(summary(S).up, 0);
      seats.set(S.t, at.size);
    });
    assert.deepEqual(seen.stages, [
      "boarding",
      "ready",
      "taxi",
      "takeoff",
      "climb",
      "cruise",
      "descent",
      "approach",
      "taxiin",
      "parked",
      "leaving",
      "empty",
    ]);
    console.log(
      cfg.pax,
      cfg.layout,
      `board ${seen.board.toFixed(1)} min, off ${seen.off.toFixed(1)}, services ${S.done}, queue ${seen.maxQueue}, mood ${summary(S).mood}, fed ${S.people.filter((p) => p.had.length).length}`,
    );
    assert.ok(S.hold.items.length > 60 || cfg.load == "uld");
    for (let i = 0; i < 1800 && S.hold.st != "off"; i++) step(S, 1, demoAt(total + 60, total));
    assert.equal(S.hold.st, "off", "everything is off");
    assert.equal(weights(S).n, 0);
    assert.ok(S.done.length >= 2 && S.done.some((k) => k.startsWith("collect")));
    assert.ok(S.people.filter((p) => p.had.length).length > cfg.pax * 0.6);
    assert.ok(seen.board > 3 && seen.board < 40, `boarding ${seen.board}`);
    assert.ok(seen.off > 2 && seen.off < 25, `off ${seen.off}`);
    assert.ok(seen.maxQueue <= 6);
    assert.equal(S.log.filter((x) => x.text == "The safety demonstration").length, 1);
    assert.ok(S.log.every((x) => !/undefined|NaN/.test(x.text)));
  }
});

test("with no calls from the pilot the crew still secure the cabin and sit down in time", () => {
  const sat = {};
  fly(
    { pax: 150 },
    80,
    (S, env) => {
      if (S.stage == "takeoff") sat.off = Boolean(S.sat);
      if (S.stage == "approach" && env.agl < 1000) sat.on = Boolean(S.sat);
    },
    false,
  );
  assert.deepEqual(sat, { off: true, on: true });
});

test("moving off early, or opened in the air, everyone is in a seat", () => {
  const S = create({ seed: 3, pax: 180, layout: "eco" }, 0);
  press(S, "board");
  for (let i = 0; i < 200; i++) step(S, 1, demoAt(0));
  step(S, 1, demoAt(5));
  assert.equal(S.stage, "taxi");
  assert.equal(summary(S).on, 180);
  const T = create({ seed: 3, pax: 90 }, 0);
  step(T, 1, demoAt(45));
  assert.equal(T.stage, "cruise");
  assert.ok(T.people.every((p) => p.st == "seat") && T.free);
  settle(T);
});

test("rough air sends the trolleys back and the crew to their seats, then they carry on", () => {
  const S = create({ seed: 5, pax: 156 }, 0),
    smooth = { ...demoAt(45), belts: false, toGo: 200, total: 240 },
    rough = { ...smooth, bump: 0.3, belts: true };
  step(S, 1, smooth);
  for (let i = 0; i < 900 && !S.carts.length; i++) step(S, 1, smooth);
  for (let i = 0; i < 120; i++) step(S, 1, smooth);
  assert.equal(S.carts.length, 2);
  for (let i = 0; i < 100; i++) step(S, 1, rough);
  assert.ok(S.rough && S.carts.every((c) => c.x == c.home));
  for (let i = 0; i < 3000; i++) step(S, 1, smooth);
  assert.ok(!S.rough && S.done.length >= 1);
});

test("seats and tables are only used when they can be, and the calls before landing do what they say", () => {
  const leant = {};
  for (const service of ["full", "budget"]) {
    let most = 0,
      trays = 0,
      rushed = 0;
    const at = {};
    const { S } = fly({ seed: 9, pax: 170, layout: "eco", service, to: "Nice" }, 150, (S, env) => {
      const back = S.people.filter((p) => p.tilt > 0),
        down = S.people.filter((p) => p.tray);
      most = Math.max(most, back.length);
      trays = Math.max(trays, down.length);
      if (!["climb", "cruise", "descent"].includes(S.stage) || S.secured || !S.free) {
        assert.ok(back.length == 0 || S.t - S.secured < 5, `${back.length} back at ${S.stage}`);
        assert.equal(down.length, 0, S.stage);
      }
      for (const p of back) {
        const s = layout("eco").byId[p.seat];
        assert.ok(!s.fixed, p.seat);
        assert.ok(!(p.tray && p.tilt == 1 && p.rec));
      }
      for (const n of [40, 20, 10]) if (S.told[n]) at[n] ??= env.toGo;
      if (S.told[40] && !S.told[20]) rushed = Math.max(rushed, summary(S).up);
      if (S.secured && S.told[20] && UP.includes(S.stage)) {
        assert.equal(summary(S).up, 0);
        at.secured ??= env.toGo;
      }
      if (S.sat && S.told[20]) at.sat ??= env.toGo;
      if (S.told[20] && env.toGo < 12) assert.ok(S.belts);
      if (S.svc && UP.includes(S.stage)) at.over = env.toGo;
    });
    for (const n of [40, 20, 10]) assert.ok(Math.abs(at[n] - n) < 4, `${n} at ${at[n]}`);
    console.log(service, "back", most, "tables", trays, "up after the 40 minute call", rushed, JSON.stringify(at), String(S.done));
    assert.ok(rushed >= 2 && rushed <= 12 && at.secured > 9 && at.secured < 20 && at.sat <= at[10] && at.sat > 7);
    assert.ok(trays > 20);
    leant[service] = most;
    assert.equal(S.hand, null, "the sign follows X-Plane again");
  }
  assert.equal(leant.budget, 0);
  assert.ok(leant.full > 9 && leant.full < 100, String(leant.full));
});

test("once the cabin is secure for landing, nobody of the crew is left standing in the aisle", () => {
  for (const [id, smoking] of [
    ["rp747", true],
    ["eco", false],
  ]) {
    const total = 110,
      S = create({ seed: 5, pax: 130, layout: id, smoking, dep: "GVAC", from: "Sal", to: "London" }, 0);
    let m = 0;
    press(S, "board");
    while (S.stage != "ready" && S.t < 7200) step(S, 1, demoAt(0, total));
    const fly = (done) => {
      for (; !done() && m < total + 10; m += 1 / 60) step(S, 1, demoAt(m, total));
      assert.ok(m < total + 10, id);
    };
    fly(() => S.secured);
    const until = m + 4;
    fly(() => m >= until || S.sat);
    const L = layout(id);
    if (!S.sat)
      for (const c of S.crew) {
        const j = L.jumps[c.id];
        assert.ok(Math.hypot(c.x - j.x, c.y - j.y) < 2, `${id}: ${c.id} ${c.act}`);
      }
  }
});

test("a go-around frightens some, is explained, and is followed by a landing; a bumpy approach is not one; and a diversion is told of", () => {
  const S = doorsShut(booked({ seed: 7 })),
    T = 95;
  let m = 1;
  while (!(S.stage == "approach" && demoAt(m, T).agl < 900)) {
    m += 1 / 60;
    step(S, 1, demoAt(m, T));
    const a = action(S);
    if (a?.[0]) press(S, a[0]);
  }
  const e = demoAt(m, T);
  assert.ok(!S.arounds);
  for (let i = 0; i < 60; i++) step(S, 1, { ...e, agl: 900 + Math.sin(i / 5) * 200, vs: Math.cos(i / 5) * 800 });
  assert.ok(!S.arounds);
  for (let i = 0; i < 150; i++) step(S, 1, { ...e, phase: i < 60 ? "approach" : "climb", agl: 900 + i * 30, alt: 900 + i * 30, vs: 1800, toGo: 9 });
  assert.equal(S.arounds, 1);
  assert.equal(S.stage, "approach");
  assert.ok(said(S, /explains the go-around/));
  assert.ok(S.crew.every((c) => c.job == "jump"));
  const was = summary(S).mood;
  assert.ok(divert(S, "Naples"));
  assert.equal(S.cfg.to, "Naples");
  assert.ok(summary(S).mood < was - 3);
  // (a long way off: they may be up again meanwhile)
  for (let i = 0; i < 900; i++) step(S, 1, { ...e, phase: "cruise", agl: 24000, alt: 24000, vs: 0, belts: false, toGo: 45 - i / 60 });
  assert.ok(!S.secure && S.crew.some((c) => c.job != "jump"));
  for (let i = 0; i < 1500; i++)
    step(S, 1, {
      ...e,
      phase: i < 1100 ? "descent" : "approach",
      agl: Math.max(300, 24000 - i * 17),
      alt: 24000 - i * 15,
      vs: -1000,
      toGo: 26 - i / 60,
    });
  assert.ok(S.sat);
  for (let i = 0; i < 300; i++)
    step(S, 1, { ...e, phase: i < 100 ? "landed" : "parked", agl: 0, vs: 0, touch: -170, engines: i < 100, belts: i < 160 });
  assert.equal(S.stage, "parked");
  assert.ok(said(S, /In Naples, not Rome/));
  // down and straight up again is one too
  const U = doorsShut(booked({ seed: 8 }));
  m = 1;
  while (U.stage != "taxiin") {
    m += 1 / 30;
    step(U, 2, demoAt(m, T));
    const a = action(U);
    if (a?.[0]) press(U, a[0]);
  }
  for (let i = 0; i < 60; i++) step(U, 1, { ...e, phase: "approach", agl: 200 + i * 30, alt: 200, vs: 1700, toGo: 5 });
  assert.equal(U.arounds, 1);
  assert.equal(U.stage, "approach");
  for (let i = 0; i < 60; i++) step(U, 1, { ...e, phase: "landed", agl: 0, vs: 0, touch: -120, toGo: 0 });
  assert.equal(U.touch, 120);
});

test("after rough air the crew get up when the seatbelt sign goes off, or when it has been smooth for a while", () => {
  const fly = (after) => {
    const S = create({ seed: 5, pax: 120, layout: "eco", dep: "EGLL", from: "London", to: "Rome", cargo: 0 }, 0);
    press(S, "board");
    while (S.stage != "ready") step(S, 2, demoAt(0, 150));
    let m = 0;
    for (; m < 60; m += 1 / 30) step(S, 2, { ...demoAt(m, 150), bump: 0.01 });
    const sit = () => S.crew.filter((c) => c.job == "jump").length,
      at = S.t;
    for (; S.t < at + 120 || (sit() < 4 && S.t < at + 700); m += 1 / 60) step(S, 1, { ...demoAt(m, 150), bump: 0.26, belts: true });
    assert.ok(S.rough && sit() >= 3, `${sit()} sat down`);
    const from = S.t;
    while (S.rough && S.t < from + 400) {
      m += 1 / 60;
      step(S, 1, { ...demoAt(m, 150), ...after });
    }
    const up = S.t - from;
    for (let i = 0; i < 40; i++) {
      m += 1 / 60;
      step(S, 1, { ...demoAt(m, 150), ...after });
    }
    assert.equal(sit(), 0);
    return up;
  };
  const off = fly({ belts: false, bump: 0.22 }),
    smooth = fly({ belts: true, bump: 0.02 });
  assert.ok(off < 20, `${off} s`);
  assert.ok(smooth > 60 && smooth < 110, `${smooth} s`);
});
