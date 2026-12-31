// The announcements' voice, with a stand-in for the model that gives a tone: what is kept, who speaks, and what happens without it
import assert from "node:assert/strict";
import { test } from "node:test";
import { cast, sentences, spoken } from "../../web/js/voice.js";
import { action, create, press, soon, step } from "../../web/js/cabin.js";
import { demoAt } from "../../web/js/feed.js";

test("the captain never sounds like whoever is in charge of the cabin, and an American airline has American voices", () => {
  for (let seed = 0; seed < 64; seed++) for (const him of [true, false]) for (const us of [true, false]) {
    const crew = cast({ him, us, seed }), deck = cast({ deck: true, him, us, seed });
    assert.notEqual(crew, deck); assert.equal(crew[1], him ? "m" : "f"); assert.ok([crew, deck].every((v) => v[0] == (us ? "a" : "b")));
  }
  assert.equal(spoken("welcome on board ANA, at 36,000 feet"), "welcome on board A N A, at 36 thousand feet");
  assert.equal(sentences("Cabin crew, seats for takeoff. Thank you.").length, 2);
});

test("what is made ready ahead of time is what is then said, word for word", () => {
  const S = create({ seed: 5, pax: 120, layout: "a320", dep: "EGLL", to: "Rome" }, 0), ready = new Map(), said = [];
  const go = (dt, env) => { for (const [text, deck] of soon(S)) ready.set(text, deck); step(S, dt, env); for (const e of S.events.splice(0)) said.push(e); };
  press(S, "board"); while (S.stage != "ready") go(2, demoAt(0, 120)); for (let m = 0; m < 150; m += 1 / 30) { go(2, demoAt(m, 120)); const a = action(S); if (a?.[0] && a[0] != "turn") press(S, a[0]); }
  const known = said.filter((e) => ready.has(e.text)); for (const e of known) assert.equal(ready.get(e.text), e.deck, e.text);
  for (const title of [/welcomes everyone/, /safety demonstration/, /^40 minutes/, /^20 minutes/, /^10 minutes/, /says goodbye/]) assert.ok(known.some((e) => title.test(e.title)), String(title));
});
