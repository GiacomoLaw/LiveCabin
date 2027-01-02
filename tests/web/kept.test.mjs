// Flights that are put by and carried on, also from older versions, and how each is summed up
import assert from "node:assert/strict";
import { STAGES } from "../../web/js/stages.js";
import { overtake, action, press, step } from "../../web/js/cabin.js";
import { create, resume } from "../../web/js/flight.js";
import { about, mind } from "../../web/js/personality.js";
import { against, review } from "../../web/js/review.js";
import { layout } from "../../web/js/layout.js";
import { demoAt, distance, fromSim, sunHeight } from "../../web/js/feed.js";
import { test } from "./helpers.mjs";

test("the state can be kept and carried on, and a sim reading is understood", () => {
  const S = create({ seed: 9, pax: 100 }, 0);
  press(S, "board");
  for (let i = 0; i < 400; i++) step(S, 1, demoAt(0));
  const T = JSON.parse(JSON.stringify(S));
  for (let i = 0; i < 400; i++) {
    step(S, 1, demoAt(0));
    step(T, 1, demoAt(0));
  }
  assert.deepEqual(JSON.parse(JSON.stringify(S)), T);
  const dep = { lat: 51.15, lon: -0.18 },
    arr = { lat: 43.66, lon: 7.21 };
  assert.ok(Math.abs(distance(dep, arr) - 540) < 25);
  const e = fromSim(
    { phase: "cruise", alt: 36000, agl: 35000, gs: 450, vs: 0, ground: false, lat: 48, lon: 3, belts: false },
    { dep, arr },
    Date.UTC(2026, 5, 1, 12),
  );
  assert.ok(e.toGo > 30 && e.toGo < 70 && !e.dark);
  assert.ok(sunHeight(Date.UTC(2026, 5, 1, 0), 51, 0) < -10);
  assert.ok(Object.keys(STAGES).length == 14);
});

test("a flight kept by an older version carries on in this one, with the same people doing the same things", () => {
  const S = create({ seed: 8, pax: 140, to: "Nice" }, 0);
  for (const [min, secured] of [
    [30, false],
    [60, false],
    [89, true],
  ]) {
    for (let m = min - 3; m < min; m += 1 / 60) {
      step(S, 1, demoAt(m));
      const a = action(S);
      if (secured && a?.[0]) press(S, a[0]);
    }
    // (as it was in 1.0.0, before anybody had a personality)
    const old = JSON.parse(JSON.stringify(S));
    old.v = 4;
    for (const k of ["told", "bins", "toGo", "total", "byCall", "lastBag"]) delete old[k];
    delete old.cfg.service;
    for (const p of old.people)
      for (const k of ["trait", "job", "trip", "diary", "times", "tray", "rec", "tilt", "bin", "stow", "rush", "brief"]) delete p[k];
    const R = resume(old),
      seen = (X) => X.people.map((p) => [p.name, p.seat, p.st, p.act, p.mood, p.x, p.y]);
    assert.ok(R);
    assert.deepEqual(seen(R), seen(S));
    assert.deepEqual(R.log, S.log);
    assert.equal(R.stage, S.stage);
    for (let m = min; m < min + 5; m += 1 / 60) step(R, 1, demoAt(m));
    for (const p of R.people) assert.ok(!/undefined/.test(about(R, p) + mind(R, p)));
  }
  assert.equal(resume({ v: 1, people: 3 }), null);
});

test("opened again on the way in, it is not parked until the engines are off", () => {
  const S = create({ seed: 8, pax: 90 }, 0);
  for (let m = 40; m < 105; m += 1 / 60) step(S, 1, demoAt(m));
  const on = { ...demoAt(1e6), engines: true, belts: true };
  assert.equal(S.stage, "approach");
  step(S, 1, { ...on, phase: "takeoff", gs: 90 });
  assert.equal(S.stage, "taxiin");
  for (const phase of ["taxi", "gate", "taxi"]) {
    step(S, 1, { ...on, phase });
    assert.equal(S.stage, "taxiin", phase);
  }
  step(S, 1, { ...on, phase: "parked", engines: false });
  assert.equal(S.stage, "parked");
});

test("opened again with the aircraft further on, the cabin catches up with it", () => {
  const total = 110,
    base = Date.UTC(2026, 11, 30, 5),
    at = (m, x) => ({ ...demoAt(m, total, base), ...x });
  const flown = (to) => {
    const S = create({ seed: 5, pax: 138, layout: "saa", dep: "FAOR", from: "O.R. Tambo", to: "Harare" }, base);
    press(S, "board");
    while (S.stage != "ready" && S.t < 7200) step(S, 1, at(0));
    for (let m = 0; m < to; m += 1 / 60) step(S, 1, at(m));
    return S;
  };
  // (put by during the climb with the trolleys out, opened again on final approach: what happened to somebody updating)
  const S = resume(JSON.parse(JSON.stringify(flown(29)))),
    log = S.log.length,
    near = at(12 + total - 3);
  assert.equal(S.stage, "climb");
  assert.ok(overtake(S, near) > 80);
  step(S, 1, near);
  assert.equal(S.stage, "approach");
  assert.ok(S.secured && S.sat);
  assert.equal(S.carts.length, 0);
  assert.ok(S.people.every((p) => p.st == "seat" && !p.tray && !p.rec));
  assert.ok(S.log.length > log + 6 && S.log.some((x) => x.text == "Cabin secure for landing"));
  assert.equal(S.events.length, 0);
  assert.ok(
    S.log.every((x, i) => !i || x.t <= S.log[i - 1].t + 1000),
    "in order",
  );
  for (let m = 12 + total - 3; m < 12 + total + 60 && S.stage != "empty"; m += 1 / 60) {
    step(S, 1, at(m));
    if (action(S)?.[0] && action(S)[0] != "turn") press(S, action(S)[0]);
  }
  assert.equal(S.stage, "empty");
  // on the ground by then, or put by at the gate and in the cruise by now
  const G = flown(60);
  assert.ok(overtake(G, at(12 + total + 3)) > 40);
  step(G, 1, at(12 + total + 3));
  assert.equal(G.stage, "taxiin");
  const B = flown(1),
    mid = at(80);
  overtake(B, mid);
  step(B, 1, mid);
  assert.equal(B.stage, "cruise");
  assert.ok(B.done.length);
  // and nothing where there is no gap, or on another flight
  const N = flown(50);
  assert.equal(overtake(N, at(50.5)), 0);
  assert.equal(overtake(N, at(40)), 0);
  // without having caught up it is still the approach and not the climb
  const C = flown(29);
  step(C, 1, near);
  assert.equal(C.stage, "approach");
});

test("the summary of a flight adds up, and is put beside the flights before it", () => {
  const S = create({ seed: 3, pax: 150, layout: "a320", dep: "EGLL", from: "London", to: "Rome" }, 0);
  press(S, "board");
  while (S.stage != "ready") step(S, 2, demoAt(0, 200));
  for (let m = 0; m < 290 && S.stage != "empty"; m += 1 / 30) {
    step(S, 2, demoAt(m, 200));
    const a = action(S);
    if (a?.[0] && a[0] != "turn") press(S, a[0]);
  }
  const R = review(S, layout("a320"));
  assert.equal(S.stage, "empty");
  assert.equal(R.n, 150);
  assert.equal(R.classes.length, 2);
  assert.ok(
    R.meals > 60 &&
      R.ate.reduce((a, x) => a + x[1], 0) <= R.meals &&
      R.good.length &&
      R.good.every((x) => x[1] <= 150) &&
      R.air > 150 &&
      R.boarding > 3,
  );
  assert.deepEqual(JSON.parse(JSON.stringify(R)), R);
  assert.equal(against(R, []), null);
  const B = against({ mood: 80, wait: 2 }, [
    { mood: 70, wait: 3 },
    { mood: 74, wait: null },
    { mood: 60, wait: 4 },
  ]);
  assert.deepEqual(B, { of: 3, mood: 12, wait: -1.5, best: true });
});

test("after an update the crew go to where they stand in the galleys now", () => {
  for (const id of ["cx77w", "b747"]) {
    const S = create({ seed: 4, pax: 200, layout: id, dep: "EGLL" }, 0),
      L = layout(id);
    press(S, "board");
    while (S.stage != "ready") step(S, 2, demoAt(0, 400));
    for (let m = 0; m < 90; m += 1 / 20) {
      step(S, 3, demoAt(m, 400));
      const a = action(S);
      if (a?.[0]) press(S, a[0]);
    }
    // (as an older version had them, facing the wrong way in the wrong place)
    S.v = 11;
    for (const c of S.crew)
      if (!c.cart)
        Object.assign(c, {
          job: "idle",
          path: [],
          x: L.posts[c.id].x,
          y: L.posts[c.id].y,
          item: "galley",
          ops: [{ wait: 200, act: "Tidying the galley", item: "galley", rot: L.posts[c.id].rot ? 0 : 180 }],
        });
    const T = resume(JSON.parse(JSON.stringify(S)));
    assert.ok(T);
    step(T, 1, demoAt(90, 400));
    step(T, 1, demoAt(90, 400));
    step(T, 1, demoAt(90, 400));
    for (const c of T.crew) if (c.act == "Tidying the galley" && !c.cart && !c.path.length) assert.equal(c.rot, L.posts[c.id].rot, `${id} ${c.id}`);
  }
});

test("a reading without X-Plane's clock goes on from the last one, and night does not turn to day for a moment", async () => {
  const { fromSim } = await import("../../web/js/feed.js"),
    pc = Date.UTC(2027, 0, 1, 12),
    sim = Date.UTC(2027, 0, 1, 1),
    flight = { dep: { lat: 51, lon: 0 }, arr: { lat: 41, lon: 12 } },
    r = (s, clock) => ({
      phase: "cruise",
      alt: 35000,
      agl: 35000,
      gs: 450,
      vs: 0,
      ground: false,
      engines: true,
      lat: 48,
      lon: 5,
      ...(clock ? { clock: sim + s * 1000 } : {}),
    });
  for (let s = 0; s < 120; s += 2) {
    const e = fromSim(r(s, s % 8 == 0), flight, pc + s * 1000);
    assert.ok(e.dark && e.hour < 3, `${s}: ${e.hour}`);
    assert.ok(Math.abs(e.now - sim - s * 1000) < 1500);
  }
  const S = create({ seed: 2, pax: 60, layout: "a320" }, 0);
  step(S, 1, { ...demoAt(40), dark: true });
  assert.ok(S.dark);
  step(S, 2, { ...demoAt(40), dark: false });
  assert.ok(S.dark);
  for (let i = 0; i < 20; i++) step(S, 1, { ...demoAt(40), dark: false });
  assert.ok(!S.dark);
});
