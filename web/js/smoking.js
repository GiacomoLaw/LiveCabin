// Smoking, as it was on board until the end of the 1980s. From 1973 American airlines had to have rows for those who did not, in each class; the ones who did
// sat behind them. Cigarettes only, in one's seat or upstairs in the lounge, never in the aisles or the toilets, and never with the no smoking
// sign on: for taxiing, takeoff and landing. During boarding it was allowed, and people did.
import { L_, MIN, say, seatOf } from "./basis.js";
import { between, pick, rnd } from "./people.js";

export const noSmoking = (S) => !S.cfg.smoking || S.smokeSign !== false;
const HOW = [
  "Smoking, looking at nothing in particular",
  "Lighting a cigarette",
  "Smoking and reading the paper",
  "Tapping ash into the armrest",
  "Smoking, with the vent turned up",
  "Offering their neighbour a cigarette",
  "Blowing smoke at the ceiling",
];
function light(S, p) {
  p.k = "smoke";
  p.act = pick(S, HOW);
  p.left = between(S, 4.5, 7.5) * MIN;
  p.crave = 0;
  p.packs = (p.packs || 0) + 1;
}
// somebody who smokes, while they do something else: whether they light one now
export function catchUp(S, p, dt) {
  p.crave = (p.crave ?? between(S, 0, 40)) + dt / MIN;
  if (p.crave < (p.every ||= between(S, 26, 62)) || noSmoking(S) || p.k == "sleep" || (p.have?.k == "meal" && !p.have.trash)) return false;
  // (in the wrong rows there is nothing for it but to wait, or to go upstairs)
  if (!seatOf(S, p).smoke) {
    if (seatOf(S, p).cls == "first" && S.stage == "cruise") p.left = Math.min(p.left, 60);
    if (p.crave > 90 && !p.gasping) {
      p.gasping = true;
      p.mood -= 4;
      p.why = "Could not get a smoking seat";
    }
    return false;
  }
  light(S, p);
  return true;
}
export const puff = (S, p) => {
  p.k = "";
  p.left = 0;
  p.every = between(S, 26, 62);
};
export function smokeStep(S, dt) {
  if (!S.cfg.smoking) return;
  const up = ["climb", "cruise", "descent", "approach"].includes(S.stage),
    on =
      ["taxi", "takeoff", "approach", "taxiin"].includes(S.stage) ||
      (S.stage == "ready" && Boolean(S.demo)) ||
      (S.stage == "climb" && S.t - S.airAt < 90) ||
      (up && Boolean(S.secure)) ||
      (S.stage == "descent" && S.low) ||
      S.stage == "turn";
  if (on !== S.smokeSign) {
    const was = S.smokeSign;
    S.smokeSign = on;
    if (was != null || on) if (!["waiting", "turn", "empty"].includes(S.stage)) say(S, `No smoking sign ${on ? "on" : "off"}`, "sign");
    if (on)
      for (const p of S.people)
        if (p.k == "smoke") {
          p.left = Math.min(p.left, 20);
          p.act = "Stubbing out a cigarette";
        }
    // after takeoff a good many light up the moment it goes off
    if (!on && up) for (const p of S.people) if (p.smoker && rnd(S) < 0.6) p.crave = (p.every ||= between(S, 26, 62)) - rnd(S) * 2.5;
  }
  // the haze over each part of the cabin: it builds up with those who smoke there, and the air takes some minutes to clear it
  S.haze ||= {};
  const L = L_(S),
    n = { up: 0 },
    room = { up: 4 };
  for (const s of L.seats)
    if (s.smoke) {
      room[s.cls] = (room[s.cls] || 0) + 0.3;
      n[s.cls] = 0;
    }
  for (const p of S.people) if (p.k == "smoke") n[p.deck ? "up" : seatOf(S, p).cls]++;
  for (const k in n) S.haze[k] = (S.haze[k] || 0) + (Math.min(1, n[k] / room[k]) - (S.haze[k] || 0)) * (1 - Math.exp(-dt / 260));
  // it does not stop at the sign: whoever is just ahead of those rows gets some of it
  if (S.haze.eco > 0.25 && rnd(S) < dt / 900) {
    const edge = Math.min(...L.seats.filter((s) => s.smoke && s.cls == "eco").map((s) => s.x)),
      near = S.people.filter((p) => {
        const s = seatOf(S, p);
        return p.st == "seat" && !p.smoker && p.k != "sleep" && !p.smoked && s.cls == "eco" && !s.smoke && edge - s.x < 460;
      });
    if (near.length) {
      const p = pick(S, near);
      p.smoked = true;
      p.mood -= 5;
      p.why = "Smoke drifted forward from the smoking rows";
      p.act = "Waving away the smoke from behind";
      p.k = "rest";
      p.left = 40;
      if (!S.drift) {
        S.drift = true;
        say(S, `${p.name} in ${p.seat} asks to move further from the smoking rows`, "life");
      }
    }
  }
}
