// The film, as it was shown before there were screens in the seats: one for everybody, from small projectors in the ceiling onto a screen at the
// front of each part of the cabin, with the sound through hollow tubes plugged into the armrest. It is shown once the meal has been cleared, with
// the blinds down and the lights low, and again much later on a very long flight. S.reel: { at, to, what, n, over, stuck, mend, snaps }
import { L_, pa, period, say } from "./cabin.js";
import { between, pick, rnd } from "./people.js";

const MIN = 60;
export const showing = (S) => Boolean(S.reel && !S.reel.over);
export const FILMS = ["a western", "a comedy about a bank robbery", "a spy film", "a musical", "a detective film", "a film about a racing driver", "a romance set in Rome", "a disaster film, though not one with an aircraft in it"];
export const START = (what) => `Ladies and gentlemen, our film today is ${what}. It is about to begin. Please lower your window blinds. The crew will come round with headsets, which plug into your armrest.`;
// Where the screens hang: ahead of the first row of each part of the cabin that has rows of its own. [{ x, lamp, to }], lamp being where the projector is
export function screensOf(L) {
  const rows = L.rows.filter((r) => r.x < 6500).map((r) => ({ x: r.x, cls: r.cls })).sort((a, b) => a.x - b.x), out = [];
  let part = null;
  const pitch = {}; rows.forEach((r, i) => { const q = rows[i - 1]; if (q?.cls == r.cls) pitch[r.cls] = Math.min(pitch[r.cls] || 999, r.x - q.x); });
  for (const r of rows) { if (!part || r.cls != part.cls || r.x - part.to > pitch[r.cls] * 1.5) out.push((part = { x: r.x - 62, cls: r.cls, to: r.x })); else part.to = r.x; }
  // (on the wall ahead of the seats in the middle, which is behind the galley or the toilets where those come first)
  return out.filter((q) => q.to - q.x > 130).map((q) => {
    const mid = L.seats.filter((s) => Math.abs(s.y - L.W / 2) < 62 && s.x > q.x && s.x <= q.to).map((s) => s.x), x = mid.length ? Math.min(...mid) - 62 : q.x;
    return { ...q, x, lamp: x + Math.max(190, Math.min(480, (q.to - x) * 0.6)) };
  });
}
export function reelStep(S, dt, env, busy) {
  if (!period(S) || !L_(S).screens?.length) return;
  const R = S.reel, up = S.stage == "cruise";
  if (!showing(S)) {
    const long = between({ seed: (S.luck || 1) + (R?.n || 0) }, 92, 116);
    if (!up || env.total < 170 || S.svc || busy || S.rough || S.told[40] || !S.free || !S.done.includes("meal") || S.done.at(-1) == "meal" || env.toGo < long + 50 || (R && (R.n > 1 || (S.hush && !S.wake) || S.t - R.to < 150 * MIN))) return;
    const what = pick(S, FILMS.filter((x) => x != R?.what));
    S.reel = { at: S.t, to: S.t + long * MIN, what, n: (R?.n || 0) + 1, snaps: rnd(S) < 0.12 ? S.t + between(S, 15, 80) * MIN : 0 };
    pa(S, `The film begins: ${what}`, START(what));
    for (const p of S.people) if (p.st == "seat" && !["sleep", "eat", "scared"].includes(p.k) && !p.ill && !(p.child && p.age < 3) && !(p.have && !p.have.trash) && rnd(S) < 0.52) watch(S, p);
    return;
  }
  // (sixteen millimetre film, all of it on one reel, and it does break)
  if (R.snaps && S.t > R.snaps && !R.stuck) { R.stuck = S.t; R.mend = S.t + between(S, 3, 7) * MIN; R.snaps = 0; say(S, "The film has snapped, and the crew thread it again"); for (const p of S.people) if (p.k == "film") p.act = pick(S, ["Waiting for the film to come back", "Looking up at the projector", "Wondering what happens next"]); }
  if (R.stuck && S.t > R.mend) { R.to += S.t - R.stuck; R.stuck = 0; say(S, "The film goes on"); for (const p of S.people) if (p.k == "film") p.act = `Watching ${R.what}, from where it stopped`; }
  if (S.t < R.to && !S.secure && !S.told[20] && ["cruise", "descent"].includes(S.stage)) return;
  R.over = true; R.to = S.t;
  say(S, "The film ends, and the screens go up", "mark");
  for (const p of S.people) if (p.k == "film") { p.on = null; p.left = 0; p.k = "rest"; p.act = pick(S, ["Blinking as the lights come up", "Winding up the headset", "Wishing it had ended differently"]); p.left = between(S, 20, 90); }
}
export const watch = (S, p) => Object.assign(p, { on: null, k: "film", act: pick(S, [`Watching ${S.reel.what} on the big screen`, `Watching ${S.reel.what} over a tall hairdo`, `Watching ${S.reel.what}, a headset tube in each ear`, `Watching ${S.reel.what} without the headset`]), left: between(S, 45, 115) * MIN, rec: rnd(S) < 0.3 });
// how far the blinds are down for it, from 0 to 1
export const shade = (S) => { const R = S.reel; return !R ? 0 : R.over ? Math.max(0, 1 - (S.t - R.to) / (6 * MIN)) : Math.min(1, (S.t - R.at) / (3 * MIN)); };
