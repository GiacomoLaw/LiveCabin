import { test } from "./helpers.mjs";
import assert from "node:assert/strict";
import { L_ } from "../../web/js/basis.js";
import { action, press, step } from "../../web/js/cabin.js";
import { create } from "../../web/js/flight.js";
import { demoAt } from "../../web/js/feed.js";
import { layout, LAYOUTS } from "../../web/js/layout.js";

const make = (cfg, load = 0.88) =>
  create(
    {
      real: true,
      pax: Math.round(layout(cfg.layout).seats.length * load),
      dep: "EGLL",
      arr: "LIRF",
      from: "London",
      to: "Rome",
      seed: 5,
      busy: 0.4,
      ...cfg,
    },
    0,
  );
const fly = (S, total, each, to = "empty", dt = 2) => {
  let m = 0;
  press(S, "board");
  while (S.stage != to && !["empty", "turn"].includes(S.stage) && m < total + 70) {
    step(S, dt, demoAt(m, total));
    if (!["waiting", "boarding"].includes(S.stage)) m += dt / 60;
    const a = action(S);
    if (a?.[0]) press(S, a[0]);
    each?.(S, m);
  }
  return S;
};

test("a large aircraft has one of the crew for every door", () => {
  for (const id in LAYOUTS) {
    const L = layout(id);
    if (L.aisles > 1 && L.doors.length > 7) {
      assert.ok(L.team.length >= L.doors.length, `${id}: ${L.team.length} crew, ${L.doors.length} doors`);
      assert.equal(Object.keys(L.jumps).length, L.team.length);
    }
  }
});

test("the crew are briefed before anybody boards, and go to work when they do", () => {
  for (const id of ["a320", "e190", "sb339", "b747", "rp747", "ba77w"]) {
    const S = make({ layout: id }),
      L = L_(S);
    for (let i = 0; i < 100; i++) step(S, 1, demoAt(0, 300));
    const there = S.crew.filter((c) => c.job == "brief" && !c.path.length),
      d = L.doors.find((d) => d.id == L.board[0]);
    assert.ok(there.length >= Math.min(S.crew.length - 1, 3), `${id}: ${there.length} there`);
    for (const a of there) {
      assert.ok(Math.abs(a.x - d.x) < 240);
      for (const b of there) if (a.id < b.id) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 30, `${id}: two in one place`);
    }
    for (let i = 0; i < 80; i++) step(S, 1, demoAt(0, 300));
    assert.ok(!S.crew.some((c) => c.job == "brief"), `${id}: it goes on and on`);
    const T = make({ layout: id });
    step(T, 20, demoAt(0, 300));
    press(T, "board");
    assert.ok(!T.crew.some((c) => c.job == "brief"));
  }
});

test("getting off takes as long as it does", () => {
  for (const [id, least, most] of [
    ["a320", 6, 12],
    ["sb339", 11, 19],
  ]) {
    const S = make({ layout: id });
    let secs = 0;
    fly(S, 70, (S) => {
      if (S.stage == "leaving") secs += 2;
    });
    assert.ok(["empty", "turn"].includes(S.stage));
    assert.ok(secs > least * 60 && secs < most * 60, `${id}: ${(secs / 60).toFixed(1)} minutes`);
    assert.ok(S.people.every((p) => p.st == "gone"));
  }
});

test("on a long flight everyone in the crew eats, the toilets have a short line now and then, and some fetch something from the galley", () => {
  let most = 0,
    line = 0,
    all = 0,
    got = 0,
    drawn = 0,
    brushed = 0,
    masks = 0;
  const S = make({ layout: "sb339", night: true, mins: 480 });
  fly(S, 480, (S) => {
    if (S.stage != "cruise") return;
    const q = Math.max(...Object.values(S.q).map((x) => x.length));
    most = Math.max(most, q);
    all++;
    if (q > 1) line++;
    const eat = S.crew.filter((c) => c.job == "meal").length;
    assert.ok(eat <= S.crew.length / 4);
    drawn += eat;
  });
  got = S.people.filter(
    (p) => p.diary.some((d) => /from the galley/.test(d[1])) || p.had.some((x) => /biscuits|banana|crackers and cheese|bar of chocolate/.test(x)),
  ).length;
  masks = S.people.filter((p) => p.mask || p.neck).length;
  assert.ok(
    S.crew.every((c) => c.ate >= 1),
    S.crew.map((c) => c.ate || 0).join(),
  );
  assert.ok(drawn > 0);
  assert.ok(most >= 2 && most <= 4, `${most} in a line`);
  assert.ok(line < all * 0.25, "always a line");
  assert.ok(got > 10 && got < S.people.length * 0.7, `${got} went to the galley`);
  assert.ok(masks > 30, `${masks} ready for the night`);
});

test("some move to a free row, some swap, and there is never more than one to a seat", () => {
  let rows = 0,
    swaps = 0,
    asked = 0;
  for (let seed = 1; seed < 13; seed++) {
    const S = make({ layout: seed % 3 ? "a320" : "a339", seed: seed * 37 }, 0.72),
      before = S.people.map((p) => p.seat);
    fly(
      S,
      160,
      (S, m) => {
        if (S.stage == "cruise" && Math.abs(m % 5) < 0.04)
          assert.equal(
            new Set(S.people.filter((p) => p.st != "gone").map((p) => p.seat)).size,
            S.people.filter((p) => p.st != "gone").length,
            "two in one seat",
          );
      },
      "approach",
    );
    const L = L_(S),
      moved = S.people.filter((p, i) => p.seat != before[i]);
    assert.ok(moved.length <= S.people.length * 0.08 + 3);
    for (const p of moved) {
      assert.equal(L.byId[p.seat].cls, L.byId[before[+p.id.slice(1)]].cls);
      if (p.st == "seat") assert.ok(Math.abs(p.x - L.byId[p.seat].x) < 1);
    }
    rows += S.log.filter((l) => /to a free row/.test(l.text)).length;
    swaps += S.log.filter((l) => /swaps .* so that/.test(l.text)).length;
    asked += S.log.filter((l) => /would rather keep/.test(l.text)).length;
  }
  assert.ok(rows > 5, `${rows} moved`);
  console.log(`${rows} to a free row, ${swaps} swapped, ${asked} would not, in 12 flights`);
  assert.ok(swaps + asked > 1 && swaps + asked < 12, `${swaps} swapped, ${asked} would not`);
});

test("people seldom get on each other's nerves, and never twice on a flight", () => {
  const share = (id, total) => {
    let n = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const S = make({ layout: id, seed: seed * 7919 });
      S.stage = "cruise";
      S.total = total;
      S.toGo = total / 2;
      S.free = 1;
      S.airAt = 0;
      for (let i = 0; i < 3; i++) step(S, 1, { ...demoAt(total / 2, total) });
      if (S.nerve) n++;
    }
    return n / 40;
  };
  const few = share("a320", 90),
    more = share("a320", 480);
  assert.ok(few < 0.3, `${few}`);
  assert.ok(more > 0.15 && more < 0.65, `${more}`);
  const kinds = { kicks: /kicking/, armrest: /armrest/, recline: /still eating/ };
  for (const k in kinds) {
    const S = make({ layout: "a320", trip: "holiday" });
    fly(
      S,
      200,
      (S) => {
        if (S.stage == "cruise" && S.nerve !== k && !S.vexed) S.nerve = k;
      },
      "approach",
    );
    const told = S.log.filter((l) => l.k == "life" && kinds[k].test(l.text)).length;
    assert.ok(told <= 1, `${k} ${told} times`);
    if (S.vexed) assert.ok(S.vexed.over, `${k} never ended`);
  }
});
