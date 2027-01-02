// The night, smoking, and the film for everybody
import assert from "node:assert/strict";
import { action, press, step, summary } from "../../web/js/cabin.js";
import { create } from "../../web/js/flight.js";
import { layout } from "../../web/js/layout.js";
import { demoAt } from "../../web/js/feed.js";
import { test } from "./helpers.mjs";

test("a long flight has its night: served by hand at the front, lights and blinds down, half the crew resting, and up again in time", async () => {
  const { blinds } = await import("../../web/js/longhaul.js");
  for (const [layout_, first] of [
    ["ba77w", 8],
    ["rp747", 35],
  ]) {
    const L = layout(layout_),
      total = 560,
      S = create({ seed: 5, pax: 220, layout: layout_, both: true, dep: "EGLL", from: "London", to: "Tokyo", cargo: 4000 }, 0),
      env = (m) => {
        const h = (13 + m / 60) % 24;
        return { ...demoAt(m, total), hour: h, dark: h > 18 || h < 6 };
      };
    press(S, "board");
    while (S.stage != "ready" && S.t < 7200) step(S, 1, env(0));
    const hand = S.people.filter((p) => (L.suites ? ["first", "biz"] : ["first"]).includes(L.byId[p.seat].cls)),
      most = {};
    assert.ok(hand.filter((p) => p.welcomed).length > hand.length * 0.6);
    let night = 0,
      resting = 0,
      day = 0;
    for (let m = 0; S.stage != "empty" && m < total + 100; m += 1 / 60) {
      step(S, 1, env(m));
      const a = action(S),
        q = summary(S);
      if (a?.[0] && a[0] != "turn") press(S, a[0]);
      if (q.resting) {
        resting = Math.max(resting, q.resting);
        assert.ok(S.hush && !S.wake);
        assert.ok(q.resting <= S.crew.length / 2);
      }
      if (S.hush && !S.wake && S.t > S.hush + 3600) {
        night = Math.max(night, q.asleep);
        assert.ok(blinds(S) == 1 && S.dim > 0.4);
      }
      if (S.wake && S.stage == "cruise" && S.t > S.wake + 2400) {
        day = Math.max(day, q.asleep);
        if (!S.reel || (S.reel.over && S.t > S.reel.to + 600)) assert.ok(S.dim < 0.3 && blinds(S) == 0);
      }
      if (S.secure) assert.ok(!q.resting && !S.crew.some((c) => c.hidden));
    }
    console.log(
      layout_,
      "most asleep in the night",
      night,
      "after it",
      day,
      "crew resting",
      resting,
      "by hand",
      String(S.fine.done),
      "trolleys",
      String(S.done),
    );
    assert.equal(S.stage, "empty");
    assert.deepEqual(S.fine.done, ["drinks", "dinner", "after", "brunch"]); // (it is the afternoon for those on board, who slept two hours of such a flight where it was measured: sleep.test.mjs)
    assert.ok(night > 30 && night < 90 && day < 45 && resting == S.crew.length / 2);
    // (on average about 85 in a hundred, and from 80 to 100 from one flight to the next)
    assert.ok(hand.filter((p) => p.had.length >= 4).length > hand.length * 0.72);
    if (L.suites) assert.ok(S.people.some((p) => p.bed == "made"));
    const text = [...S.log.map((x) => x.text), ...S.people.flatMap((p) => [p.act, ...p.diary.map((d) => d[1])]), ...S.crew.map((c) => c.act)];
    assert.ok(!text.some((x) => /undefined|NaN/.test(x)));
  }
  // a budget airline has none of it, and nor does a short flight
  const B = create({ seed: 5, pax: 150, layout: "ba772", service: "budget", both: true, to: "Rome" }, 0);
  press(B, "board");
  while (B.stage != "ready" && B.t < 7200) step(B, 1, demoAt(0, 150));
  for (let m = 0; m < 140; m += 1 / 60) step(B, 1, demoAt(m, 150));
  assert.ok(!B.fine && !B.hush && !B.people.some((p) => p.welcomed));
});

test("few sleep in the middle of the day, and most of them through the night", () => {
  const at = (layoutId, pax, total, hour, from, to) => {
    const S = create({ seed: 7, pax, layout: layoutId, dep: "EGLL" }, 0),
      env = (m) => ({ ...demoAt(m, total), hour: (hour + m / 60) % 24 }),
      seen = [];
    let beds = 0;
    press(S, "board");
    while (S.stage != "ready") step(S, 2, env(0));
    for (let m = 0; m < to; m += 1 / 15) {
      step(S, 4, env(m));
      const a = action(S);
      if (a?.[0]) press(S, a[0]);
      if (m > from && Math.round(m * 15) % 60 == 0) {
        seen.push(S.people.filter((p) => p.k == "sleep").length / pax);
        beds = Math.max(beds, S.people.filter((p) => p.bedded).length);
      }
    }
    return [Math.round((seen.reduce((a, b) => a + b, 0) / seen.length) * 100), beds];
  };
  const noon = at("a320", 136, 120, 13, 30, 90),
    day = at("cx77w", 250, 130, 14, 40, 95),
    night = at("jal77w", 220, 720, 21.5, 200, 480);
  console.log("asleep: two hours after lunch", noon[0], "% and", day[0], "%, overnight", night[0], "%, beds", night[1]);
  assert.ok(noon[0] < 12 && day[0] < 12 && day[1] == 0 && night[0] > 42 && night[0] < 75 && night[1] > 15);
});

test("smoking in the 767-200 and the A320 is at the back of each class, and nowhere else can it be ticked", async () => {
  const { smokable, LAYOUTS } = await import("../../web/js/layout.js"),
    rows = (id, cls) =>
      [
        ...new Set(
          layout(id, true)
            .seats.filter((s) => s.smoke && s.cls == cls)
            .map((s) => s.row),
        ),
      ].sort((a, b) => a - b);
  assert.deepEqual(rows("b762", "biz"), [3]);
  assert.deepEqual([rows("b762", "eco")[0], rows("b762", "eco").at(-1)], [28, 39]);
  assert.deepEqual(rows("ly762", "biz"), [12, 13]);
  assert.deepEqual(rows("ly762", "eco"), [55, 56, 57, 58, 59, 60, 61, 62, 63, 64]);
  assert.deepEqual(rows("a320", "biz"), [3]);
  assert.deepEqual(rows("a320", "eco"), [19, 20, 21, 22, 23, 24, 25, 26]);
  for (const id of Object.keys(LAYOUTS)) {
    assert.ok(!layout(id).seats.some((s) => s.smoke), id);
    const L = layout(id, true);
    assert.equal(Boolean(L.smoking), smokable(id), id);
    if (!smokable(id)) assert.ok(!L.seats.some((s) => s.smoke));
  }
});

test("before there were screens in the seats there is one film for everybody, after the meal, and nobody has a phone", async () => {
  const { showing } = await import("../../web/js/reel.js"),
    NOW = /phone|tablet|wi-?fi|laptop|podcast|charger/i;
  for (const [id, smoking, film] of [
    ["b747", false, true],
    ["b762", true, true],
    ["a320", true, false],
  ]) {
    const S = create({ seed: 5, layout: id, pax: 140, smoking, dep: "EGLL", to: "New York" }, 0),
      total = film ? 400 : 150;
    let most = 0,
      began = 0,
      lit = 0;
    press(S, "board");
    while (S.stage != "ready") step(S, 5, demoAt(0, total));
    for (let m = 0; m < total + 20 && S.stage != "empty"; m += 1 / 12) {
      step(S, 5, demoAt(m, total));
      const a = action(S);
      if (a?.[0] && a[0] != "turn") press(S, a[0]);
      const n = S.people.filter((p) => p.k == "film").length;
      most = Math.max(most, n);
      if (n) assert.ok(showing(S), `${id} ${m}`);
      if (showing(S)) {
        if (!began) {
          began = m;
          assert.ok(S.done.includes("meal"));
        }
        lit = Math.max(lit, S.dim);
      }
      for (const p of S.people) assert.ok(!NOW.test(p.act) && !NOW.test(p.on?.act || ""), `${id}: ${p.act}`);
    }
    console.log(id, "film from", began.toFixed(0), "min, most watching", most, "of", S.people.length);
    if (film) assert.ok(most > S.people.length * 0.25 && lit > 0.4 && S.reel.over);
    else assert.equal(most, 0);
  }
});

test("on a retro flight nobody has, does, buys or is anything of today", () => {
  const today = /phone|tablet|laptop|wi-?fi|podcast|video|headphones|charger|\bapp\b|online|download|data analyst|software/i;
  for (const [id, seed, service] of [
    ["a320", 1, "budget"],
    ["ba", 2, "full"],
    ["b762", 3, "full"],
    ["sr990", 4, "full"],
  ]) {
    const S = create({ real: true, seed, layout: id, smoking: true, service, pax: 120, dep: "EGLL", from: "London", to: "Rome", mins: 180 }, 0),
      all = new Set();
    press(S, "board");
    for (let m = 0, i = 0; S.stage != "empty" && i < 20000; i++) {
      step(S, 3, demoAt(m, 180));
      if (!["waiting", "boarding"].includes(S.stage)) m += 1 / 20;
      const a = action(S);
      if (a?.[0]) press(S, a[0]);
      if (i % 7 == 0) for (const p of [...S.people, ...S.crew]) all.add(p.act);
    }
    for (const p of S.people) for (const x of [p.job, p.trip, p.like, ...p.had]) all.add(x);
    for (const l of S.log) all.add(l.text);
    assert.deepEqual(
      [...all].filter((x) => x && today.test(x)),
      [],
      id,
    );
  }
});
