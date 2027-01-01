import assert from "node:assert/strict";
import { test as every } from "node:test";
import { L_, action, create, press, resume, step } from "../../web/js/cabin.js";
import { demoAt } from "../../web/js/feed.js";
import { layout, LAYOUTS } from "../../web/js/layout.js";
import { cotsOf } from "../../web/js/cots.js";
import { tripFor } from "../../web/js/trips.js";

// (shared out between a few machines, as in cabin.test.mjs)
const [part, parts] = (process.env.PART || "0/1").split("/").map(Number); let at = 0;
const test = (...a) => { if (at++ % parts == part) every(...a); };

const fly = (cfg, total, each, now = Date.UTC(2027, 2, 10, 9)) => {
  const S = create({ real: true, pax: Math.round(layout(cfg.layout).seats.length * 0.85), dep: "RJTT", from: "Tokyo", to: "Nouméa", mins: total, ...cfg }, now); let m = 0; press(S, "board");
  while (!["parked", "leaving", "empty", "turn"].includes(S.stage) && m < total + 40) { step(S, 5, demoAt(m, total, now)); if (!["waiting", "boarding"].includes(S.stage)) m += 1 / 12; const a = action(S); if (a?.[0]) press(S, a[0]); each?.(S, m); }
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
  const share = (trip, f) => { let n = 0, all = 0; for (let seed = 1; seed < 9; seed++) { const S = create({ real: true, layout: "a320", pax: 130, seed: seed * 91, trip, mins: 90 }, 0); all += S.people.length; n += f(S); } return n / all; };
  const works = (S) => S.people.filter((p) => p.kind == "work").length, kids = (S) => S.people.filter((p) => p.child).length, bags = (S) => S.hold.items.filter((x) => x.who).length;
  assert.ok(share("business", works) > 0.55 && share("holiday", works) < 0.05);
  assert.ok(share("holiday", kids) > 0.2 && share("business", kids) < 0.08);
  assert.ok(share("holiday", bags) > share("business", bags) * 2);
  assert.ok(share("ski", (S) => S.hold.items.filter((x) => x.what == "Pair of skis").length) > 0.1);
});

test("the smallest babies sleep in a cot, and are on a lap whenever the seatbelt sign is on", () => {
  let used = 0;
  for (const seed of [11, 17]) fly({ layout: "sb339", seed, trip: "holiday" }, 420, (S) => {
    for (const p of S.people) if (p.lap?.cot == "in") { used++; assert.ok(p.lap.months <= 9); assert.ok(!(S.sat && S.secure), "in a cot for the landing"); assert.ok(!(S.belts && S.t - S.beltsAt > 120 && p.st == "seat"), "in a cot with the sign on"); }
  });
  assert.ok(used > 50, "nobody was put in one");
  for (const id in LAYOUTS) {
    const L = layout(id); if (L.aisles < 2) assert.equal(cotsOf(L).length, 0);
    for (let seed = 1; seed < 6; seed++) { const S = create({ real: true, layout: id, pax: Math.round(L.seats.length * 0.95), seed: seed * 57, mins: 500, trip: "holiday" }, 0); assert.equal(new Set(S.people.map((p) => p.seat)).size, S.people.length, `${id}: two in one seat`); for (const p of S.people) assert.ok(L.byId[p.seat]); }
  }
});

test("there are always two at the controls or one of the crew with the one who is, on every aircraft", () => {
  for (const [layout_, total] of [["ba", 150], ["e145", 150], ["sb339", 560], ["b747", 560], ["rp747", 420], ["ba77w", 840]]) {
    let out = 0, slept = new Set();
    const S = fly({ layout: layout_, seed: 7 }, total, (S) => {
      const at = S.pilots.filter((p) => (p.place === 0 || p.place === 1) && p.item == "sit" && !p.hidden).length, up = ["climb", "cruise", "descent", "approach"].includes(S.stage);
      if (S.outing?.st > 1) { out++; assert.ok(at >= 1); assert.ok(S.crew.some((c) => c.job == "deck") || S.secure || S.rough || S.belts, `${layout_}: alone on the flight deck`); }
      else if (up && !S.shift) assert.equal(at, 2, `${layout_}: ${at} at the controls in the ${S.stage}`);
      for (const p of S.pilots) if (p.place === "rest" && p.hidden) slept.add(p.id);
      if (["taxi", "takeoff", "approach", "taxiin"].includes(S.stage)) assert.ok(S.pilots[0].place === 0 && S.pilots[1].place === 1 && !S.outing, `${layout_}: not in their own seats in the ${S.stage}`);
    });
    assert.ok(out > 0, `${layout_}: none of them went out`);
    assert.equal(slept.size, { sb339: 3, b747: 3, ba77w: 4 }[layout_] || 0, `${layout_}: rested`);
    assert.ok(L_(S).lavs.every((l) => !String(S.lavs[l.id]).startsWith("pi")), `${layout_}: a toilet is still taken`);
  }
});

test("a flight kept by the version before goes on with pilots", () => {
  const S = create({ real: true, layout: "sb339", pax: 200, seed: 4 }, 0); delete S.pilots; S.v = 14;
  const T = resume(S); assert.equal(T.pilots.length, 2);
});
