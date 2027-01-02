// What does not go to plan on board: those the turbulence makes ill, and now and then somebody who has had too much to drink. All of it plain
// data in S and in the passengers, moved on by upsets (cabin.js).
import { pa } from "./announcements.js";
import { cheer, L_, MIN, say, seated, UP, visit } from "./basis.js";
import { partOf } from "./food.js";
import { ALCOHOL, dry } from "./menus.js";
import { between, pick, rnd } from "./people.js";
import { tallyOf } from "./review.js";

// always the same for one passenger, from 0 to 1, and not drawn from the flight's own line of chances
const own = (S, p, k) => {
  let h = ((S.luck || 1) ^ (k * 0x9e3779b1)) + +p.id.slice(1) * 0x85ebca6b;
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 2 ** 32;
};
const near = (S, p, far = 95) => S.people.filter((q) => q != p && seated(q) && Math.abs(q.x - p.x) < far && Math.abs(q.y - p.y) < 105);
// ---------- airsickness ----------
// In a survey of 923 passengers on 38 airline flights, one in two hundred was sick and about one in twelve felt so (Turner, Griffin and Holland, 2000:
// https://pubmed.ncbi.nlm.nih.gov/11439716). Here about one in thirty can feel ill at all, and only in rough air that lasts; more of the children, and none of the smallest
const prone = (S, p) => !(p.child && p.age < 3) && own(S, p, 1) < (p.child && p.age < 13 ? 0.08 : 0.03) + (p.nervous ? 0.02 : 0);
// and those who are sick, if it is bad enough: one of them, or two on a large aircraft and now and then on a smaller one
const sickest = (S) =>
  S.people
    .filter((p) => prone(S, p))
    .sort((a, b) => own(S, a, 3) - own(S, b, 3))
    .slice(0, S.people.length > 220 || own(S, { id: "p0" }, 4) < 0.3 ? 2 : 1);
const mix = (hex, to, k) =>
  "#" +
  [1, 3, 5]
    .map((i) =>
      Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - k) + parseInt(to.slice(i, i + 2), 16) * k)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("");
const act = (p, k, words, secs) => Object.assign(p, { k, act: words, left: secs, rec: false });
function queasy(S, p, dt, b) {
  // rough air for some minutes does it, and it takes longer to go again than it took to come
  if (b > 0.07) {
    if (prone(S, p))
      p.queasy = Math.min(
        (p.queasy || 0) > 0.9 && !p.worst && !(p.worst = sickest(S).includes(p)) ? 0.9 : 1.05,
        (p.queasy || 0) + dt * b * 0.012 * (0.5 + own(S, p, 2)) * (p.k == "sleep" ? 0.25 : 1),
      );
  } else if (p.queasy) p.queasy = Math.max(0, p.queasy - dt * (UP.includes(S.stage) ? 0.0013 : 0.006));
  if (!p.ill && p.queasy > 0.45 && p.k != "sleep") {
    p.ill = 1;
    p.well = p.skin;
    p.skin = mix(p.skin, "#c9d6b4", 0.42);
    p.on = null;
    p.fetch = 0;
    if (p.have && !p.have.trash) p.have.trash = true;
    act(p, "queasy", "", 0);
    tallyOf(S).queasy = (tallyOf(S).queasy || 0) + 1;
    cheer(p, -4, "Felt ill in the turbulence");
  }
}
// what somebody who feels ill does, instead of anything else. Gives whether they do
export function unwell(S, p, dt) {
  if (!p.ill) return false;
  if ((p.queasy || 0) < 0.16) {
    better(p);
    act(p, "rest", "Feeling better, and some colour back", between(S, 60, 200));
    return false;
  }
  if (p.queasy >= 1 && p.ill < 3) {
    p.ill = 3;
    p.bagged = true;
    act(p, "sick", "Being sick into a bag", between(S, 35, 80));
    const T = tallyOf(S);
    T.sick = (T.sick || 0) + 1;
    say(S, `${p.seat} is being sick`);
    cheer(p, -9, "Was sick on the way");
    for (const q of near(S, p))
      if (q.group != p.group && q.k != "sleep") {
        cheer(q, -2.5, "Somebody close by was sick");
        if (!q.ill && !q.have && rnd(S) < 0.5)
          act(q, "rest", pick(S, ["Looking the other way", "Offering a tissue across the armrest", "Turning the air vent up"]), between(S, 40, 120));
      }
    return true;
  }
  if ((p.left -= dt) > 0) return true;
  if (p.k == "sick") {
    p.queasy = Math.min(p.queasy, 0.78);
    p.bagged = false;
    if (!p.call) {
      p.sick = true;
      p.call = S.t;
      p.ask = "somebody to take the bag, and some water";
      S.calls.push(p.id);
    }
    act(p, "queasy", "Pale, eyes closed, a little better for it", between(S, 90, 240));
    return true;
  }
  if (p.ill < 2 && p.queasy > 0.66 && !p.call && !p.child) {
    p.ill = 2;
    p.sick = true;
    p.call = S.t;
    p.ask = "a sick bag";
    S.calls.push(p.id);
    act(p, "queasy", "Holding the bag from the seat pocket, just in case", between(S, 60, 160));
    return true;
  }
  act(
    p,
    "queasy",
    p.child && (p.age < 9 || rnd(S) < 0.5)
      ? pick(S, ["Saying that their tummy hurts", "Leaning on a grown-up, very quiet", "Holding a bag that a grown-up gave them"])
      : pick(S, [
          "Feeling queasy, eyes on the horizon",
          "Breathing slowly, with the air vent on full",
          "Forehead against the seat in front",
          "Feeling queasy, and not reading any more",
          "Sitting very still, hands on the armrests",
          "Sipping water, a little at a time",
        ]),
    between(S, 50, 200),
  );
  return true;
}
function better(p) {
  if (p.well) p.skin = p.well;
  Object.assign(p, { ill: 0, well: null, bagged: false, sick: false });
}
// ---------- one too many ----------
// On about one flight in seven that has a bar, one passenger drinks more than is good for the rest. n is how many so far, lvl how it is:
// 1 loud, 2 told so, 3 no more for them, 4 it has gone quiet. Never two, never in the morning, and never out of an airport where no alcohol is loaded
function begin(S) {
  const R = { seed: (S.luck || 1) ^ 0x51c3a7 };
  if (S.people.length < 40 || S.total < 75 || dry(S.cfg.dep) || L_(S).packets || rnd(R) > (S.total > 240 ? 0.18 : 0.12))
    return (S.rowdy = { id: null });
  const list = S.people.filter(
    (p) =>
      !p.child &&
      p.age > 21 &&
      p.age < 62 &&
      ["alone", "friends", "work"].includes(p.kind) &&
      !p.wheel &&
      !p.nervous &&
      !p.lap &&
      !L_(S).byId[p.seat].exit,
  );
  if (!list.length) return (S.rowdy = { id: null });
  S.rowdy = { id: pick(R, list).id, lvl: 0, n: 0, end: rnd(R), next: 0, next2: 0 };
}
export const isRowdy = (S, p) => S.rowdy?.id == p.id;
// what they have from a list of drinks: something stronger, as long as they may
export function tipple(S, p, list) {
  const R = S.rowdy;
  if (!isRowdy(S, p) || R.lvl >= 3 || partOf(S.hour) == "morning") return null;
  const strong = list.filter((x) => ALCOHOL.test(x)),
    what = strong.length ? pick(S, strong) : pick(S, ["a beer", "a gin and tonic", "red wine"]);
  R.what = what;
  R.n++;
  R.next = S.t + between(S, 7, 14) * MIN;
  return what;
}
function having(S, p, what) {
  p.have = { k: "drinks", what, left: between(S, 5, 10) * MIN, trash: false };
  p.had.push(what);
  p.k = "drink";
  p.act = `Drinking ${what}`;
  p.left = p.have.left;
  p.tray = true;
  p.rec = false;
  p.need += 9;
}
const another = (what) =>
  what == "red wine" || what == "white wine"
    ? `another ${what}`
    : what.replace(/^(a glass of|an?) /, (m) => (/glass/.test(m) ? "another glass of " : "another "));
const LOUD = [
  "Talking over everybody, rather loudly",
  "Telling the row a story for the third time",
  "Laughing a good deal louder than the film deserves",
  "Singing along, off key",
  "Leaning across the aisle to make friends",
];
// one of the crew has come to them: with the drink, or without it
export function poured(S, c, p) {
  const R = S.rowdy;
  if (!isRowdy(S, p)) return;
  if (R.lvl < 2) {
    const what = R.what || "a beer";
    having(S, p, what);
    R.n++;
    R.next = S.t + between(S, 7, 13) * MIN;
  }
}
export function told(S, c, p) {
  const R = S.rowdy,
    who = c.name.split(" ")[0];
  if (R.lvl == 1) {
    R.lvl = 2;
    say(S, `${who} asks ${p.seat} to keep it down`);
    act(p, "rest", "Promising to keep it down", between(S, 60, 160));
    R.next2 = S.t + between(S, 5, 10) * MIN;
    cheer(p, -2, "Was asked to be quieter");
  } else if (R.lvl == 2) {
    R.lvl = 3;
    tallyOf(S).rowdy = p.seat;
    say(S, `No more alcohol for ${p.seat}, says ${who}`);
    cheer(p, -10, "Was refused another drink");
    act(p, "talk", "Insisting that they are perfectly fine", between(S, 60, 150));
    R.next2 = S.t + between(S, 3, 6) * MIN;
    for (const q of near(S, p)) cheer(q, 3, "The crew dealt with a loud passenger");
  } else if (R.lvl == 3 && R.end > 0.7) {
    R.lvl = 4;
    R.warned = true;
    say(S, `${p.seat} has been given a written warning`);
    act(p, "rest", "Staring at the warning, arms folded", between(S, 200, 500));
    cheer(p, -5, "Was given a warning by the crew");
    if (R.end > 0.94) {
      R.met = true;
      say(S, "The flight deck asks for the police to meet the aircraft", "mark");
    }
  }
}
function rowdy(S, dt) {
  if (S.rowdy === undefined) {
    if (UP.includes(S.stage) && S.total > 0 && partOf(S.hour) != "morning") begin(S);
    return;
  }
  const R = S.rowdy;
  if (!R?.id) return;
  const p = S.people[+R.id.slice(1)];
  if (!seated(p) || !UP.includes(S.stage) || S.secure || p.ill) return;
  // the noise of it, for those around
  if (R.lvl > 0 && R.lvl < 4 && p.k != "sleep" && rnd(S) < dt / 45)
    for (const q of near(S, p, 140))
      if (q.k != "sleep" || rnd(S) < 0.2) {
        cheer(q, -1.1, "A passenger close by was drunk and loud");
        if (q.k == "sleep") {
          q.on = null;
          q.left = 0;
        }
      }
  if (R.lvl > 0 && R.lvl < 3 && p.k != "sleep" && p.k != "drink" && !p.scared && !p.call && p.left < 5) {
    p.on = null;
    act(p, "talk", pick(S, LOUD), between(S, 50, 150));
  }
  if (R.lvl == 0 && R.n >= 3) {
    R.lvl = 1;
    p.on = null;
    act(p, "talk", LOUD[0], 100);
    say(S, `${p.seat} has had a few, and is getting loud`);
    R.next2 = S.t + between(S, 3, 6) * MIN;
  }
  // awake for it, as people who drink like this are, until it catches up with them
  if (p.k == "sleep" && R.lvl < 3) {
    p.on = null;
    p.left = 0;
  }
  if (
    R.lvl < 3 &&
    R.n &&
    S.t > R.next &&
    !p.call &&
    !(p.have && !p.have.trash) &&
    p.k != "drink" &&
    S.free &&
    !S.told[40] &&
    partOf(S.hour) != "morning"
  ) {
    p.call = S.t;
    p.ask = another(R.what || "a beer");
    S.calls.push(p.id);
    R.next = S.t + between(S, 8, 14) * MIN;
  }
  if (R.lvl >= 1 && R.lvl < 4 && S.t > R.next2 && !R.coming && S.free) {
    if (R.lvl == 3 && R.end <= 0.7) {
      R.lvl = 4;
      Object.assign(p, { k: "sleep", act: "Sleeping it off, mouth open", left: between(S, 40, 110) * MIN, on: null, have: null, tray: false });
      say(S, `${p.seat} has fallen asleep, to everyone's relief`);
      return;
    }
    if (
      visit(
        S,
        p,
        { 1: `Asking ${p.seat} to keep it down`, 2: `Telling ${p.seat} that there will be no more drinks`, 3: `Reading ${p.seat} a warning` }[R.lvl],
        between(S, 30, 60),
        R.lvl > 1,
      )
    )
      R.coming = S.t;
    else R.next2 = S.t + 20;
  }
  // (called away on the way there)
  if (R.coming && S.t - R.coming > 240) {
    R.coming = 0;
    R.next2 = S.t + 30;
  }
}
export const KEEP_SEATED = "Ladies and gentlemen, please stay in your seats for a few minutes more, and keep the aisles clear. Thank you.";
// at the gate the police come first, if they were asked for. Gives whether everyone waits for that
export function police(S, dt) {
  const R = S.rowdy;
  if (!R?.met || R.gone) return false;
  const p = S.people[+R.id.slice(1)];
  if (!R.at) {
    R.at = S.t;
    pa(S, `The police come on board for ${p.seat}`, KEEP_SEATED);
    act(p, "rest", "Waiting for the police, arms folded", 400);
  }
  if (S.t - R.at > 45 && p.act.startsWith("Waiting")) act(p, "talk", "Talking to two police officers", 400);
  if (S.t - R.at < 150) return true;
  R.gone = true;
  p.st = "gone";
  p.act = "Led off the aircraft by the police";
  say(S, `${p.name} leaves with the police, and everyone else may go`);
  return false;
}
export function upsets(S, dt) {
  const b = UP.includes(S.stage) ? S.shake || 0 : 0;
  for (const p of S.people)
    if (seated(p) || p.queasy) {
      if (b > 0.07 || p.queasy) queasy(S, p, dt, b);
      if (p.ill && ["parked", "leaving"].includes(S.stage)) better(p);
    }
  rowdy(S, dt);
}
