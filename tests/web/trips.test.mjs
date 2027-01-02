import { test } from "./helpers.mjs";
import assert from "node:assert/strict";
import { L_ } from "../../web/js/basis.js";
import { action, press, step } from "../../web/js/cabin.js";
import { create, resume } from "../../web/js/flight.js";
import { demoAt } from "../../web/js/feed.js";
import { layout, LAYOUTS } from "../../web/js/layout.js";
import { cotsOf } from "../../web/js/cots.js";
import { placeOf, PLACES } from "../../web/js/origins.js";
import { tripFor } from "../../web/js/trips.js";

const fly = (cfg, total, each, now = Date.UTC(2027, 2, 10, 9)) => {
  const S = create(
    { real: true, pax: Math.round(layout(cfg.layout).seats.length * 0.85), dep: "RJTT", from: "Tokyo", to: "Nouméa", mins: total, ...cfg },
    now,
  );
  let m = 0;
  press(S, "board");
  while (!["parked", "leaving", "empty", "turn"].includes(S.stage) && m < total + 40) {
    step(S, 5, demoAt(m, total, now));
    if (!["waiting", "boarding"].includes(S.stage)) m += 1 / 12;
    const a = action(S);
    if (a?.[0]) press(S, a[0]);
    each?.(S, m);
  }
  return S;
};

test("what kind of flight it is follows from where it goes, the day and the hour", () => {
  const kind = (dep, arr, at, lon, mins) => tripFor({ dep, arr, ms: Date.parse(at), lon, mins });
  assert.equal(kind("EGLL", "EDDF", "2027-01-12T07:10Z", 0, 75).trip, "business");
  assert.equal(kind("EGLL", "EDDF", "2027-01-16T07:10Z", 0, 75).trip, "weekend", "a Saturday");
  assert.equal(kind("EGLL", "EDDF", "2027-01-01T07:10Z", 0, 75).trip, "", "New Year's Day");
  assert.equal(kind("EGKK", "LEPA", "2027-07-03T09:00Z", 0, 130).trip, "holiday");
  assert.equal(kind("LEPA", "EGKK", "2027-07-10T12:00Z", 2, 130).trip, "home");
  assert.equal(kind("EGKK", "LOWI", "2027-02-06T08:00Z", 0, 100).trip, "ski");
  assert.equal(kind("EGKK", "LOWI", "2027-06-09T12:00Z", 0, 100).trip, "", "no snow in June");
  assert.equal(kind("EGLL", "EGPH", "2026-12-23T17:00Z", 0, 60).trip, "festive");
  assert.equal(kind("EGLL", "FAOR", "2027-03-10T19:30Z", 0, 650).night, true);
  assert.equal(kind("EGLL", "KJFK", "2027-03-10T10:30Z", 0, 450).night, false);
});

test("and who is on board follows from that", () => {
  const share = (trip, f) => {
    let n = 0,
      all = 0;
    for (let seed = 1; seed < 9; seed++) {
      const S = create({ real: true, layout: "a320", pax: 130, seed: seed * 91, trip, mins: 90 }, 0);
      all += S.people.length;
      n += f(S);
    }
    return n / all;
  };
  const works = (S) => S.people.filter((p) => p.kind == "work").length,
    kids = (S) => S.people.filter((p) => p.child).length,
    bags = (S) => S.hold.items.filter((x) => x.who).length;
  assert.ok(share("business", works) > 0.55 && share("holiday", works) < 0.05);
  assert.ok(share("holiday", kids) > 0.2 && share("business", kids) < 0.08);
  assert.ok(share("holiday", bags) > share("business", bags) * 2);
  assert.ok(share("ski", (S) => S.hold.items.filter((x) => x.what == "Pair of skis").length) > 0.1);
});

test("the smallest babies sleep in a cot, and are on a lap whenever the seatbelt sign is on", () => {
  let used = 0;
  const small = Array.from({ length: 60 }, (_, i) => i + 1)
    .filter((seed) =>
      create({ real: true, layout: "sb339", pax: 247, seed, trip: "holiday", mins: 420, dep: "RJTT", to: "Nouméa" }, 0).people.some((p) => p.lap?.at),
    )
    .slice(0, 2);
  assert.equal(small.length, 2);
  for (const seed of small)
    fly({ layout: "sb339", seed, trip: "holiday" }, 420, (S) => {
      for (const p of S.people)
        if (p.lap?.cot == "in") {
          used++;
          assert.ok(p.lap.months <= 9);
          assert.ok(!(S.sat && S.secure), "in a cot for the landing");
          assert.ok(!(S.belts && S.t - S.beltsAt > 120 && p.st == "seat"), "in a cot with the sign on");
        }
    });
  assert.ok(used > 50, "nobody was put in one");
  for (const id in LAYOUTS) {
    const L = layout(id);
    if (L.aisles < 2) assert.equal(cotsOf(L).length, 0);
    for (let seed = 1; seed < 6; seed++) {
      const S = create({ real: true, layout: id, pax: Math.round(L.seats.length * 0.95), seed: seed * 57, mins: 500, trip: "holiday" }, 0);
      assert.equal(new Set(S.people.map((p) => p.seat)).size, S.people.length, `${id}: two in one seat`);
      for (const p of S.people) assert.ok(L.byId[p.seat]);
    }
  }
});

test("there are always two at the controls or one of the crew with the one who is, on every aircraft", () => {
  for (const [layout_, total] of [
    ["ba", 150],
    ["e145", 150],
    ["sb339", 560],
    ["b747", 560],
    ["rp747", 420],
    ["ba77w", 840],
  ]) {
    let out = 0,
      slept = new Set();
    const S = fly({ layout: layout_, seed: 7 }, total, (S) => {
      const at = S.pilots.filter((p) => (p.place === 0 || p.place === 1) && p.item == "sit" && !p.hidden).length,
        up = ["climb", "cruise", "descent", "approach"].includes(S.stage);
      if (S.outing?.st > 1) {
        out++;
        assert.ok(at >= 1);
        assert.ok(S.crew.some((c) => c.job == "deck") || S.secure || S.rough || S.belts, `${layout_}: alone on the flight deck`);
      } else if (up && !S.shift) assert.equal(at, 2, `${layout_}: ${at} at the controls in the ${S.stage}`);
      for (const p of S.pilots) if (p.place === "rest" && p.hidden) slept.add(p.id);
      if (["taxi", "takeoff", "approach", "taxiin"].includes(S.stage))
        assert.ok(S.pilots[0].place === 0 && S.pilots[1].place === 1 && !S.outing, `${layout_}: not in their own seats in the ${S.stage}`);
    });
    assert.ok(out > 0, `${layout_}: none of them went out`);
    assert.equal(slept.size, { sb339: 3, b747: 3, ba77w: 4 }[layout_] || 0, `${layout_}: rested`);
    assert.ok(
      L_(S).lavs.every((l) => !String(S.lavs[l.id]).startsWith("pi")),
      `${layout_}: a toilet is still taken`,
    );
  }
});

test("a flight kept by the version before goes on with pilots", () => {
  const S = create({ real: true, layout: "sb339", pax: 200, seed: 4 }, 0);
  delete S.pilots;
  S.v = 14;
  const T = resume(S);
  assert.equal(T.pilots.length, 2);
});

test("people are called what people are called where they come from", () => {
  const among = (S, k) => S.people.filter((p) => PLACES[k].last.some((x) => p.name.endsWith(` ${x}`))).length / S.people.length;
  const of = (dep, arr, trip, seed = 3) => create({ real: true, layout: "a346", pax: 280, seed, dep, arr, trip, mins: 600 }, 0),
    S = of("RJTT", "LIRF");
  assert.ok(among(S, "japanese") > 0.2 && among(S, "italian") > 0.2, "from both ends");
  assert.ok(among(of("RJTT", "NWWW", "holiday"), "japanese") > 0.45, "on holiday from where it leaves");
  assert.ok(among(of("NWWW", "RJTT", "home"), "japanese") > 0.45, "and on the way home to it");
  for (const [icao, k] of [
    ["EGLL", "british"],
    ["EIDW", "irish"],
    ["FAOR", "southafrican"],
    ["LTFM", "turkish"],
    ["LLBG", "israeli"],
    ["SBGR", "brazilian"],
    ["SAEZ", "latin"],
    ["KJFK", "american"],
    ["NZAA", "australian"],
    ["NWWW", "french"],
    ["VHHH", "chinese"],
    ["VTBS", "southeast"],
    ["VIDP", "indian"],
    ["OMDB", "arab"],
    ["HKJK", "african"],
    ["ZZZZ", "chinese"],
    ["", ""],
  ])
    assert.equal(placeOf(icao), k, icao);
  assert.ok(new Set(S.people.map((p) => p.name)).size > S.people.length - 3, "too many with one name");
  for (const p of S.people.filter((p) => p.kind == "family")) {
    const mates = S.people.filter((q) => q.group == p.group),
      last = (q) => q.name.slice(q.name.indexOf(" ") + 1);
    assert.ok(
      mates.every((q) => last(q) == last(p)),
      "a family with two names",
    );
  }
});

test("on an ordinary flight, how many are there for work and how much they check in follow from the day and how far it is", () => {
  const go = (at, dep, arr, mins) => {
    let work = 0,
      n = 0,
      bags = 0,
      grown = 0;
    for (let i = 1; i < 9; i++) {
      const S = create({ real: true, layout: "a320", pax: 130, seed: i * 71, dep, arr, mins, ...tripFor({ dep, arr, ms: Date.parse(at), mins }) }, 0);
      n += S.people.length;
      work += S.people.filter((p) => p.kind == "work").length;
      grown += S.people.filter((p) => !p.child).length;
      bags += S.hold.items.filter((x) => x.who && x.what != "Pushchair").length;
    }
    return [work / n, bags / grown];
  };
  const [week, short] = go("2027-03-09T12:00Z", "EGLL", "EGPH", 60),
    [sunday] = go("2027-03-14T11:00Z", "EGLL", "EGPH", 60),
    [, far] = go("2027-03-09T12:00Z", "EGLL", "HECA", 280);
  assert.ok(week > 0.22 && week < 0.5, `${week} on a Tuesday`);
  assert.ok(sunday < 0.15, `${sunday} on a Sunday`);
  assert.ok(far > short * 1.8, `${short} and ${far} bags`);
});

test("the same story is not told twice close together", () => {
  for (const trip of ["", "business", "holiday", "home", "weekend"])
    for (const seed of [5, 50]) {
      const S = create({ real: true, layout: "a320", pax: 130, seed, dep: "EGLL", arr: "LEPA", trip, mins: 130, busy: 0.5 }, 0),
        L = L_(S),
        heads = [...new Map(S.people.filter((p) => p.tie == null).map((p) => [p.group, p])).values()];
      let near = 0;
      heads.forEach((p, i) =>
        heads.forEach((q, j) => {
          if (j > i && p.trip == q.trip && Math.abs(L.byId[p.seat].row - L.byId[q.seat].row) < 2) near++;
        }),
      );
      assert.ok(near < 5, `${trip || "ordinary"}: ${near} beside each other`);
    }
});
