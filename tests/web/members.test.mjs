import { test } from "./helpers.mjs";
import assert from "node:assert/strict";
import { L_ } from "../../web/js/basis.js";
import { action, press, step } from "../../web/js/cabin.js";
import { create, resume } from "../../web/js/flight.js";
import { waveName } from "../../web/js/boarding.js";
import { demoAt } from "../../web/js/feed.js";
import { layout, LAYOUTS } from "../../web/js/layout.js";
import { lines, sentences } from "../../web/js/lines.js";
import { LET_OFF, messOf, upgraded } from "../../web/js/members.js";

const make = (cfg, load = 0.85) =>
  create(
    {
      real: true,
      pax: Math.round(layout(cfg.layout).seats.length * load),
      dep: "EGLL",
      arr: "LIRF",
      from: "London",
      to: "Rome",
      seed: 5,
      busy: 0.5,
      mins: 300,
      ...cfg,
    },
    0,
  );
const fly = (S, total, each, until = () => false, dt = 2) => {
  let m = 0;
  press(S, "board");
  while (!until(S) && m < total + 130) {
    step(S, dt, demoAt(m, total));
    if (!["waiting", "boarding"].includes(S.stage)) m += dt / 60;
    const a = action(S);
    if (a?.[0]) press(S, a[0]);
    each?.(S, m);
  }
  return S;
};
const UP = ["first", "biz", "plus", "eco"];

test("those who fly a lot are moved up where there are seats free, one class at a time, and nobody loses a seat by it", () => {
  let moved = 0;
  for (const id in LAYOUTS)
    for (const load of [0.6, 0.85, 1])
      for (const seed of [3, 30]) {
        const S = make({ layout: id, seed, smoking: false }, load),
          L = L_(S),
          there = UP.filter((c) => L.seats.some((s) => s.cls == c)),
          up = S.people.filter((p) => p.raised);
        moved += up.length;
        assert.equal(new Set(S.people.map((p) => p.seat)).size, S.people.length, `${id}: two in one seat`);
        if (load == 1) assert.equal(up.length, 0, `${id} is full`);
        for (const p of up) {
          assert.equal(there.indexOf(L.byId[p.seat].cls), there.indexOf(p.raised.from) - 1, `${id}: ${p.raised.from} to ${L.byId[p.seat].cls}`);
          assert.ok(S.people.some((q) => q.group == p.group && q.tier > 0));
          assert.ok(!p.child && !p.lap && !p.wheel);
          assert.match(
            upgraded(S, p),
            /^Upgraded from [A-Z][\w ]+ \(\d+[A-L]\) (as a (Silver|Gold|Platinum) member, with seats free in [A-Z]|with \S.+, a (Silver|Gold|Platinum) member$)/,
          );
        }
      }
  assert.ok(moved > 60, `${moved} moved up`);
  // (the highest first: nobody with silver goes where somebody by themselves with gold, in the same class, does not)
  for (let seed = 1; seed < 20; seed++) {
    const S = make({ layout: "a320", seed: seed * 13 }, 0.7),
      L = L_(S),
      one = (p) => S.people.filter((q) => q.group == p.group).length == 1;
    if (S.people.some((p) => p.raised && p.tier == 1 && one(p)))
      assert.ok(
        !S.people.some((p) => p.tier > 1 && one(p) && !p.wheel && !p.lap && !p.parted && !p.raised && L.byId[p.seat].cls == "eco"),
        `seed ${seed}`,
      );
  }
  assert.ok(!make({ layout: "a320", service: "budget" }, 0.6).people.some((p) => p.tier || p.raised), "no members on a budget airline");
  const S = make({ layout: "a320", seed: 3 }, 0.7);
  assert.match(waveName(S, 3), /group 1, .*highest members/);
});

test("a flight from the version before has nobody moved up in the middle of it", () => {
  const S = make({ layout: "a320", seed: 3 }, 0.7);
  for (const p of S.people) {
    delete p.raised;
    delete p.tier;
  }
  S.v = 14;
  delete S.raised;
  const T = resume(S);
  assert.ok(T);
  assert.ok(!T.people.some((p) => p.raised || p.tier));
});

test("on a long flight those at the front have a hot towel first, and the children something to do", () => {
  const S = make({ layout: "sb339", trip: "holiday" }),
    L = L_(S),
    wiped = new Set();
  let early = 0;
  fly(
    S,
    300,
    (S) => {
      for (const p of S.people)
        if (/hot towel/.test(p.act) && p.st == "seat") {
          wiped.add(p.id);
          if (S.fine.done.length) early++;
        }
    },
    (S) => S.stage == "descent",
  );
  const front = S.people.filter((p) => L.byId[p.seat].cls == "biz"),
    kids = S.people.filter((p) => p.child && p.age > 2 && p.age < 12);
  assert.ok(wiped.size > front.length * 0.6, `${wiped.size} of ${front.length}`);
  assert.equal(early, 0);
  for (const id of wiped) assert.equal(L.byId[S.people[+id.slice(1)].seat].cls, "biz");
  assert.ok(kids.filter((p) => p.pack == 2).length > kids.length * 0.8, `${kids.filter((p) => p.pack == 2).length} of ${kids.length}`);
  assert.ok(!S.people.some((p) => p.pack && !kids.includes(p)));
});

test("those with a tight connection leave first, while nearly everybody else stays seated", () => {
  let some = 0;
  for (let seed = 1; seed < 11; seed++) {
    const S = make({ layout: seed % 4 ? "a320" : "sb339", seed: seed * 41 });
    let most = 0,
      all = 0;
    fly(
      S,
      60,
      (S) => {
        if (S.stage == "leaving" && S.hurry && !S.hurry.over) {
          all++;
          most = Math.max(most, S.people.filter((p) => !S.hurry.ids.includes(p.id) && p.st != "seat").length);
        }
      },
      (S) => ["turn", "empty"].includes(S.stage),
    );
    assert.ok(S.people.every((p) => p.st == "gone"));
    if (!S.hurry.ids.length) continue;
    some++;
    assert.ok(S.hurry.over);
    assert.ok(most < S.people.length * 0.22, `${most} got up all the same`);
    assert.ok(all * 2 < 290, `${all * 2} seconds`);
    assert.ok(S.hurry.ids.length <= S.people.length * 0.08 + 2);
  }
  assert.ok(some > 2 && some < 10, `${some} of 10`);
  const said = new Set(lines(make({ layout: "a320" }), 120).map(([t]) => t));
  for (const t of sentences(LET_OFF)) assert.ok(said.has(t), t);
});

test("how the cabin is left follows from who was in it and for how long, and the cleaners take as long as it needs", () => {
  const much = (trip, total) => {
    let n = 0;
    for (let seed = 1; seed < 7; seed++) {
      const S = make({ layout: "a320", trip, seed: seed * 17 });
      S.airAt = 0;
      S.touch = 100;
      S.total = total;
      n += messOf(S).length / S.people.length / 6;
    }
    return n;
  };
  assert.ok(much("business", 70) < 0.25);
  assert.ok(much("holiday", 150) > much("business", 150) * 2);
  assert.ok(much("holiday", 500) > much("holiday", 150) * 1.4);
  const clean = (trip) => {
    const S = make({ layout: "a320", trip, seed: 8 });
    let secs = 0;
    fly(
      S,
      130,
      (S) => {
        if (S.stage == "turn" && S.turn.cleaned < S.turn.rows) secs += 2;
      },
      (S) => S.stage == "turn" && S.turn.ready,
    );
    assert.ok(S.turn.ready);
    assert.equal(S.turn.litter.length, 0);
    assert.ok(S.log.some((l) => /cabin has been left|usual papers|crumbs/.test(l.text)));
    return secs;
  };
  const a = clean("business"),
    b = clean("holiday");
  assert.ok(b > a * 1.15, `${a} and ${b} seconds`);
});
