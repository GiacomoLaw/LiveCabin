// The app itself, without its window: what it describes, and the list of what is drawn.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { LAYOUTS, layout, smokable } from "../../web/js/layout.js";
import { action, press, step } from "../../web/js/cabin.js";
import { create } from "../../web/js/flight.js";
import { demoAt } from "../../web/js/feed.js";
const at = (p) => fileURLToPath(new URL(p, import.meta.url)),
  code = (await build({ entryPoints: [at("../../web/js/native/app.js")], bundle: true, format: "iife", write: false })).outputFiles[0].text,
  airports = readFileSync(at("../../web/airports.json"), "utf8");
function open(saved = null, kept = null) {
  const c = vm.createContext({ SharedArrayBuffer });
  vm.runInContext(code, c);
  const a = c.app,
    ui = {},
    sent = [];
  const take = () => {
    const s = a.take();
    if (!s) return;
    const v = JSON.parse(s);
    Object.assign(ui, v.ui);
    for (const [k, x] of v.messages) {
      sent.push([k, x]);
      if (k == "ask") {
        const [id, what] = x.split("\n");
        a.answer(+id, what == "airports" ? airports : null);
      }
    }
  };
  a.start(1000, saved, kept);
  take();
  return { a, ui, sent, take, soon: () => new Promise((r) => setImmediate(r)) };
}
// goes through the list as the app does: every number has to be where it is looked for
const OPS = { 1: 1, 2: 3, 3: 1, 4: 8, 5: 6, 7: 10, 8: 4, 9: 0, 12: 4, 13: 2, 14: 1, 15: 5, 16: 1 };
const scenes = new Set();
function check(a, made) {
  const d = new Float32Array(a.buffer()),
    n = d[0],
    words = JSON.parse(a.strings());
  let i = 2,
    used = 0,
    clips = 0,
    shapes = 0;
  while (i < n) {
    const op = d[i++];
    if (op == 2 || op == 4) made.add(d[i]);
    if (op == 3) assert.ok(made.delete(d[i]), "a picture that was not there");
    if (op == 7) assert.ok(made.has(d[i]), "drawn before it was made");
    if (op == 1) {
      assert.ok(d[i] < 3 || made.has(d[i]));
      assert.equal(clips, 0, "another picture is drawn on while part of this one is cut off");
    }
    if (op == 4) {
      assert.match(words[used++], /</);
      assert.notEqual(words[used - 1], "<g></g>", "a picture with nothing in it");
    }
    if (op == 14) {
      used++;
      scenes.add(d[i]);
    }
    if (op == 15 && !scenes.has(d[i])) throw Error("a scene that was not read");
    if (op == 16) scenes.delete(d[i]);
    if (op == 8) clips++;
    if (op == 9) clips--;
    if (op == 6) {
      shapes++;
      i += 9 + d[i + 8];
    } else if (op == 10) {
      assert.ok(d[i + 6] > 1);
      i += 7 + d[i + 6] * 5;
    } else if (op == 11) {
      used += d[i + 1];
      i += 3 + d[i + 2];
    } else {
      assert.ok(op in OPS, `${op} at ${i}`);
      i += OPS[op];
    }
  }
  assert.equal(i, n);
  assert.equal(clips, 0);
  assert.equal(used, words.length);
  return shapes;
}

test("every aircraft flies a whole demo in the app, and all that is drawn can be read", async () => {
  for (const id of ["a320", "ba321", "e145", "sr990", "b762", "ly762", "a346", "rp747", "ba77w", "jal773"]) {
    const { a, ui, take, soon } = open(),
      made = new Set();
    await soon();
    a.set("craft", LAYOUTS[id].aircraft || "a320");
    a.set("layout", id);
    if (smokable(id)) a.set("smoking", "1");
    take();
    assert.equal(ui.setup.cabins.find((c) => c.on).k, id);
    assert.ok(ui.setup.cabins.every((c) => c.plan.seats.flat().length == c.seats * 2));
    let t = 1000;
    a.press(t, "demo");
    await soon();
    take();
    assert.equal(ui.page, "flight");
    a.press(t, "rate30");
    a.press(t, "finish");
    for (let i = 0; i < 9000 && a.S.stage != "empty"; i++) {
      t += 90;
      a.frame(t, 1000, 320, 46, 1);
      check(a, made);
      if (i == 300) a.press(t, "hold");
      if (i == 360) a.press(t, ui.tools.some((x) => x[0] == "upper") ? "upper" : "cabin");
      if (i == 420) a.press(t, "cabin");
      if (i % 300 == 50) a.zoom(t, 1.6, 300, 100);
      if (i % 300 == 150) a.zoom(t, 0.5, 300, 100);
      if (i % 41 == 0) a.pick(t, 200 + (i % 600), 160);
      if (i % 6 == 0) {
        a.tick(t, false);
        take();
        const b = ui.act?.buttons.find((x) => /p/.test(x[2]));
        if (b) a.press(t, b[0]);
      }
    }
    a.tick(t, false);
    take();
    assert.equal(a.S.stage, "empty", id);
    assert.equal(ui.page, "review");
    assert.ok(ui.review.boxes.length > 5);
    assert.ok(!JSON.stringify(ui).includes("undefined") && !JSON.stringify(ui).includes("NaN"), id);
  }
});

test("a flight under way carries on, with the settings, and nothing of it is lost", () => {
  const S = create({ seed: 4, layout: "cx77w", pax: 240, dep: "EGLL", from: "London", to: "Tokyo" }, 0);
  press(S, "board");
  while (S.stage != "ready") step(S, 2, demoAt(0, 400));
  for (let m = 0; m < 90; m += 1 / 20) step(S, 3, demoAt(m, 400));
  const kept = JSON.stringify({
      S,
      flight: { layout: "cx77w", pax: 240, number: "CX1", dep: { icao: "EGLL" }, arr: { icao: "RJTT" }, mins: 400 },
      demo: null,
      at: Date.now(),
    }),
    { a, ui } = open(JSON.stringify({ ontop: false, form: { sb: "me" } }), kept);
  assert.equal(ui.page, "flight");
  assert.equal(ui.head.name, "CX1, EGLL to RJTT");
  assert.equal(a.S.people.length, S.people.length);
  assert.equal(JSON.stringify(a.S.people.map((p) => [p.name, p.seat, p.had])), JSON.stringify(S.people.map((p) => [p.name, p.seat, p.had])));
  assert.ok(ui.log.length >= Math.min(120, S.log.length));
  assert.equal(ui.head.menu.find((b) => b[0] == "ontop")[2], "");
});

test("dragged about close up, strips are added and nothing is made again, and everybody is drawn as they are", async () => {
  for (const [id, stage] of [
    ["rp747", "cruise"],
    ["ba77w", "boarding"],
  ]) {
    const { a, take, soon } = open(),
      made = new Set();
    await soon();
    a.set("craft", LAYOUTS[id].aircraft || "a320");
    a.set("layout", id);
    a.press(1000, "demo");
    take();
    await soon();
    take();
    let t = 1000;
    a.front(true);
    if (stage == "cruise") {
      a.press(t, "rate30");
      a.press(t, "finish");
    }
    for (let i = 0; i < 4000 && (stage == "cruise" ? a.S.stage != "cruise" : i < 1500); i++) {
      t += 60;
      if (a.frame(t, 1000, 300, 46, 1) > 0) check(a, made);
      if (i % 8 == 0) a.tick(t, false);
    }
    a.press(t, "rate1");
    const f = new Float32Array(a.buffer());
    let most = 0,
      ovals = 0,
      strips = 0;
    const look = () => {
      check(a, made);
      let n = 0,
        i = 2;
      while (i < f[0]) {
        const o = f[i++];
        if (o == 15) n++;
        if (o == 6) {
          if (f[i] == 2 && f[i + 9] == -8 && f[i + 11] == 12 && f[i + 12] == 21) ovals++;
          i += 9 + f[i + 8];
        } else i += o == 10 ? 7 + f[i + 6] * 5 : o == 11 ? 3 + f[i + 2] : OPS[o];
      }
      return n;
    };
    for (let i = 0; i < 12; i++) {
      a.zoom(t, 1.3, 500, 150);
      for (let k = 0; k < 20; k++) if (a.frame((t += 16), 1000, 300, 46, 1) > 0) look();
    }
    for (let i = 0; i < 120; i++) if (a.frame((t += 16), 1000, 300, 46, 1) > 0) look();
    for (let i = 0; i < 900; i++) {
      a.drag(t, Math.floor(i / 150) % 2 ? 45 : -45, 0);
      if (a.frame((t += 16), 1000, 300, 46, 1) > 0) {
        const n = look();
        most = Math.max(most, n);
        strips += n;
      }
      if (i % 30 == 0) a.tick(t, false);
    }
    assert.equal(ovals, 0, id);
    assert.ok(most <= 2 && strips > 10, `${id}: ${most} at once, ${strips} in all`);
  }
});

test("a turnaround can be drawn on every aircraft, litter and all", async () => {
  for (const id of Object.keys(LAYOUTS)) {
    const S = create({ layout: id, pax: 40, dep: "EGLL", from: "London", to: "Rome", cargo: 0, seed: 2, quick: true }, 0),
      total = 60;
    let m = 0;
    press(S, "board");
    while (!S.turn && m < total + 60) {
      step(S, 4, demoAt(m, total));
      if (!["waiting", "boarding"].includes(S.stage)) m += 1 / 15;
      const a = action(S);
      if (a?.[0]) press(S, a[0]);
    }
    assert.ok(S.turn, id);
    S.turn.litter = layout(id).seats.map((s) => s.id);
    const { a, take, soon } = open(
        null,
        JSON.stringify({
          S,
          flight: { layout: id, dep: { icao: "EGLL", name: "London" }, arr: { icao: "LIRF", name: "Rome" }, mins: total },
          demo: { min: m, rate: 1, at: Date.now() },
          at: Date.now(),
        }),
      ),
      made = new Set();
    await soon();
    take();
    let t = 1000;
    for (let i = 0; i < 40; i++)
      if (a.frame((t += 50), 1000, 320, 46, 1) > 0) {
        check(a, made);
        assert.ok(
          JSON.parse(a.strings()).every((s) => s != "<g></g>"),
          id,
        );
      }
    assert.equal(a.S.stage, "turn", id);
  }
});

test("zooming glides, makes no pictures on the way, and is sharp soon after", async () => {
  const { a, take, soon } = open();
  await soon();
  a.set("layout", "ba");
  a.press(1000, "demo");
  take();
  await soon();
  take();
  let t = 1000;
  a.press(t, "rate30");
  a.press(t, "finish");
  a.front(true);
  for (let i = 0; i < 4000 && a.S.stage != "cruise"; i++) {
    t += 60;
    a.frame(t, 1000, 300, 46, 1);
    if (i % 8 == 0) a.tick(t, false);
  }
  a.press(t, "rate1");
  for (let i = 0; i < 200; i++) a.frame((t += 16), 1000, 300, 46, 1);
  const f = new Float32Array(a.buffer()),
    svgs = () => (f[1] ? JSON.parse(a.strings()).filter((s) => s.includes("<")).length : 0);
  let most = 0,
    made = 0,
    big = 0;
  for (let i = 0; i < 90; i++) {
    if (i % 6 == 0) a.zoom(t, 1.18, 500, 150);
    const w = a.frame((t += 16), 1000, 300, 46, 1);
    if (w > 0) most = Math.max(most, svgs());
  }
  assert.ok(most <= 3, `${most} pictures in a frame while zooming`);
  for (let i = 0; i < 90; i++) {
    const w = a.frame((t += 16), 1000, 300, 46, 1);
    if (w > 0) {
      const n = svgs();
      made += n;
      big = Math.max(big, n);
    }
  }
  assert.ok(made > 10 && big <= 24, `${made} pictures, ${big} at once`);
});

test("the announcements are made ready once for a flight, and the volume is a slider", async () => {
  const { a, ui, take, soon, sent } = open();
  await soon();
  a.press(1000, "sound");
  a.press(1000, "demo");
  take();
  await soon();
  take();
  a.tick(1500, false);
  take();
  await soon();
  a.tick(2000, false);
  take();
  const asked = sent.filter(([k]) => k == "voices");
  assert.equal(asked.length, 1);
  assert.ok(asked[0][1].split("\n").length > 80 && asked[0][1].split("\n").every((l) => /^[ab][fm]_[a-z]+\t\S/.test(l)));
  a.set("volume", "35");
  take();
  assert.deepEqual(ui.head.buttons.find((b) => b[0] == "~").slice(0, 3), ["~", "volume", "35"]);
  a.voice("Recording the crew, 3 of 90");
  take();
  assert.ok(ui.head.buttons.some((b) => b[0] == "#" && /3 of 90/.test(b[1])));
  a.press(3000, "sound");
  a.tick(3500, false);
  take();
  assert.equal(sent.filter(([k]) => k == "voices").at(-1)[1], "");
});

test("the rest is in a menu, and a problem can be reported without saying who it is", async () => {
  const { a, ui, take, soon, sent } = open();
  await soon();
  a.press(1000, "sound");
  a.press(1000, "demo");
  take();
  await soon();
  take();
  a.tick(1500, false);
  take();
  await soon();
  take();
  const voices = sent.filter(([k]) => k == "voices").at(-1)[1];
  assert.match(voices, /We will be landing in Marseille instead\./);
  assert.match(voices, /welcome to Nice/);
  assert.ok(ui.head.buttons.some((b) => b[0] == "more") && !ui.head.buttons.some((b) => ["smooth", "ontop", "updates"].includes(b[0])));
  assert.deepEqual(
    ui.head.menu.map((m) => m[0]),
    ["ontop", "smooth", "tell", "-", "updates", "report", "about"],
  );
  const was = ui.head.menu[1][2];
  a.press(2000, "smooth");
  take();
  assert.notEqual(ui.head.menu[1][2], was);
  a.press(2000, "report");
  take();
  const r = sent.findLast(([k]) => k == "report")[1];
  assert.match(r, /^Cabin: .*passengers/);
  assert.match(r, /X-Plane: demo flight/);
  assert.doesNotMatch(r, /undefined|NaN/);
  a.reported(true);
  take();
  assert.ok(ui.update.buttons.some((b) => b[0] == "issue"));
  a.press(2000, "issue");
  take();
  assert.ok(sent.some(([k]) => k == "issue"));
  assert.equal(ui.update, null);
});

test("while an update comes in, the bar says how far it is and has no buttons", async () => {
  const { a, ui, take, soon } = open();
  await soon();
  const say = (state, words) => {
    a.update(JSON.stringify({ state, words, current: "2.0.2", version: "2.0.3" }));
    take();
    return ui.update;
  };
  assert.ok(say("found", "").buttons.some((b) => b[0] == "install"));
  const u = say("installing", "Downloading version 2.0.3: 4.1 of 12.3 MB, 33%");
  assert.match(u.words, /4\.1 of 12\.3 MB, 33%/);
  assert.equal(u.buttons.length, 0);
  assert.ok(say("failed", "The download stopped").buttons.some((b) => b[0] == "check"));
});

test("airports are found as they are typed, and a SimBrief plan that cannot be had says so", async () => {
  const { a, ui, take, soon } = open();
  await soon();
  a.set("dep", "heathrow");
  assert.ok(JSON.parse(a.found("dep")).some((x) => x[0] == "EGLL"));
  a.set("dep", "EGLL");
  a.set("arr", "LIRF");
  take();
  assert.match(ui.setup.length, /nm, about/);
  assert.match(ui.setup.depHint, /Heathrow/);
  a.set("sb", "nobody");
  a.press(1000, "sbgo");
  take();
  await soon();
  take();
  assert.match(ui.setup.length, /No plan could be fetched/);
  assert.equal(ui.setup.bad, 1);
  a.press(1000, "open");
  take();
  assert.equal(ui.page, "flight");
  assert.equal(ui.head.stage.length > 3, true);
});

test("a damaged flight never keeps the app from opening, and a fault in one thing leaves the rest going", () => {
  const S = create({ real: true, layout: "sr990", pax: 60, seed: 3, dep: "LSZH", arr: "EGLL", mins: 95 }, Date.now());
  press(S, "board");
  for (let i = 0; i < 300; i++) step(S, 2, demoAt(0, 95));
  const whole = { S: JSON.parse(JSON.stringify(S)), flight: { layout: "sr990", pax: 60, dep: null, arr: null, mins: 95 }, at: Date.now() };
  for (const harm of [
    (k) => {
      k.S.people = null;
    },
    (k) => {
      delete k.flight;
    },
    (k) => {
      k.S.cfg = {};
      k.S.v = 3;
    },
    (k) => {
      k.S.crew = [];
      k.S.hold = 5;
    },
    (k) => {
      k.S.people[3].seat = "99Z";
    },
    (k) => {
      k.S = "x";
    },
    (k) => {
      k.S.stage = null;
      k.S.log = null;
    },
  ]) {
    const k = structuredClone(whole);
    harm(k);
    const { a, ui } = open(null, JSON.stringify(k));
    assert.ok(ui.page == "setup" || ui.page == "flight", String(harm));
    for (let t = 1000; t < 2000; t += 50) {
      a.frame(t, 1010, 420, 46, 1);
      a.tick(t, false);
    }
  }
  for (const text of ["", "{", "null", "[]", "12"]) assert.equal(open(null, text).ui.page, "setup");
  const { a, take, sent, ui } = open(null, JSON.stringify(whole));
  assert.equal(ui.page, "flight");
  for (const p of a.S.pilots) p.route = null;
  a.S.shift = { st: 1, left: 9, want: {} };
  const before = a.S.t;
  a.press(1000, "finish");
  for (let t = 1000; t < 9000; t += 100) {
    a.frame(t, 1010, 420, 46, 1);
    a.tick(t, true);
  }
  take();
  assert.ok(a.S.t >= before);
  assert.ok(sent.filter((m) => m[0] == "fault").length <= 3);
  const bare = globalThis.native;
  globalThis.native = {};
  try {
    const F = structuredClone(whole.S);
    F.pilots ||= [];
    F.pilots.forEach((p) => (p.route = null));
    F.shift = { st: 1, left: 9, want: {} };
    const t = F.t;
    for (let i = 0; i < 60; i++) step(F, 1, demoAt(45, 95));
    assert.ok(F.t >= t + 60 && F.faults.pilots > F.t);
  } finally {
    globalThis.native = bare;
  }
});

test("readings that are not numbers never reach the cabin", () => {
  const S = create({ real: true, layout: "b763", pax: 150, seed: 3, dep: "EGLL", arr: "KJFK", mins: 620 }, 0);
  press(S, "board");
  while (S.stage != "ready") step(S, 2, demoAt(0, 620));
  for (let m = 0; m < 90; m += 1 / 20) {
    const e = demoAt(m, 620);
    for (const k of ["toGo", "total", "agl", "alt", "gs", "hour", "now", "bump", "out"])
      if (Math.round(m * 20) % 7 == k.length % 7) e[k] = [NaN, undefined, Infinity, null][Math.round(m * 20) % 4];
    step(S, 3, e);
    const a = action(S);
    if (a?.[0]) press(S, a[0]);
  }
  step(S, NaN, demoAt(90, 620));
  assert.ok(Number.isFinite(S.t) && Number.isFinite(S.toGo) && Number.isFinite(S.hour));
  assert.equal(S.stage, "cruise");
  for (const p of [...S.people, ...S.crew, ...S.pilots]) assert.ok(Number.isFinite(p.x + p.y), p.act);
});

test("every aircraft there is can be chosen on the first screen, and every cabin of it", async () => {
  const { a, ui, take, soon } = open(),
    found = new Set();
  await soon();
  take();
  const crafts = ui.setup.crafts.map((x) => x[0]);
  assert.deepEqual(new Set(crafts), new Set(Object.values(LAYOUTS).map((l) => l.aircraft || "a320")));
  assert.deepEqual(
    ui.setup.crafts.map((x) => x[1].split(" ")[0]),
    [...ui.setup.crafts.map((x) => x[1].split(" ")[0])].sort(),
    "one maker after another",
  );
  for (const craft of crafts) {
    a.set("craft", craft);
    take();
    assert.equal(ui.setup.crafts.find((x) => x[2])[0], craft);
    for (const { k } of [...ui.setup.cabins]) {
      a.set("layout", k);
      take();
      assert.equal(ui.setup.cabins.find((x) => x.on).k, k);
      found.add(k);
    }
  }
  assert.deepEqual(found, new Set(Object.keys(LAYOUTS)));
});
