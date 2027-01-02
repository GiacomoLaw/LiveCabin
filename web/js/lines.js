// Who reads the announcements, and every one of them that can be said on a flight, a sentence at a time: the app makes the sound of all of them before
// it leaves, so that nothing has to be made while it flies (src/App/Voice.cs)
import { captain, FORTY, GOODBYE, PLAIN, READY, ROUGH, SAFETY, SERVED, SOON, TEN, TWENTY, WELCOME } from "./announcements.js";
import { L_, period } from "./basis.js";
import { AFTER_ALL, AROUND, AWAY, DOORS, ELSEWHERE, HEAT, WAITS } from "./events.js";
import { DIMMED } from "./longhaul.js";
import { LET_OFF } from "./members.js";
import { FILMS, START } from "./reel.js";
import { KEEP_SEATED } from "./upsets.js";

// British voices, or American ones with an American airline. The captain never sounds like whoever is in charge of the cabin
export const CAST = {
  gb: { her: ["bf_emma", "bf_isabella"], him: ["bm_fable", "bm_george"] },
  us: { her: ["af_heart", "af_bella"], him: ["am_michael", "am_fenrir"] },
};
export function cast({ deck = false, him = false, us = false, seed = 0 }) {
  const V = CAST[us ? "us" : "gb"],
    n = Math.abs(seed | 0),
    crew = V[him ? "him" : "her"][n % 2];
  // (about one captain in four is a woman)
  return deck ? V[(n >> 3) % 4 ? "him" : "her"].find((v) => v != crew) : crew;
}
// as it is said, not as it is written
const spoken = (text) =>
  text
    .replace(/\bANA\b/g, "A N A")
    .replace(/(\d),(\d{3})/g, "$1$2")
    .replace(/\b([1-9]\d?)000 feet/g, "$1 thousand feet");
export const sentences = (text) =>
  spoken(text)
    .split(/(?<=[.!?])\s+/)
    .filter(Boolean);
// [sentence, whether it is the flight deck's], in the order in which they are wanted. mins is how long the flight is, where that is known
export function lines(S, mins = 0) {
  const out = new Map(),
    add = (deck, ...texts) => {
      for (const t of texts) for (const x of sentences(t)) out.set((deck ? "1" : "0") + x, [x, deck]);
    },
    at = (hour) => ({ ...S, hour }),
    parts = ["morning", "afternoon", "evening"];
  for (const h of [8, 14, 20]) add(false, WELCOME(at(h)));
  add(false, DOORS.arm, READY, SAFETY);
  add(true, PLAIN.takeoff, ROUGH);
  // (how high and how long still, as it may be by then)
  const long = mins || 300,
    up = long < 60 ? [10, 36] : long < 150 ? [20, 41] : [28, 43];
  for (const p of parts) add(true, captain(S, p, 0, 0));
  for (let a = up[0]; a <= up[1]; a++) add(true, captain(S, "morning", a * 1000, 0));
  for (let m = Math.max(20, Math.min(long * 0.75 - 30, long - 60)); m <= long * 1.15 + 10; m += 5) add(true, captain(S, "morning", 0, m));
  const kinds = Object.keys(SERVED),
    shop = S.cfg.service == "budget";
  add(false, ...kinds.filter((k) => shop || !/shop|gifts/.test(k)).map((k) => SERVED[k]));
  if (long > 240) add(false, DIMMED);
  if (period(S) && L_(S).screens?.length) add(false, ...FILMS.map(START));
  add(true, FORTY(S));
  add(false, SOON, TWENTY(S), PLAIN.landing);
  add(true, TEN);
  add(false, GOODBYE(S), DOORS.disarm, KEEP_SEATED, LET_OFF);
  for (const list of Object.values(WAITS)) for (const [, deck, t] of list) for (const p of parts) add(deck, t(p));
  add(false, ...Object.values(HEAT));
  for (const why of AROUND.why) add(true, AROUND.says(why));
  // (somewhere else after all: one of the likely airports, or one that is not named)
  const gone = { ...S, diverted: 1 };
  add(true, AWAY(S, ""), AFTER_ALL(S), FORTY(gone));
  add(false, ELSEWHERE(S, ""), TWENTY(gone), GOODBYE(gone));
  for (const to of S.alts || []) {
    add(true, AWAY(S, to));
    add(false, ELSEWHERE(S, to));
  }
  return [...out.values()];
}
