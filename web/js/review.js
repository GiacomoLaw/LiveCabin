// What there is to say about a flight once it is over: how it went for the passengers and why, what was served and what ran out, how quickly the
// crew came, and how that compares with the flights before it. What is counted on the way is in S.tally, and in p.felt for each passenger.

export const tallyOf = (S) => (S.tally ||= { ate: {}, drank: {}, bought: {}, out: [], calls: 0, slow: 0, wait: 0, held: 0, at: {} });
const add = (o, k, n = 1) => {
  o[k] = (o[k] || 0) + n;
};
export const tally = (S, kind, what) => add(tallyOf(S)[kind], what);
export const ranOut = (S, what) => {
  const T = tallyOf(S);
  if (!T.out.includes(what)) T.out.push(what);
};
export const answered = (S, secs, slow) => {
  const T = tallyOf(S);
  T.calls++;
  T.wait += secs;
  if (slow) T.slow++;
};
// when each part of the flight began, and how long was spent waiting
export function watch(S, dt) {
  const T = tallyOf(S);
  T.at[S.stage] ??= S.t;
  if (S.delay?.level) T.held += dt;
}
// the reasons that belong together, in one set of words
const GROUPS = [
  [/^Wanted .* run out$/, "Did not get the meal they wanted"],
  [/^Bought /, "Found something to buy on board"],
  [/was reassuring$/, "Reassured by the crew"],
  [/^(Ended up in|The diversion)/, "The diversion"],
  [/after all$/, "Getting there after all"],
  [/^(The wait for the gate|The long wait|Worried about a connection)/, "The delay"],
  [/^It was too (hot|cold)/, "The temperature on board"],
];
const group = (why) => GROUPS.find(([re]) => re.test(why))?.[1] || why;
const CLASS = { first: "First", biz: "Business", club: "Club", plus: "Premium Economy", eco: "Economy" };
const ORDER = ["first", "biz", "club", "plus", "eco"];
const words = (m) => (m >= 82 ? "A very happy cabin" : m >= 72 ? "A happy cabin" : m >= 60 ? "A fair flight" : "An unhappy cabin");
const mean = (list) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : 0);
const bare = (x) => x.replace(/^(a|an|some) /, "");
// L is the layout. Everything in it is plain, so that it can be kept
export function review(S, L) {
  const T = tallyOf(S),
    n = S.people.length,
    by = {},
    cls = {},
    mood = Math.round(mean(S.people.map((p) => p.mood)));
  for (const p of S.people) {
    (cls[L.byId[p.seat].cls] ||= []).push(p.mood);
    const mine = {};
    for (const why in p.felt) add(mine, group(why), p.felt[why]);
    for (const why in mine)
      if (Math.abs(mine[why]) >= 1) {
        const g = (by[why] ||= { why, n: 0, sum: 0 });
        g.n++;
        g.sum += mine[why];
      }
  }
  const all = Object.values(by),
    good = all.filter((g) => g.sum > 0).sort((a, b) => b.sum - a.sum),
    bad = all.filter((g) => g.sum < 0).sort((a, b) => a.sum - b.sum);
  // the one it went best for and the one it went worst for, of those old enough to say so
  const said = (sign) => {
    let best = null;
    for (const p of S.people)
      if (!p.child)
        for (const why in p.felt) {
          const w = p.felt[why] * sign;
          if (w > 2 && (!best || w + (sign > 0 ? p.mood : 100 - p.mood) / 25 > best.w))
            best = { w: w + (sign > 0 ? p.mood : 100 - p.mood) / 25, name: p.name, seat: p.seat, why };
        }
    return best && { name: best.name, seat: best.seat, why: best.why };
  };
  const top = (o, k) =>
      Object.entries(o)
        .sort((a, b) => b[1] - a[1])
        .slice(0, k)
        .map(([what, n]) => [bare(what), n]),
    sum = (o) => Object.values(o).reduce((a, b) => a + b, 0),
    span = (a, b) => (T.at[a] != null && T.at[b] != null ? Math.round((T.at[b] - T.at[a]) / 60) : null),
    names = L.names || {};
  return {
    n,
    mood,
    words: words(mood),
    classes: ORDER.filter((c) => cls[c]).map((c) => [
      names[c] || (L.suites && { plus: "World Traveller Plus", eco: "World Traveller", biz: "Club" }[c]) || CLASS[c],
      Math.round(mean(cls[c])),
    ]),
    good: good.slice(0, 4).map(({ why, n }) => [why, n]),
    bad: bad.slice(0, 4).map(({ why, n }) => [why, n]),
    best: said(1),
    worst: said(-1),
    meals: sum(T.ate),
    ate: top(T.ate, 4),
    drinks: sum(T.drank),
    drank: top(T.drank, 3),
    bought: sum(T.bought) + (S.sales || 0),
    out: T.out.map(bare),
    calls: T.calls,
    wait: T.calls ? Math.round((T.wait / T.calls / 60) * 10) / 10 : null,
    slow: T.slow,
    boarding: span("boarding", "ready"),
    air: span("climb", "taxiin") ?? span("climb", "parked"),
    held: Math.round(T.held / 60),
    arounds: S.arounds || 0,
    sick: T.sick || 0,
    queasy: T.queasy || 0,
    rowdy: T.rowdy || "",
    diverted: S.diverted ? S.cfg.to || true : "",
  };
}
// beside the flights before it: how much happier, and how much quicker the crew were, or nothing where there were none
export function against(now, past) {
  const last = past.slice(0, 5);
  if (!last.length) return null;
  const waits = last.map((x) => x.wait).filter((x) => x != null);
  return {
    of: last.length,
    mood: Math.round(now.mood - mean(last.map((x) => x.mood))),
    wait: now.wait != null && waits.length ? Math.round((now.wait - mean(waits)) * 10) / 10 : null,
    best: past.every((x) => now.mood > x.mood) && past.length > 2,
  };
}
