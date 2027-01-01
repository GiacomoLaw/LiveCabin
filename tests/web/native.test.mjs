// The app itself, without its window: what it describes, and the list of what is drawn.
import { test } from "node:test"; import assert from "node:assert/strict"; import { readFileSync } from "node:fs"; import vm from "node:vm"; import { fileURLToPath } from "node:url"; import { build } from "esbuild";
import { LAYOUTS, smokable } from "../../web/js/layout.js"; import { create, press, step } from "../../web/js/cabin.js"; import { demoAt } from "../../web/js/feed.js";
const at = (p) => fileURLToPath(new URL(p, import.meta.url)), code = (await build({ entryPoints: [at("../../web/js/native/app.js")], bundle: true, format: "iife", write: false })).outputFiles[0].text, airports = readFileSync(at("../../web/airports.json"), "utf8");
function open(saved = null, kept = null) {
  const c = vm.createContext({ SharedArrayBuffer }); vm.runInContext(code, c); const a = c.app, ui = {}, sent = [];
  const take = () => { const s = a.take(); if (!s) return; const v = JSON.parse(s); Object.assign(ui, v.ui); for (const [k, x] of v.messages) { sent.push([k, x]); if (k == "ask") { const [id, what] = x.split("\n"); a.answer(+id, what == "airports" ? airports : null); } } };
  a.start(1000, saved, kept); take(); return { a, ui, sent, take, soon: () => new Promise((r) => setImmediate(r)) };
}
// goes through the list as the app does: every number has to be where it is looked for
const OPS = { 1: 1, 2: 3, 3: 1, 4: 8, 5: 6, 7: 10, 8: 4, 9: 0, 12: 4, 13: 2 };
function check(a, made) {
  const d = new Float32Array(a.buffer()), n = d[0], words = JSON.parse(a.strings()); let i = 2, used = 0, clips = 0, shapes = 0;
  while (i < n) {
    const op = d[i++]; if (op == 2 || op == 4) made.add(d[i]); if (op == 3) assert.ok(made.delete(d[i]), "a picture that was not there"); if (op == 7) assert.ok(made.has(d[i]), "drawn before it was made"); if (op == 1) assert.ok(d[i] < 3 || made.has(d[i]));
    if (op == 4) assert.match(words[used++], /</); if (op == 8) clips++; if (op == 9) clips--;
    if (op == 6) { shapes++; i += 9 + d[i + 8]; } else if (op == 10) { assert.ok(d[i + 6] > 1); i += 7 + d[i + 6] * 5; } else if (op == 11) { used += d[i + 1]; i += 3 + d[i + 2]; } else { assert.ok(op in OPS, `${op} at ${i}`); i += OPS[op]; }
  }
  assert.equal(i, n); assert.equal(clips, 0); assert.equal(used, words.length); return shapes;
}

test("every aircraft flies a whole demo in the app, and all that is drawn can be read", async () => {
  for (const id of ["a320", "ba321", "e145", "b762", "ly762", "a346", "rp747", "ba77w", "jal773"]) {
    const { a, ui, take, soon } = open(), made = new Set(); await soon(); a.set("craft", LAYOUTS[id].aircraft || "a320"); a.set("layout", id); if (smokable(id)) a.set("smoking", "1"); take(); assert.equal(ui.setup.cabins.find((c) => c.on).k, id); assert.ok(ui.setup.cabins.every((c) => c.plan.seats.flat().length == c.seats * 2));
    let t = 1000; a.press(t, "demo"); await soon(); take(); assert.equal(ui.page, "flight"); a.press(t, "rate30"); a.press(t, "finish");
    for (let i = 0; i < 9000 && a.S.stage != "empty"; i++) {
      t += 90; a.frame(t, 1000, 320, 46, 1); check(a, made); if (i == 300) a.press(t, "hold"); if (i == 360) a.press(t, ui.tools.some((x) => x[0] == "upper") ? "upper" : "cabin"); if (i == 420) a.press(t, "cabin"); if (i % 300 == 50) a.zoom(t, 1.6, 300, 100); if (i % 300 == 150) a.zoom(t, 0.5, 300, 100); if (i % 41 == 0) a.pick(t, 200 + (i % 600), 160);
      if (i % 6 == 0) { a.tick(t, false); take(); const b = ui.act?.buttons.find((x) => /p/.test(x[2])); if (b) a.press(t, b[0]); }
    }
    a.tick(t, false); take(); assert.equal(a.S.stage, "empty", id); assert.equal(ui.page, "review"); assert.ok(ui.review.boxes.length > 5); assert.ok(!JSON.stringify(ui).includes("undefined") && !JSON.stringify(ui).includes("NaN"), id);
  }
});

test("a flight under way carries on, with the settings, and nothing of it is lost", () => {
  const S = create({ seed: 4, layout: "cx77w", pax: 240, dep: "EGLL", from: "London", to: "Tokyo" }, 0); press(S, "board"); while (S.stage != "ready") step(S, 2, demoAt(0, 400)); for (let m = 0; m < 90; m += 1 / 20) step(S, 3, demoAt(m, 400));
  const kept = JSON.stringify({ S, flight: { layout: "cx77w", pax: 240, number: "CX1", dep: { icao: "EGLL" }, arr: { icao: "RJTT" }, mins: 400 }, demo: null, at: Date.now() }), { a, ui } = open(JSON.stringify({ ontop: false, form: { sb: "me" } }), kept);
  assert.equal(ui.page, "flight"); assert.equal(ui.head.name, "CX1, EGLL to RJTT"); assert.equal(a.S.people.length, S.people.length); assert.equal(JSON.stringify(a.S.people.map((p) => [p.name, p.seat, p.had])), JSON.stringify(S.people.map((p) => [p.name, p.seat, p.had]))); assert.ok(ui.log.length >= Math.min(120, S.log.length)); assert.equal(ui.head.buttons.find((b) => b[0] == "ontop")[2], "");
});

test("airports are found as they are typed, and a SimBrief plan that cannot be had says so", async () => {
  const { a, ui, take, soon } = open(); await soon(); a.set("dep", "heathrow"); assert.ok(JSON.parse(a.found("dep")).some((x) => x[0] == "EGLL")); a.set("dep", "EGLL"); a.set("arr", "LIRF"); take(); assert.match(ui.setup.length, /nm, about/); assert.match(ui.setup.depHint, /Heathrow/);
  a.set("sb", "nobody"); a.press(1000, "sbgo"); take(); await soon(); take(); assert.match(ui.setup.length, /No plan could be fetched/); assert.equal(ui.setup.bad, 1); a.press(1000, "open"); take(); assert.equal(ui.page, "flight"); assert.equal(ui.head.stage.length > 3, true);
});
