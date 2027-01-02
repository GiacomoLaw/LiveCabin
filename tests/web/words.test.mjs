// What is said aloud, by whom and in which words
import { divert } from "../../web/js/events.js";
import assert from "node:assert/strict";
import { action, press, step } from "../../web/js/cabin.js";
import { create } from "../../web/js/flight.js";
import { menuOf } from "../../web/js/food.js";
import { airlineOf } from "../../web/js/airlines.js";
import { cast, lines, sentences } from "../../web/js/lines.js";
import { alternates, city } from "../../web/js/places.js";
import { WAITS } from "../../web/js/events.js";
import { common, VOICES } from "../../tools/common.mjs";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { LAYOUTS } from "../../web/js/layout.js";
import { demoAt, distance } from "../../web/js/feed.js";
import { test } from "./helpers.mjs";

test("everything that is said on a flight is among what was recorded before it", () => {
  for (const [cfg, total, what] of [
    [{ layout: "rp747", smoking: true, service: "full", dep: "KJFK" }, 420, ""],
    [{ layout: "eco", service: "budget", dep: "EGLL" }, 130, "around"],
    [{ layout: "ba", service: "full", dep: "EGLL", alts: ["Milan"] }, 95, "away"],
    [{ layout: "ana77w", service: "full", dep: "RJTT" }, 200, "back"],
  ]) {
    if (!LAYOUTS[cfg.layout]) cfg.layout = "ba77w";
    const S = create({ seed: 11, pax: 120, to: "Rome", from: "London", cargo: 0, ...cfg }, 0);
    S.alts = cfg.alts;
    const ready = new Set(lines(S, total).map(([t, deck]) => `${deck} ${t}`)),
      missed = new Set(),
      spoke = [];
    let m = 0,
      heard = 0,
      did = 0;
    const hear = () => {
      for (const e of S.events.splice(0))
        for (const x of sentences(e.text)) {
          heard++;
          spoke.push(x);
          if (!ready.has(`${Boolean(e.deck)} ${x}`)) missed.add(`${e.deck} ${x}`);
        }
    };
    press(S, "board");
    while (S.stage != "ready" && S.t < 9000) {
      step(S, 2, demoAt(0, total));
      hear();
    }
    for (; S.stage != "empty" && m < total + 90; m += 1 / 30) {
      const e = demoAt(m, total);
      if (what == "around" && S.stage == "approach" && did < 1) {
        did = 1;
        S.word = S.t + 30;
      }
      if ((what == "away" || what == "back") && m > total * 0.6 && !did) {
        did = 1;
        divert(S, "Milan");
      }
      if (what == "back" && did == 1 && m > total * 0.7) {
        did = 2;
        divert(S, "Rome");
      }
      step(S, 2, e);
      hear();
      const a = action(S);
      if (a?.[0] && a[0] != "turn") press(S, a[0]);
    }
    if (what == "away")
      assert.ok(spoke.some((x) => x == "We will be landing in Milan instead.") && spoke.includes("Ladies and gentlemen, welcome to Milan."));
    if (what == "back") assert.ok(spoke.includes("We will be landing at another airport instead."));
    assert.ok(heard > 15, `${cfg.layout} ${heard}`);
    assert.deepEqual([...missed], [], cfg.layout);
  }
  for (let seed = 0; seed < 40; seed++) for (const him of [true, false]) assert.notEqual(cast({ deck: true, him, seed }), cast({ him, seed }));
});

test("what the flight deck says is said by the flight deck", () => {
  for (const list of Object.values(WAITS))
    for (const [title, deck, text] of list) {
      if (/flight deck/i.test(title)) assert.ok(deck, title);
      if (/this is the flight deck/.test(text("morning"))) assert.ok(deck, title);
      if (/^The crew/.test(title)) assert.ok(!deck, title);
    }
  const S = create({ seed: 4, pax: 90, layout: "eco", dep: "EGLL", from: "London", to: "Rome", cargo: 0 }, 0);
  press(S, "board");
  while (S.stage != "ready" && S.t < 7200) step(S, 1, demoAt(0, 95));
  S.events.length = 0;
  const heard = [];
  for (let i = 0; i < 30 * 60; i++) {
    step(S, 1, { ...demoAt(6, 95), phase: "taxi", gs: 0 });
    heard.push(...S.events.splice(0));
  }
  assert.ok(heard.find((e) => /queue for the runway/.test(e.text))?.deck);
});

test("places are called what people call them, and a flight knows where else it may go", () => {
  const all = JSON.parse(readFileSync(new URL("../../web/airports.json", import.meta.url), "utf8")),
    at = (c) => {
      const a = all.find((x) => x[1] == c);
      return { icao: a[1], name: a[2], city: a[3], lat: a[5], lon: a[6] };
    };
  assert.deepEqual(
    ["EGPH", "EBBR", "LIMC", "LFPG", "KIAD", "FSIA", "EGLL", "EGKB", "VVNB"].map((c) => city(at(c))),
    ["Edinburgh", "Brussels", "Milan", "Paris", "Washington", "the Seychelles", "London", "London", "Hanoi"],
  );
  const r = alternates(at("EGLL"), at("LIRF"), all, distance);
  assert.ok(r.length >= 6 && r.length <= 10 && r.includes("London") && r.includes("Naples") && !r.includes("Rome"));
  assert.deepEqual(alternates(null, null, all, distance), []);
});

// (what has changed since is made on the PC, which takes longer: run the Voice workflow again)
test(
  "most of what is said on any flight comes inside the app, recorded already",
  { skip: !existsSync(new URL("../../web/voices/", import.meta.url)) },
  () => {
    assert.equal(VOICES.length, 8);
    for (const v of VOICES) {
      const b = readFileSync(new URL(`../../web/voices/${v}.bin`, import.meta.url)),
        has = new Set();
      let i = 0;
      while (i < b.length) {
        has.add(b.toString("hex", i, i + 12));
        i += 20 + b.readInt32LE(i + 16);
      }
      assert.equal(i, b.length);
      const want = common(v).map((t) => createHash("sha256").update(t).digest("hex").slice(0, 24));
      assert.ok(want.filter((x) => has.has(x)).length > want.length * 0.95, v);
    }
  },
);

test("an airline has its own crew, food and words, by its cabin or its flight number", () => {
  assert.equal(airlineOf({ layout: "cx321" }).name, "Cathay Pacific");
  assert.equal(airlineOf({ layout: "a320", number: "IBE312" }).name, "Iberia");
  assert.equal(airlineOf({ layout: "a320", number: "SQ22" }).name, "Singapore Airlines");
  assert.equal(airlineOf({ layout: "a320", number: "DLH4" }).name, "");
  assert.equal(airlineOf({ layout: "cx321", number: "BAW1" }).name, "Cathay Pacific");
  const S = create({ seed: 4, pax: 240, layout: "sq77w", dep: "EGLL", from: "London", to: "Singapore" }, 0);
  S.hour = 13;
  assert.ok(menuOf(S, "meal").includes("prawn laksa") && menuOf(S, "meal").includes("fish pie"));
  assert.equal(new Set(S.crew.map((c) => c.name.split(" ")[0])).size, S.crew.length);
  press(S, "board");
  while (S.stage != "ready") step(S, 2, demoAt(0, 300));
  for (let i = 0; i < 10; i++) step(S, 1, demoAt(0, 300));
  assert.match(S.said.text, /Selamat datang.*Singapore Airlines/);
});
