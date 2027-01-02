// What there is to eat and drink: by the hour and the airport it leaves from, what is loaded of each, and who has which
import { airlineOf } from "./airlines.js";
import { byHand, handed, L_, seatOf } from "./basis.js";
import { ALCOHOL, dry, meatless, menuFrom, three } from "./menus.js";
import { between, rnd } from "./people.js";

export const partOf = (h) => (h >= 4 && h < 10.5 ? "morning" : h >= 10.5 && h < 16.5 ? "midday" : h >= 16.5 && h < 22 ? "evening" : "night");
const POURED = {
  morning: ["orange juice", "water", "apple juice", "coffee", "tea"],
  midday: ["water", "orange juice", "a cola", "sparkling water", "tomato juice", "a beer", "white wine"],
  evening: ["red wine", "white wine", "water", "a cola", "a gin and tonic", "a beer", "tomato juice"],
  night: ["water", "tea", "sparkling water", "red wine"],
};
export const sober = (S, list) => (dry(S.cfg.dep) ? list.filter((x) => !ALCOHOL.test(x) || x == "a ginger beer") : list);
export function menuOf(S, k) {
  // (an airline's own food comes along wherever it leaves from, beside what is from there)
  const from = menuFrom(S.cfg.dep),
    own = airlineOf(S.cfg).food,
    m = own
      ? Object.fromEntries(["breakfast", "meal", "early", "snack", "drink"].map((x) => [x, [...new Set([...own[x], ...(own.only ? [] : from[x])])]]))
      : from,
    early = partOf(S.hour) == "morning";
  if (k == "tea") return ["tea", "coffee", "hot chocolate"];
  if (k == "drinks") return sober(S, [...POURED[partOf(S.hour)], ...(early ? m.drink.filter((x) => !ALCOHOL.test(x)) : m.drink)]);
  if (L_(S).packets) return L_(S).packets;
  return k == "meal" ? (early ? m.breakfast : m.meal) : early ? m.early : m.snack;
}
// The three to choose from at one service, and how many of each are on board: a few more than there are people, but not enough of any for all.
// Where the back has a snack the front has a meal, with three of its own
export function loadMeals(S, k) {
  const hand = handed(S),
    of = hand ? S.people.filter((p) => !byHand(S).some((x) => x.a == seatOf(S, p).a && x.rows.includes(seatOf(S, p).row))) : S.people,
    front = of.filter((p) => seatOf(S, p).cls != "eco").length,
    all = of.length,
    set = (kind, n) => {
      const what = three(menuOf(S, kind), () => rnd(S)),
        home = airlineOf(S.cfg).food?.[partOf(S.hour) == "morning" ? (kind == "meal" ? "breakfast" : "early") : kind];
      // (one of them at least is the airline's own)
      if (home && !what.some((x) => home.includes(x))) {
        const x = home.find((x) => !meatless(x)) || home[0];
        if (meatless(x)) what[what.length - 1] = x;
        else what[0] = x;
      }
      const share = [0.42, 0.34, 0.3].map((x) => x * between(S, 0.88, 1.12));
      return what.map((x, i) => ({ what: x, left: Math.ceil(n * share[i]) + 1, n: 0 }));
    };
  S.trio = k.startsWith("meal") ? { meal: set("meal", all) } : { snack: set("snack", all - front), ...(front ? { meal: set("meal", front) } : {}) };
}
// which of the three somebody has: the one they fancy, or another if there is none left. About one in twelve eats no meat
export function choose(S, p, k) {
  const list = S.trio?.[k];
  if (!list) return null;
  const green = (+p.id.slice(1) * 37 + 5) % 100 < 8,
    mine = list.filter((x) => !green || meatless(x.what)),
    r = rnd(S),
    first = mine[mine.length < 3 ? Math.floor(r * mine.length) : r < 0.42 ? 0 : r < 0.76 ? 1 : 2] || list[0],
    got = first.left > 0 ? first : mine.find((x) => x.left > 0) || list.find((x) => x.left > 0);
  if (!got) return null;
  got.left--;
  got.n++;
  return { what: got.what, wanted: got == first ? null : first.what };
}
// a budget airline sells much the same everywhere, with a few things from where it was catered
export const SHOP = {
  snack: ["a toasted sandwich", "a pot of noodles", "crisps", "a chocolate bar", "a muffin"],
  early: ["a bacon roll", "a croissant", "a muffin"],
  drinks: ["water", "a cola", "tea", "coffee", "hot chocolate", "a beer", "a small bottle of wine", "a gin and tonic"],
  first: ["water", "tea", "coffee", "orange juice", "hot chocolate"],
};
export const shopOf = (S, eat) => {
  const early = partOf(S.hour) == "morning";
  return eat
    ? [...(early ? SHOP.early.slice(dry(S.cfg.dep) ? 1 : 0) : SHOP.snack), ...menuOf(S, "snack")]
    : sober(S, early ? SHOP.first : SHOP.drinks);
};
export const AIRLINES = { full: "Full service: food and drinks included", budget: "Budget: food and drinks for sale" };
