// From the calls before landing to a cabin that is secure: what the pilot can ask for, and what the crew check
import { FORTY, pa, PLAIN, SOON, TEN, TWENTY } from "./announcements.js";
import { ease, free, go, L_, MIN, say, seated, seatOf, sweepOps, task, UP, wait } from "./basis.js";
import { sitCrew } from "./crew.js";
import { backToWork } from "./longhaul.js";
import { between, rnd } from "./people.js";
import { putAway } from "./seat.js";
import { cart } from "./service.js";

export function release(S) {
  if (S.free || !UP.includes(S.stage)) return;
  S.free = S.t;
  S.called = null;
  for (const c of S.crew) task(c, "", []);
  say(S, "The cabin crew are released", "mark");
}
// What the pilot says on the way in, at 40, 20 and 10 minutes to landing. 40: the crew start nothing new, and the seatbelt sign will be on in a
// while, so whoever needs the toilet goes in the meantime. 20: the sign is on, everyone sits down and the cabin is made ready. 10: the crew sit too.
const CALLS = [40, 20, 10];
export const CALL = {
  40: ["Finish the service, seatbelt sign on in 20 minutes", "The crew clear away, and anyone who needs the toilet goes before the sign is on"],
  20: ["Seatbelts on, prepare the cabin", "Everyone sits down, with seats up and tables away"],
  10: ["Cabin crew, seats for landing", "The crew sit down once the cabin is secure"],
};
export const callText = (n) => CALL[n];
// which of them can be said now, and which is due
export const calls = (S) => (UP.includes(S.stage) && S.stage != "climb" && S.free && (S.toGo < 65 || S.stage != "cruise") ? CALLS : []);
export const due = (S) =>
  calls(S)
    .filter((n) => !S.told[n] && S.toGo <= n + 3)
    .at(-1);
export function landingCall(S, n, crewSay = false) {
  if (S.told[n] || !CALL[n] || !UP.includes(S.stage) || !S.free) return;
  for (const m of CALLS) if (m >= n) S.told[m] ||= S.t;
  const to = S.cfg.to ? ` in ${S.cfg.to}` : "";
  if (n == 40) {
    S.rushed = S.t + 20 * MIN;
    backToWork(S);
    if (crewSay) pa(S, "The crew say the seatbelt sign will be on soon", SOON);
    else pa(S, "40 minutes to landing: the crew finish the service", FORTY(S));
    if (S.svc?.st == "prep" && S.svc.k != "collect") {
      S.svc = null;
      for (const c of S.crew) task(c, "", []);
      S.svcAt = S.t + 30;
    }
    // only those who would need it before they are off the aircraft, and not all at once
    for (const p of S.people)
      if (
        seated(p) &&
        !(p.child && p.age < 4) &&
        p.k != "sleep" &&
        rnd(S) < (p.need > 88 ? 0.7 : p.need > 60 ? 0.3 : 0.02) * Math.min(1, ease(seatOf(S, p)) + 0.2)
      )
        p.rush = S.t + between(S, 10, (crewSay ? 6 : 15) * MIN);
  }
  if (n == 20) {
    if (!S.belts || S.hand != null) {
      S.hand = true;
      S.byCall = true;
    }
    prepare(S, TWENTY(S), "20 minutes to landing: seatbelts on, and the crew prepare the cabin");
  }
  if (n == 10) {
    prepare(S);
    S.called = S.t;
    for (const p of S.people) if (p.st == "lav") p.left = Math.min(p.left, 20);
    pa(S, "10 minutes to landing: cabin crew, seats for landing", TEN);
  }
}
export function prepare(S, text, title = "The crew prepare the cabin for landing") {
  if (S.secure || !UP.includes(S.stage)) return;
  S.secure = S.t;
  backToWork(S);
  if (S.fine) S.fine.k = null;
  for (const c of S.crew) if (c.job == "hand") task(c, "", []);
  for (const n of [40, 20]) S.told[n] ||= S.t;
  pa(S, title, text || PLAIN.landing);
  if (!S.carts.length) S.svc = null;
  // each in their own time, and whoever is asleep once the crew come by
  for (const p of S.people) {
    p.rush = p.fetch = 0;
    p.stow = S.t + (p.k == "sleep" ? between(S, 90, 170) : between(S, 5, 80));
    if (p.st == "lav") p.left = Math.min(p.left, 75);
  }
}
export function securing(S, dt) {
  // the trolleys go home first
  if (S.carts.length) {
    for (const c of S.carts) {
      c.i = c.rows.length;
      cart(S, c, dt);
    }
    if (!S.carts.every((c) => c.back)) return;
    S.carts = [];
    S.svc = null;
    for (const c of S.crew) Object.assign(c, { cart: null, ops: [] });
  }
  // for landing, a last round for rubbish before the check
  const inAir = UP.includes(S.stage);
  if (inAir && !S.lastBag) {
    if (!S.called && S.t - S.secure < 60) return;
    S.lastBag = S.t;
    for (const c of S.crew)
      task(c, "secure", [...sweepOps(S, c, "Collecting the last of the rubbish", 8), wait(15, "Putting the galley away", "galley")]);
    return;
  }
  if (!S.checking) {
    if (inAir && !S.crew.every(free)) return;
    S.checking = S.t;
    for (const c of S.crew) task(c, "secure", sweepOps(S, c, inAir ? "Checking belts, seats and tables" : "Checking belts, tables and bags", 8));
    return;
  }
  if (!S.secured && S.crew.every(free) && (S.called || !S.people.some((p) => ["up", "back", "lav", "roam", "led"].includes(p.st)))) {
    S.secured = S.t;
    for (const p of S.people) {
      if (seated(p)) putAway(S, p);
      else Object.assign(p, { have: null, tray: false, rec: false });
    }
    say(S, `Cabin secure for ${inAir ? "landing" : "takeoff"}`, "mark");
    say(S, `${S.crew[0].name.split(" ")[0]} calls the flight deck to say so`);
    // for landing that can be a good while before it: they go back to their doors, look everything over, and sit down there
    if (inAir)
      S.crew.forEach((c, i) => {
        const j = L_(S).jumps[c.id];
        task(c, "secure", [
          { ...go(j.x, j.y, 75), act: "Walking back through the cabin" },
          wait(
            between(S, 25, 70),
            ["Checking that every latch in the galley is shut", "Looking over the door and its slide", "Stowing the last of the galley"][i % 3],
            "galley",
            j.rot,
          ),
          wait(1e9, "On the crew seat, ready for landing", "sit", j.rot),
        ]);
      });
  }
  // for takeoff they sit down at once; for landing when told, or about eight minutes before it
  if (S.secured && !S.sat && (S.called || (inAir ? S.toGo < 8 : S.t - S.secured > 60))) sitCrew(S);
}
