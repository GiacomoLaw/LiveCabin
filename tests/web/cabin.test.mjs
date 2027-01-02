// Whole flights, a second at a time, with every kind of cabin.
import { divert } from "../../web/js/events.js";
import { test as every } from "node:test";
import assert from "node:assert/strict";
import { stageName, overtake, action, create, dozing, menuOf, nextFlight, nextService, press, resume, settle, STAGES, step, summary } from "../../web/js/cabin.js";
import { fineMenu, ALCOHOL, dry, kitchen, meatless, menuFrom, three } from "../../web/js/menus.js";
import { about, mind } from "../../web/js/personality.js";
import { against, review } from "../../web/js/review.js";
import { airlineOf } from "../../web/js/airlines.js";
import { ageWords, stage } from "../../web/js/children.js";
import { cast, lines, sentences } from "../../web/js/lines.js";
import { alternates, city } from "../../web/js/places.js";
import { WAITS } from "../../web/js/events.js";
import { common, VOICES } from "../../tools/common.mjs";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { layout, choices, LAYOUTS } from "../../web/js/layout.js";
import { COMPS, startLoading, stepHold, weights } from "../../web/js/hold.js";
import { demoAt, distance, fromSim, sunHeight } from "../../web/js/feed.js";

// (on GitHub they are shared out between a few machines: PART=0/4 is the first of four)
const [part, parts] = (process.env.PART || "0/1").split("/").map(Number); let at = 0;
const test = (...a) => { if (at++ % parts == part) every(...a); };

const UP = ["climb", "cruise", "descent", "approach"];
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
    if (a?.[0] && a[0] != "turn" && (calls || a[0] == "clear")) press(S, a[0]);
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
    assert.ok(seen.maxQueue <= 6);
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
  const S = create({ seed: 5, pax: 156 }, 0), smooth = { ...demoAt(45), belts: false, toGo: 200, total: 240 }, rough = { ...smooth, bump: 0.3, belts: true };
  step(S, 1, smooth);
  for (let i = 0; i < 900 && !S.carts.length; i++) step(S, 1, smooth);
  for (let i = 0; i < 120; i++) step(S, 1, smooth);
  assert.equal(S.carts.length, 2);
  for (let i = 0; i < 100; i++) step(S, 1, rough);
  assert.ok(S.rough && S.carts.every((c) => c.x == c.home));
  for (let i = 0; i < 3000; i++) step(S, 1, smooth);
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
    assert.ok(life.length >= 1 && life.length <= 10, `${life.length} moments`);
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
    assert.ok(menuFrom("").breakfast.some((x) => had.has(x)), [...had].join());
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
  assert.ok(Object.keys(STAGES).length == 14);
});

test("a budget airline sells its food and drinks, and nothing is given away", () => {
  for (const [total, second] of [[108, false], [210, true]]) {
    const { S } = fly({ seed: 5, pax: 170, layout: "eco", service: "budget" }, total), fed = S.people.filter((p) => p.had.length).length;
    assert.deepEqual(S.done.slice(0, 3), ["shop", "collect", "gifts"]);
    assert.equal(S.done.includes("shop2"), second);
    assert.ok(!S.done.some((k) => ["drinks", "snack", "snack2", "meal", "tea", "duty"].includes(k)), String(S.done));
    assert.ok(fed > 170 * 0.2 && fed < 170 * 0.65, `${fed} bought something`);
    assert.ok(S.log.some((x) => /for sale finished, \d+ sold/.test(x.text)));
  }
});

test("seats and tables are only used when they can be, and the calls before landing do what they say", () => {
  const leant = {};
  for (const service of ["full", "budget"]) {
    let most = 0, trays = 0, rushed = 0; const at = {};
    const { S } = fly({ seed: 9, pax: 170, layout: "eco", service, to: "Nice" }, 150, (S, env) => {
      const back = S.people.filter((p) => p.tilt > 0), down = S.people.filter((p) => p.tray);
      most = Math.max(most, back.length); trays = Math.max(trays, down.length);
      if (!["climb", "cruise", "descent"].includes(S.stage) || S.secured || !S.free) { assert.ok(back.length == 0 || S.t - S.secured < 5, `${back.length} back at ${S.stage}`); assert.equal(down.length, 0, S.stage); }
      for (const p of back) { const s = layout("eco").byId[p.seat]; assert.ok(!s.fixed, p.seat); assert.ok(!(p.tray && p.tilt == 1 && p.rec)); }
      for (const n of [40, 20, 10]) if (S.told[n]) at[n] ??= env.toGo;
      if (S.told[40] && !S.told[20]) rushed = Math.max(rushed, summary(S).up);
      if (S.secured && S.told[20] && UP.includes(S.stage)) { assert.equal(summary(S).up, 0); at.secured ??= env.toGo; }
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

test("what is served depends on where the flight leaves from", () => {
  for (const [icao, k] of [["EGLL", "british"], ["FACT", "southAfrican"], ["FQMA", "southAfrican"], ["HKJK", "african"], ["DNMM", "african"], ["LTFM", "turkish"], ["LFMN", "french"], ["OMDB", "arab"], ["OPKC", "indian"], ["VIDP", "indian"], ["ZBAA", "chinese"], ["RJTT", "japanese"], ["YSSY", "oceanian"], ["NZAA", "oceanian"], ["KJFK", "american"], ["SBGR", "latin"], ["UKBB", "central"], ["", ""], [undefined, ""]]) assert.equal(kitchen(icao), k, String(icao));
  assert.notEqual(menuFrom("EGLL"), menuFrom("LFPG"));
  assert.ok(dry("OERK") && !dry("OMDB"));
  const S = create({ seed: 2, pax: 160, layout: "saa", dep: "FACT", from: "Cape Town", to: "Johannesburg" }, 0), env = (hour) => ({ ...demoAt(45), belts: false, toGo: 200, total: 240, hour });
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
  S.hour = 8; assert.ok(menuOf(S, "meal").every((x) => menuFrom("FACT").breakfast.includes(x)));
});

test("whoever has a cabin bag stops to put it in a bin with room, and nobody waits in a long line for the toilet", () => {
  for (const [layout, pax] of [["eco", 180], ["ba", 156], ["saa", 138]]) {
    const S = create({ seed: 4, pax, layout }, 0), stopped = new Set(); let further = 0;
    press(S, "board");
    while (S.stage != "ready" && S.t < 7200) { step(S, 1, demoAt(0)); for (const p of S.people) if (p.st == "stow" && !p.path.length && p.bag) stopped.add(p.id); }
    assert.equal(S.stage, "ready");
    const with_ = S.people.filter((p) => p.bag);
    assert.ok(with_.every((p) => stopped.has(p.id)), "each of them stops");
    assert.ok(Object.values(S.bins).every((n) => n <= 2));
    further = with_.filter((p) => p.bin && p.bin != +p.seat.slice(0, -1)).length;
    assert.ok(further > 0 && further < with_.length / 2, `${further} of ${with_.length} go further along`);
  }
  let long = 0, n = 0, gone = new Set();
  fly({ seed: 6, pax: 170, layout: "eco" }, 95, (S) => { if (["climb", "cruise", "descent"].includes(S.stage)) { n++; if (summary(S).queue > 3) long++; for (const p of S.people) if (p.st == "lav") gone.add(p.id); } });
  assert.ok(long < n * 0.23 && gone.size > 8 && gone.size < 60, `${long} of ${n} s, ${gone.size} went`);
});

test("when the seatbelt sign goes off a few people get up, for the overhead bins and the toilet", () => {
  for (const layout of ["ba", "eco", "saa"]) {
    const bins = new Set(), lavs = new Set(); let off = 0, first = 0, most = 0;
    // (over two flights, as one may have hardly anybody who needs to)
    for (const seed of [21, 24]) { off = 0; fly({ seed, pax: 135, layout }, 120, (S) => {
      if (S.stage == "climb" && !S.belts && !off) off = S.t;
      if (!off || S.t > off + 420) return;
      const up = S.people.filter((p) => p.st != "seat");
      if (up.length && !first) first = S.t - off;
      most = Math.max(most, up.length);
      for (const p of up) if (/overhead bin/.test(p.act) || /overhead bin/.test(p.then || "")) bins.add(seed + p.id); else if (["up", "lav"].includes(p.st)) lavs.add(seed + p.id);
    }); }
    console.log(layout, "after the sign: first up", first, "s, to the bins", bins.size, "to the toilet", lavs.size, "most up at once", most);
    assert.ok(first < 90 && bins.size >= 1 && bins.size <= 40 && lavs.size >= 2 && lavs.size <= 60 && most <= 18);
  }
});

test("a flight kept by an older version carries on in this one, with the same people doing the same things", () => {
  const S = create({ seed: 8, pax: 140, to: "Nice" }, 0);
  for (const [min, secured] of [[30, false], [60, false], [89, true]]) {
    for (let m = min - 3; m < min; m += 1 / 60) { step(S, 1, demoAt(m)); const a = action(S); if (secured && a?.[0]) press(S, a[0]); }
    // (as it was in 1.0.0, before anybody had a personality)
    const old = JSON.parse(JSON.stringify(S)); old.v = 4;
    for (const k of ["told", "bins", "toGo", "total", "byCall", "lastBag"]) delete old[k];
    delete old.cfg.service;
    for (const p of old.people) for (const k of ["trait", "job", "trip", "diary", "times", "tray", "rec", "tilt", "bin", "stow", "rush", "brief"]) delete p[k];
    const R = resume(old), seen = (X) => X.people.map((p) => [p.name, p.seat, p.st, p.act, p.mood, p.x, p.y]);
    assert.ok(R); assert.deepEqual(seen(R), seen(S)); assert.deepEqual(R.log, S.log); assert.equal(R.stage, S.stage);
    for (let m = min; m < min + 5; m += 1 / 60) step(R, 1, demoAt(m));
    for (const p of R.people) assert.ok(!/undefined/.test(about(R, p) + mind(R, p)));
  }
  assert.equal(resume({ v: 1, people: 3 }), null);
});

test("a turnaround cleans, caters and loads, then the same crew fly the next flight, more than once", () => {
  for (const [layout, service, given] of [["ba", "full", 60], ["eco", "budget", 60], ["saa", "full", 2400]]) {
    let { S } = fly({ seed: 12, pax: 120, layout, service, dep: "EGKK", to: "Nice" }, 95);
    const crew = S.crew.map((c) => c.name).join();
    for (let leg = 1; leg <= 2; leg++) {
      const gate = { ...demoAt(1e6), engines: false }, from = S.t;
      assert.equal(action(S)[0], "turn"); press(S, "turn");
      assert.equal(S.stage, "turn");
      const litter = S.turn.litter.length; let most = 0, full = 0;
      assert.ok(litter > 20);
      while (S.stage == "turn" && S.t - from < 7200) {
        if (S.t - from >= given && !S.turn.next) nextFlight(S, { pax: 90 + leg, dep: "LFMN", from: "Nice", to: "London", number: `BA${leg}`, cargo: 500 });
        step(S, 1, gate);
        if (S.turn) { most = Math.max(most, S.turn.staff.length); full = Math.max(full, S.turn.trolleys); }
        for (const p of [...S.crew, ...(S.turn?.staff || [])]) assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y));
      }
      console.log(layout, service, "leg", leg, "turnaround", ((S.t - from) / 60).toFixed(1), "min, trolleys", full, "helpers", most);
      assert.equal(S.stage, "waiting"); assert.equal(S.turn, null);
      assert.ok(S.t - from > 6 * 60 && S.t - from < 55 * 60);
      assert.equal(S.people.length, 90 + leg); assert.ok(S.people.every((p) => p.st == "out")); assert.equal(S.crew.map((c) => c.name).join(), crew);
      assert.equal(full, service == "budget" ? 5 : 11);
      assert.ok(!S.door["1R"] && !S.door["4R"] && !S.flown && !S.done.length);
      // and off again
      press(S, "board");
      for (let i = 0; S.stage != "ready" && i < 7200; i++) step(S, 1, demoAt(0));
      assert.equal(summary(S).on, 90 + leg);
      const seen = new Set();
      for (let m = 0; S.stage != "empty" && m < 200; m += 1 / 60) { step(S, 1, demoAt(m, 95)); seen.add(S.stage); const a = action(S); if (a?.[0] && a[0] != "turn") press(S, a[0]); }
      assert.ok(["taxi", "climb", "cruise", "descent", "leaving", "empty"].every((x) => seen.has(x)), [...seen].join());
      assert.ok(S.done.length && S.log.every((x) => !/undefined|NaN/.test(x.text)));
    }
  }
  // moved off in the middle of it
  const { S } = fly({ seed: 3, pax: 80 }, 95); press(S, "turn"); for (let i = 0; i < 100; i++) step(S, 1, demoAt(1e6));
  step(S, 1, demoAt(5)); assert.equal(S.stage, "turn", "not without a flight");
  nextFlight(S, { pax: 70, to: "Rome" }); step(S, 1, demoAt(5));
  assert.equal(S.stage, "taxi"); assert.equal(summary(S).on, 70); assert.equal(S.hold.st, "stowed");
});

test("opened again on the way in, it is not parked until the engines are off", () => {
  const S = create({ seed: 8, pax: 90 }, 0);
  for (let m = 40; m < 105; m += 1 / 60) step(S, 1, demoAt(m));
  const on = { ...demoAt(1e6), engines: true, belts: true };
  assert.equal(S.stage, "approach");
  step(S, 1, { ...on, phase: "takeoff", gs: 90 }); assert.equal(S.stage, "taxiin");
  for (const phase of ["taxi", "gate", "taxi"]) { step(S, 1, { ...on, phase }); assert.equal(S.stage, "taxiin", phase); }
  step(S, 1, { ...on, phase: "parked", engines: false }); assert.equal(S.stage, "parked");
});

test("every meal has three to choose from, one without meat, and each person has one of them", () => {
  const places = ["EGLL", "LFPG", "LEMD", "LIRF", "LGAV", "EDDF", "EHAM", "ESSA", "EPWA", "LTFM", "OMDB", "GMMN", "FAOR", "HKJK", "VIDP", "WSSS", "ZBAA", "RJTT", "YSSY", "KJFK", "MMMX", "SBGR", ""];
  for (const at of places) { const m = menuFrom(at); for (const k of ["breakfast", "meal", "early", "snack"]) { const l = three(m[k], Math.random); assert.equal(new Set(l).size, 3, `${at} ${k}`); assert.ok(l.some(meatless), `${at} ${k}: ${l}`); } }
  for (const layout of ["ba", "eco", "saa"]) for (const [total, k] of [[100, "snack"], [230, "meal"]]) {
    const S = create({ seed: 31, pax: 138, layout, dep: "EGLL", from: "London" }, 0), env = { ...demoAt(45), belts: false, toGo: total, total: total + 20, hour: 13 };
    for (let i = 0; i < 9000 && !S.done.includes(k); i++) step(S, 1, env);
    assert.ok(S.done.includes(k));
    for (const list of Object.values(S.trio)) { assert.equal(list.length, 3); assert.ok(list.every((x) => x.left >= 0)); assert.ok(list.filter((x) => x.n).length >= 2); }
    const all = Object.values(S.trio).flat(), served = all.reduce((a, x) => a + x.n, 0), tray = new Set(all.map((x) => x.what));
    assert.equal(served, S.people.reduce((a, p) => a + p.had.filter((x) => tray.has(x)).length, 0));
    // (the front has a menu of its own)
    assert.ok(served > (layout == "eco" ? 90 : 60), `${layout} ${served}`);
    if (layout == "saa" || total == 230) console.log(S.log.filter((x) => /^(Served|On the menu|In )/.test(x.text) && x.text != "In the cruise").map((x) => x.text).reverse().join(" | "));
  }
});

test("the 747-200 has the seats of United's map, two aisles, eleven toilets and the lounge upstairs, and flies a whole flight", () => {
  const L = layout("rp747", true), n = (f) => L.seats.filter(f).length;
  assert.equal(L.seats.length, 327); assert.equal(n((s) => s.cls == "first"), 35); assert.equal(n((s) => s.cls == "eco"), 212); assert.equal(n((s) => s.cls == "biz"), 80); assert.equal(L.lavs.length, 11); assert.equal(L.upper.seats.length, 8);
  assert.deepEqual(["4C", "5D", "4D", "1C", "10A", "16C", "17C", "28D", "36D", "38H", "49A", "53A"].map((id) => Boolean(L.byId[id])), [true, true, false, false, false, false, true, false, false, false, false, false]);
  for (const a of L.seats) for (const b of L.seats) if (a.id < b.id) assert.ok(Math.abs(a.x - b.x) > 70 || Math.abs(a.y - b.y) > 45, `${a.id} ${b.id}`);
  // each seat has a trolley that comes by it, once
  for (const s of L.seats) assert.equal(L.runs.filter((r) => r.a == s.a && r.rows.includes(s.row)).length, 1, s.id);
  // the rows for smoking are those the map prints, behind no smoking in each class
  assert.deepEqual(["first", "biz", "eco"].map((cls) => [...new Set(L.seats.filter((s) => s.smoke && s.cls == cls).map((s) => s.row))].join()), ["6,7", "23,24,25", "47,48,49,50,51,52,53"]);
  for (const cls of ["first", "biz", "eco"]) { const of = L.seats.filter((s) => s.cls == cls); assert.ok(Math.max(...of.filter((s) => !s.smoke).map((s) => s.row)) < Math.min(...of.filter((s) => s.smoke).map((s) => s.row))); }
  const S = create({ seed: 6, pax: 300, layout: "rp747", smoking: true, both: true, dep: "KSFO", from: "San Francisco", to: "Honolulu", cargo: 5000 }, 0), signs = [], total = 300;
  press(S, "board"); while (S.stage != "ready" && S.t < 7200) step(S, 1, demoAt(0, total));
  assert.equal(S.stage, "ready"); assert.ok(S.t > 20 * 60 && S.t < 45 * 60, S.t);
  const adults = S.people.filter((p) => !p.child).length, smokers = S.people.filter((p) => p.smoker);
  assert.ok(smokers.length > adults * 0.2 && smokers.length < adults * 0.35, `${smokers.length} of ${adults}`);
  assert.ok(smokers.filter((p) => L.byId[p.seat].smoke).length > smokers.length * 0.85);
  let most = 0, up = 0, queue = 0;
  for (let m = 0; S.stage != "empty" && m < total + 100; m += 1 / 60) {
    step(S, 1, demoAt(m, total)); const a = action(S), q = summary(S); if (a?.[0] && a[0] != "turn") press(S, a[0]);
    most = Math.max(most, q.smoking); up = Math.max(up, q.lounge); queue = Math.max(queue, q.queue);
    for (const p of S.people) {
      if (p.k == "smoke") { assert.ok(!p.child && p.smoker); assert.ok(p.deck || (p.st == "seat" && L.byId[p.seat].smoke), `${p.seat} ${p.st}`); if (["taxi", "takeoff", "approach", "taxiin"].includes(S.stage)) assert.ok(p.left <= 21); }
      if (p.deck) assert.equal(L.byId[p.seat].cls, "first");
    }
  }
  console.log("747: board", (S.t / 60).toFixed(0), "services", String(S.done), "most smoking", most, "upstairs", up, "queue", queue, "had", S.people.filter((p) => p.had.length).length);
  assert.equal(S.stage, "empty"); assert.ok(most > 12 && up >= 3 && up <= 8 && queue <= 10);
  assert.ok(S.people.filter((p) => p.had.length).length > 260); assert.ok(S.people.every((p) => p.st == "gone"));
  const text = [...S.log.map((x) => x.text), ...S.people.flatMap((p) => [p.act, ...(p.diary || []).map((d) => d[1])])];
  assert.ok(!text.some((x) => /undefined|NaN/.test(x))); assert.deepEqual(text.filter((x) => /phone\b|laptop|tablet|podcast|charger/i.test(x)), []);
  // and on with the next one
  press(S, "turn"); nextFlight(S, { pax: 200, to: "Tokyo", dep: "PHNL" }); for (let i = 0; i < 7200 && S.stage == "turn"; i++) step(S, 1, demoAt(1e6));
  assert.equal(S.stage, "waiting"); assert.equal(S.people.length, 200); assert.equal(S.cfg.smoking, true);
});

// Against what was seen of 1,540 passengers on ten flights across the United States (Hertzberg and others, PNAS, 2018): 38% never left their seat,
// 38% once, 13% twice; 43% by the window got up, 62% in the middle and 80% on the aisle; and half never went to the toilet
test("over four hours about as many people get up, and from the seats they do, as on real flights", () => {
  const L = layout("eco"), times = [0, 0, 0, 0], by = { window: [0, 0], aisle: [0, 0] }; let all = 0, never = 0, film = [];
  for (const seed of [3, 12]) {
    const S = create({ seed, pax: 165, layout: "eco", service: "full", dep: "KJFK", from: "New York", to: "Seattle", cargo: 0 }, 0), T = S.people.map(() => ({ n: 0, lav: 0, seat: true, film: 0 }));
    press(S, "board"); while (S.stage != "ready" && S.t < 7200) step(S, 1, demoAt(0, 240));
    for (let m = 0; S.stage != "taxiin" && m < 300; m += 1 / 60) {
      step(S, 1, demoAt(m, 240)); const a = action(S); if (a?.[0]) press(S, a[0]);
      S.people.forEach((p, i) => { const q = T[i], seat = p.st == "seat"; if (q.seat && !seat) q.n++; if (p.st == "lav") q.lav = 1; if (p.k == "film") q.film += 1 / 60; q.seat = seat; });
    }
    S.people.forEach((p, i) => { const q = T[i], s = L.byId[p.seat]; all++; times[Math.min(3, q.n)]++; if (!q.lav) never++; if (q.film) film.push(q.film); const b = by[s.window ? "window" : s.aisle ? "aisle" : ""]; if (b) { b[1]++; if (q.n) b[0]++; } });
  }
  const pct = (a, b = all) => Math.round((100 * a) / b);
  console.log("got up 0, 1, 2, more:", times.map((n) => pct(n)).join(" "), "never to the toilet", pct(never), "window", pct(...by.window), "aisle", pct(...by.aisle));
  assert.ok(pct(times[0]) >= 28 && pct(times[0]) <= 52); assert.ok(pct(times[1]) >= 28 && pct(times[1]) <= 52); assert.ok(pct(never) >= 38 && pct(never) <= 64);
  assert.ok(pct(...by.window) + 8 < pct(...by.aisle));
  // those who watch something stay with it
  assert.ok(film.sort((a, b) => a - b)[film.length >> 1] > 30, film[film.length >> 1]);
});

test("everything that is said on a flight is among what was recorded before it", () => {
  for (const [cfg, total, what] of [[{ layout: "rp747", smoking: true, service: "full", dep: "KJFK" }, 420, ""], [{ layout: "eco", service: "budget", dep: "EGLL" }, 130, "around"], [{ layout: "ba", service: "full", dep: "EGLL", alts: ["Milan"] }, 95, "away"], [{ layout: "ana77w", service: "full", dep: "RJTT" }, 200, "back"]]) {
    if (!LAYOUTS[cfg.layout]) cfg.layout = "ba77w";
    const S = create({ seed: 11, pax: 120, to: "Rome", from: "London", cargo: 0, ...cfg }, 0); S.alts = cfg.alts; const ready = new Set(lines(S, total).map(([t, deck]) => `${deck} ${t}`)), missed = new Set(), spoke = []; let m = 0, heard = 0, did = 0;
    const hear = () => { for (const e of S.events.splice(0)) for (const x of sentences(e.text)) { heard++; spoke.push(x); if (!ready.has(`${Boolean(e.deck)} ${x}`)) missed.add(`${e.deck} ${x}`); } };
    press(S, "board"); while (S.stage != "ready" && S.t < 9000) { step(S, 2, demoAt(0, total)); hear(); }
    for (; S.stage != "empty" && m < total + 90; m += 1 / 30) {
      const e = demoAt(m, total); if (what == "around" && S.stage == "approach" && did < 1) { did = 1; S.word = S.t + 30; }
      if ((what == "away" || what == "back") && m > total * 0.6 && !did) { did = 1; divert(S, "Milan"); } if (what == "back" && did == 1 && m > total * 0.7) { did = 2; divert(S, "Rome"); }
      step(S, 2, e); hear(); const a = action(S); if (a?.[0] && a[0] != "turn") press(S, a[0]);
    }
    if (what == "away") assert.ok(spoke.some((x) => x == "We will be landing in Milan instead.") && spoke.includes("Ladies and gentlemen, welcome to Milan.")); if (what == "back") assert.ok(spoke.includes("We will be landing at another airport instead."));
    assert.ok(heard > 15, `${cfg.layout} ${heard}`); assert.deepEqual([...missed], [], cfg.layout);
  }
  for (let seed = 0; seed < 40; seed++) for (const him of [true, false]) assert.notEqual(cast({ deck: true, him, seed }), cast({ him, seed }));
});

test("what the flight deck says is said by the flight deck", () => {
  for (const list of Object.values(WAITS)) for (const [title, deck, text] of list) { if (/flight deck/i.test(title)) assert.ok(deck, title); if (/this is the flight deck/.test(text("morning"))) assert.ok(deck, title); if (/^The crew/.test(title)) assert.ok(!deck, title); }
  const S = create({ seed: 4, pax: 90, layout: "eco", dep: "EGLL", from: "London", to: "Rome", cargo: 0 }, 0); press(S, "board"); while (S.stage != "ready" && S.t < 7200) step(S, 1, demoAt(0, 95)); S.events.length = 0;
  const heard = []; for (let i = 0; i < 30 * 60; i++) { step(S, 1, { ...demoAt(6, 95), phase: "taxi", gs: 0 }); heard.push(...S.events.splice(0)); } assert.ok(heard.find((e) => /queue for the runway/.test(e.text))?.deck);
});

test("places are called what people call them, and a flight knows where else it may go", () => {
  const all = JSON.parse(readFileSync(new URL("../../web/airports.json", import.meta.url), "utf8")), at = (c) => { const a = all.find((x) => x[1] == c); return { icao: a[1], name: a[2], city: a[3], lat: a[5], lon: a[6] }; };
  assert.deepEqual(["EGPH", "EBBR", "LIMC", "LFPG", "KIAD", "FSIA", "EGLL", "EGKB", "VVNB"].map((c) => city(at(c))), ["Edinburgh", "Brussels", "Milan", "Paris", "Washington", "the Seychelles", "London", "London", "Hanoi"]);
  const r = alternates(at("EGLL"), at("LIRF"), all, distance); assert.ok(r.length >= 6 && r.length <= 10 && r.includes("London") && r.includes("Naples") && !r.includes("Rome")); assert.deepEqual(alternates(null, null, all, distance), []);
});

// (what has changed since is made on the PC, which takes longer: run the Voice workflow again)
test("most of what is said on any flight comes inside the app, recorded already", { skip: !existsSync(new URL("../../web/voices/", import.meta.url)) }, () => {
  assert.equal(VOICES.length, 8);
  for (const v of VOICES) { const b = readFileSync(new URL(`../../web/voices/${v}.bin`, import.meta.url)), has = new Set(); let i = 0; while (i < b.length) { has.add(b.toString("hex", i, i + 12)); i += 20 + b.readInt32LE(i + 16); } assert.equal(i, b.length); const want = common(v).map((t) => createHash("sha256").update(t).digest("hex").slice(0, 24)); assert.ok(want.filter((x) => has.has(x)).length > want.length * 0.95, v); }
});

test("once the cabin is secure for landing, nobody of the crew is left standing in the aisle", () => {
  for (const [id, smoking] of [["rp747", true], ["eco", false]]) {
    const total = 110, S = create({ seed: 5, pax: 130, layout: id, smoking, dep: "GVAC", from: "Sal", to: "London" }, 0); let m = 0;
    press(S, "board"); while (S.stage != "ready" && S.t < 7200) step(S, 1, demoAt(0, total));
    const fly = (done) => { for (; !done() && m < total + 10; m += 1 / 60) step(S, 1, demoAt(m, total)); assert.ok(m < total + 10, id); };
    fly(() => S.secured);
    const until = m + 4; fly(() => m >= until || S.sat); const L = layout(id);
    if (!S.sat) for (const c of S.crew) { const j = L.jumps[c.id]; assert.ok(Math.hypot(c.x - j.x, c.y - j.y) < 2, `${id}: ${c.id} ${c.act}`); }
  }
});

test("opened again with the aircraft further on, the cabin catches up with it", () => {
  const total = 110, base = Date.UTC(2026, 11, 30, 5), at = (m, x) => ({ ...demoAt(m, total, base), ...x });
  const flown = (to) => { const S = create({ seed: 5, pax: 138, layout: "saa", dep: "FAOR", from: "O.R. Tambo", to: "Harare" }, base); press(S, "board"); while (S.stage != "ready" && S.t < 7200) step(S, 1, at(0)); for (let m = 0; m < to; m += 1 / 60) step(S, 1, at(m)); return S; };
  // (put by during the climb with the trolleys out, opened again on final approach: what happened to somebody updating)
  const S = resume(JSON.parse(JSON.stringify(flown(29)))), log = S.log.length, near = at(12 + total - 3); assert.equal(S.stage, "climb");
  assert.ok(overtake(S, near) > 80); step(S, 1, near);
  assert.equal(S.stage, "approach"); assert.ok(S.secured && S.sat); assert.equal(S.carts.length, 0); assert.ok(S.people.every((p) => p.st == "seat" && !p.tray && !p.rec));
  assert.ok(S.log.length > log + 6 && S.log.some((x) => x.text == "Cabin secure for landing")); assert.equal(S.events.length, 0);
  assert.ok(S.log.every((x, i) => !i || x.t <= S.log[i - 1].t + 1000), "in order");
  for (let m = 12 + total - 3; m < 12 + total + 60 && S.stage != "empty"; m += 1 / 60) { step(S, 1, at(m)); if (action(S)?.[0] && action(S)[0] != "turn") press(S, action(S)[0]); }
  assert.equal(S.stage, "empty");
  // on the ground by then, or put by at the gate and in the cruise by now
  const G = flown(60); assert.ok(overtake(G, at(12 + total + 3)) > 40); step(G, 1, at(12 + total + 3)); assert.equal(G.stage, "taxiin");
  const B = flown(1), mid = at(80); overtake(B, mid); step(B, 1, mid); assert.equal(B.stage, "cruise"); assert.ok(B.done.length);
  // and nothing where there is no gap, or on another flight
  const N = flown(50); assert.equal(overtake(N, at(50.5)), 0); assert.equal(overtake(N, at(40)), 0);
  // without having caught up it is still the approach and not the climb
  const C = flown(29); step(C, 1, near); assert.equal(C.stage, "approach");
});

test("the 777s have the seats of British Airways' maps, with a way to each, and fly a whole flight", () => {
  for (const [id, count, lavs, crew, there, not] of [["ba77w", { first: 8, biz: 76, plus: 40, eco: 132 }, 9, 14, ["1A", "18E", "24F", "49C", "53K"], ["3A", "18A", "24K", "50C", "30C"]], ["ba772", { first: 8, biz: 49, plus: 40, eco: 140 }, 8, 12, ["8K", "17A", "25D", "35H", "40G"], ["8A", "8E", "25A", "36C", "40A"]]]) {
    const L = layout(id); for (const cls in count) assert.equal(L.seats.filter((s) => s.cls == cls).length, count[cls], `${id} ${cls}`);
    assert.equal(L.lavs.length, lavs); assert.equal(L.team.length, crew); for (const s of there) assert.ok(L.byId[s], s); for (const s of not) assert.ok(!L.byId[s], s);
    for (const a of L.seats) for (const b of L.seats) if (a.id < b.id) assert.ok(Math.abs(a.x - b.x) > 70 || Math.abs(a.y - b.y) > 45, `${a.id} ${b.id}`);
    for (const s of L.seats) { assert.equal(L.runs.filter((r) => r.a == s.a && r.rows.includes(s.row)).length, 1, s.id); assert.ok(Math.abs(s.y - L.ay(s.a, s.x)) > 44, s.id); }
    const S = create({ seed: 6, pax: 200, layout: id, both: true, dep: "EGLL", from: "London", to: "New York", cargo: 8000 }, 0), total = 440, env = (m) => ({ ...demoAt(m, total), hour: (21 + m / 60) % 24 }); let queue = 0, flat = 0, up = 0, lying = 0;
    press(S, "board"); while (S.stage != "ready" && S.t < 7200) step(S, 1, env(0)); assert.equal(S.stage, "ready"); assert.ok(S.hold.items.some((x) => x.uld));
    for (let m = 0; S.stage != "empty" && m < total + 100; m += 1 / 60) { step(S, 1, env(m)); const a = action(S); if (a?.[0] && a[0] != "turn") press(S, a[0]); queue = Math.max(queue, summary(S).queue); if (S.stage == "cruise" && S.hush && !S.wake) for (const p of S.people) if (p.k == "sleep" && !p.child && L.byId[p.seat].suite) p.rec ? lying++ : up++; flat = Math.max(flat, S.people.filter((p) => p.k == "sleep" && p.rec && L.byId[p.seat].suite).length); }
    console.log(id, "queue", queue, "beds made", flat, "services", String(S.done), "seconds asleep flat", lying, "upright", up);
    assert.equal(S.stage, "empty"); assert.ok(queue <= 11 && flat >= 3);
    // at night everybody asleep in First and Club lies flat, but for a moment while the bed is made
    assert.ok(up < lying * 0.02, `${up} of ${lying}`); assert.ok(S.people.filter((p) => p.had.length).length > 165);
  }
});

test("a long flight has its night: served by hand at the front, lights and blinds down, half the crew resting, and up again in time", async () => {
  const { blinds } = await import("../../web/js/longhaul.js");
  for (const [layout_, first] of [["ba77w", 8], ["rp747", 35]]) {
    const L = layout(layout_), total = 560, S = create({ seed: 5, pax: 220, layout: layout_, both: true, dep: "EGLL", from: "London", to: "Tokyo", cargo: 4000 }, 0), env = (m) => { const h = (13 + m / 60) % 24; return { ...demoAt(m, total), hour: h, dark: h > 18 || h < 6 }; };
    press(S, "board"); while (S.stage != "ready" && S.t < 7200) step(S, 1, env(0));
    const hand = S.people.filter((p) => (L.suites ? ["first", "biz"] : ["first"]).includes(L.byId[p.seat].cls)), most = {}; assert.ok(hand.filter((p) => p.welcomed).length > hand.length * 0.6);
    let night = 0, resting = 0, day = 0;
    for (let m = 0; S.stage != "empty" && m < total + 100; m += 1 / 60) {
      step(S, 1, env(m)); const a = action(S), q = summary(S); if (a?.[0] && a[0] != "turn") press(S, a[0]);
      if (q.resting) { resting = Math.max(resting, q.resting); assert.ok(S.hush && !S.wake); assert.ok(q.resting <= S.crew.length / 2); }
      if (S.hush && !S.wake && S.t > S.hush + 3600) { night = Math.max(night, q.asleep); assert.ok(blinds(S) == 1 && S.dim > 0.4); }
      if (S.wake && S.stage == "cruise" && S.t > S.wake + 2400) { day = Math.max(day, q.asleep); if (!S.reel || (S.reel.over && S.t > S.reel.to + 600)) assert.ok(S.dim < 0.3 && blinds(S) == 0); }
      if (S.secure) assert.ok(!q.resting && !S.crew.some((c) => c.hidden));
    }
    console.log(layout_, "most asleep in the night", night, "after it", day, "crew resting", resting, "by hand", String(S.fine.done), "trolleys", String(S.done));
    assert.equal(S.stage, "empty"); assert.deepEqual(S.fine.done, ["drinks", "dinner", "after", "brunch"]); // (it is the afternoon for those on board, who slept two hours of such a flight where it was measured: sleep.test.mjs)
    assert.ok(night > 30 && night < 90 && day < 45 && resting == S.crew.length / 2);
    // (on average about 85 in a hundred, and from 80 to 100 from one flight to the next)
    assert.ok(hand.filter((p) => p.had.length >= 4).length > hand.length * 0.72);
    if (L.suites) assert.ok(S.people.some((p) => p.bed == "made"));
    const text = [...S.log.map((x) => x.text), ...S.people.flatMap((p) => [p.act, ...p.diary.map((d) => d[1])]), ...S.crew.map((c) => c.act)]; assert.ok(!text.some((x) => /undefined|NaN/.test(x)));
  }
  // a budget airline has none of it, and nor does a short flight
  const B = create({ seed: 5, pax: 150, layout: "ba772", service: "budget", both: true, to: "Rome" }, 0); press(B, "board"); while (B.stage != "ready" && B.t < 7200) step(B, 1, demoAt(0, 150)); for (let m = 0; m < 140; m += 1 / 60) step(B, 1, demoAt(m, 150));
  assert.ok(!B.fine && !B.hush && !B.people.some((p) => p.welcomed));
});

test("the front has a menu of its own, neighbours in the centre talk, and crying is told of only now and then", async () => {
  
  for (const icao of ["EGLL", "LFPG", "OMDB", "VIDP", "RJTT", "KJFK", "FAOR", "SBGR", ""]) {
    const m = fineMenu(icao, false); for (const k of ["starter", "main", "pudding"]) assert.equal(new Set(m[k]).size, 3); assert.ok(!m.main.some((x) => menuFrom(icao).meal.includes(x)), icao);
  }
  assert.notDeepEqual(fineMenu("EGLL").main, fineMenu("RJTT").main);
  const L = layout("ba77w"), total = 480, S = create({ seed: 9, pax: 250, layout: "ba77w", both: true, dep: "RJTT", from: "Tokyo", to: "London", cargo: 0 }, 0), pairs = new Set();
  press(S, "board"); while (S.stage != "ready" && S.t < 7200) step(S, 1, demoAt(0, total));
  for (let m = 0; m < total; m += 1 / 60) { step(S, 1, demoAt(m, total)); const a = action(S); if (a?.[0]) press(S, a[0]); if (Math.round(m * 60) % 60 == 0) for (const p of S.people) if (p.k == "talk" && L.byId[p.seat].suite && /[EF]$/.test(p.seat)) { const o = S.people.find((q) => q.seat == p.seat.replace(/[EF]$/, (x) => (x == "E" ? "F" : "E"))); if (o?.k == "talk") pairs.add(L.byId[p.seat].row); } }
  assert.ok(pairs.size >= 3, `rows talking ${[...pairs]}`);
  assert.ok(S.people.filter((p) => L.byId[p.seat].suite).some((p) => p.had.some((x) => fineMenu("RJTT").main.includes(x))));
  const cries = S.log.filter((x) => /is crying/.test(x.text)).length; console.log("rows talking across the centre", pairs.size, "crying told of", cries); assert.ok(cries <= 8);
});

test("boarding is by group, and trolleys come from a galley one behind the other", () => {
  for (const [id, service] of [["ba77w", "full"], ["ba772", "full"], ["ba", "full"], ["saa", "full"], ["eco", "budget"], ["ba", "budget"]]) {
    const L = layout(id), wide = L.aisles > 1, S = create({ seed: 4, pax: wide ? 225 : 135, layout: id, service, both: wide, dep: "EGLL", from: "London", to: "Rome", cargo: 0 }, 0), came = [], total = 170; let out = 0;
    press(S, "board"); while (S.stage != "ready" && S.t < 7200) { step(S, 1, demoAt(0, total)); for (const p of S.people) if (p.st != "out" && !p.came) { p.came = true; came.push(p); assert.ok(p.wave <= S.wave); } }
    assert.equal(S.stage, "ready"); assert.ok(S.t < (wide ? 45 : 40) * 60, `${id} ${S.t / 60}`);
    const calls = S.log.filter((x) => x.text.startsWith("Now boarding: ")).map((x) => x.text.slice(14)).reverse(); assert.ok(calls.length >= (service == "budget" ? 2 : 3), calls.join()); assert.ok(!calls.some((x) => /undefined|NaN/.test(x)));
    // each group stays together, and the later ones do come later
    const mean = (w) => { const at = came.map((p, i) => [p.wave, i]).filter((x) => x[0] == w).map((x) => x[1]); return at.reduce((a, b) => a + b, 0) / at.length; }, waves = [...new Set(came.map((p) => p.wave))].sort((a, b) => a - b); for (let i = 1; i < waves.length; i++) assert.ok(mean(waves[i]) > mean(waves[i - 1]));
    if (id == "ba77w" || service == "budget" || id == "ba") console.log(id, service, "boards in", (S.t / 60).toFixed(0), "min:", calls.join(" | "));
    for (let m = 0; m < total; m += 1 / 60) {
      step(S, 1, demoAt(m, total)); const a = action(S); if (a?.[0]) press(S, a[0]);
      for (const c of S.carts) { if (c.x != c.home) out++; for (const o of S.carts) if (o != c && o.a == c.a && o.home == c.home && o.x != o.home && c.x != c.home) assert.ok(Math.abs(o.x - c.x) > 100, `${id} ${m} ${c.id} ${o.id}`); }
      if (wide) assert.ok(S.carts.every((c) => c.home > L.doors.at(-1).x));
    }
    assert.ok(out > 600); assert.equal(S.carts.length, 0);
    const front = S.people.filter((p) => L.byId[p.seat].cls != "eco" && L.byId[p.seat].cls != "plus"); if (service == "full") { assert.ok(S.fine.done.length >= 2, String(S.fine.done)); assert.ok(front.filter((p) => p.had.length).length > front.length * 0.8); } else assert.ok(!S.fine);
  }
});

test("every other aircraft has the seats it should, none over another or in an aisle, and flies from gate to gate and on again", () => {
  const SEATS = { ba319: 143, a319: 124, a319eco: 150, ba321: 218, cx321: 202, a321: 184, a321eco: 220, e135: 37, link135: 37, e145: 50, e170: 72, e175: 78, e175two: 76, e190: 98, e195: 116, cv990: 121, sr990: 107, aa990: 99, b762: 216, ly762: 189, b763: 236, a346: 317, a320: 150, b747: 369, jal747: 286, b772: 305, b77w: 368, ib346: 346, a339: 287, sb339: 291, cx346: 288, cx77w: 294, sq77w: 264, ana77w: 212, ana773: 514, jal77w: 244, jal773: 500 };
  for (const [id, n] of Object.entries(SEATS)) {
    const L = layout(id), at = new Set(L.seats.map((s) => s.id)), rows = {};
    // (British Airways' middle seats kept free in Club are there, but not for sale)
    assert.ok(L.seats.length <= n && L.seats.length >= n - 22, `${id} has ${L.seats.length}`);
    assert.equal(at.size, L.seats.length, `${id} has a seat number twice`);
    for (const s of L.seats) (rows[s.row] ||= []).push(s);
    for (const r of Object.values(rows)) for (const s of r) for (const o of r) if (s.id < o.id && Math.abs(s.x - o.x) < 30) assert.ok(Math.abs(s.y - o.y) > 38, `${id}: ${s.id} is on ${o.id}`);
    const S = create({ seed: 6, pax: L.seats.length, layout: id, both: L.aisles > 1, dep: "EGLL", from: "London", to: "Rome", cargo: layout(id).frame?.crewed ? 0 : 1500 }, 0), total = 80;
    const until = (stage, env, most) => { let i = 0; while (S.stage != stage && i++ < most) { step(S, 2, env(i)); const a = action(S); if (a?.[0] && S.stage != "empty") press(S, a[0]); } assert.equal(S.stage, stage, `${id} got as far as ${S.stage}`); };
    press(S, "board");
    until("ready", () => demoAt(0, total), 2400);
    assert.equal(S.people.filter((p) => p.st == "seat").length, L.seats.length, `${id}: all in their seats`);
    // (the smallest are full before the last bag is in)
    for (let i = 0; i < 60 && S.hold.items.some((x) => x.st != "in"); i++) step(S, 1, demoAt(0, total));
    assert.ok(S.hold.items.every((x) => x.st == "in"), `${id}: all in the hold`);
    let line = 0, k = 0;
    until("empty", (i) => { if (i % 15 == 0) line = Math.max(line, S.people.filter((p) => p.st == "queue" || p.st == "wait").length); if (S.svc) k++; return demoAt(i / 30, total); }, 5400);
    assert.ok(k > 0, `${id}: something was served`);
    assert.ok(line < 14, `${id}: ${line} in line for the toilet`);
    press(S, "turn"); nextFlight(S, { pax: 40, to: "Paris", from: "Rome", dep: "LIRF" });
    let i = 0; while (S.stage == "turn" && !S.turn.ready && i++ < 3600) step(S, 2, demoAt(total + 30, total));
    assert.ok(S.stage != "turn" || S.turn.ready, `${id}: made ready for the next flight`);
  }
});

test("a full cabin of 514 costs next to nothing to work out, even with every trolley out", () => {
  const L = layout("ana773"), S = create({ seed: 4, pax: 514, layout: "ana773", both: true, dep: "RJTT", from: "Tokyo", to: "Sapporo", cargo: 0 }, 0);
  press(S, "board"); while (S.stage != "ready") step(S, 2, demoAt(0, 200));
  let m = 0; while (!S.carts.some((c) => c.i > 2) && m < 120) { m += 1 / 30; step(S, 2, demoAt(m, 200)); const a = action(S); if (a?.[0]) press(S, a[0]); }
  const a = performance.now(); for (let i = 0; i < 2000; i++) step(S, 1 / 60, demoAt(m, 200));
  // (about a tenth of a millisecond; it was fifteen times that when every seat was looked through for every trolley)
  assert.ok((performance.now() - a) / 2000 < 0.6, "too slow");
});

const booked = (o) => create({ pax: 140, layout: "ba", to: "Rome", dep: "EGLL", from: "London", cargo: 900, real: true, ...o }, 0);
const doorsShut = (S) => { press(S, "board"); let i = 0; while (!(S.stage == "ready" && S.close?.st == "done") && i++ < 9000) step(S, 1, demoAt(0, 95)); assert.ok(i < 9000, `still ${S.stage}`); return S; };
const said = (S, x) => S.log.some((l) => x.test(l.text));

test("wheelchairs first on and last off, babies on laps, latecomers, and the bags of those who never come are taken off", () => {
  let wheels = 0, laps = 0, late = 0, never = 0, crowds = 0;
  for (let seed = 1; seed <= 60; seed++) { const S = booked({ seed }), of = (f) => S.people.filter(f).length; wheels += of((p) => p.wheel); laps += of((p) => p.lap); late += of((p) => p.late); never += of((p) => p.never); crowds += S.crowd ? 1 : 0; }
  assert.ok(wheels > 10 && wheels < 120 && laps > 10 && laps < 140 && late > 15 && late < 120 && never > 8 && never < 45 && crowds > 8 && crowds < 40, [wheels, laps, late, never, crowds].join());
  for (const load of ["loose", "uld"]) {
    let seed = 1, S; do S = booked({ seed: seed++, load }); while (!(S.people.some((p) => p.never && S.hold.items.some((x) => load == "uld" || x.who == p.id)) && S.people.some((p) => p.late) && S.people.some((p) => p.wheel)));
    const never = S.people.filter((p) => p.never), all = S.people.length;
    doorsShut(S);
    assert.ok(never.every((p) => p.st == "gone")); assert.equal(S.people.filter((p) => p.st == "seat").length, all - never.length);
    assert.ok(said(S, new RegExp(`Headcount: ${all - never.length}`)) && said(S, /armed and cross-checked/) && !S.hold.off);
    if (load == "loose") assert.ok(S.hold.items.filter((x) => never.some((p) => p.id == x.who)).every((x) => x.st == "out"));
    else assert.ok(S.hold.items.every((x) => x.st == "in"));
    let m = 2, order = []; while (S.stage != "empty" && m < 200) { m += 1 / 30; const was = new Set(S.people.filter((p) => p.st == "gone").map((p) => p.id)); step(S, 2, demoAt(m, 80)); for (const p of S.people) if (p.st == "gone" && !was.has(p.id)) order.push(p); const a = action(S); if (a?.[0] && S.stage != "empty") press(S, a[0]); }
    assert.equal(S.stage, "empty"); assert.ok(order.at(-1).wheel); assert.ok(said(S, /disarmed and cross-checked/));
  }
  // moving off at once leaves nobody standing, and those who never came behind
  let seed = 1, S; do S = booked({ seed: seed++ }); while (!S.people.some((p) => p.never));
  press(S, "board"); for (let i = 0; i < 300; i++) step(S, 1, demoAt(0, 95)); for (let i = 0; i < 30; i++) step(S, 1, demoAt(5, 95));
  assert.equal(S.stage, "taxi"); assert.ok(S.people.every((p) => p.st == (p.never ? "gone" : "seat")));
});

test("a long wait at the gate brings a word from the flight deck, water, and a worse mood; a short one does not", () => {
  const S = doorsShut(booked({ seed: 3 })), mood = summary(S).mood, sit = (mins) => { for (let i = 0; i < mins * 60; i++) step(S, 1, demoAt(0, 95)); };
  sit(8); assert.ok(!said(S, /sorry for the wait/)); assert.equal(summary(S).mood, mood);
  sit(6); assert.ok(said(S, /sorry for the wait/));
  sit(25); assert.ok(S.people.filter((p) => p.had.includes("a cup of water")).length > 40); assert.ok(summary(S).mood < mood - 1);
  sit(15); assert.ok(S.people.filter((p) => p.have?.trash).length < 6, "cups are collected");
  let m = 2; while (S.stage != "climb" && m < 40) { m += 1 / 60; step(S, 1, demoAt(m, 95)); const a = action(S); if (a?.[0]) press(S, a[0]); }
  assert.ok(S.secured || S.free); assert.ok(S.people.every((p) => ["seat", "gone"].includes(p.st)));
});

test("the cabin gets hot at the gate without its APU, rain is noticed, and X-Plane saying nothing changes nothing", () => {
  const S = doorsShut(booked({ seed: 3 })), env = (more) => ({ ...demoAt(0, 95), out: 33, rain: 0, apu: true, ...more });
  for (let i = 0; i < 60; i++) step(S, 1, env()); assert.ok(Math.abs(S.warm - 22) < 1);
  for (let i = 0; i < 1500; i++) step(S, 1, env({ apu: false })); assert.ok(S.warm > 27 && said(S, /getting hot/));
  for (let i = 0; i < 1800; i++) step(S, 1, env({ rain: 0.5 })); assert.ok(S.warm < 24 && said(S, /raining/));
  // (an aircraft that never says its APU runs is not thought to be without air)
  const T = doorsShut(booked({ seed: 3 })); T.apu = false; for (let i = 0; i < 2400; i++) step(T, 1, env({ apu: false })); assert.ok(Math.abs(T.warm - 22) < 1);
  const U = doorsShut(booked({ seed: 3 })); for (let i = 0; i < 60; i++) step(U, 1, { ...env(), out: null }); assert.equal(U.out, null);
});

test("a go-around frightens some, is explained, and is followed by a landing; a bumpy approach is not one; and a diversion is told of", () => {
  const S = doorsShut(booked({ seed: 7 })), T = 95; let m = 1;
  while (!(S.stage == "approach" && demoAt(m, T).agl < 900)) { m += 1 / 60; step(S, 1, demoAt(m, T)); const a = action(S); if (a?.[0]) press(S, a[0]); }
  const e = demoAt(m, T); assert.ok(!S.arounds);
  for (let i = 0; i < 60; i++) step(S, 1, { ...e, agl: 900 + Math.sin(i / 5) * 200, vs: Math.cos(i / 5) * 800 }); assert.ok(!S.arounds);
  for (let i = 0; i < 150; i++) step(S, 1, { ...e, phase: i < 60 ? "approach" : "climb", agl: 900 + i * 30, alt: 900 + i * 30, vs: 1800, toGo: 9 });
  assert.equal(S.arounds, 1); assert.equal(S.stage, "approach"); assert.ok(said(S, /explains the go-around/)); assert.ok(S.crew.every((c) => c.job == "jump"));
  const was = summary(S).mood; assert.ok(divert(S, "Naples")); assert.equal(S.cfg.to, "Naples"); assert.ok(summary(S).mood < was - 3);
  // (a long way off: they may be up again meanwhile)
  for (let i = 0; i < 900; i++) step(S, 1, { ...e, phase: "cruise", agl: 24000, alt: 24000, vs: 0, belts: false, toGo: 45 - i / 60 }); assert.ok(!S.secure && S.crew.some((c) => c.job != "jump"));
  for (let i = 0; i < 1500; i++) step(S, 1, { ...e, phase: i < 1100 ? "descent" : "approach", agl: Math.max(300, 24000 - i * 17), alt: 24000 - i * 15, vs: -1000, toGo: 26 - i / 60 }); assert.ok(S.sat);
  for (let i = 0; i < 300; i++) step(S, 1, { ...e, phase: i < 100 ? "landed" : "parked", agl: 0, vs: 0, touch: -170, engines: i < 100, belts: i < 160 });
  assert.equal(S.stage, "parked"); assert.ok(said(S, /In Naples, not Rome/));
  // down and straight up again is one too
  const U = doorsShut(booked({ seed: 8 })); m = 1; while (U.stage != "taxiin") { m += 1 / 30; step(U, 2, demoAt(m, T)); const a = action(U); if (a?.[0]) press(U, a[0]); }
  for (let i = 0; i < 60; i++) step(U, 1, { ...e, phase: "approach", agl: 200 + i * 30, alt: 200, vs: 1700, toGo: 5 }); assert.equal(U.arounds, 1); assert.equal(U.stage, "approach");
  for (let i = 0; i < 60; i++) step(U, 1, { ...e, phase: "landed", agl: 0, vs: 0, touch: -120, toGo: 0 }); assert.equal(U.touch, 120);
});

test("every aircraft opens with its standard cabin", () => {
  for (const a of new Set(Object.values(LAYOUTS).map((l) => l.aircraft || "a320"))) { const [first, ...rest] = choices(a); assert.equal(LAYOUTS[first].name, "Standard", a); assert.ok(rest.every((k) => k && LAYOUTS[k].name != "Standard")); }
});

test("no seat in a 747, nor the table in front of it, reaches into the wall", async () => {
  const { half } = await import("../../web/js/scene747.js");
  for (const id of choices("b747")) { const L = layout(id); for (const s of L.seats) { if (s.x > 6500) continue; const o = Math.abs(s.y - L.W / 2), h = s.cls == "first" ? 30 : 24.5; assert.ok(half(s.x - 20) - o - h > 16 && half(s.x - 42) - o - 17 > 16, `${id} ${s.id}`); } }
});

test("Airlink hands out packets, also on a longer flight", () => {
  const S = create({ seed: 4, pax: 30, layout: "link135", dep: "FAOR", from: "Johannesburg", to: "Walvis Bay", cargo: 0 }, 0);
  assert.ok(menuOf(S, "snack").includes("a bag of crisps"));
  for (const total of [45, 150, 170]) assert.ok(["snack", "drinks", null].includes(nextService(S, { total, toGo: total - 8 })), String(total));
  assert.equal(nextService(S, { total: 170, toGo: 160 }), "snack");
});

test("a toddler does and thinks what a toddler does, and a ten-year-old does not", () => {
  assert.deepEqual([1, 2, 4, 5, 8, 9, 13, 16, 30].map((age) => stage({ age })), [1, 2, 2, 3, 3, 4, 4, 5, 0]);
  assert.match(ageWords({ id: "p7", age: 1 }), /^1\d months old|^2[0-3] months old/);
  const seen = {}, minds = {};
  for (const seed of [3, 5]) { const S = create({ seed, pax: 290, layout: "cx77w", to: "Rome" }, 0); press(S, "board"); while (S.stage != "ready") step(S, 2, demoAt(0, 200));
    for (let m = 0; m < 200; m += 1 / 15) { step(S, 4, demoAt(m, 200)); const a = action(S); if (a?.[0]) press(S, a[0]); if (Math.round(m * 15) % 8 == 0) for (const p of S.people) if (p.child) { (seen[stage(p)] ||= new Set()).add(p.act); (minds[stage(p)] ||= new Set()).add(mind(S, p)); if (p.age < 3) assert.ok(!["up", "lav", "queue"].includes(p.st), `${p.age} years old and off to the toilet alone`); } } }
  const all = (o, ks) => ks.flatMap((k) => [...(o[k] || [])]).join("\n");
  assert.doesNotMatch(all(minds, [1, 2, 3, 4]), /seat next to them|taxi|connection|cigarette|undefined/);
  assert.doesNotMatch(all(seen, [1, 2]), /Reading (?!to)|email|phone|crossword|sudoku|connection|undefined/i);
  assert.doesNotMatch(all(seen, [4]), /Babbling|cartoon|toy car|Giggling|rattle/);
  if (process.env.SHOW) for (const k in seen) console.log(k, [...seen[k]].join(" / "), "\n   MIND", [...minds[k]].join(" / "));
});

test("in Business the tables are laid first, and no food is on one for minutes after", () => {
  const S = create({ seed: 9, pax: 250, layout: "cx77w", dep: "VHHH", to: "London" }, 0), laid = {}, first = {}; let bare = 0;
  press(S, "board"); while (S.stage != "ready") step(S, 2, demoAt(0, 540));
  for (let m = 0; m < 200; m += 1 / 30) { step(S, 2, demoAt(m, 540)); const a = action(S); if (a?.[0]) press(S, a[0]); if (S.fine?.k != "dinner") continue;
    for (const p of S.people) { if (parseInt(p.seat) > 26) continue; if (p.laid) laid[p.id] ??= S.t; if (p.have?.k == "meal" && !(p.id in first)) { first[p.id] = S.t; if (!(p.id in laid)) bare++; } } }
  const waits = Object.keys(first).filter((id) => laid[id]).map((id) => (first[id] - laid[id]) / 60);
  console.log("served", waits.length, "minutes from laid to served", Math.min(...waits).toFixed(1), "to", Math.max(...waits).toFixed(1), "dinner done", S.fine.done.join());
  assert.ok(waits.length > 25 && Math.min(...waits) >= 2.4 && bare == 0 && S.fine.done.includes("dinner"));
});

test("the summary of a flight adds up, and is put beside the flights before it", () => {
  const S = create({ seed: 3, pax: 150, layout: "a320", dep: "EGLL", from: "London", to: "Rome" }, 0);
  press(S, "board"); while (S.stage != "ready") step(S, 2, demoAt(0, 200));
  for (let m = 0; m < 290 && S.stage != "empty"; m += 1 / 30) { step(S, 2, demoAt(m, 200)); const a = action(S); if (a?.[0] && a[0] != "turn") press(S, a[0]); }
  const R = review(S, layout("a320"));
  assert.equal(S.stage, "empty"); assert.equal(R.n, 150); assert.equal(R.classes.length, 2);
  assert.ok(R.meals > 60 && R.ate.reduce((a, x) => a + x[1], 0) <= R.meals && R.good.length && R.good.every((x) => x[1] <= 150) && R.air > 150 && R.boarding > 3);
  assert.deepEqual(JSON.parse(JSON.stringify(R)), R);
  assert.equal(against(R, []), null);
  const B = against({ mood: 80, wait: 2 }, [{ mood: 70, wait: 3 }, { mood: 74, wait: null }, { mood: 60, wait: 4 }]);
  assert.deepEqual(B, { of: 3, mood: 12, wait: -1.5, best: true });
});

test("an airline has its own crew, food and words, by its cabin or its flight number", () => {
  assert.equal(airlineOf({ layout: "cx321" }).name, "Cathay Pacific"); assert.equal(airlineOf({ layout: "a320", number: "IBE312" }).name, "Iberia"); assert.equal(airlineOf({ layout: "a320", number: "SQ22" }).name, "Singapore Airlines");
  assert.equal(airlineOf({ layout: "a320", number: "DLH4" }).name, ""); assert.equal(airlineOf({ layout: "cx321", number: "BAW1" }).name, "Cathay Pacific");
  const S = create({ seed: 4, pax: 240, layout: "sq77w", dep: "EGLL", from: "London", to: "Singapore" }, 0); S.hour = 13;
  assert.ok(menuOf(S, "meal").includes("prawn laksa") && menuOf(S, "meal").includes("fish pie"));
  assert.equal(new Set(S.crew.map((c) => c.name.split(" ")[0])).size, S.crew.length);
  press(S, "board"); while (S.stage != "ready") step(S, 2, demoAt(0, 300));
  for (let i = 0; i < 10; i++) step(S, 1, demoAt(0, 300));
  assert.match(S.said.text, /Selamat datang.*Singapore Airlines/);
});

test("a call bell is answered within minutes, whatever the crew are at", () => {
  for (const [layoutId, pax] of [["a321", 180], ["b77w", 320]]) {
    const S = create({ seed: 5, pax, layout: layoutId, dep: "EGLL", to: "Rome" }, 0), waits = []; press(S, "board"); while (S.stage != "ready") step(S, 2, demoAt(0, 260));
    for (let m = 0; m < 215; m += 1 / 60) { step(S, 1, demoAt(m, 260)); const a = action(S); if (a?.[0]) press(S, a[0]); }
    const T = S.tally; console.log(layoutId, "bells", T.calls, "average", (T.wait / T.calls / 60).toFixed(1), "min, too slow", T.slow);
    assert.ok(T.calls > 5 && T.wait / T.calls < 130 && T.slow <= T.calls * 0.06);
  }
});

test("few sleep in the middle of the day, and most of them through the night", () => {
  const at = (layoutId, pax, total, hour, from, to) => {
    const S = create({ seed: 7, pax, layout: layoutId, dep: "EGLL" }, 0), env = (m) => ({ ...demoAt(m, total), hour: (hour + m / 60) % 24 }), seen = []; let beds = 0;
    press(S, "board"); while (S.stage != "ready") step(S, 2, env(0));
    for (let m = 0; m < to; m += 1 / 15) { step(S, 4, env(m)); const a = action(S); if (a?.[0]) press(S, a[0]); if (m > from && Math.round(m * 15) % 60 == 0) { seen.push(S.people.filter((p) => p.k == "sleep").length / pax); beds = Math.max(beds, S.people.filter((p) => p.bedded).length); } }
    return [Math.round((seen.reduce((a, b) => a + b, 0) / seen.length) * 100), beds];
  };
  const noon = at("a320", 136, 120, 13, 30, 90), day = at("cx77w", 250, 130, 14, 40, 95), night = at("jal77w", 220, 720, 21.5, 200, 480);
  console.log("asleep: two hours after lunch", noon[0], "% and", day[0], "%, overnight", night[0], "%, beds", night[1]);
  assert.ok(noon[0] < 12 && day[0] < 12 && day[1] == 0 && night[0] > 42 && night[0] < 75 && night[1] > 15);
});

test("nobody under six goes anywhere alone, and everybody upstairs in a 747 gets there and back", () => {
  const S = create({ seed: 3, pax: 340, layout: "b747", dep: "EGLL", to: "Rome" }, 0), up = S.people.filter((p) => /^8[1-4]/.test(p.seat)); let taken = 0, fed = 0;
  assert.equal(layout("b747").seats.filter((s) => s.x > 6500).length, 16);
  const look = () => { for (const p of S.people) if (p.child && p.age < 6) { assert.ok(!["in", "stow", "up", "lav", "stand", "off"].includes(p.st), `${p.name}, ${p.age}, alone: ${p.st}`); if (p.st == "led" && S.stage == "cruise") taken++; } };
  press(S, "board"); while (S.stage != "ready") { step(S, 2, demoAt(0, 240)); look(); }
  assert.ok(up.length > 8 && up.every((p) => p.st == "seat" && p.x > 7900));
  for (let m = 0; m < 310 && S.stage != "empty"; m += 1 / 30) { step(S, 2, demoAt(m, 240)); const a = action(S); if (a?.[0] && a[0] != "turn") press(S, a[0]); look(); if (m == 0 || S.stage == "cruise") fed = Math.max(fed, up.filter((p) => p.had.length).length); }
  assert.equal(S.stage, "empty"); assert.ok(taken > 0 && fed > up.length * 0.7, `${fed} of ${up.length} upstairs were served`);
});

test("in every cabin the crew stand at a counter, facing it, and not in one another", () => {
  for (const id in LAYOUTS) {
    const L = layout(id), list = Object.entries(L.posts), gal = L.galleys || L.boxes?.filter((b) => b[0] == "gal").map((b) => b.slice(1));
    for (const [c, p] of list) for (const [d, q] of list) if (c < d) assert.ok(Math.hypot(p.x - q.x, p.y - q.y) > 40, `${id} ${c} ${d}`);
    // half a metre in front of them there is a galley, and nobody is inside one
    if (gal) for (const [c, p] of list) if (p.x < 6500) { const ahead = p.x + (p.rot == 180 ? -40 : 40), over = (v) => gal.some(([x, y, w, h]) => v > x && v < x + w && p.y > y && p.y < y + h); assert.ok(!over(p.x) && over(ahead), `${id} ${c} at ${Math.round(p.x)}, ${Math.round(p.y)}`); }
  }
});

test("after an update the crew go to where they stand in the galleys now", () => {
  for (const id of ["cx77w", "b747"]) {
    const S = create({ seed: 4, pax: 200, layout: id, dep: "EGLL" }, 0), L = layout(id); press(S, "board"); while (S.stage != "ready") step(S, 2, demoAt(0, 400));
    for (let m = 0; m < 90; m += 1 / 20) { step(S, 3, demoAt(m, 400)); const a = action(S); if (a?.[0]) press(S, a[0]); }
    // (as an older version had them, facing the wrong way in the wrong place)
    S.v = 11; for (const c of S.crew) if (!c.cart) Object.assign(c, { job: "idle", path: [], x: L.posts[c.id].x, y: L.posts[c.id].y, item: "galley", ops: [{ wait: 200, act: "Tidying the galley", item: "galley", rot: L.posts[c.id].rot ? 0 : 180 }] });
    const T = resume(JSON.parse(JSON.stringify(S))); assert.ok(T); step(T, 1, demoAt(90, 400)); step(T, 1, demoAt(90, 400)); step(T, 1, demoAt(90, 400));
    for (const c of T.crew) if (c.act == "Tidying the galley" && !c.cart && !c.path.length) assert.equal(c.rot, L.posts[c.id].rot, `${id} ${c.id}`);
  }
});

test("pushed back, they are on their way: no longer waiting, and the safety demonstration begins", () => {
  const S = create({ seed: 8, pax: 130, layout: "a320", dep: "EGLL" }, 0), env = (more) => ({ ...demoAt(0, 120), engines: false, ...more }); press(S, "board");
  while (S.stage != "ready") step(S, 2, env({})); for (let i = 0; i < 200; i++) step(S, 2, env({}));
  assert.ok(!S.demo && !S.pushed); for (let i = 0; i < 20; i++) step(S, 2, env({ push: true, gs: 2 }));
  assert.equal(S.stage, "ready"); assert.ok(S.pushed && S.pushing && S.demo && !S.demo.over); assert.equal(stageName(S), "Pushing back");
  for (let i = 0; i < 60; i++) step(S, 2, env({ push: true, gs: 0, engines: true })); assert.equal(stageName(S), "Pushed back"); assert.ok(S.log.some((x) => /engines are started/.test(x.text)));
  // moving before everybody is on board: they are hurried, as on the way to the runway
  const T = create({ seed: 8, pax: 130, layout: "a320" }, 0); press(T, "board"); for (let i = 0; i < 100; i++) step(T, 2, env({})); assert.equal(T.stage, "boarding"); step(T, 1, env({ push: true, gs: 2 }));
  assert.equal(T.stage, "ready"); assert.ok(T.people.every((p) => ["seat", "gone"].includes(p.st)));
});

test("after rough air the crew get up when the seatbelt sign goes off, or when it has been smooth for a while", () => {
  const fly = (after) => { const S = create({ seed: 5, pax: 120, layout: "eco", dep: "EGLL", from: "London", to: "Rome", cargo: 0 }, 0); press(S, "board"); while (S.stage != "ready") step(S, 2, demoAt(0, 150)); let m = 0; for (; m < 60; m += 1 / 30) step(S, 2, { ...demoAt(m, 150), bump: 0.01 });
    const sit = () => S.crew.filter((c) => c.job == "jump").length, at = S.t; for (; S.t < at + 120 || (sit() < 4 && S.t < at + 700); m += 1 / 60) step(S, 1, { ...demoAt(m, 150), bump: 0.26, belts: true }); assert.ok(S.rough && sit() >= 3, `${sit()} sat down`);
    const from = S.t; while (S.rough && S.t < from + 400) { m += 1 / 60; step(S, 1, { ...demoAt(m, 150), ...after }); } const up = S.t - from; for (let i = 0; i < 40; i++) { m += 1 / 60; step(S, 1, { ...demoAt(m, 150), ...after }); } assert.equal(sit(), 0); return up; };
  const off = fly({ belts: false, bump: 0.22 }), smooth = fly({ belts: true, bump: 0.02 }); assert.ok(off < 20, `${off} s`); assert.ok(smooth > 60 && smooth < 110, `${smooth} s`);
});

test("it says once when it is good to go, and nothing goes into the hold once it moves", () => {
  const env = (more) => ({ ...demoAt(0, 120), engines: false, ...more });
  for (const layout of ["a320", "ba77w"]) {
    const S = create({ seed: 8, pax: 120, layout, dep: "EGLL", cargo: 2500, real: true }, 0); press(S, "board"); let told = 0, i = 0;
    for (; i < 9000 && !(S.go && S.t > S.go + 120); i++) { step(S, 1, env({})); for (const e of S.events.splice(0)) if (e.ready) { told++; assert.equal(S.stage, "ready"); assert.equal(S.hold.st, "stowed"); assert.equal(S.close.st, "done"); assert.ok(S.people.every((p) => ["seat", "gone", "lav"].includes(p.st) || p.hidden)); } }
    assert.equal(told, 1, layout); assert.equal(S.log.filter((x) => /^Good to go/.test(x.text)).length, 1); const n = weights(S).n; for (let k = 0; k < 100; k++) step(S, 1, env({ push: true, gs: 2 })); assert.equal(weights(S).n, n); assert.ok(!S.hold.left && !S.log.some((x) => /left behind/.test(x.text)));
    // pushed back too soon: what is in stays, and the rest is not put in, then or later
    const T = create({ seed: 8, pax: 120, layout, dep: "EGLL", cargo: 2500, real: true }, 0); press(T, "board"); while (T.hold.items.filter((x) => x.st == "in").length < 4) step(T, 1, env({})); const all = T.hold.items.length;
    step(T, 1, env({ push: true, gs: 2 })); const on = T.hold.items.length; assert.ok(on >= 4 && on < all); assert.equal(T.hold.left, all - on); for (let m = 1; m < 30; m += 1 / 30) { step(T, 2, demoAt(m, 120)); T.events.length = 0; } assert.equal(T.hold.items.length, on); assert.ok(!T.go && T.log.some((x) => x.text.includes(`${all - on} pieces were left behind`)) && !T.log.some((x) => /hurried into the hold/.test(x.text)));
  }
  // opened on the way to the runway, all of it is on board
  const L = create({ seed: 3, pax: 100, layout: "a320", dep: "EGLL", cargo: 900, real: true }, 0); step(L, 1, demoAt(6, 120)); step(L, 1, demoAt(6.1, 120)); assert.equal(L.hold.st, "stowed"); assert.ok(L.hold.items.length && !L.hold.left);
});

test("long rough air makes a few ill and one or two of them sick, and they get over it; smooth air does not", () => {
  const fly = (rough, seed) => {
    const S = create({ seed, pax: 160, layout: "a320", dep: "EGLL", to: "Rome" }, 0); let most = 0; press(S, "board"); while (S.stage != "ready") step(S, 2, demoAt(0, 150));
    for (let m = 0; m < 240 && S.stage != "empty"; m += 1 / 30) { const e = demoAt(m, 150); step(S, 2, { ...e, bump: m > 60 && m < 60 + rough ? 0.24 : 0.01 }); const a = action(S); if (a?.[0] && a[0] != "turn") press(S, a[0]); most = Math.max(most, S.people.filter((p) => p.ill).length); }
    assert.equal(S.stage, "empty"); assert.ok(!S.people.some((p) => p.ill || p.well)); return [most, S.tally.sick || 0];
  };
  const calm = fly(0, 12), long = fly(12, 12), awful = [1, 2, 3, 4, 5, 6].map((seed) => fly(30, seed)); console.log("ill in smooth air", calm, "after 12 rough minutes", long, "after 30", awful.join(" | "));
  // (one in two hundred of those on board, in the survey that upsets.js names: one or two of them, however bad it is)
  assert.deepEqual(calm, [0, 0]); for (const [ill, sick] of [long, ...awful]) assert.ok(ill < 14 && sick <= 2, `${ill} ${sick}`); assert.ok(awful.some((x) => x[1]) && awful.reduce((a, x) => a + x[0], 0) >= 8);
});

test("somebody who drinks too much is told so, then refused, and it ends; never where no alcohol is loaded", () => {
  let some = 0, dealt = 0;
  for (let i = 1; i <= 40; i++) {
    const S = create({ seed: Math.imul(i, 0x9e3779b1) >>> 1, pax: 150, layout: "a320", dep: i % 5 ? "EGLL" : "OEJN", to: "Rome" }, 0), F = create({ seed: 1, pax: 150, layout: "a320" }, 0);
    // (only the flights that have one are flown to the end)
    F.people = S.people; press(S, "board"); while (S.stage != "ready") step(S, 5, demoAt(0, 300)); for (let m = 0; m < 14; m += 1 / 12) { step(S, 5, demoAt(m, 300)); const a = action(S); if (a?.[0]) press(S, a[0]); }
    if (!(i % 5)) { assert.ok(!S.rowdy?.id); continue; }
    if (!S.rowdy?.id || some > 4) continue;
    some++; S.rowdy.end = some == 1 ? 0.97 : 0.3;
    for (let m = 14; m < 400 && S.stage != "empty"; m += 1 / 12) { step(S, 5, demoAt(m, 300)); const a = action(S); if (a?.[0] && a[0] != "turn") press(S, a[0]); }
    assert.equal(S.stage, "empty"); if (S.rowdy.lvl == 4) dealt++; if (S.rowdy.met) assert.ok(S.rowdy.gone);
  }
  console.log("flights with one", some, "dealt with", dealt); assert.ok(some >= 1 && some <= 12 && dealt >= some - 1);
});

test("every crew seat is against something, facing the door it is for, clear of seats, aisles and toilets, and no door is left without", () => {
  for (const id in LAYOUTS) {
    const L = layout(id), J = Object.values(L.jumps).filter((j) => j.x < 6500), hits = (j, [x, y, w, h]) => j.x + 11 > x && j.x - 23 < x + w && j.y + 16 > y && j.y - 16 < y + h, seen = new Set();
    for (const j of J) {
      const back = j.x + (j.rot == 180 ? 29 : -29), name = `${id} at ${Math.round(j.x)}, ${Math.round(j.y)}`;
      for (const s of L.seats) assert.ok(Math.abs(s.x - j.x) > 40 || Math.abs(s.y - j.y) > 36, `${name} on ${s.id}`);
      for (let a = 0; a < L.aisles; a++) assert.ok(Math.abs(L.ay(a, j.x) - j.y) > 25, `${name} in the aisle`);
      for (const o of J) assert.ok(o == j || Math.abs(o.x - j.x) > 38 || Math.abs(o.y - j.y) > 35, `${name} in another`);
      for (const l of L.lavs) assert.ok(!hits({ x: j.x, y: j.y }, [l.x + 14, l.y + 4, l.w - 28, l.h - 8]), `${name} in a toilet`);
      // facing the door, and never far from it
      const d = L.doors.reduce((a, b) => (Math.abs(b.x - j.x) + Math.abs(b.y - j.y) * 0.2 < Math.abs(a.x - j.x) + Math.abs(a.y - j.y) * 0.2 ? b : a)); seen.add(Math.round(d.x));
      assert.ok(Math.abs(d.x - j.x) < 95 && (j.rot == 180 ? d.x < back : d.x > back), `${name} faces away from the door`);
      if (L.built) assert.ok(L.bulk.some(([x, y]) => Math.abs(x - back) < 3 && y == j.y) || L.lavs.some((l) => back > l.x - 6 && back < l.x + l.w + 6 && j.y > l.y && j.y < l.y + l.h) || L.boxes.some(([, x, y, w, h]) => back > x - 6 && back < x + w + 6 && j.y > y && j.y < y + h) || L.walls.some((x) => Math.abs(x - back) < 9), `${name} has nothing behind it`);
    }
    if (L.aisles == 2 && J.length >= L.doors.length) assert.equal(seen.size, new Set(L.doors.map((d) => Math.round(d.x))).size, `${id}: a door with nobody`);
  }
});

test("everybody's story fits where they sit: only the rich in First, nobody badly paid in Business, and no group in two classes", () => {
  const LOW = /student|postgraduate|postman|barista|bus driver|lorry driver|plumber|electrician|gardener|hairdresser|paramedic|nurse|librarian|violin teacher|carpenter|lab technician|bookseller|waiter|ambulance|lift engineer|auditor|accountant|civil servant|shop owner$/i,
    RICH = /chief executive|banker|producer|hotel owner|fund manager|stockbroker|senior partner|fashion designer|concert pianist|developer|shipping|family bank|art collector|novelist|heir|vineyard|racehorse|racing driver|philanthropist|founder|opera singer|chairman|art dealer|jeweller|newspaper owner|record company/i, seen = { first: new Set(), biz: new Set() };
  const check = (S, what) => {
    const L = layout(S.cfg.layout), groups = {};
    for (const p of S.people) {
      const c = L.byId[p.seat].cls, k = c == "club" ? "biz" : c; (groups[p.group] ||= new Set()).add(k);
      assert.doesNotMatch(about(S, p), /undefined|,\S|\d/, what); if (p.child) continue;
      if (k == "first") assert.match(p.job, RICH, `${what} ${p.seat}`); if (k == "first" || k == "biz") { assert.doesNotMatch(p.job.replace("Department store owner", ""), LOW, `${what} ${p.seat}`); seen[k].add(p.job); }
      if (p.nervous) assert.doesNotMatch(p.job, /captain/i);
      if (/^Retired/.test(p.job)) assert.ok(p.age >= 60, `${what} ${p.job} ${p.age}`);
    }
    return groups;
  };
  for (const id of ["ba77w", "rp747", "sq77w", "ba", "b747", "a320"]) for (let seed = 1; seed < 12; seed++) for (const g of Object.values(check(create({ seed, layout: id, pax: layout(id).seats.length - 9, to: "Rome", smoking: id == "rp747" }, 0), id))) assert.equal(g.size, 1, `${id}: a group in two classes`);
  assert.ok(seen.first.size > 20 && seen.biz.size > 20);
  // a flight that is on its way already: those in front are given one that fits, at the age they are
  const S = create({ seed: 5, layout: "ba77w", pax: 260, to: "Tokyo" }, 0); S.v = 13; for (const p of S.people) if (!p.child) { p.job = "Retired postman"; p.age = Math.max(p.age, 62); }
  const ages = S.people.map((p) => p.age), R = resume(JSON.parse(JSON.stringify(S))); check({ ...R, people: R.people.filter((p) => layout("ba77w").byId[p.seat].cls != "eco") }, "resumed"); assert.deepEqual(R.people.map((p) => p.age), ages);
});

test("in First nobody eats a sandwich from home, or works out who owes what", () => {
  const S = create({ seed: 21, layout: "rp747", pax: 300, dep: "EGLL", to: "Tokyo" }, 0), L = layout("rp747"); press(S, "board"); while (S.stage != "ready") step(S, 5, demoAt(0, 400));
  for (let m = 0; m < 400; m += 1 / 12) { step(S, 5, demoAt(m, 400)); const a = action(S); if (a?.[0] && a[0] != "turn") press(S, a[0]); for (const p of S.people) if (!p.child && ["first", "biz"].includes(L.byId[p.seat].cls)) assert.doesNotMatch(p.act, /from home|owes what|which train|Sharing a bag of sweets|Peeling an orange/); }
});

test("a toilet is only taken by somebody who is there, and nobody waits while one of theirs is free", () => {
  for (const [id, hour] of [["rp747", 16], ["cx77w", 16]]) {
    const L = layout(id), S = create({ seed: 3, pax: Math.round(L.seats.length * 0.85), layout: id, dep: "EGLL", to: "Tokyo", smoking: id == "rp747" }, 0), env = (m) => ({ ...demoAt(m, 420), hour: (hour + m / 60) % 24 }), took = {}; let long = 0, idle = 0, visits = 0;
    press(S, "board"); while (S.stage != "ready") step(S, 2, env(0));
    for (let m = 0; m < 300; m += 1 / 30) {
      step(S, 2, env(m)); const a = action(S); if (a?.[0]) press(S, a[0]); if (S.stage != "cruise") continue;
      for (const l of L.lavs) { const p = S.lavs[l.id] && S.people[+S.lavs[l.id].slice(1)]; if (p && !p.hidden) { took[l.id] = (took[l.id] || 0) + 2; long = Math.max(long, took[l.id]); } else { if (took[l.id]) visits++; took[l.id] = 0; } }
      for (const p of S.people) if (p.act == "Waiting for the lavatory" && L.lavs.some((l) => (l.bank || l.id) == p.to && !S.lavs[l.id])) { p.idle_ = (p.idle_ || 0) + 2; idle = Math.max(idle, p.idle_); } else p.idle_ = 0;
    }
    console.log(id, "visits", visits, "longest locked and empty", long, "s, longest wait with one free", idle, "s"); assert.ok(visits > 40 && long < 45);
    assert.ok(idle <= 2, `${id}: somebody waited ${idle} s with one free`); // (one step: whoever was in it has only just come out)
  }
});

test("a reading without X-Plane's clock goes on from the last one, and night does not turn to day for a moment", async () => {
  const { fromSim } = await import("../../web/js/feed.js"), pc = Date.UTC(2027, 0, 1, 12), sim = Date.UTC(2027, 0, 1, 1), flight = { dep: { lat: 51, lon: 0 }, arr: { lat: 41, lon: 12 } }, r = (s, clock) => ({ phase: "cruise", alt: 35000, agl: 35000, gs: 450, vs: 0, ground: false, engines: true, lat: 48, lon: 5, ...(clock ? { clock: sim + s * 1000 } : {}) });
  for (let s = 0; s < 120; s += 2) { const e = fromSim(r(s, s % 8 == 0), flight, pc + s * 1000); assert.ok(e.dark && e.hour < 3, `${s}: ${e.hour}`); assert.ok(Math.abs(e.now - sim - s * 1000) < 1500); }
  const S = create({ seed: 2, pax: 60, layout: "a320" }, 0); step(S, 1, { ...demoAt(40), dark: true }); assert.ok(S.dark); step(S, 2, { ...demoAt(40), dark: false }); assert.ok(S.dark); for (let i = 0; i < 20; i++) step(S, 1, { ...demoAt(40), dark: false }); assert.ok(!S.dark);
});

test("smoking in the 767-200 and the A320 is at the back of each class, and nowhere else can it be ticked", async () => {
  const { smokable, LAYOUTS } = await import("../../web/js/layout.js"), rows = (id, cls) => [...new Set(layout(id, true).seats.filter((s) => s.smoke && s.cls == cls).map((s) => s.row))].sort((a, b) => a - b);
  assert.deepEqual(rows("b762", "biz"), [3]); assert.deepEqual([rows("b762", "eco")[0], rows("b762", "eco").at(-1)], [28, 39]);
  assert.deepEqual(rows("ly762", "biz"), [12, 13]); assert.deepEqual(rows("ly762", "eco"), [55, 56, 57, 58, 59, 60, 61, 62, 63, 64]);
  assert.deepEqual(rows("a320", "biz"), [3]); assert.deepEqual(rows("a320", "eco"), [19, 20, 21, 22, 23, 24, 25, 26]);
  for (const id of Object.keys(LAYOUTS)) { assert.ok(!layout(id).seats.some((s) => s.smoke), id); const L = layout(id, true); assert.equal(Boolean(L.smoking), smokable(id), id); if (!smokable(id)) assert.ok(!L.seats.some((s) => s.smoke)); }
});

test("before there were screens in the seats there is one film for everybody, after the meal, and nobody has a phone", async () => {
  const { showing } = await import("../../web/js/reel.js"), NOW = /phone|tablet|wi-?fi|laptop|podcast|charger/i;
  for (const [id, smoking, film] of [["b747", false, true], ["b762", true, true], ["a320", true, false]]) {
    const S = create({ seed: 5, layout: id, pax: 140, smoking, dep: "EGLL", to: "New York" }, 0), total = film ? 400 : 150; let most = 0, began = 0, lit = 0;
    press(S, "board"); while (S.stage != "ready") step(S, 5, demoAt(0, total));
    for (let m = 0; m < total + 20 && S.stage != "empty"; m += 1 / 12) {
      step(S, 5, demoAt(m, total)); const a = action(S); if (a?.[0] && a[0] != "turn") press(S, a[0]);
      const n = S.people.filter((p) => p.k == "film").length; most = Math.max(most, n); if (n) assert.ok(showing(S), `${id} ${m}`);
      if (showing(S)) { if (!began) { began = m; assert.ok(S.done.includes("meal")); } lit = Math.max(lit, S.dim); }
      for (const p of S.people) assert.ok(!NOW.test(p.act) && !NOW.test(p.on?.act || ""), `${id}: ${p.act}`);
    }
    console.log(id, "film from", began.toFixed(0), "min, most watching", most, "of", S.people.length);
    if (film) assert.ok(most > S.people.length * 0.25 && lit > 0.4 && S.reel.over); else assert.equal(most, 0);
  }
});
