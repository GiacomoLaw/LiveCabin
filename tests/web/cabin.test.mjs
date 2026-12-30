// Whole flights, a second at a time, with every kind of cabin.
import { test } from "node:test";
import assert from "node:assert/strict";
import { action, create, press, settle, STAGES, step, summary } from "../../web/js/cabin.js";
import { about, mind } from "../../web/js/personality.js";
import { layout } from "../../web/js/layout.js";
import { COMPS, startLoading, stepHold, weights } from "../../web/js/hold.js";
import { demoAt, distance, fromSim, sunHeight } from "../../web/js/feed.js";

export function fly(cfg, total, look = () => {}, calls = true) {
  const S = create({ seed: 7, ...cfg }, 0), seen = { stages: [], board: 0, off: 0, maxQueue: 0 };
  const note = (env) => {
    if (seen.stages.at(-1) != S.stage) seen.stages.push(S.stage);
    seen.maxQueue = Math.max(seen.maxQueue, summary(S).queue);
    for (const p of [...S.people, ...S.crew]) assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.mood ?? 0), `${p.id} at ${S.stage}`);
    look(S, env);
  };
  const env0 = demoAt(0, total);
  press(S, "board");
  while (S.stage != "ready" && S.t < 7200) { step(S, 1, env0); note(env0); }
  seen.board = S.t / 60;
  let min = 0;
  for (; S.stage != "empty" && min < total + 120; min += 1 / 60) {
    const env = demoAt(min, total);
    step(S, 1, env);
    note(env);
    const a = action(S);
    if (S.stage == "leaving") seen.off += 1 / 60;
    if (a?.[0] && (calls || a[0] == "clear")) press(S, a[0]);
  }
  return { S, seen };
}

test("the cabin is that of the seat map, with no seat on top of another", () => {
  for (const [id, n] of [["ba", 156], ["eco", 180], ["saa", 138]]) {
    const L = layout(id);
    assert.equal(L.seats.length, n);
    assert.equal(new Set(L.seats.map((s) => s.id)).size, n);
    assert.equal(Boolean(L.byId["1B"]), id == "eco");
    assert.ok(L.byId["15E"] && L.byId["30F"] && !L.byId["31A"]);
    assert.deepEqual(L.rows.filter((r) => r.exit).map((r) => r.n), id == "saa" ? [12, 14] : [11, 12]);
    if (id == "saa") { assert.equal(L.seats.filter((s) => s.cls == "biz").length, 24); assert.ok(!L.byId["1B"] && !L.byId["7A"] && !L.byId["13C"] && L.byId["11B"]); }
    for (const a of L.seats) for (const b of L.seats) if (a != b) assert.ok(Math.abs(a.x - b.x) > 60 || Math.abs(a.y - b.y) > 45, `${a.id} ${b.id}`);
    assert.ok(L.lastX + 38 < (L.back == "classic" ? L.lavs[1].x : L.doors.find((d) => d.id == "4L").x - 41), "clear of what is behind");
  }
});

test("a full flight goes through every stage, and everyone gets on, is served, and gets off", () => {
  for (const [cfg, total] of [[{ pax: 138, layout: "saa", both: true }, 130], [{ pax: 180, layout: "eco" }, 95], [{ pax: 150, layout: "ba", both: true }, 210], [{ pax: 120, layout: "ba", quick: true, load: "uld", cargo: 2500 }, 320]]) {
    const seats = new Map();
    const { S, seen } = fly(cfg, total, (S) => {
      if (S.t % 30) return;
      const at = new Set();
      for (const p of S.people) if (p.st == "seat") { assert.ok(!at.has(p.seat)); at.add(p.seat); }
      if (S.sat) return;
      // nobody is up in the lavatory queue once the cabin is secured
      if (S.stage == "takeoff") assert.equal(summary(S).up, 0);
      seats.set(S.t, at.size);
    });
    assert.deepEqual(seen.stages, ["boarding", "ready", "taxi", "takeoff", "climb", "cruise", "descent", "approach", "taxiin", "parked", "leaving", "empty"]);
    console.log(cfg.pax, cfg.layout, `board ${seen.board.toFixed(1)} min, off ${seen.off.toFixed(1)}, services ${S.done}, queue ${seen.maxQueue}, mood ${summary(S).mood}, fed ${S.people.filter((p) => p.had.length).length}`);
    assert.ok(S.hold.items.length > 60 || cfg.load == "uld");
    for (let i = 0; i < 1800 && S.hold.st != "off"; i++) step(S, 1, demoAt(total + 60, total));
    assert.equal(S.hold.st, "off", "everything is off");
    assert.equal(weights(S).n, 0);
    assert.ok(S.done.length >= 2 && S.done.some((k) => k.startsWith("collect")));
    assert.ok(S.people.filter((p) => p.had.length).length > cfg.pax * 0.6);
    assert.ok(seen.board > 3 && seen.board < 40, `boarding ${seen.board}`);
    assert.ok(seen.off > 2 && seen.off < 25, `off ${seen.off}`);
    assert.ok(seen.maxQueue <= 10);
    assert.equal(S.log.filter((x) => x.text == "The safety demonstration").length, 1);
    assert.ok(S.log.every((x) => !/undefined|NaN/.test(x.text)));
  }
});

test("with no calls from the pilot the crew still secure the cabin and sit down in time", () => {
  const sat = {};
  fly({ pax: 150 }, 80, (S, env) => {
    if (S.stage == "takeoff") sat.off = Boolean(S.sat);
    if (S.stage == "approach" && env.agl < 1000) sat.on = Boolean(S.sat);
  }, false);
  assert.deepEqual(sat, { off: true, on: true });
});

test("moving off early, or opened in the air, everyone is in a seat", () => {
  const S = create({ seed: 3, pax: 180, layout: "eco" }, 0);
  press(S, "board");
  for (let i = 0; i < 200; i++) step(S, 1, demoAt(0));
  step(S, 1, demoAt(3));
  assert.equal(S.stage, "taxi");
  assert.equal(summary(S).on, 180);
  const T = create({ seed: 3, pax: 90 }, 0);
  step(T, 1, demoAt(45));
  assert.equal(T.stage, "cruise");
  assert.ok(T.people.every((p) => p.st == "seat") && T.free);
  settle(T);
});

test("rough air sends the trolleys back and the crew to their seats, then they carry on", () => {
  const S = create({ seed: 5, pax: 156 }, 0), smooth = { ...demoAt(45), belts: false, toGo: 200, total: 240 }, rough = { ...smooth, bump: 0.3, belts: true };
  step(S, 1, smooth);
  for (let i = 0; i < 700 && !S.carts.length; i++) step(S, 1, smooth);
  for (let i = 0; i < 120; i++) step(S, 1, smooth);
  assert.equal(S.carts.length, 2);
  for (let i = 0; i < 100; i++) step(S, 1, rough);
  assert.ok(S.rough && S.carts.every((c) => c.x == c.home));
  for (let i = 0; i < 1500; i++) step(S, 1, smooth);
  assert.ok(!S.rough && S.done.length >= 1);
});

test("everything that is loaded has a place of its own inside its compartment, and none is left out", () => {
  for (const cfg of [{ pax: 180, layout: "eco", cargo: 1500 }, { pax: 156, bags: 280, cargo: 0 }, { pax: 150, load: "uld", cargo: 2000 }, { pax: 5, bags: 0, cargo: 0 }]) {
    const S = create({ seed: 11, ...cfg }, 0), H = S.hold, places = new Set();
    if (cfg.bags && cfg.load != "uld") assert.equal(H.items.filter((x) => x.who && x.what != "Pushchair" && !x.pet).length, cfg.bags);
    for (const x of H.items) { const c = COMPS.find((c) => c.id == x.comp), k = [x.comp, x.to.x, x.to.y, x.to.k].join(); assert.ok(!places.has(k)); places.add(k); assert.ok(x.to.x > c.x0 && x.to.x < c.x1); }
    startLoading(S);
    let t = 0;
    for (; H.st == "loading" && t < 7200; t++) stepHold(S, 1, () => {}, {});
    assert.equal(H.st, "stowed");
    assert.equal(weights(S).n, H.items.length);
    console.log(cfg, `${H.items.length} pieces, ${weights(S).kg} kg, ${(t / 60).toFixed(1)} min`);
  }
});

test("everyone is somebody, and things happen between them that make sense", () => {
  const seen = new Set();
  for (const seed of [1, 2, 3, 4]) {
    const S = create({ seed, pax: 156, to: "Nice" }, 0);
    for (const p of [...S.people, ...S.crew]) assert.doesNotMatch(about(S, p), /undefined|null|NaN|\{to\}|\.\.|^\W/);
    for (const p of S.people) if (/^Retired/.test(p.job)) assert.ok(p.age >= 60, `${p.job} ${p.age}`);
    assert.ok(new Set(S.people.map((p) => about(S, p))).size > 80, "no two rows the same");
    press(S, "board");
    let min = 0, n = 0;
    const acts = new Set();
    for (; S.stage != "empty" && n < 20000; n++) {
      const env = demoAt(S.stage == "boarding" || S.stage == "ready" && !min ? 0 : (min += 1 / 60), 95);
      if (S.stage == "ready") min += 1 / 60;
      step(S, 1, env);
      if (S.stage == "parked") press(S, "clear");
      if (n % 60 == 0) for (const p of S.people) { acts.add(p.act); assert.doesNotMatch(p.act + mind(S, p), /undefined|null|\{to\}/); assert.ok(p.mood >= 0 && p.mood <= 100); assert.ok(p.diary.length <= 10); }
    }
    const life = S.log.filter((x) => x.k == "life");
    assert.ok(life.length >= 1 && life.length <= 7, `${life.length} moments`);
    for (const x of life) seen.add(x.text.replace(/[A-Z]\w+/g, "*"));
    assert.ok(acts.size > 60, `${acts.size} things going on`);
    if (seed == 1) console.log(life.map((x) => x.text).join(" | "), acts.size);
    assert.ok(JSON.stringify(S).length < 6e5, "small enough to keep");
  }
  assert.ok(seen.size >= 5);
}
);

test("people get up for a reason and go back, and the food suits the hour", () => {
  for (const layout of ["ba", "saa", "eco"]) {
    const S = create({ seed: 12, pax: 130, layout, to: "Durban" }, 0), at = (hour, more) => ({ ...demoAt(45), belts: false, toGo: 300, total: 400, hour, ...more });
    step(S, 1, at(8));
    const up = new Set(), had = new Set();
    for (let i = 0; i < 9000; i++) { step(S, 1, at(8)); for (const p of S.people) if (p.st == "roam" && !p.path.length) up.add(p.act.replace(/ (to talk to|a |some ).*/, "")); }
    for (const p of S.people) for (const x of p.had) had.add(x);
    assert.ok(up.size >= 2, `${layout}: ${[...up]}`);
    assert.ok(had.has("a cooked breakfast") || had.has("an omelette with tomatoes"), [...had].join());
    assert.ok(!had.has("beef stew with mash") && !had.has("a gin and tonic"));
    for (let i = 0; i < 400; i++) step(S, 1, at(8, { belts: true }));
    assert.equal(S.people.filter((p) => p.st != "seat").length, 0, "all back with the sign on");
  }
});

test("the state can be kept and carried on, and a sim reading is understood", () => {
  const S = create({ seed: 9, pax: 100 }, 0);
  press(S, "board");
  for (let i = 0; i < 400; i++) step(S, 1, demoAt(0));
  const T = JSON.parse(JSON.stringify(S));
  for (let i = 0; i < 400; i++) { step(S, 1, demoAt(0)); step(T, 1, demoAt(0)); }
  assert.deepEqual(JSON.parse(JSON.stringify(S)), T);
  const dep = { lat: 51.15, lon: -0.18 }, arr = { lat: 43.66, lon: 7.21 };
  assert.ok(Math.abs(distance(dep, arr) - 540) < 25);
  const e = fromSim({ phase: "cruise", alt: 36000, agl: 35000, gs: 450, vs: 0, ground: false, lat: 48, lon: 3, belts: false }, { dep, arr }, Date.UTC(2026, 5, 1, 12));
  assert.ok(e.toGo > 30 && e.toGo < 70 && !e.dark);
  assert.ok(sunHeight(Date.UTC(2026, 5, 1, 0), 51, 0) < -10);
  assert.ok(Object.keys(STAGES).length == 13);
});

test("a budget airline sells its food and drinks, and nothing is given away", () => {
  for (const [total, second] of [[95, false], [210, true]]) {
    const { S } = fly({ seed: 5, pax: 170, layout: "eco", service: "budget" }, total), fed = S.people.filter((p) => p.had.length).length;
    assert.deepEqual(S.done.slice(0, 3), ["shop", "collect", "gifts"]);
    assert.equal(S.done.includes("shop2"), second);
    assert.ok(!S.done.some((k) => ["drinks", "snack", "snack2", "meal", "tea", "duty"].includes(k)), String(S.done));
    assert.ok(fed > 170 * 0.2 && fed < 170 * 0.65, `${fed} bought something`);
    assert.ok(S.log.some((x) => /for sale finished, \d+ sold/.test(x.text)));
  }
});
