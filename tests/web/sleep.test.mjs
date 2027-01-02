import { test } from "./helpers.mjs";
import assert from "node:assert/strict";
import { L_ } from "../../web/js/basis.js";
import { action, press, step } from "../../web/js/cabin.js";
import { create } from "../../web/js/flight.js";
import { pa } from "../../web/js/announcements.js";
import { demoAt } from "../../web/js/feed.js";
import { layout, LAYOUTS } from "../../web/js/layout.js";
import { deep } from "../../web/js/sleep.js";

const tot = (p) => p.child && p.age < 4;
function fly(id, total, start, each, cfg = {}) {
  const S = create(
    {
      real: true,
      layout: id,
      pax: Math.round(layout(id).seats.length * 0.88),
      seed: 21,
      dep: "EGLL",
      arr: "LIRF",
      from: "London",
      to: "Rome",
      mins: total,
      busy: 0.4,
      ...cfg,
    },
    0,
  );
  let m = 0;
  press(S, "board");
  while (!["leaving", "empty", "turn"].includes(S.stage) && m < total + 60) {
    const h = (start + m / 60) % 24;
    step(S, 2, { ...demoAt(m, total), hour: h, dark: h > 19 || h < 6 });
    if (!["waiting", "boarding"].includes(S.stage)) m += 1 / 30;
    const a = action(S);
    if (a?.[0]) press(S, a[0]);
    each(S, m);
  }
  return S;
}

test("nobody falls asleep as soon as they sit down, and it takes a while after takeoff", () => {
  for (const [id, total, start] of [
    ["a320", 130, 7],
    ["rp747", 480, 21],
    ["ba77w", 480, 21],
  ]) {
    const was = {},
      drops = [];
    let ground = 0,
      soon = 0,
      night = 0,
      n = 0;
    fly(id, total, start, (S) => {
      if (++n % 5) return;
      const up = S.people.filter((p) => p.st == "seat" && !tot(p)),
        now = up.filter((p) => p.k == "sleep").length / Math.max(1, up.length);
      if (["boarding", "ready", "taxi", "takeoff"].includes(S.stage) && up.length > 30) ground = Math.max(ground, now);
      else if (S.airAt && S.t - S.airAt < 900) soon = Math.max(soon, now);
      else night = Math.max(night, now);
      for (const p of up) {
        if (p.k == "sleep" && was[p.id] != "sleep") drops.push([p, S.t - p.satAt, was[p.id]]);
        was[p.id] = p.k;
      }
    });
    assert.ok(ground < 0.06, `${id}: ${(ground * 100).toFixed(0)}% asleep on the ground`);
    assert.ok(soon < 0.06, `${id}: ${(soon * 100).toFixed(0)}% asleep a quarter of an hour after takeoff`);
    for (const [p, sat, before] of drops) {
      assert.ok(sat > 8 * 60, `${id}: ${p.seat} asleep ${sat} seconds after sitting down`);
      if (before != null) assert.notEqual(before, "film", `${id}: straight from a film`);
    }
    if (start == 21) assert.ok(night > 0.45 && night < 0.8, `${id}: ${(night * 100).toFixed(0)}% asleep in the night`);
  }
});

test("people are woken, lie awake, give up, and take a while to come to", () => {
  const acts = {},
    S = fly("rp747", 480, 21, (S, m) => {
      for (const p of S.people)
        if (p.act != p.was_) {
          p.was_ = p.act;
          acts[p.act] = (acts[p.act] || 0) + 1;
        }
    }),
    count = (x) =>
      Object.entries(acts)
        .filter(([k]) => x.test(k))
        .reduce((a, [, n]) => a + n, 0);
  assert.ok(count(/^(Eyes closed|Trying to (sleep|get)|Trying the other|Folding a coat|Putting the seat right back|Lying back)/) > 60);
  assert.ok(count(/^(Giving up on sleep|Cannot sleep|Wide awake)/) > 5);
  assert.ok(count(/^(Waking up slowly|Rubbing both|Working out what|Stretching a stiff|Blinking|Looking round for)/) > 60);
  assert.ok(count(/announcement/) > 0);
  assert.ok(count(/trolley going past|elbow/) > 0);
});

test("First goes back nearly flat where it has no beds, in every row, and more than Economy does", () => {
  for (const id in LAYOUTS) {
    const L = layout(id);
    for (const s of L.seats) if (s.cls == "first") assert.ok(!s.fixed, `${id} ${s.id} does not go back`);
  }
  for (const id of ["rp747", "b747", "b77w"]) {
    const back = {},
      lie = {};
    let n = 0;
    assert.ok(layout(id).seats.some(deep), id);
    fly(id, 480, 21, (S) => {
      if (S.stage != "cruise" || ++n % 20) return;
      const L = L_(S);
      for (const p of S.people)
        if (p.st == "seat" && !p.child) {
          const c = L.byId[p.seat].cls,
            b = (back[c] ||= [0, 0]);
          b[1]++;
          if (p.rec) b[0]++;
          if (p.k == "sleep") {
            const l = (lie[c] ||= [0, 0]);
            l[1]++;
            if (p.rec) l[0]++;
          }
        }
    });
    const of = (x, c) => x[c][0] / x[c][1];
    assert.ok(of(lie, "first") > 0.75, `${id}: ${of(lie, "first")} of those asleep in First`);
    assert.ok(of(back, "first") > of(back, "eco") * 1.2, `${id}: ${of(back, "first")} and ${of(back, "eco")}`);
  }
});

test("Business sleeps for as long as has been measured, by night and by day, and about four in five in Economy sleep at all at night", () => {
  // Singapore to Europe, with sensors on the wrist: 6.1 hours by night (give or take 1.7), 2.0 by day (1.3). doi.org: Sleep 48, Supplement 1, A218
  const all = {};
  for (const [when, start] of [
    ["night", 23],
    ["day", 9],
  ]) {
    const z = {},
      S = fly(
        "ba77w",
        800,
        start,
        (S) => {
          for (const p of S.people) if (p.k == "sleep") z[p.id] = (z[p.id] || 0) + 2;
        },
        { dep: "WSSS", arr: "EGLL" },
      ),
      L = L_(S),
      by = (all[when] = {});
    for (const p of S.people) if (!p.child) (by[L.byId[p.seat].cls] ||= []).push((z[p.id] || 0) / 3600);
  }
  const mean = (v) => v.reduce((a, b) => a + b, 0) / v.length,
    some = (v) => v.filter((x) => x > 1 / 3).length / v.length,
    { night, day } = all;
  console.log(
    "hours asleep, Business:",
    mean(night.biz).toFixed(1),
    "by night,",
    mean(day.biz).toFixed(1),
    "by day; Economy:",
    mean(night.eco).toFixed(1),
    mean(day.eco).toFixed(1),
    "and",
    (some(night.eco) * 100).toFixed(0),
    "% slept at night",
  );
  assert.ok(Math.abs(mean(night.biz) - 6.1) < 0.9, `${mean(night.biz)} hours by night`);
  assert.ok(Math.abs(mean(day.biz) - 2) < 0.6, `${mean(day.biz)} hours by day`);
  assert.ok(Math.abs(some(night.eco) - 0.8) < 0.08, `${some(night.eco)} of Economy`);
  assert.ok(mean(night.eco) < mean(night.biz) * 0.75);
});
