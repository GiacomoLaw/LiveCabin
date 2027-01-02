// Who the people are, beyond a name and a seat: what they do, why they are on this flight, what they are like, what they say they are
// doing, and the small things that happen between them. Meant to be what you would really see on an ordinary flight.
import { galleyTrip } from "./aboard.js";
import { firstName, L_, period } from "./basis.js";
import { kidMind, kidWords, likeOf } from "./children.js";
import { thinks } from "./events.js";
import { between, pick, rnd } from "./people.js";
import { tripOf } from "./trips.js";

// ---------- who they are ----------
// [what they do, why they are flying, youngest, oldest]; {to} is where the flight goes
const WORK = [
  ["Sales manager", "off to a client meeting", 26, 60],
  ["Structural engineer", "going to look at a bridge", 28, 63],
  ["Auditor", "away for a three-day audit", 24, 58],
  ["Nurse", "speaking at a conference", 27, 60],
  ["Software developer", "meeting the team in person for once", 23, 50],
  ["Architect", "visiting a building site", 30, 65],
  ["Wine buyer", "tasting for next year's list", 28, 62],
  ["Interpreter", "booked for a two-day summit", 26, 60],
  ["Photographer", "shooting a hotel brochure", 24, 58],
  ["Solicitor", "with a contract to get signed", 28, 62],
  ["Lift engineer", "called out to a stuck lift", 25, 60],
  ["Marine biologist", "joining a research boat", 26, 55],
];
const ALONE = [
  ["Student", "going home for a few days", 19, 26],
  ["Retired teacher", "visiting a sister", 62, 78],
  ["Chef", "on a first holiday in two years", 24, 55],
  ["Postgraduate", "moving to {to} for a new job", 22, 32],
  ["Electrician", "going to see an old friend", 24, 60],
  ["Violin teacher", "off to hear a concert", 28, 70],
  ["Retired postman", "meeting a new grandchild", 60, 78],
  ["Barista", "travelling with one small bag and no plan", 19, 35],
  ["Paramedic", "catching up on sleep somewhere warm", 24, 55],
  ["Librarian", "going to a cousin's wedding", 27, 64],
  ["Gardener", "going to see some famous gardens", 30, 74],
  ["Bus driver", "visiting family", 28, 62],
];
WORK.push(
  ["Journalist", "covering a story that broke this morning", 25, 60],
  ["Museum curator", "collecting a painting on loan", 32, 64],
  ["Agronomist", "advising a farm", 28, 62],
  ["Football scout", "watching a young striker tonight", 34, 64],
  ["Union official", "going to a day of talks", 34, 62],
  ["Chef", "opening a kitchen for a friend", 27, 56],
  ["Translator", "going to a book launch", 27, 64],
  ["Crane operator", "starting three weeks on a site", 25, 58],
  ["Tax adviser", "with one client and a large suitcase of receipts", 30, 62],
  ["Sound engineer", "setting up a concert", 24, 55],
  ["Charity worker", "visiting a project", 24, 60],
  ["Medical sales representative", "with two hospitals to see by tonight", 26, 58],
  ["Surveyor", "measuring a very old house", 26, 62],
  ["Primary school head", "going to see how another school does it", 36, 62],
  ["Aircraft engineer", "sent to mend somebody else's aircraft", 26, 60],
  ["Logistics manager", "looking for a missing container", 28, 60],
  ["Town planner", "giving a speech tomorrow", 32, 64],
  ["Insurance assessor", "going to look at a flooded factory", 28, 62],
  ["Actor", "with an audition tomorrow", 22, 60],
  ["Data analyst", "presenting one very important chart", 24, 50],
);
ALONE.push(
  ["Retired nurse", "visiting a son and three grandchildren", 62, 80],
  ["Florist", "going to a friend's fiftieth", 26, 64],
  ["Mechanic", "buying an old motorbike", 24, 62],
  ["Primary teacher", "away for half-term", 24, 58],
  ["Retired farmer", "on a first trip since selling the farm", 62, 80],
  ["Nurse", "going home between shifts", 23, 58],
  ["Taxi driver", "being driven by somebody else for once", 28, 62],
  ["Illustrator", "filling a sketchbook", 23, 60],
  ["Swimming teacher", "going to swim across a strait", 22, 50],
  ["Retired railwayman", "only flying because the train takes two days", 62, 80],
  ["Baker", "sleeping past four in the morning for once", 26, 62],
  ["Museum guard", "going to look at somebody else's paintings", 30, 66],
  ["Student", "meeting a brother off a ship", 19, 26],
  ["Roofer", "going to help a cousin with a roof", 24, 58],
  ["Piano tuner", "visiting an old teacher", 32, 72],
  ["Researcher", "going to read one letter in an archive", 26, 62],
  ["Football fan", "going to an away match", 20, 64],
  ["Hairdresser", "going to do the hair at a wedding", 22, 56],
  ["Retired postmistress", "meeting a pen friend of forty years", 62, 80],
  ["Carer", "taking the first week off this year", 26, 62],
);
// colleagues are on the way to the same thing
const TEAM = [
  "off to the same client meeting",
  "going to a trade fair",
  "on the way to a training course",
  "going to present a plan they finished at two this morning",
  "opening a new office",
  "off to the yearly company meeting",
  "going to a conference together",
  "going to mend something urgent",
  "on the way to a site visit",
  "going to meet the other half of the team",
];
const JOBS = [
  "Teacher",
  "Plumber",
  "Accountant",
  "Dentist",
  "Shop owner",
  "Physiotherapist",
  "Lorry driver",
  "Graphic designer",
  "Civil servant",
  "Hairdresser",
  "Vet",
  "Carpenter",
  "Pharmacist",
  "Estate agent",
  "Bookseller",
  "Lab technician",
];
const TRIPS = {
  couple: [
    "on a long weekend away",
    "celebrating an anniversary",
    "going to look at wedding venues",
    "on a walking holiday",
    "visiting friends who moved to {to}",
    "away without the children for once",
    "going to a friend's wedding",
    "moving to {to}",
    "going home after a visit",
    "on the way to meet the parents",
    "going to see a concert",
    "going to look at a flat",
    "on a trip that was a surprise until this morning",
    "off to taste some wine",
  ],
  family: [
    "on a first family holiday abroad",
    "visiting the grandparents",
    "going to a cousin's wedding",
    "off for a week by the sea",
    "going home after a visit",
    "moving to {to}",
    "going to a grandmother's eightieth birthday",
    "going to see where the parents met",
    "going to a christening",
    "visiting cousins nobody has met yet",
  ],
  friends: [
    "on a birthday weekend",
    "going to a football match",
    "on a cycling trip",
    "at a reunion this weekend",
    "on a trip planned for two years",
    "going to a friend's wedding",
    "going home after a long weekend",
    "going to a music festival",
    "going to run a half marathon",
    "going to help a friend move",
    "going to visit one who moved to {to}",
  ],
};
// Those further forward have the work, the reasons and the money for it. First is for the rich and for nobody else; in Business it is mostly the
// firm that pays, or somebody who does well, and now and then somebody who has saved up for it, and says so; those in Premium Economy pay a little more for the room
const FORWARD = {
  first: {
    work: [
      ["Chief executive", "about to close a takeover", 42, 68],
      ["Investment banker", "flying in for a signing", 36, 60],
      ["Film producer", "between two premieres", 36, 70],
      ["Hotel owner", "opening another one", 40, 74],
      ["Fund manager", "seeing three investors in a day", 34, 62],
      ["Senior partner in a law firm", "with a merger to get signed", 45, 68],
      ["Fashion designer", "showing a new collection", 32, 70],
      ["Concert pianist", "playing to a full house tomorrow", 30, 74],
      ["Property developer", "thinking of buying half a street", 38, 70],
      ["Shipping owner", "naming a new ship", 46, 76],
      ["Head of a family bank", "on the way to a board meeting", 44, 74],
    ],
    alone: [
      ["Retired chief executive", "meeting a new grandchild", 62, 80],
      ["Art collector", "off to an auction", 42, 78],
      ["Bestselling novelist", "late with the next one", 38, 76],
      ["Heir to a biscuit fortune", "with no particular plan", 32, 64],
      ["Vineyard owner", "going home for the harvest", 44, 78],
      ["Racehorse owner", "going to see one run", 44, 78],
      ["Retired racing driver", "opening a restaurant", 62, 74],
      ["Philanthropist", "opening a hospital wing with their name on it", 52, 80],
      ["Retired banker", "going to the opera", 62, 80],
      ["Software founder", "having sold the company, and a little bored", 36, 54],
      ["Opera singer", "resting their voice, and writing notes instead", 34, 66],
    ],
    jobs: [
      "Company chairman",
      "Property developer",
      "Investment banker",
      "Hotel owner",
      "Art dealer",
      "Film producer",
      "Vineyard owner",
      "Fund manager",
      "Jeweller to the rich",
      "Shipping owner",
      "Racehorse owner",
      "Newspaper owner",
    ],
    couple: [
      "on the way to their villa",
      "celebrating an anniversary in style",
      "joining friends on a yacht",
      "going to the opera",
      "on the first stop of a trip around the world",
      "going to look at a house by the sea, their third",
    ],
    family: [
      "on the way to the family's house by the sea",
      "off on safari with the children",
      "spending the school holidays abroad",
      "going home after a month away",
      "going to a wedding with its own fireworks",
    ],
    friends: [
      "on a golf trip",
      "going to the races",
      "off to a wine auction",
      "at a wedding on a yacht this weekend",
      "going to sail somebody's new boat",
    ],
  },
  biz: {
    work: [
      ["Sales director", "with the biggest client of the year to see", 34, 62],
      ["Management consultant", "in a different city every week", 28, 56],
      ["Finance director", "taking the accounts to head office", 38, 64],
      ["Heart surgeon", "giving a talk at a congress", 38, 66],
      ["Solicitor", "a partner in the firm, with a contract to get signed", 36, 64],
      ["Engineering director", "going to open a bridge", 40, 65],
      ["Architect", "presenting a concert hall", 36, 68],
      ["Television producer", "looking for somewhere to film", 32, 60],
      ["Wine importer", "tasting for next year's list", 34, 66],
      ["Diplomat", "going back to the embassy", 34, 64],
      ["Professor", "invited to give a lecture", 42, 68],
      ["Head of marketing", "launching something nobody may talk about yet", 32, 56],
      ["Orchestra conductor", "with a rehearsal in the morning", 38, 74],
    ],
    alone: [
      ["Retired surgeon", "visiting a daughter", 62, 78],
      ["Dentist", "on a first proper holiday in three years", 34, 62],
      ["Restaurant owner", "eating somebody else's cooking for a week", 34, 66],
      ["Barrister", "glad that the trial is over", 34, 66],
      ["Retired airline captain", "listening to the engines", 62, 78],
      ["Software company owner", "going to see an old friend", 30, 58],
      ["Retired headteacher", "spending some of the savings on one good trip", 62, 76],
      ["Vet with three practices", "going to a cousin's wedding", 36, 64],
      ["Estate agency owner", "looking at a place in the sun", 36, 68],
      ["Crime writer", "going somewhere quiet to finish a book", 36, 72],
    ],
    jobs: [
      "Surgeon",
      "Dentist",
      "Barrister",
      "Finance director",
      "Business owner",
      "Architect",
      "Family doctor",
      "Management consultant",
      "Airline captain",
      "Restaurant owner",
      "Software company owner",
      "Professor",
      "Estate agency owner",
      "Investment adviser",
    ],
    couple: [
      "celebrating an anniversary",
      "on a long-promised trip",
      "off to a hotel with a view",
      "visiting friends who moved to {to}",
      "on a tour of the vineyards",
      "away without the children for once",
    ],
    family: [
      "spending the school holidays abroad",
      "visiting the grandparents",
      "going to a cousin's wedding",
      "off for a fortnight by the sea",
      "going home after two years working abroad",
    ],
    friends: [
      "on a golf trip",
      "going to a big match, with good seats",
      "at a reunion this weekend",
      "on a trip planned for two years",
      "going to taste a good deal of wine",
    ],
  },
  plus: {
    work: WORK,
    alone: [
      ["Retired teacher", "visiting a sister, with a little more room this time", 62, 78],
      ["Accountant", "using up last year's leave", 30, 62],
      ["Physiotherapist", "off to hear a concert", 28, 62],
      ["Chef", "on a first holiday in two years", 28, 55],
      ["Shop owner", "going to see an old friend", 32, 68],
      ["Retired engineer", "going to ride some famous railways", 62, 78],
      ["Pharmacist", "going to a cousin's wedding", 28, 62],
      ["Librarian", "going to see some famous libraries", 34, 64],
    ],
    jobs: [
      "Teacher",
      "Accountant",
      "Dentist",
      "Shop owner",
      "Physiotherapist",
      "Graphic designer",
      "Civil servant",
      "Vet",
      "Pharmacist",
      "Estate agent",
      "Engineer",
      "Office manager",
    ],
  },
};
// what those in First and Business are like, where it shows
const SERVED = {
  frequent: ["Always asks for this same seat", "Has crossed more oceans than they can count", "Is known to the crew by name"],
  quiet: ["Has asked not to be woken for anything", "Polite, and happiest left alone"],
  organised: ["Has somebody at the office who packed for them", "Has a car booked at the other end, and a second one in case"],
  restless: ["Finds it hard to sit still", "Has read the menu three times"],
  kind: ["Always thanks the crew by name", "Writes to the airline when the crew do well"],
  chatty: ["Will talk to anyone", "Has a story about every famous person you can name"],
};
// (and as it would have been when people smoked on board)
const THENS = {
  "Software developer": ["Computer operator", "looking after a machine the size of a room"],
  "Software founder": ["Record company owner", "having sold the company, and a little bored"],
  "Software company owner": ["Department store owner", "going to see an old friend"],
  "Graphic designer": ["Draughtsman"],
  "Lab technician": ["Typewriter salesman"],
  "Fund manager": ["Stockbroker", "seeing three investors in a day"],
  Barista: ["Waiter", "travelling with one small bag and no plan"],
  Paramedic: ["Ambulance driver", "catching up on sleep somewhere warm"],
};
const classOf = (S, p) => {
  const c = L_(S).byId[p.seat]?.cls;
  return c == "club" ? "biz" : c || "eco";
};
const forward = (S, p) => ["first", "biz"].includes(classOf(S, p));
// (nobody who flies, or used to, is afraid of it)
const can = (p, list) => (p.nervous ? list.filter((x) => !/airline captain/i.test(x[1].length > 1 ? x[0] : x)) : list);
// A story for everyone in a group, by where they sit. keep: their ages stay as they are, for a flight that is already on its way
// (told: what has been given out, and to which rows, so that the same story is not told twice where that can be helped, and not close together)
function stories(S, list, keep, told = new Map()) {
  const { kind } = list[0],
    F = FORWARD[classOf(S, list[0])] || {},
    front = forward(S, list[0]),
    own = tripOf(S).trips?.[kind],
    old = (job, why) => {
      const t = period(S) && THENS[job];
      return t ? [t[0], t[1] || why] : [job, why];
    };
  const row = L_(S).byId[list[0].seat]?.row || 0,
    name = (x) => (Array.isArray(x) ? x[0] + x[1] : x),
    give = (from) => {
      const worth = from.map((x) => (told.get(name(x)) || []).reduce((n, r) => n + 1 + (Math.abs(r - row) < 6 ? 8 : 0), 0)),
        least = Math.min(...worth),
        x = pick(
          S,
          from.filter((_, i) => worth[i] == least),
        );
      told.set(name(x), [...(told.get(name(x)) || []), row]);
      return x;
    };
  const trips = kind == "work" && list.length > 1 ? TEAM : TRIPS[kind] && ((front ? F[kind] : own) || F[kind] || TRIPS[kind]),
    trip = trips && give(trips),
    jobs = F.jobs || JOBS;
  for (const p of list) {
    if (p.child) {
      p.job = "";
      p.trip = trip;
      continue;
    }
    if (trip && kind != "work") {
      if (front && p.age < 30 && !keep) p.age = Math.round(between(S, 31, 62));
      p.job =
        p.age > 67
          ? "Retired " + old(give(can(p, jobs)))[0].replace(/^./, (c) => c.toLowerCase())
          : p.age < 22 && !front
            ? "Student"
            : old(give(can(p, jobs)))[0];
      p.trip = trip;
    } else {
      const all = can(p, F[kind == "work" ? "work" : "alone"] || (kind == "work" ? WORK : ALONE)),
        near = keep ? all.filter((w) => p.age >= w[2] && p.age <= w[3]) : all,
        who = give(near.length ? near : all.filter((w) => !/^Retired/.test(w[0])));
      [p.job, p.trip] = old(who[0], who[1]);
      if (trip) p.trip = trip;
      else if (own && !front) p.trip = give(own);
      if (!keep) p.age = Math.round(between(S, who[2], who[3]));
    }
  }
}
// a flight from before the stories went by class: those in front are given one that fits
export function refit(S) {
  const groups = new Map();
  for (const p of S.people) if (classOf(S, p) != "eco") groups.set(p.group + classOf(S, p), [...(groups.get(p.group + classOf(S, p)) || []), p]);
  const told = new Map();
  for (const list of groups.values()) {
    stories(S, list, true, told);
    for (const p of list) if (!p.child && SERVED[p.trait]) p.like = pick(S, SERVED[p.trait]);
  }
}
const TRAITS = {
  chatty: ["Will talk to anyone", "Knows the crew's names already", "Has a story for every occasion"],
  quiet: ["Keeps to themselves", "Headphones on before the doors close", "Polite, and happiest left alone"],
  sleeper: ["Can sleep anywhere", "Brought their own pillow", "Never sees the drinks trolley"],
  restless: ["Finds it hard to sit still", "Has read the safety card twice", "Always wants the aisle"],
  curious: ["Always looks out of the window", "Follows the route on a paper map", "Can name the plane at the next gate"],
  organised: ["Has everything in a labelled pouch", "Was at the gate two hours early", "Has printed everything, twice"],
  frequent: ["Flies most weeks", "Could do the safety demonstration themselves", "Knows which overhead bin has the most room"],
  kind: ["First to help with a bag", "Swaps seats without being asked", "Always thanks the crew by name"],
  joker: ["Makes the whole row laugh", "Has a pun for every announcement", "Claps when the plane lands"],
  first: ["On a first ever flight"],
  nervous: ["Counts the minutes until landing", "Not a fan of any of this", "Holds the armrest for takeoff"],
};
const BOOKS = [
  "a crime novel",
  "a battered paperback",
  "a guide to {to}",
  "a biography",
  "volume three of a fantasy saga",
  "a cookbook",
  "a history of lighthouses",
  "a love story",
  "a book everyone else has already read",
];
const SHOWS = [
  "a comedy, trying not to laugh out loud",
  "a crime series",
  "a documentary about octopuses",
  "a superhero film",
  "an old favourite",
  "a baking competition",
  "a sad film, blinking a lot",
];
const TOYS = ["dinosaur", "rocket", "horse", "digger", "mermaid", "very long train"];
const CREW = [
  "Calm in a crisis",
  "Remembers every face",
  "Has a joke for every row",
  "Never seems to hurry",
  "Spots a nervous flyer from the door",
  "Runs the tidiest galley in the fleet",
  "Good with children",
  "Knows every airport cafe worth the walk",
];
export function personality(S) {
  const groups = new Map();
  for (const p of S.people) groups.set(p.group, [...(groups.get(p.group) || []), p]);
  const told = new Map();
  for (const list of groups.values()) {
    const { kind } = list[0],
      front = forward(S, list[0]);
    stories(S, list, false, told);
    for (const p of list) {
      p.book = pick(S, BOOKS).replace("{to}", S.cfg.to || "the city");
      p.show = pick(S, SHOWS);
      p.toy = pick(S, TOYS);
      p.diary = [];
      if (p.child) {
        p.trait = pick(S, p.age < 4 ? ["excited", "shy", "dreamer"] : ["excited", "shy", "chatterbox", "dreamer"]);
        continue;
      }
      // (the same age, the same hair as before unless it has turned)
      if (p.age > 64 && rnd(S) < 0.8) p.hair = pick(S, ["#8b8782", "#d8d2c6"]);
      const r = rnd(S);
      p.trait = p.nervous
        ? "nervous"
        : (kind == "work" && r < 0.4) || (front && r < 0.25)
          ? "frequent"
          : r < 0.03 && !front
            ? "first"
            : pick(S, ["chatty", "quiet", "sleeper", "restless", "curious", "organised", "kind", "joker", "quiet"]);
      if (p.trait == "restless") p.need += 20;
    }
  }
  for (const p of S.people) p.like = p.child ? likeOf(S, p) : pick(S, (forward(S, p) && SERVED[p.trait]) || TRAITS[p.trait]);
  S.crew.forEach((c, i) => {
    c.years = Math.round(i ? between(S, 1, 16) : between(S, 9, 27));
    c.trait = CREW[(Math.floor(rnd(S) * 2) + i * 2) % CREW.length];
  });
  // a handful of the small things that can happen, so that no two flights have the same
  const all = Object.keys(MOMENTS)
    .map((k) => [rnd(S), k])
    .sort((a, b) => a[0] - b[0]);
  S.moments = all.slice(0, 7).map((x) => x[1]);
}
export const about = (S, p) =>
  p.crew
    ? `${p.years == 1 ? "First year" : `${p.years} years`} flying. ${p.trait}.`
    : [p.job && `${p.job}, `, p.job ? p.trip : p.trip?.replace(/^./, (c) => c.toUpperCase()), ". ", p.like, "."]
        .join("")
        .replaceAll("{to}", S.cfg.to || "a new city");
// how much more or less they do of each thing, for what they are like
const LIKES = {
  chatty: { talk: 3, music: 0.4 },
  quiet: { journal: 2, podcast: 1.6, read: 2, music: 1.6, talk: 0.3 },
  sleeper: { sleep: 2.6 },
  restless: { stretch: 4, shoes: 2, watch: 3, rummage: 2, phone: 1.6, mag: 2, sleep: 0.3, read: 0.5 },
  curious: { window: 3, mag: 1.5 },
  organised: { plan: 2.5, wipe: 4, sudoku: 2, puzzle: 2, laptop: 1.5, read: 1.4 },
  frequent: { sleep: 1.6, laptop: 1.5, window: 0.3 },
  kind: { talk: 1.5 },
  joker: { talk: 2.4, film: 1.3 },
  first: { window: 5, sleep: 0.1 },
  nervous: { sleep: 0.3, rest: 2.5, music: 1.6 },
  excited: { window: 3, talk: 2, sleep: 0.3 },
  shy: { talk: 0.4, read: 1.5 },
  chatterbox: { talk: 3 },
  dreamer: { window: 2, read: 1.6 },
};
export const likes = (p, k) => LIKES[p.trait]?.[k] ?? 1;
// ---------- what there is to do ----------
// [what, how often it is taken up, who and when]. How long each lasts is in cabin.js: over a daytime flight it comes to about 16% of the time
// asleep and 15% watching something, as in surveys of passengers
const flying = (S) => ["climb", "cruise", "descent", "approach"].includes(S.stage);
const adult = (p) => !p.child;
const calm = (p, S) => S.stage == "cruise";
export const PASTIMES = [
  ["read", 0.3],
  ["phone", 0.75],
  ["film", 0.19],
  ["music", 0.2],
  ["window", 0.5],
  ["sleep", 0.95],
  ["talk", 0.7],
  ["mag", 0.25],
  ["laptop", 0.13],
  ["puzzle", 0.1],
  ["rest", 0.9],
  ["podcast", 0.12, adult],
  ["pictures", 0.14, adult],
  ["game", 0.25, (p) => p.age > 5 && p.age < 60],
  ["sudoku", 0.07, adult],
  ["journal", 0.07, adult],
  ["study", 0.6, (p) => p.job == "Student" || p.job == "Postgraduate"],
  ["plan", 0.14, (p) => adult(p) && p.kind != "work"],
  ["papers", 0.35, (p) => p.kind == "work"],
  ["ownfood", 0.16, (p, S) => calm(p, S) && !(forward(S, p) && !p.child) && !p.have && (p.had.length == 0 || p.child)],
  ["readaloud", 0.8, (p, S) => adult(p) && p.kind == "family" && S.people.some((q) => q.group == p.group && q.child && q.age < 8 && q.k != "sleep")],
  ["toycar", 1.2, (p) => p.child && p.age > 1 && p.age < 8],
  ["stickers", 0.9, (p) => p.child && p.age > 2 && p.age < 9],
  ["shoes", 0.5, (p, S) => adult(p) && calm(p, S) && !p.times?.shoes],
  ["cream", 0.4, (p, S) => adult(p) && calm(p, S) && !(p.times?.cream > 1)],
  ["stretch", 0.9, (p, S) => adult(p) && calm(p, S)],
  ["watch", 0.8, adult],
  ["rummage", 0.9, (p, S) => calm(p, S) && p.age > 5],
  ["brushhair", 0.7, (p, S) => adult(p) && p.long && S.stage == "descent" && !p.times?.brushhair],
  ["makeup", 0.5, (p, S) => adult(p) && p.long && S.stage == "descent" && !p.times?.makeup],
  ["ears", 1.6, (p, S) => ["climb", "descent", "approach"].includes(S.stage)],
  ["wipe", 0.6, (p, S) => adult(p) && p.trait == "organised" && !flying(S) && !p.times?.wipe],
  ["yawn", 0.6],
  ["giggle", 1.5, (p) => p.child && p.age > 3],
];
// those that take only a moment, from and to in seconds
export const BRIEF = {
  shoes: [25, 60],
  cream: [30, 70],
  stretch: [20, 50],
  watch: [12, 25],
  rummage: [40, 110],
  brushhair: [40, 120],
  makeup: [90, 260],
  ears: [30, 90],
  wipe: [40, 90],
  yawn: [10, 20],
  giggle: [30, 90],
};
// what can be done with the belts on and the tables stowed
export const QUIET = [
  "film",
  "read",
  "phone",
  "music",
  "window",
  "sleep",
  "talk",
  "mag",
  "rest",
  "podcast",
  "pictures",
  "game",
  "watch",
  "ears",
  "wipe",
  "yawn",
  "readaloud",
  "giggle",
  "brushhair",
  "makeup",
];
// why somebody would leave their seat now, and where to: { going, there, secs, to, face }, or nothing
export const binTrip = (S, s) => ({
  going: "Getting up",
  there: `Getting ${pick(S, period(S) ? ["a cardigan", "a paperback", "a bag of sweets", "a coat", "a camera", "a hat"] : ["a jumper", "a charger", "a book", "a bag of sweets", "some headphones", "a coat", "a laptop", "a neck pillow"])} out of the overhead bin`,
  secs: between(S, 18, 50),
  face: s.side > 0 ? 90 : 270,
});
export function roams(S, p, s, by) {
  // (on a long flight some go and ask at the galley, rather than press the bell)
  const long = S.total > 200 && S.stage == "cruise" && S.free && !S.rough;
  if (rnd(S) > ({ restless: 0.13, sleeper: 0.004, nervous: 0.005 }[p.trait] ?? 0.014) * by * (long ? 1.7 : 1)) return null;
  if (long && !(p.have && !p.have.trash) && rnd(S) < 0.5) return galleyTrip(S, p);
  const friend = S.people.find((q) => q.group == p.group && q.st == "seat" && q.k != "sleep" && Math.abs(q.x - p.x) > 60),
    r = rnd(S);
  if (friend && r < 0.12)
    return {
      going: `Going to see ${firstName(friend)} in ${friend.seat}`,
      there: `Leaning over to talk to ${firstName(friend)} in ${friend.seat}`,
      secs: between(S, 50, 160),
      to: ((o) => [o.x - 29, L_(S).ay(o.a, o.x - 29) + o.side * 8])(L_(S).byId[friend.seat]),
      face: L_(S).byId[friend.seat].side > 0 ? 90 : 270,
    };
  if (r < 0.26) return binTrip(S, s);
  const spot = L_(S).stretch(p.x, rnd(S), rnd(S));
  return {
    going: "Going for a stretch",
    there: pick(S, [
      `Stretching their legs by the ${spot.door} door`,
      "Asking the crew for some water",
      ...(S.hush && !S.wake ? ["Helping themselves to a snack by the galley", "Helping themselves to a snack by the galley"] : []),
      "Doing calf raises, a little self-consciously",
    ]),
    secs: between(S, 60, 190),
    to: spot.to,
    face: spot.face,
  };
}
// ---------- what they are doing, in words ----------
export function words(S, p, k, near) {
  const say = (...list) => pick(S, list),
    to = S.cfg.to || "the city",
    ground = !["climb", "cruise", "descent", "approach"].includes(S.stage),
    mate = near.find((q) => q.group == p.group),
    other = near.find((q) => q.group != p.group);
  p.times = { ...p.times, [k]: (p.times?.[k] || 0) + 1 };
  const kid = p.child && kidWords(S, p, k, ground, mate);
  if (kid) return kid;
  if (forward(S, p))
    switch (k) {
      case "plan":
        return say(
          `Deciding where to have dinner in ${to}`,
          "Reading the hotel's wine list",
          `Reading up on ${to}`,
          "Going through the week with a pen",
        );
      case "papers":
        return say("Going through a contract", "Reading the papers for the board", "Crossing out most of a report", "Reading the small print");
      case "laptop":
        if (p.kind == "work")
          return say("Changing one number in a very large spreadsheet", "Finishing a speech", "Clearing a week of emails", "Turning down a meeting");
        break;
      case "talk":
        if (!p.friend && mate && p.kind == "friends" && p.trait != "joker")
          return say("Laughing about last time", "Arguing over who gets the bill", "Talking over the plans");
        break;
      case "phone":
        if (!ground && rnd(S) < 0.4) return say("Checking that the car is booked", "Looking at pictures of houses");
        break;
      case "cream":
        return "Trying the hand cream out of the amenity kit";
    }
  switch (k) {
    case "podcast":
      return say(
        "Listening to a podcast about history",
        "Listening to a podcast, smiling now and then",
        "Learning a few phrases before landing",
        "Listening to an audiobook",
      );
    case "pictures":
      return say(
        "Scrolling through holiday photos",
        "Deleting blurry photos",
        `Making an album of ${p.age > 60 ? "the grandchildren" : "last summer"}`,
      );
    case "game":
      return p.child
        ? "Playing a game on a tablet"
        : say("Playing chess against the phone", "One more level of a puzzle game", "Playing a card game on the phone");
    case "sudoku":
      return say("Doing a sudoku in pen", "Rubbing out half a sudoku", "On the last few squares of a sudoku");
    case "journal":
      return say("Writing a journal", "Writing postcards before arriving", "Making a list of gift ideas", "Sketching the person across the aisle");
    case "study":
      return say("Revising for an exam", "Highlighting nearly every line", "Going through flash cards");
    case "plan":
      return say(`Marking places to eat in ${to}`, "Reading the hotel's directions again", "Working out which train to catch", `Reading up on ${to}`);
    case "papers":
      return say("Going through a contract", "Marking up a report", "Reading the minutes of the last meeting");
    case "ownfood":
      return p.child
        ? say("Eating raisins one at a time", "Eating a banana")
        : say("Eating a sandwich from home", "Unwrapping a snack as quietly as possible", "Sharing a bag of sweets", "Peeling an orange");
    case "shoes":
      return say("Slipping their shoes off", "Loosening their laces");
    case "cream":
      return say("Putting on hand cream", "Putting on lip balm");
    case "stretch":
      return say("Stretching their arms", "Rolling a stiff neck", "Circling their ankles, as the magazine says to");
    case "watch":
      return say("Setting a watch to the time there", "Checking the time");
    case "rummage":
      return say("Looking for a charger", "Looking for their glasses, which are on their head", "Digging out a pair of socks", "Looking for a pen");
    case "brushhair":
      return "Brushing their hair before landing";
    case "makeup":
      return "Touching up before landing";
    case "ears":
      return say("Swallowing, with popping ears", "Sucking a sweet for their ears", "Trying to make their ears pop");
    case "wipe":
      return "Wiping down the armrests";
    case "yawn":
      return "Yawning";
    case "readaloud":
      return "Reading a story aloud, with all the voices";
    case "toycar":
      return "Driving a toy car along the armrest";
    case "stickers":
      return "Putting stickers on everything in reach";
    case "giggle":
      return "Giggling at nothing in particular";
    case "read":
      return p.times.read > 3 ? `Nearly at the end of ${p.book}` : `Reading ${p.book}`;
    case "film":
      if (p.times.film > 1)
        p.show = pick(
          S,
          SHOWS.filter((x) => x != p.show),
        );
      return `Watching ${p.show}`;
    case "window":
      return p.trait == "first"
        ? ground
          ? "Filming the tarmac for everyone at home"
          : "Cannot stop looking out of the window"
        : ground
          ? say("Watching the bags go by", "Watching a plane being pushed back", "Watching the wing")
          : S.stage == "climb"
            ? say("Watching the airport get smaller", "Trying to spot home")
            : S.stage == "cruise"
              ? S.dark
                ? say("Looking at the lights far below", "Looking at the stars")
                : say("Watching the clouds", "Working out where we are", "Taking a photo of the wing")
              : say(`Looking for ${to} out of the window`, "Watching the flaps come out");
    case "phone":
      return ground
        ? say("Sending one last message", "Telling someone they are on board")
        : say(
            "Looking back through old photos",
            "Playing a puzzle game",
            "Reading saved articles",
            "Checking the hotel booking again",
            p.trait == "organised" ? "Ticking things off a list" : "Tidying up their photos",
          );
    case "music":
      return say("Listening to music, foot tapping", "Listening to a podcast", "Listening to the same song again");
    case "laptop":
      return p.kind == "work"
        ? say("Finishing slides for tomorrow", "Stuck on a spreadsheet", "Clearing a week of emails", "Rewriting the same paragraph")
        : say("Sorting holiday photos", "Writing up a journal", "Planning a kitchen");
    case "puzzle":
      return p.times.puzzle > 1 ? "Stuck on 14 across" : say("Doing a crossword", "Doing a sudoku in pen");
    case "mag":
      return say("Leafing through the magazine", "Reading the menu for the second time", "Studying the route map");
    case "sleep":
      return p.trait == "sleeper"
        ? say("Asleep already", "Asleep with their mouth open")
        : p.seat.match(/[AK]$|^\d+F$/)
          ? say("Asleep against the window", "Dozing against the window")
          : mate && rnd(S) < 0.5
            ? `Asleep on ${mate.name.split(" ")[0]}'s shoulder`
            : say("Asleep", "Asleep, arms folded", "Nodding off");
    case "rest":
      return p.trait == "nervous"
        ? say("Breathing slowly, eyes shut", "Gripping the armrest a little")
        : say("Resting", "Staring into space", "People-watching", "Thinking about lunch");
    case "talk":
      if (p.friend) return `Swapping travel stories with ${p.friend}`;
      if (mate)
        return p.kind == "couple"
          ? say("Planning tomorrow with their partner", "Sharing headphones with their partner", "Disagreeing about the itinerary, fondly")
          : p.kind == "family"
            ? say("Settling an argument about the window seat", "Handing out snacks", "Answering one more question")
            : p.trait == "joker"
              ? "Telling a story, the whole row laughing"
              : say("Laughing about last time", "Working out who owes what", "Talking over the plans");
      return other ? (p.trait == "chatty" ? `Telling ${other.seat} about their garden` : `Making small talk with ${other.seat}`) : "Resting";
  }
  return "Resting";
}
// what is on their mind, for the card of whoever is picked
export function mind(S, p) {
  if (p.st == "gone" || p.k == "sleep") return "";
  if (p.child) return kidMind(S, p);
  if (p.k == "yawn") return S.hour < 10 ? "That alarm was far too early." : "Could fall asleep right here.";
  if (p.crew) return "";
  if (p.smoker && p.k != "smoke" && (p.crave || 0) > (p.every || 60))
    return S.smokeSign ? "Waiting for the no smoking sign to go off." : "Could do with a cigarette.";
  if (p.k == "smoke") return "Not thinking about giving up.";
  if (p.sick) return "Really hoping this settles down.";
  if (p.scared > 0) return p.trait == "nervous" ? "This is exactly what they were dreading." : "That was a bump.";
  if (p.call) return S.t - p.call > 300 ? "Wondering whether anyone saw the light." : "";
  const now = thinks(S, p);
  if (now) return now;
  if (p.need > 95 && p.st == "seat") return S.belts ? "Really needs that seatbelt sign to go off." : "Weighing up the queue for the toilet.";
  if (["parked", "leaving"].includes(S.stage))
    return p.kind == "work"
      ? forward(S, p)
        ? "The driver should be outside by now."
        : "Already thinking about the taxi queue."
      : p.trait == "frequent"
        ? "Has never understood why everyone stands up at once."
        : "Checking the seat pocket one last time.";
  if (S.stage == "descent" || S.stage == "approach")
    return p.trait == "nervous" ? "Nearly there. Nearly there." : `Looking forward to ${S.cfg.to || "getting there"}.`;
  if (p.trait == "first") return S.stage == "cruise" ? "Cannot believe it is this smooth." : "Trying to look as if they do this all the time.";
  if (p.trait == "nervous") return "Listening to every noise the engines make.";
  if (S.stage == "boarding")
    return p.trait == "organised"
      ? "Passport, phone, charger. All there."
      : forward(S, p)
        ? "Shoes off, feet up."
        : p.bag
          ? "Glad there was still room in the overhead bin."
          : "Hoping the seat next to them stays empty.";
  if (p.mood < 50) return "Will be glad when this one is over.";
  return "";
}
// ---------- the small things that happen ----------
const up = ["climb", "cruise", "descent"];
const sits = (p) => p.st == "seat" && !(p.scared > 0) && !(p.cry > 0);
const wakes = (p) => sits(p) && p.k != "sleep";
const busy = (p, act, mins, k = "rest") => {
  p.k = k;
  p.act = act;
  p.left = mins * 60;
};
const beside = (S, p) =>
  S.people.filter(
    (q) => q != p && q.st == "seat" && q.seat.slice(0, -1) == p.seat.slice(0, -1) && L_(S).byId[q.seat].blk[0] == L_(S).byId[p.seat].blk[0],
  );
const some = (S, f) => {
  const list = S.people.filter(f);
  return list.length ? pick(S, list) : null;
};
// each: the stages it can happen in, and what does; do gives what the log says, or nothing if there was nobody for it
const MOMENTS = {
  mixup: {
    in: ["boarding"],
    do(S) {
      const p = some(S, (p) => p.st == "stow" && !p.child);
      if (!p) return;
      p.left += 22;
      p.act = "Sorting out a mix-up over the row";
      return `${p.name} sat down one row early, and moves to ${p.seat} with an apology`;
    },
  },
  lift: {
    in: ["boarding"],
    do(S) {
      const p = some(S, (p) => p.st == "stow" && p.bag && p.age > 58),
        q = p && some(S, (q) => wakes(q) && !q.child && q.age < 55 && Math.abs(q.x - p.x) < 170);
      if (!q) return;
      p.left = Math.min(p.left, 5);
      p.mood += 4;
      q.mood += 3;
      p.why = "Someone helped with a heavy bag";
      busy(q, `Helping ${firstName(p)} with a heavy bag`, 0.4);
      return `${q.name} in ${q.seat} helps ${p.name} lift a heavy bag`;
    },
  },
  strangers: {
    in: ["cruise"],
    do(S) {
      const p = some(
        S,
        (p) =>
          wakes(p) &&
          !p.child &&
          ["alone", "work"].includes(p.kind) &&
          beside(S, p).some((q) => wakes(q) && !q.child && q.group != p.group && ["alone", "work"].includes(q.kind)),
      );
      if (!p) return;
      const q = beside(S, p).find((q) => wakes(q) && !q.child && q.group != p.group && ["alone", "work"].includes(q.kind));
      p.friend = q.seat;
      q.friend = p.seat;
      for (const [a, b] of [
        [p, q],
        [q, p],
      ]) {
        busy(a, `Swapping travel stories with ${b.seat}`, between(S, 8, 20), "talk");
        a.mood += 5;
        a.why = `Got talking to ${firstName(b)}`;
      }
      return `${firstName(p)} in ${p.seat} and ${firstName(q)} in ${q.seat} have got talking`;
    },
  },
  peekaboo: {
    in: ["cruise"],
    do(S) {
      const p = some(
        S,
        (p) =>
          p.child &&
          p.age < 6 &&
          wakes(p) &&
          S.people.some((q) => wakes(q) && !q.child && q.group != p.group && q.x - p.x > 50 && q.x - p.x < 95 && Math.abs(q.y - p.y) < 30),
      );
      if (!p) return;
      const q = S.people.find((q) => wakes(q) && !q.child && q.group != p.group && q.x - p.x > 50 && q.x - p.x < 95 && Math.abs(q.y - p.y) < 30);
      busy(p, `Playing peekaboo with ${q.seat}`, 3, "talk");
      busy(q, `Pulling faces at the child in ${p.seat}`, 3, "talk");
      q.mood += 3;
      q.why = "Made a small friend in the row ahead";
      return `The child in ${p.seat} is playing peekaboo with ${q.name} behind`;
    },
  },
  phone: {
    in: ["cruise"],
    do(S) {
      if (period(S)) return;
      const p = some(S, (p) => wakes(p) && !p.child && !p.call);
      if (!p) return;
      busy(p, "Feeling down the side of the seat for a phone", 4);
      p.call = S.t;
      p.ask = "help with a phone that slid down the seat";
      S.calls.push(p.id);
      return `${p.name} in ${p.seat} has lost a phone down the side of the seat`;
    },
  },
  birthday: {
    in: ["cruise"],
    do(S) {
      const p = some(S, (p) => wakes(p) && ["family", "friends", "couple"].includes(p.kind));
      if (!p || !S.free) return;
      p.mood += 12;
      p.why = "The crew remembered the birthday";
      busy(p, "Blushing at a birthday card signed by the crew", 4, "talk");
      for (const q of S.people)
        if (q.group == p.group && q != p && wakes(q)) {
          q.mood += 4;
          busy(q, `Singing quietly to ${firstName(p)}`, 1, "talk");
        }
      return `It is ${firstName(p)}'s birthday in ${p.seat}: the crew have signed a card`;
    },
  },
  snore: {
    in: ["cruise"],
    do(S) {
      const p = some(S, (p) => sits(p) && p.k == "sleep" && !p.child && beside(S, p).some(wakes));
      if (!p) return;
      const q = beside(S, p).find(wakes);
      p.act = "Asleep, and snoring";
      busy(
        q,
        q.group == p.group ? `Nudging ${firstName(p)}, who is snoring` : `Turning the music up, ${p.seat} is snoring`,
        5,
        q.group == p.group ? "rest" : "music",
      );
      if (q.group != p.group) {
        q.mood -= 3;
        q.why = "The person beside them snored";
      }
      return `Somebody in ${p.seat} is snoring`;
    },
  },
  spill: {
    in: ["cruise"],
    do(S) {
      const p = some(S, (p) => wakes(p) && p.have && !p.have.trash && !p.call);
      if (!p) return;
      busy(p, "Mopping up a spilt drink", 3);
      p.call = S.t;
      p.ask = "some napkins";
      S.calls.push(p.id);
      p.mood -= 3;
      p.why = "Spilt a drink";
      return `A drink has gone over in ${p.seat}`;
    },
  },
  connection: {
    in: ["descent"],
    do(S) {
      const p = some(S, (p) => wakes(p) && ["alone", "work"].includes(p.kind) && !p.call);
      if (!p) return;
      busy(p, "Checking the time against a boarding pass", 6);
      p.why = "Worried about a tight connection";
      p.mood -= 2;
      return `${p.name} in ${p.seat} is worried about a tight connection`;
    },
  },
  wing: {
    in: ["climb", "cruise"],
    do(S) {
      const p = S.dark ? null : some(S, (p) => wakes(p) && /[AK]$|^\d+F$/.test(p.seat) && !p.child);
      if (!p) return;
      busy(p, "Taking a photo of the wing", 1, "window");
      p.mood += 2;
      return `${p.name} in ${p.seat} is taking a photo of the wing`;
    },
  },
  shoulder: {
    in: ["cruise"],
    do(S) {
      const p = some(S, (p) => sits(p) && p.k == "sleep" && !p.child && beside(S, p).some((q) => wakes(q) && q.group != p.group && !q.child));
      if (!p) return;
      const q = beside(S, p).find((q) => wakes(q) && q.group != p.group && !q.child);
      p.act = `Asleep on the shoulder of ${q.seat}`;
      busy(q, `Sitting very still, ${p.seat} is asleep on their shoulder`, 6);
      return `${firstName(p)} in ${p.seat} has fallen asleep on a stranger's shoulder`;
    },
  },
  cardgame: {
    in: ["cruise"],
    do(S) {
      const p = some(
        S,
        (p) => wakes(p) && ["friends", "family"].includes(p.kind) && !p.have && beside(S, p).some((q) => q.group == p.group && wakes(q)),
      );
      if (!p) return;
      for (const q of [p, ...beside(S, p).filter((q) => q.group == p.group && wakes(q))]) {
        busy(q, q == p ? "Winning at cards" : "Losing at cards", 12, "talk");
        q.mood += 2;
      }
      return `A card game has started in row ${p.seat.slice(0, -1)}`;
    },
  },
};
// the moments of this flight, one now and then: about one in five minutes of each stage it can happen in
export function moments(S, dt, say) {
  if (!S.moments?.length || S.t < (S.nextMoment || 0) || S.rough || (S.secured && up.includes(S.stage))) return;
  for (const k of S.moments) {
    const m = MOMENTS[k];
    if (!m.in.includes(S.stage) || rnd(S) > dt / (S.stage == "boarding" ? 90 : 260)) continue;
    const text = m.do(S);
    if (!text) continue;
    for (const p of S.people) p.mood = Math.max(0, Math.min(100, p.mood));
    S.moments = S.moments.filter((x) => x != k);
    S.nextMoment = S.t + (S.stage == "boarding" ? 60 : 240);
    say(text);
    return;
  }
}
// what each has done so far, for their card: the last dozen things
export function diaries(S) {
  for (const p of S.people) {
    if (p.st == "out" || p.act == p.wrote || !p.act) continue;
    p.wrote = p.act;
    if (/^(Queuing|Waiting|Going back|Letting)/.test(p.act)) continue;
    p.diary.unshift([S.now, p.act]);
    if (p.diary.length > 10) p.diary.length = 10;
  }
}
// The same in the years when people smoked on board: anything of today's put as it would have been then
const NOW =
  /wifi|phone|laptop|charger|tablet|podcast|\bapp\b|filming|headphone|e-?mail|online|download|photo|slides|spreadsheet|audiobook|neck pillow|hotel booking|the map on|screen/i;
const THEN = {
  music: [
    "Listening to channel five on the headset",
    "Listening to the jazz channel through the plastic headset",
    "Listening to the comedy channel, laughing a second late",
  ],
  film: ["Watching the film on the big screen", "Watching the film without the headset", "Craning to see the film over a tall hairdo"],
  talk: ["Talking across the row", "Telling a long story about a fishing trip"],
  window: ["Looking out at the engines", "Looking down at the clouds"],
  rest: ["Resting", "Thinking it over"],
  read: ["Reading a paperback", "Reading the evening paper"],
  journal: ["Writing a letter on the airline's paper", "Writing postcards"],
  rummage: ["Looking for a pen", "Looking for a boarding card"],
};
export const ofThen = (S, k, text) => (k == "music" || k == "film" || NOW.test(text) ? pick(S, THEN[k] || ["Resting", "People-watching"]) : text);
