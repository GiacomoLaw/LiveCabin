// Every cabin: its seats, where the crew stand and sit, and a flight from gate to gate in each
import assert from "node:assert/strict";
import { action, press, step, summary } from "../../web/js/cabin.js";
import { create, nextFlight } from "../../web/js/flight.js";
import { menuOf } from "../../web/js/food.js";
import { nextService } from "../../web/js/service.js";
import { layout, choices, LAYOUTS } from "../../web/js/layout.js";
import { demoAt } from "../../web/js/feed.js";
import { test } from "./helpers.mjs";

test("the cabin is that of the seat map, with no seat on top of another", () => {
  for (const [id, n] of [
    ["ba", 156],
    ["eco", 180],
    ["saa", 138],
  ]) {
    const L = layout(id);
    assert.equal(L.seats.length, n);
    assert.equal(new Set(L.seats.map((s) => s.id)).size, n);
    assert.equal(Boolean(L.byId["1B"]), id == "eco");
    assert.ok(L.byId["15E"] && L.byId["30F"] && !L.byId["31A"]);
    assert.deepEqual(
      L.rows.filter((r) => r.exit).map((r) => r.n),
      id == "saa" ? [12, 14] : [11, 12],
    );
    if (id == "saa") {
      assert.equal(L.seats.filter((s) => s.cls == "biz").length, 24);
      assert.ok(!L.byId["1B"] && !L.byId["7A"] && !L.byId["13C"] && L.byId["11B"]);
    }
    for (const a of L.seats) for (const b of L.seats) if (a != b) assert.ok(Math.abs(a.x - b.x) > 60 || Math.abs(a.y - b.y) > 45, `${a.id} ${b.id}`);
    assert.ok(L.lastX + 38 < (L.back == "classic" ? L.lavs[1].x : L.doors.find((d) => d.id == "4L").x - 41), "clear of what is behind");
  }
});

test("the 747-200 has the seats of United's map, two aisles, eleven toilets and the lounge upstairs, and flies a whole flight", () => {
  const L = layout("rp747", true),
    n = (f) => L.seats.filter(f).length;
  assert.equal(L.seats.length, 327);
  assert.equal(
    n((s) => s.cls == "first"),
    35,
  );
  assert.equal(
    n((s) => s.cls == "eco"),
    212,
  );
  assert.equal(
    n((s) => s.cls == "biz"),
    80,
  );
  assert.equal(L.lavs.length, 11);
  assert.equal(L.upper.seats.length, 8);
  assert.deepEqual(
    ["4C", "5D", "4D", "1C", "10A", "16C", "17C", "28D", "36D", "38H", "49A", "53A"].map((id) => Boolean(L.byId[id])),
    [true, true, false, false, false, false, true, false, false, false, false, false],
  );
  for (const a of L.seats)
    for (const b of L.seats) if (a.id < b.id) assert.ok(Math.abs(a.x - b.x) > 70 || Math.abs(a.y - b.y) > 45, `${a.id} ${b.id}`);
  // each seat has a trolley that comes by it, once
  for (const s of L.seats) assert.equal(L.runs.filter((r) => r.a == s.a && r.rows.includes(s.row)).length, 1, s.id);
  // the rows for smoking are those the map prints, behind no smoking in each class
  assert.deepEqual(
    ["first", "biz", "eco"].map((cls) => [...new Set(L.seats.filter((s) => s.smoke && s.cls == cls).map((s) => s.row))].join()),
    ["6,7", "23,24,25", "47,48,49,50,51,52,53"],
  );
  for (const cls of ["first", "biz", "eco"]) {
    const of = L.seats.filter((s) => s.cls == cls);
    assert.ok(Math.max(...of.filter((s) => !s.smoke).map((s) => s.row)) < Math.min(...of.filter((s) => s.smoke).map((s) => s.row)));
  }
  const S = create(
      { seed: 6, pax: 300, layout: "rp747", smoking: true, both: true, dep: "KSFO", from: "San Francisco", to: "Honolulu", cargo: 5000 },
      0,
    ),
    signs = [],
    total = 300;
  press(S, "board");
  while (S.stage != "ready" && S.t < 7200) step(S, 1, demoAt(0, total));
  assert.equal(S.stage, "ready");
  assert.ok(S.t > 20 * 60 && S.t < 45 * 60, S.t);
  const adults = S.people.filter((p) => !p.child).length,
    smokers = S.people.filter((p) => p.smoker);
  assert.ok(smokers.length > adults * 0.2 && smokers.length < adults * 0.35, `${smokers.length} of ${adults}`);
  assert.ok(smokers.filter((p) => L.byId[p.seat].smoke).length > smokers.length * 0.85);
  let most = 0,
    up = 0,
    queue = 0;
  for (let m = 0; S.stage != "empty" && m < total + 100; m += 1 / 60) {
    step(S, 1, demoAt(m, total));
    const a = action(S),
      q = summary(S);
    if (a?.[0] && a[0] != "turn") press(S, a[0]);
    most = Math.max(most, q.smoking);
    up = Math.max(up, q.lounge);
    queue = Math.max(queue, q.queue);
    for (const p of S.people) {
      if (p.k == "smoke") {
        assert.ok(!p.child && p.smoker);
        assert.ok(p.deck || (p.st == "seat" && L.byId[p.seat].smoke), `${p.seat} ${p.st}`);
        if (["taxi", "takeoff", "approach", "taxiin"].includes(S.stage)) assert.ok(p.left <= 21);
      }
      if (p.deck) assert.equal(L.byId[p.seat].cls, "first");
    }
  }
  console.log(
    "747: board",
    (S.t / 60).toFixed(0),
    "services",
    String(S.done),
    "most smoking",
    most,
    "upstairs",
    up,
    "queue",
    queue,
    "had",
    S.people.filter((p) => p.had.length).length,
  );
  assert.equal(S.stage, "empty");
  assert.ok(most > 12 && up >= 3 && up <= 8 && queue <= 10);
  assert.ok(S.people.filter((p) => p.had.length).length > 260);
  assert.ok(S.people.every((p) => p.st == "gone"));
  const text = [...S.log.map((x) => x.text), ...S.people.flatMap((p) => [p.act, ...(p.diary || []).map((d) => d[1])])];
  assert.ok(!text.some((x) => /undefined|NaN/.test(x)));
  assert.deepEqual(
    text.filter((x) => /phone\b|laptop|tablet|podcast|charger/i.test(x)),
    [],
  );
  // and on with the next one
  press(S, "turn");
  nextFlight(S, { pax: 200, to: "Tokyo", dep: "PHNL" });
  for (let i = 0; i < 7200 && S.stage == "turn"; i++) step(S, 1, demoAt(1e6));
  assert.equal(S.stage, "waiting");
  assert.equal(S.people.length, 200);
  assert.equal(S.cfg.smoking, true);
});

test("the 777s have the seats of British Airways' maps, with a way to each, and fly a whole flight", () => {
  for (const [id, count, lavs, crew, there, not] of [
    ["ba77w", { first: 8, biz: 76, plus: 40, eco: 132 }, 9, 14, ["1A", "18E", "24F", "49C", "53K"], ["3A", "18A", "24K", "50C", "30C"]],
    ["ba772", { first: 8, biz: 49, plus: 40, eco: 140 }, 8, 12, ["8K", "17A", "25D", "35H", "40G"], ["8A", "8E", "25A", "36C", "40A"]],
  ]) {
    const L = layout(id);
    for (const cls in count) assert.equal(L.seats.filter((s) => s.cls == cls).length, count[cls], `${id} ${cls}`);
    assert.equal(L.lavs.length, lavs);
    assert.equal(L.team.length, crew);
    for (const s of there) assert.ok(L.byId[s], s);
    for (const s of not) assert.ok(!L.byId[s], s);
    for (const a of L.seats)
      for (const b of L.seats) if (a.id < b.id) assert.ok(Math.abs(a.x - b.x) > 70 || Math.abs(a.y - b.y) > 45, `${a.id} ${b.id}`);
    for (const s of L.seats) {
      assert.equal(L.runs.filter((r) => r.a == s.a && r.rows.includes(s.row)).length, 1, s.id);
      assert.ok(Math.abs(s.y - L.ay(s.a, s.x)) > 44, s.id);
    }
    const S = create({ seed: 6, pax: 200, layout: id, both: true, dep: "EGLL", from: "London", to: "New York", cargo: 8000 }, 0),
      total = 440,
      env = (m) => ({ ...demoAt(m, total), hour: (21 + m / 60) % 24 });
    let queue = 0,
      flat = 0,
      up = 0,
      lying = 0;
    press(S, "board");
    while (S.stage != "ready" && S.t < 7200) step(S, 1, env(0));
    assert.equal(S.stage, "ready");
    assert.ok(S.hold.items.some((x) => x.uld));
    for (let m = 0; S.stage != "empty" && m < total + 100; m += 1 / 60) {
      step(S, 1, env(m));
      const a = action(S);
      if (a?.[0] && a[0] != "turn") press(S, a[0]);
      queue = Math.max(queue, summary(S).queue);
      if (S.stage == "cruise" && S.hush && !S.wake)
        for (const p of S.people) if (p.k == "sleep" && !p.child && L.byId[p.seat].suite) p.rec ? lying++ : up++;
      flat = Math.max(flat, S.people.filter((p) => p.k == "sleep" && p.rec && L.byId[p.seat].suite).length);
    }
    console.log(id, "queue", queue, "beds made", flat, "services", String(S.done), "seconds asleep flat", lying, "upright", up);
    assert.equal(S.stage, "empty");
    assert.ok(queue <= 11 && flat >= 3);
    // at night everybody asleep in First and Club lies flat, but for a moment while the bed is made
    assert.ok(up < lying * 0.02, `${up} of ${lying}`);
    assert.ok(S.people.filter((p) => p.had.length).length > 165);
  }
});

test("every other aircraft has the seats it should, none over another or in an aisle, and flies from gate to gate and on again", () => {
  const SEATS = {
    ba319: 143,
    a319: 124,
    a319eco: 150,
    ba321: 218,
    cx321: 202,
    a321: 184,
    a321eco: 220,
    e135: 37,
    link135: 37,
    e145: 50,
    e170: 72,
    e175: 78,
    e175two: 76,
    e190: 98,
    e195: 116,
    cv990: 121,
    sr990: 107,
    aa990: 99,
    b762: 216,
    ly762: 189,
    b763: 236,
    a346: 317,
    a320: 150,
    b747: 369,
    jal747: 286,
    b772: 305,
    b77w: 368,
    ib346: 346,
    a339: 287,
    sb339: 291,
    cx346: 288,
    cx77w: 294,
    sq77w: 264,
    ana77w: 212,
    ana773: 514,
    jal77w: 244,
    jal773: 500,
  };
  for (const [id, n] of Object.entries(SEATS)) {
    const L = layout(id),
      at = new Set(L.seats.map((s) => s.id)),
      rows = {};
    // (British Airways' middle seats kept free in Club are there, but not for sale)
    assert.ok(L.seats.length <= n && L.seats.length >= n - 22, `${id} has ${L.seats.length}`);
    assert.equal(at.size, L.seats.length, `${id} has a seat number twice`);
    for (const s of L.seats) (rows[s.row] ||= []).push(s);
    for (const r of Object.values(rows))
      for (const s of r)
        for (const o of r) if (s.id < o.id && Math.abs(s.x - o.x) < 30) assert.ok(Math.abs(s.y - o.y) > 38, `${id}: ${s.id} is on ${o.id}`);
    const S = create(
        {
          seed: 6,
          pax: L.seats.length,
          layout: id,
          both: L.aisles > 1,
          dep: "EGLL",
          from: "London",
          to: "Rome",
          cargo: layout(id).frame?.crewed ? 0 : 1500,
        },
        0,
      ),
      total = 80;
    const until = (stage, env, most) => {
      let i = 0;
      while (S.stage != stage && i++ < most) {
        step(S, 2, env(i));
        const a = action(S);
        if (a?.[0] && S.stage != "empty") press(S, a[0]);
      }
      assert.equal(S.stage, stage, `${id} got as far as ${S.stage}`);
    };
    press(S, "board");
    until("ready", () => demoAt(0, total), 2400);
    assert.equal(S.people.filter((p) => p.st == "seat").length, L.seats.length, `${id}: all in their seats`);
    // (the smallest are full before the last bag is in)
    for (let i = 0; i < 60 && S.hold.items.some((x) => x.st != "in"); i++) step(S, 1, demoAt(0, total));
    assert.ok(
      S.hold.items.every((x) => x.st == "in"),
      `${id}: all in the hold`,
    );
    let line = 0,
      k = 0;
    until(
      "empty",
      (i) => {
        if (i % 15 == 0) line = Math.max(line, S.people.filter((p) => p.st == "queue" || p.st == "wait").length);
        if (S.svc) k++;
        return demoAt(i / 30, total);
      },
      5400,
    );
    assert.ok(k > 0, `${id}: something was served`);
    assert.ok(line < 14, `${id}: ${line} in line for the toilet`);
    press(S, "turn");
    nextFlight(S, { pax: 40, to: "Paris", from: "Rome", dep: "LIRF" });
    let i = 0;
    while (S.stage == "turn" && !S.turn.ready && i++ < 3600) step(S, 2, demoAt(total + 30, total));
    assert.ok(S.stage != "turn" || S.turn.ready, `${id}: made ready for the next flight`);
  }
});

test("every aircraft opens with its standard cabin", () => {
  for (const a of new Set(Object.values(LAYOUTS).map((l) => l.aircraft || "a320"))) {
    const [first, ...rest] = choices(a);
    assert.equal(LAYOUTS[first].name, "Standard", a);
    assert.ok(rest.every((k) => k && LAYOUTS[k].name != "Standard"));
  }
});

test("no seat in a 747, nor the table in front of it, reaches into the wall", async () => {
  const { half } = await import("../../web/js/draw/scene747.js");
  for (const id of choices("b747")) {
    const L = layout(id);
    for (const s of L.seats) {
      if (s.x > 6500) continue;
      const o = Math.abs(s.y - L.W / 2),
        h = s.cls == "first" ? 30 : 24.5;
      assert.ok(half(s.x - 20) - o - h > 16 && half(s.x - 42) - o - 17 > 16, `${id} ${s.id}`);
    }
  }
});

test("Airlink hands out packets, also on a longer flight", () => {
  const S = create({ seed: 4, pax: 30, layout: "link135", dep: "FAOR", from: "Johannesburg", to: "Walvis Bay", cargo: 0 }, 0);
  assert.ok(menuOf(S, "snack").includes("a bag of crisps"));
  for (const total of [45, 150, 170]) assert.ok(["snack", "drinks", null].includes(nextService(S, { total, toGo: total - 8 })), String(total));
  assert.equal(nextService(S, { total: 170, toGo: 160 }), "snack");
});

test("in every cabin the crew stand at a counter, facing it, and not in one another", () => {
  for (const id in LAYOUTS) {
    const L = layout(id),
      list = Object.entries(L.posts),
      gal = L.galleys || L.boxes?.filter((b) => b[0] == "gal").map((b) => b.slice(1));
    for (const [c, p] of list) for (const [d, q] of list) if (c < d) assert.ok(Math.hypot(p.x - q.x, p.y - q.y) > 40, `${id} ${c} ${d}`);
    // half a metre in front of them there is a galley, and nobody is inside one
    if (gal)
      for (const [c, p] of list)
        if (p.x < 6500) {
          const ahead = p.x + (p.rot == 180 ? -40 : 40),
            over = (v) => gal.some(([x, y, w, h]) => v > x && v < x + w && p.y > y && p.y < y + h);
          assert.ok(!over(p.x) && over(ahead), `${id} ${c} at ${Math.round(p.x)}, ${Math.round(p.y)}`);
        }
  }
});

test("every crew seat is against something, facing the door it is for, clear of seats, aisles and toilets, and no door is left without", () => {
  for (const id in LAYOUTS) {
    const L = layout(id),
      J = Object.values(L.jumps).filter((j) => j.x < 6500),
      hits = (j, [x, y, w, h]) => j.x + 11 > x && j.x - 23 < x + w && j.y + 16 > y && j.y - 16 < y + h,
      seen = new Set();
    for (const j of J) {
      const back = j.x + (j.rot == 180 ? 29 : -29),
        name = `${id} at ${Math.round(j.x)}, ${Math.round(j.y)}`;
      for (const s of L.seats) assert.ok(Math.abs(s.x - j.x) > 40 || Math.abs(s.y - j.y) > 36, `${name} on ${s.id}`);
      for (let a = 0; a < L.aisles; a++) assert.ok(Math.abs(L.ay(a, j.x) - j.y) > 25, `${name} in the aisle`);
      for (const o of J) assert.ok(o == j || Math.abs(o.x - j.x) > 38 || Math.abs(o.y - j.y) > 35, `${name} in another`);
      for (const l of L.lavs) assert.ok(!hits({ x: j.x, y: j.y }, [l.x + 14, l.y + 4, l.w - 28, l.h - 8]), `${name} in a toilet`);
      // facing the door, and never far from it
      const d = L.doors.reduce((a, b) => (Math.abs(b.x - j.x) + Math.abs(b.y - j.y) * 0.2 < Math.abs(a.x - j.x) + Math.abs(a.y - j.y) * 0.2 ? b : a));
      seen.add(Math.round(d.x));
      assert.ok(Math.abs(d.x - j.x) < 95 && (j.rot == 180 ? d.x < back : d.x > back), `${name} faces away from the door`);
      if (L.built)
        assert.ok(
          L.bulk.some(([x, y]) => Math.abs(x - back) < 3 && y == j.y) ||
            L.lavs.some((l) => back > l.x - 6 && back < l.x + l.w + 6 && j.y > l.y && j.y < l.y + l.h) ||
            L.boxes.some(([, x, y, w, h]) => back > x - 6 && back < x + w + 6 && j.y > y && j.y < y + h) ||
            L.walls.some((x) => Math.abs(x - back) < 9),
          `${name} has nothing behind it`,
        );
    }
    if (L.aisles == 2 && J.length >= L.doors.length)
      assert.equal(seen.size, new Set(L.doors.map((d) => Math.round(d.x))).size, `${id}: a door with nobody`);
  }
});
