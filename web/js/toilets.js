// Whether one may get up, and where to: the toilets and how long the line is, and the lounge
import { ease, seated, seatOf } from "./basis.js";
import { between, rnd } from "./people.js";

// The seatbelt sign goes off, or a meal is cleared away: over the next few minutes some go to the toilet, and some get something down
// from the overhead bins. toilet and bin are how many in a hundred
export function stir(S, toilet, bin, over) {
  for (const p of S.people)
    if (seated(p) && p.k != "sleep" && !(p.child && p.age < 5)) {
      if (rnd(S) * 100 < toilet * ease(seatOf(S, p)) * (p.need > 70 ? 2.4 : p.need > 38 ? 0.7 : 0.08))
        p.rush = S.t + 8 + between(S, 0, 1) ** 1.6 * over;
      else if (p.bag && rnd(S) * 100 < bin * ease(seatOf(S, p))) p.fetch = S.t + 5 + between(S, 0, 1) ** 1.6 * over;
    }
}
// The toilets where they would be done first: how far it is, and how long the line is for as many as there are
export const lavsOf = (L, k) => L.lavs.filter((l) => (l.bank || l.id).startsWith(k));
export const waitAt = (S, L, p, k) => {
  const all = lavsOf(L, k),
    ahead = S.q[k].filter((x) => x != p.id).length + all.filter((l) => S.lavs[l.id]).length;
  return Math.abs(L.banks[k].x - p.x) / 72 + (Math.max(0, ahead - all.length + 1) * 165) / all.length;
};
export const soonest = (S, L, p, s) => L.bankOf(s).reduce((a, k) => (waitAt(S, L, p, k) < waitAt(S, L, p, a) ? k : a));
export const canGoUp = (S) => mayStand(S) || (!S.belts && !S.secure && !S.secured && !S.rough && ["climb", "cruise", "descent"].includes(S.stage));
// (upstairs in the 747, and behind the first door in the Convair)
export const loungeOf = (L) => (L.upper?.bar ? L.upper : L.lounge);
// whether people may be up while they wait at the gate
const mayStand = (S) => S.stage == "ready" && !S.pushed && S.delay?.kind == "gate" && S.delay.level > 1 && !S.running;
