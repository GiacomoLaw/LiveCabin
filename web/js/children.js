// Children by age: how they are built and dressed, what they can do, and what they say and think. A one-year-old is not a small ten-year-old.
import { pick } from "./people.js";

// 1 a baby in a car seat of their own, 2 a toddler, 3 a child, 4 an older child, 5 a teenager, and 0 anybody grown up
export const stage = (p) => (p.crew || !(p.age < 18) ? 0 : p.age < 2 ? 1 : p.age < 5 ? 2 : p.age < 9 ? 3 : p.age < 14 ? 4 : 5);
const num = (p) => +String(p.id).slice(1) || 0;
export const ageWords = (p) => (p.age < 2 ? `${12 + (num(p) % 11)} months old` : `aged ${p.age}`);
// ---------- how they look ----------
// how wide across the shoulders beside a grown-up, how big the head is (which grows far less than the rest), and how long the legs are for that
const BUILD = [null, [0.5, 0.8, 0.6], [0.6, 0.87, 0.7], [0.71, 0.92, 0.84], [0.84, 0.97, 0.95], [0.94, 1, 1]];
const BRIGHT = ["#e0605a", "#f0b445", "#5bb0a6", "#5a93d6", "#e58bab", "#8fbf5a", "#9b7fd0", "#f08a4b"];
const LEGS = ["#4f6f9f", "#7a5a8c", "#4e7a5c", "#a5683f"];
const SHOES = ["#f4f1ea", "#e0605a", "#f0b445", "#5bb0a6"];
const PASTEL = ["#cfe3f2", "#f3e3b8", "#d8ecd2", "#f2d3da"];
export const topOf = (p) => ([1, 2, 3].includes(stage(p)) ? BRIGHT[num(p) % 8] : p.top);
export const lookOf = (p) => {
  const k = stage(p);
  return k
    ? `${k}.${k < 4 ? num(p) % 24 : 0}.${hugs(p) ? 1 : 0}.${k == 1 ? (p.cry > 0 ? 1 : 0) + (p.st == "seat" ? 2 : 0) + (p.have && !p.have.trash ? 4 : 0) : 0}`
    : 0;
};
// a soft rabbit, which the shy ones and one in three others hold on to while they do nothing else
const hugs = (p) =>
  [2, 3].includes(stage(p)) &&
  p.st == "seat" &&
  !p.have &&
  (p.trait == "shy" || num(p) % 3 == 0) &&
  ["sleep", "rest", "talk", "", "cry", "yawn"].includes(p.k);
const RABBIT =
  '<g stroke="#0005" stroke-width=".8" fill="#e9dfd0"><ellipse cx="9" cy="17" rx="3" ry="1.700" transform="rotate(-20 9 17)"/><ellipse cx="9" cy="21" rx="3" ry="1.700" transform="rotate(20 9 21)"/><ellipse cx="-1" cy="19" rx="5.500" ry="4"/><circle cx="4.500" cy="19" r="3.200"/></g>';
const ZZZ = '<g class="cv-zzz"><text x="-2" y="-14">z</text><text x="5" y="-22">z</text></g>';
// a baby in a car seat, strapped in: awake, asleep, crying or with a bottle
export function babySeat(p, amount) {
  const n = num(p),
    top = topOf(p),
    asleep = p.k == "sleep",
    cries = p.cry > 0,
    fed = p.have && !p.have.trash,
    a = +(amount * 4).toFixed(2),
    arm = (y, s) =>
      `<path d="M-3 ${8 * s}Q3 ${12 * s} ${7 + a} ${y * s}" stroke="${top}" stroke-width="5.500" stroke-linecap="round" fill="none"/><circle cx="${8 + a}" cy="${y * s}" r="2.700" fill="${p.skin}"/>`;
  return `<rect x="-29" y="-21" width="54" height="42" rx="17" fill="#0005"/><path d="M-14 -20H12Q24 -18 24 0Q24 18 12 20H-14Q-29 18 -29 0Q-29 -18 -14 -20Z" fill="#3a4250" stroke="#12161d" stroke-width="1.200"/><path d="M-14 -15H10Q18 -13 18 0Q18 13 10 15H-14Q-24 13 -24 0Q-24 -13 -14 -15Z" fill="${PASTEL[n % 4]}"/>
    <rect x="2" y="-9" width="15" height="7.500" rx="3.700" fill="${top}"/><rect x="2" y="1.500" width="15" height="7.500" rx="3.700" fill="${top}"/><circle cx="16" cy="-5.200" r="3.200" fill="#f4f1ea"/><circle cx="16" cy="5.200" r="3.200" fill="#f4f1ea"/>
    <ellipse cx="-1" rx="10" ry="11" fill="${top}"/><ellipse cx="-1" rx="10" ry="11" class="cv-round"/><path d="M-9 -6L4 -1M-9 6L4 1" stroke="#23262d" stroke-width="2.200" stroke-linecap="round"/><rect x="2" y="-2.600" width="5" height="5.200" rx="1.200" fill="#d8574a"/>
    ${asleep ? `<path d="M-3 -13H13Q17 -13 17 -8V8Q17 13 13 13H-3Q0 0 -3 -13Z" fill="${PASTEL[(n + 1) % 4]}" stroke="#0003"/>` : arm(cries ? 13 : fed ? 3 : 9, 1) + arm(cries ? 13 : fed ? 3 : 9, -1)}
    ${fed && !asleep ? '<rect x="4" y="-3" width="11" height="6" rx="2.500" fill="#fff" stroke="#0005" stroke-width=".8"/><rect x="1" y="-1.800" width="4" height="3.600" rx="1.500" fill="#e8b45c"/>' : ""}
    <g transform="translate(-10 0)"><circle cy="-8.200" r="2.200" fill="${p.skin}"/><circle cy="8.200" r="2.200" fill="${p.skin}"/><circle r="8.800" fill="${p.skin}" stroke="#0003" stroke-width=".7"/><path d="M-1 -8.200A8.300 8.300 0 1 0 -1 8.200Q-4 0 -1 -8.200Z" fill="${p.hair}" opacity=".6"/>
    ${asleep ? '<path class="cv-lids" d="M3 -4.600q1.700 1.400 0 2.800M3 1.800q1.700 1.400 0 2.800"/>' : cries ? '<ellipse cx="5.500" rx="1.800" ry="2.600" fill="#7c2f34"/><path d="M2 -5L3.500 -2.500M2 5L3.500 2.500" stroke="#3a2a22" stroke-width="1.100"/><circle cx="4.500" cy="-5" r="1.200" fill="#8ec9ee"/><circle cx="4.500" cy="5" r="1.200" fill="#8ec9ee"/>' : `<circle cx="3.200" cy="-3.300" r="1" fill="#2a211c"/><circle cx="3.200" cy="3.300" r="1" fill="#2a211c"/>${n % 2 && !fed ? `<circle cx="7.300" r="2.500" fill="${BRIGHT[(n + 3) % 8]}" stroke="#0004" stroke-width=".6"/>` : ""}`}</g>${asleep ? ZZZ : ""}`;
}
// The figure of a grown-up made into a child of this age: smaller, with a bigger head for it, shorter legs, and clothes of their own.
// legs and top are its two parts, table what is between them: that is as big as anybody's, and they sit forward to reach it. Whoever stands is only made smaller
export function grow(p, seated, legs, table, top) {
  const k = stage(p),
    n = num(p),
    [body, head, leg] = BUILD[k],
    wear = LEGS[n % 4],
    small = k < 4,
    back = seated ? (table ? 21 * (1 - body) : -18 * (1 - body)) : 0,
    i = top.indexOf("#H"),
    at = i < 0 ? -1 : Math.max(...[...top.slice(0, i).matchAll(/translate\(-?\d+ 0\) rotate\(/g)].map((m) => m.index), -1);
  if (at >= 0) top = top.slice(0, at) + top.slice(at).replace(/^(translate\(-?\d+ 0\)) /, `$1 scale(${(head / body).toFixed(3)}) `);
  // what they wear, over the shoulders and under the arms
  top = top.replace(
    /(<ellipse(?: cx="(-?[\d.]+)")?[^>]*class="cv-round"\/>)/,
    (m, all, cx = 0) =>
      all +
      `<g transform="translate(${+cx + 10} 0)">${k <= 2 ? `<path d="M-19 -9H-2M-19 9H-2" stroke="${wear}" stroke-width="5.500"/><rect x="-5" y="-12" width="8" height="24" rx="3" fill="${wear}"/><circle cx="-3" cy="-9" r="1.700" fill="#f0d98a"/><circle cx="-3" cy="9" r="1.700" fill="#f0d98a"/>` : k == 3 ? '<path d="M-16 -17V17M-9 -20V20M-2 -16V16" stroke="#fff" stroke-opacity=".5" stroke-width="3.200"/>' : k == 4 ? '<ellipse cx="-17" rx="7" ry="13" fill="#0000003a" stroke="#0005" stroke-width=".8"/>' : ""}</g>`,
  );
  if (p.long && small)
    top = top.replace(
      "[long]",
      (n % 2
        ? [
            [-3, -12.5],
            [-3, 12.5],
          ]
        : [[-14, 0]]
      )
        .map(
          ([x, y]) =>
            `<circle cx="${x}" cy="${y}" r="${n % 2 ? 4.6 : 5.4}" fill="#H" stroke="#0003" stroke-width=".7"/><circle cx="${x + (n % 2 ? 0.8 : 3.5)}" cy="${y * 0.76}" r="1.900" fill="${BRIGHT[(n + 4) % 8]}"/>`,
        )
        .join(""),
    );
  if (seated)
    legs = `<g transform="translate(-10 0) scale(${leg} 1) translate(10 0)">${small ? legs.replaceAll('class="cv-leg"', `fill="${wear}"`) : legs}${small ? [-8.5, 8.5].map((y) => `<ellipse cx="31" cy="${y}" rx="5.500" ry="6" fill="${SHOES[n % 4]}" stroke="#0005" stroke-width="1"/>`).join("") : ""}</g>`;
  const g = (x) => `<g transform="translate(${back.toFixed(1)} 0) scale(${body})">${x}</g>`;
  return g(legs) + table + g(top) + (hugs(p) ? RABBIT : "");
}
// one with no seat of their own: in the arms while small, and later sitting up on the lap
export const lapLook = (p) =>
  `lap ${p.lap.cot == "in" ? "-" : ""}${p.lap.months < 9 ? 1 : 2} ${p.skin} ${p.hair} ${p.lap.months % 4} ${p.cry > 0 ? 1 : 0}`;
export function lapBaby(p) {
  const cloth = PASTEL[p.lap.months % 4],
    hair = /8b8782|d8d2c6/.test(p.hair) ? "#6e4a2c" : p.hair,
    mouth = p.cry > 0 ? '<ellipse cx="4.800" rx="1.500" ry="2.200" fill="#7c2f34"/>' : "";
  if (p.lap.months < 9)
    return `<g transform="translate(12 1) rotate(-78)"><path d="M-13 -5Q-15 -8 -7 -8.500L5 -7.500Q9 0 5 7.500L-7 8.500Q-15 8 -13 5Q-16 0 -13 -5Z" fill="${cloth}" stroke="#0005" stroke-width=".9"/><path d="M4 -7Q-5 -2 -10 6" stroke="#0002" stroke-width="1.500" fill="none"/><circle cx="8" r="6.300" fill="${p.skin}" stroke="#0004" stroke-width=".7"/><path d="M9.500 -5.900A6 6 0 0 1 9.500 5.900Q12 0 9.500 -5.900Z" fill="${hair}" opacity=".6"/>${p.cry > 0 ? '<circle cx="6" r="1.700" fill="#7c2f34"/>' : '<path class="cv-lids" d="M6 -3.400q-1.300 1.100 0 2.200M6 1.200q-1.300 1.100 0 2.200"/>'}</g>`;
  return `<g transform="translate(13 0)"><rect x="3" y="-7.500" width="12" height="6" rx="3" fill="${cloth}"/><rect x="3" y="1.500" width="12" height="6" rx="3" fill="${cloth}"/><circle cx="14" cy="-4.500" r="2.600" fill="${p.skin}"/><circle cx="14" cy="4.500" r="2.600" fill="${p.skin}"/><ellipse rx="7.500" ry="9.500" fill="${cloth}" stroke="#0004" stroke-width=".8"/><path d="M1 -8L8 -9M1 8L8 9" stroke="${cloth}" stroke-width="4.500" stroke-linecap="round"/><circle cx="9" cy="-9" r="2.200" fill="${p.skin}"/><circle cx="9" cy="9" r="2.200" fill="${p.skin}"/>
    <g transform="translate(-3 0)"><circle r="7.800" fill="${p.skin}" stroke="#0003" stroke-width=".7"/><path d="M1 -7.300A7.400 7.400 0 1 0 1 7.300Q-2 0 1 -7.300Z" fill="${hair}" opacity=".85"/>${mouth}</g></g>`;
}
// a cot on the wall, across the aircraft, with whoever is asleep in it or nobody
export const COT = [-21, -41, 42, 82];
export const cotLook = (p) => `cot ${p.lap.cot == "in" ? `${p.skin} ${p.hair} ${p.lap.months % 4}` : ""}`;
export const cot = (p) =>
  `<g transform="scale(.8 .94)"><rect x="-19" y="-38" width="38" height="78" rx="9" fill="#0004"/><rect x="-19" y="-39" width="36" height="76" rx="9" fill="#8d98a8" stroke="#39414e" stroke-width="1.6"/><rect x="-15" y="-35" width="28" height="68" rx="7" fill="#f4f1ea" stroke="#0003"/>${p.lap.cot == "in" ? `<rect x="-11" y="-32" width="20" height="17" rx="6" fill="#fff" stroke="#0002"/><circle cx="-1" cy="-21" r="7.400" fill="${p.skin}" stroke="#0004" stroke-width=".8"/><path d="M-7.800 -23A7.200 7.200 0 0 1 5.800 -23Q-1 -27 -7.800 -23Z" fill="${/8b8782|d8d2c6/.test(p.hair) ? "#6e4a2c" : p.hair}" opacity=".75"/><path class="cv-lids" d="M-4.500 -19q1.300 1.300 2.400 0M0 -19q1.300 1.300 2.400 0"/><path d="M-12 -12Q-1 -16 10 -12V26Q-1 31 -12 26Z" fill="${PASTEL[p.lap.months % 4]}" stroke="#0004" stroke-width=".9"/><path d="M-12 -8Q-1 -12 10 -8" stroke="#fff" stroke-opacity=".7" stroke-width="3" fill="none"/>` : `<path d="M-12 8Q-1 4 10 8V27Q-1 31 -12 27Z" fill="${PASTEL[p.lap.months % 4]}" stroke="#0003"/>`}</g>`;
// and one who is carried, by whoever is walking: over the shoulder, holding on
export const heldLook = (p) => `held ${topOf(p)} ${p.skin} ${p.hair} ${num(p) % 4} ${p.st == "led" ? 1 : 0}`;
export const heldChild = (p) =>
  p.st != "led"
    ? "<g/>"
    : `<g transform="translate(9 -11) rotate(12)"><rect x="-4" y="6" width="7" height="15" rx="3.500" fill="${LEGS[num(p) % 4]}"/><rect x="5" y="6" width="7" height="15" rx="3.500" fill="${LEGS[num(p) % 4]}"/><ellipse cx="4" cy="2" rx="9.500" ry="10" fill="${topOf(p)}" stroke="#0004" stroke-width=".8"/><path d="M-4 -2Q-11 0 -13 5" stroke="${topOf(p)}" stroke-width="5" stroke-linecap="round" fill="none"/><circle cx="-13" cy="6" r="2.600" fill="${p.skin}"/><circle cx="3" cy="-5" r="7.800" fill="${p.skin}" stroke="#0003" stroke-width=".7"/><circle cx="4.500" cy="-6" r="7.400" fill="${p.hair}"/></g>`;
// ---------- what they can do ----------
const CAN = [
  null,
  ["window", "sleep", "talk", "rest", "ears", "yawn", "giggle", "ownfood", "toycar"],
  ["window", "sleep", "talk", "rest", "ears", "yawn", "giggle", "ownfood", "toycar", "stickers", "film", "mag"],
];
export const able = (p, k) => {
  const c = stage(p);
  return c == 3 ? k != "puzzle" : c == 4 ? !["toycar", "stickers", "giggle"].includes(k) : CAN[c] ? CAN[c].includes(k) : true;
};
const LIKE = {
  1: {
    excited: ["Waves at everybody who walks past", "Has just learned to clap"],
    shy: ["Will only look at the crew from behind a hand"],
    dreamer: ["Is happy as long as there is something to chew"],
  },
  2: {
    excited: ["Has been awake since four", "Says hello to every single person"],
    shy: ["Will not let go of a soft rabbit", "Hides behind a grown-up when spoken to"],
    dreamer: ["Is singing something very quietly", "Has one shoe on"],
  },
  3: {
    excited: ["Has been awake since four", "Would like to sit in every seat"],
    shy: ["Hides behind the seat when spoken to"],
    chatterbox: ["Has a question about everything", "Has told the crew their whole life story"],
    dreamer: ["Is off in a world of their own"],
  },
  4: {
    excited: ["Has been counting the days", "Can name the type of every aircraft outside"],
    shy: ["Has a hood up, and says very little"],
    chatterbox: ["Has an opinion about everything", "Knows a fact about every country on the map"],
    dreamer: ["Would rather be reading", "Is making up a story about the people in front"],
  },
};
export const likeOf = (S, p) => pick(S, LIKE[stage(p)]?.[p.trait] || LIKE[3][p.trait] || LIKE[3].dreamer);
// what the small ones eat, from the meals that are loaded for children; from nine years they have what everybody has
const PLATES = {
  morning: ["pancakes with berries", "scrambled egg on toast", "cereal with banana"],
  day: ["pasta with tomato sauce", "fish fingers and peas", "chicken nuggets with mash", "a cheese sandwich cut into triangles"],
};
export const plateOf = (S, p) => (p.child && p.age >= 2 && p.age < 9 ? pick(S, S.hour >= 4 && S.hour < 10.5 ? PLATES.morning : PLATES.day) : "");
// ---------- what they are doing, in words ----------
export function kidWords(S, p, k, ground, mate) {
  const c = stage(p),
    say = (...list) => pick(S, list),
    by = mate?.name.split(" ")[0];
  if (c == 1)
    return (
      {
        window: say("Patting the window", "Staring at the light in the window"),
        sleep: "Fast asleep in the car seat",
        talk: say("Babbling at the ceiling", "Blowing bubbles", by ? `Playing peekaboo with ${by}` : "Babbling happily"),
        rest: say("Chewing a soft toy", "Looking round at everyone", "Trying to pull a sock off", "Kicking both feet"),
        ears: "Sucking a dummy, for sore ears",
        yawn: "Yawning, eyes rubbed red",
        giggle: "Laughing at a grown-up's face",
        ownfood: say("Eating mashed banana, and wearing some of it", "Gnawing on a rusk"),
        toycar: say("Shaking a rattle", "Dropping a toy, to see it picked up again"),
      }[k] || "Looking round at everyone"
    );
  if (c == 2)
    return {
      window: ground
        ? say("Pointing at the planes", "Waving at the man with the bags")
        : S.dark
          ? "Saying goodnight to the moon"
          : say("Nose pressed to the window", "Saying bye-bye to the clouds"),
      sleep: by ? `Asleep on ${by}'s arm` : "Fast asleep",
      talk:
        p.trait == "shy"
          ? "Whispering to a grown-up"
          : say("Asking why", "Asking why, again", "Singing the same line of a song", "Naming all the colours"),
      rest: say("Sitting on their feet", "Cuddling a soft rabbit", "Opening and shutting the table catch", "Taking their shoes off again"),
      film: say("Watching cartoons", "Watching the same cartoon again"),
      mag: "Looking at the pictures in the magazine",
      giggle: "Giggling at nothing in particular",
      ears: "Being told to swallow, for sore ears",
      yawn: "Yawning, and not at all tired",
      ownfood: say("Eating raisins one at a time", "Eating a banana", "Holding a biscuit in each hand"),
      toycar: "Driving a toy car along the armrest",
      stickers: "Putting stickers on everything in reach",
    }[k];
  if (c == 3)
    return {
      read: say(`Colouring in a ${p.toy}`, `Drawing a ${p.toy}`, "Joining the dots", "Reading a picture book aloud, more or less"),
      talk:
        p.trait == "shy"
          ? "Whispering to a grown-up"
          : say(
              "Asking if we are nearly there",
              "Asking how planes stay up",
              "Asking what that button does",
              "Playing I spy",
              `Explaining all about the ${p.toy}`,
            ),
      window: ground
        ? "Counting the other planes"
        : S.dark
          ? "Looking for the moon"
          : say("Nose pressed to the window", "Looking for boats", "Finding animals in the clouds"),
      film: say("Watching cartoons", "Watching a film about a lost dog"),
      music: "Listening to a story on headphones",
      phone: "Playing a game on a borrowed phone",
      game: "Playing a game on a tablet",
      sleep: by ? `Asleep against ${by}` : "Fast asleep",
      rest: say("Kicking their feet", "Counting the seats", "Wobbling a loose tooth"),
      mag: "Looking for the toys in the magazine",
      ownfood: say("Eating raisins one at a time", "Eating the inside of a sandwich", "Eating a banana"),
      rummage: "Emptying a whole backpack to find one pencil",
    }[k];
  if (c == 4)
    return {
      read: say("Reading a comic", "Deep in a fantasy book", "Reading a book of world records"),
      talk: say("Arguing over the armrest", "Asking what the wifi password is", "Telling a very long joke", "Beating a grown-up at cards"),
      window: ground
        ? "Naming the planes outside"
        : S.dark
          ? "Working out which stars those are"
          : say("Looking for landmarks", "Taking a photo of the wing"),
      film: say("Watching a superhero film", "Watching a film they are nearly old enough for"),
      music: "Listening to music, hood up",
      phone: say("Playing a game on a phone", "Sending messages for later"),
      game: "On the last level of a game",
      sleep: by ? `Asleep against ${by}` : "Asleep with their hood over their eyes",
      rest: say("Slouched, and bored", "Fiddling with the seat controls", "Asking how much longer"),
      mag: "Studying the route map",
      ownfood: say("Eating crisps, one after another", "Finishing somebody else's sandwich"),
      puzzle: "Doing a word search",
      rummage: "Looking for a charger",
    }[k];
}
// what is on their mind
export function kidMind(S, p) {
  const c = stage(p),
    up = ["climb", "cruise", "descent", "approach"].includes(S.stage),
    small = c <= 2;
  if (c == 1) return p.cry > 0 ? "Wants to be picked up." : "";
  if (p.cry > 0) return "Ears hurt, and that is that.";
  if (p.k == "yawn") return small ? "Is not tired. Not even a bit." : "Has been up since far too early.";
  if (p.scared > 0) return small ? "Did not like that." : c == 3 ? "Wants it to do that again." : "That was a bump.";
  if (S.diverted && up) return small ? "" : "Is excited to see a different airport.";
  if (p.need > 95 && p.st == "seat")
    return small || c == 3 ? "Needs a wee. Now." : S.belts ? "Really needs that seatbelt sign to go off." : "Weighing up the queue for the toilet.";
  if (["parked", "leaving"].includes(S.stage))
    return small ? "Would like to be carried." : c == 3 ? "Wants to see the pilots." : "Already looking for a signal.";
  if (["descent", "approach"].includes(S.stage)) return "Ears feel funny.";
  if (S.delay?.level) return small ? "Wants to go now." : c == 3 ? "Does not see why we cannot just go." : "Is so bored.";
  if (S.stage == "boarding") return small ? "Wants to press the button." : c == 3 ? "Hopes for the window seat." : "Hoping the screen works.";
  if (p.mood < 50) return small ? "Has had enough." : "Wants to be there already.";
  return "";
}
