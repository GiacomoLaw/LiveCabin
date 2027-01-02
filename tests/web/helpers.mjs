// What the tests share: a whole flight a second at a time, one that is booked or ready to go, and how they are shared out
import { test as every } from "node:test";
import assert from "node:assert/strict";
import { action, press, step, summary } from "../../web/js/cabin.js";
import { create } from "../../web/js/flight.js";
import { demoAt } from "../../web/js/feed.js";

// (on GitHub they are shared out between a few machines: PART=0/4 is the first of four)
export const [part, parts] = (process.env.PART || "0/1").split("/").map(Number);
export let at = 0;
export const test = (...a) => {
  if (at++ % parts == part) every(...a);
};
export function fly(cfg, total, look = () => {}, calls = true) {
  const S = create({ seed: 7, ...cfg }, 0),
    seen = { stages: [], board: 0, off: 0, maxQueue: 0 };
  const note = (env) => {
    if (seen.stages.at(-1) != S.stage) seen.stages.push(S.stage);
    seen.maxQueue = Math.max(seen.maxQueue, summary(S).queue);
    for (const p of [...S.people, ...S.crew])
      assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.mood ?? 0), `${p.id} at ${S.stage}`);
    look(S, env);
  };
  const env0 = demoAt(0, total);
  press(S, "board");
  while (S.stage != "ready" && S.t < 7200) {
    step(S, 1, env0);
    note(env0);
  }
  seen.board = S.t / 60;
  let min = 0;
  for (; S.stage != "empty" && min < total + 120; min += 1 / 60) {
    const env = demoAt(min, total);
    step(S, 1, env);
    note(env);
    const a = action(S);
    if (S.stage == "leaving") seen.off += 1 / 60;
    if (a?.[0] && a[0] != "turn" && (calls || a[0] == "clear")) press(S, a[0]);
  }
  return { S, seen };
}
export const booked = (o) => create({ pax: 140, layout: "ba", to: "Rome", dep: "EGLL", from: "London", cargo: 900, real: true, ...o }, 0);
export const doorsShut = (S) => {
  press(S, "board");
  let i = 0;
  while (!(S.stage == "ready" && S.close?.st == "done") && i++ < 9000) step(S, 1, demoAt(0, 95));
  assert.ok(i < 9000, `still ${S.stage}`);
  return S;
};
export const said = (S, x) => S.log.some((l) => x.test(l.text));
