// What kind of flight it is, and with it who is on board: by where it goes, the day and the hour. Plain data: S.cfg.trip is its name and
// S.cfg.night whether it flies through the night

const set = (t) => new Set(t.split(" "));
// where people go on holiday, where they go to ski, and where they go for work
const SUN = set(
  "LEPA LEIB LEMH LEAL LEMG LEGE LERS GCTS GCXO GCLP GCRR GCFV GCLA LPFR LPMA LICC LICJ LIEO LIEE LIEA LGIR LGSA LGKR LGKF LGRP LGKO LGSR LGMK LGZA LGSK LGPZ LGTS LTAI LTFE LTBS LCPH LCLK LMML LDDU LDSP LDZD LYTV HESH HEGN HEMA DTTJ DTNH DTMB GMAD GVAC GVBA GVNP MMUN MMPR MMSD MMSL MDPC MDPP MKJS MUVR TBPB TAPA TLPL TNCM TNCA TNCB TNCC TTCP MYNN MWCR MBPV KMCO KSFB KMIA KRSW KTPA KLAS PHNL PHOG PHKO PHLI NTAA NTTB NFFN NWWW NZQN YBCG YBCS YBHM FIMP FSIA FMEE VRMM VCBI WADD WARR VTSP VTSM VTSG WMKL RPVK RPVM VVPQ VVCR ROAH RJCC HTZA LFKJ LFKB LFKF LFKC",
);
const SNOW = set("LFLB LFLP LFLS LFLJ LOWI LOWS LOWK LSGS LSZS LIMF LIMW LIPB ENSG KASE KEGE KJAC KHDN KSUN CYLW NZQN RJCC");
const WORK = set(
  "EGLL EGKK EGLC EGSS EGCC EGBB EGPH EGPF EGAA EIDW LFPG LFPO LFLL LFBO EHAM EBBR ELLX EDDF EDDM EDDL EDDH EDDB EDDK EDDS EDDV EDDN LSZH LSGG LSZB LOWW LIMC LIML LIRF LEMD LEBL LEBB LPPT LPPR EKCH ESSA ESGG ENGM ENZV ENBR EFHK EPWA LKPR LHBP KJFK KLGA KEWR KBOS KDCA KIAD KPHL KORD KMDW KDTW KMSP KATL KCLT KDFW KDAL KIAH KHOU KDEN KSFO KSJC KLAX KSEA CYYZ CYTZ CYUL CYOW CYYC CYVR RJTT RJAA RJOO RJBB RJFF VHHH RCTP RCSS RKSI RKSS WSSS WMKK ZBAA ZBAD ZSPD ZSSS ZGGG ZGSZ VIDP VABB VOBL OMDB OMAA OTHH OERK OEJN FAOR FALE FACT HKJK DNMM YSSY YMML YBBN YSCB YPPH YPAD SBGR SBSP SBRJ SCEL SAEZ SABE MMMX SKBO",
);
// What makes each its own.
//   size      how many of the groups are of one, of up to two, three and four
//   family    how many of those of three or more are families, and work how many of those by themselves are there for work
//   team      how many of the other groups are colleagues
//   bag       how many have something for the bins, and checked how many for the hold
//   babies    how many more of them than usual; likes: how much more or less people do of a thing
//   trips     why they are on it, in Economy and Premium Economy
const TRIPS_ = {
  business: {
    says: "Mostly people travelling for work on this one",
    size: [0.76, 0.93, 0.96, 0.99],
    family: 0.3,
    work: 0.9,
    team: 0.75,
    bag: 0.93,
    checked: 0.24,
    babies: 0.3,
    likes: { laptop: 1.7, papers: 1.8, phone: 1.5, film: 0.3, window: 0.5, talk: 0.7, sleep: 1.2 },
    trips: {},
  },
  holiday: {
    says: "A holiday flight, with plenty of families",
    size: [0.1, 0.43, 0.6, 0.89],
    family: 0.86,
    work: 0.07,
    bag: 0.62,
    checked: 0.93,
    babies: 1.8,
    odd: [0.05, ["Golf clubs", "Surfboard bag"]],
    likes: { talk: 1.5, window: 1.5, laptop: 0.2, study: 0.4, plan: 1.8 },
    trips: {
      couple: [
        "off for a week in the sun",
        "on a first holiday together",
        "celebrating an anniversary",
        "going back to the same hotel for the ninth time",
        "away without the children for once",
      ],
      family: [
        "off for a week by the sea",
        "on a first family holiday abroad",
        "going to a hotel with three pools",
        "meeting the grandparents there",
        "off for a fortnight in the sun",
      ],
      friends: ["on a birthday trip", "on a trip planned for two years", "sharing a villa for the week", "going to a wedding on a beach"],
      alone: [
        "off for a week in the sun",
        "visiting a friend who moved to {to}",
        "going to do nothing at all for a week",
        "going to a wedding on a beach",
      ],
    },
  },
  home: {
    says: "Most of them are on the way home from a holiday",
    size: [0.1, 0.43, 0.6, 0.89],
    family: 0.86,
    work: 0.07,
    bag: 0.7,
    checked: 0.95,
    babies: 1.8,
    odd: [0.05, ["Golf clubs", "Surfboard bag"]],
    likes: { talk: 0.9, pictures: 3, sleep: 1.3, laptop: 0.2, window: 0.8 },
    trips: {
      couple: [
        "going home after a week in the sun",
        "going home, a little sunburnt",
        "already looking at next year's",
        "going home after an anniversary trip",
      ],
      family: [
        "going home after a week by the sea",
        "going home with sand in everything",
        "going home after a first holiday abroad",
        "going home after visiting the grandparents",
      ],
      friends: ["going home after a week in a villa", "going home after a wedding on a beach", "not talking about last night"],
      alone: ["going home after a week in the sun", "going home, a little sunburnt", "back at work tomorrow"],
    },
  },
  ski: {
    says: "A ski flight: the hold is full of skis",
    size: [0.12, 0.42, 0.57, 0.85],
    family: 0.55,
    work: 0.06,
    bag: 0.8,
    checked: 0.95,
    odd: [0.3, ["Pair of skis"]],
    likes: { talk: 1.5, plan: 2, laptop: 0.2, window: 1.4 },
    trips: {
      couple: ["off for a week in the snow", "having skiing lessons for the first time", "going back to the same slopes as every year"],
      family: ["off for a week in the snow", "taking the children skiing for the first time", "going to the same chalet as every year"],
      friends: ["sharing a chalet for the week", "on the yearly ski trip", "arguing over who is the fastest"],
      alone: ["off for a week in the snow", "going to work the season in a chalet", "meeting friends on the slopes"],
    },
  },
  weekend: {
    says: "A weekend flight: couples and friends with small bags",
    size: [0.16, 0.68, 0.78, 0.92],
    family: 0.3,
    work: 0.12,
    bag: 0.9,
    checked: 0.3,
    likes: { talk: 1.6, plan: 2, laptop: 0.4, papers: 0.4, pictures: 1.3 },
    trips: {
      couple: [
        "on a weekend away",
        "celebrating an anniversary",
        "visiting friends who moved to {to}",
        "away without the children for once",
        "with a table booked for tonight",
      ],
      family: ["visiting the grandparents for the weekend", "on a weekend away"],
      friends: ["on a birthday weekend", "going to a football match", "on a hen weekend", "at a reunion this weekend", "off to a concert"],
      alone: ["visiting a sister for the weekend", "going to see an old friend", "off to a concert", "going home for the weekend"],
    },
  },
  festive: {
    says: "Nearly everybody is on the way home for Christmas",
    size: [0.34, 0.62, 0.77, 0.95],
    family: 0.85,
    work: 0.1,
    bag: 0.88,
    checked: 0.85,
    babies: 1.5,
    likes: { talk: 1.5, phone: 1.2, laptop: 0.3 },
    trips: {
      couple: ["spending Christmas with the family", "going home for Christmas", "meeting the parents, for Christmas"],
      family: ["taking the children to the grandparents for Christmas", "going home for Christmas", "carrying more presents than clothes"],
      friends: ["spending Christmas together in {to}", "going home for Christmas"],
      alone: ["going home for Christmas", "going home for Christmas, as a surprise", "carrying presents for eleven nieces and nephews"],
    },
  },
};
// (more of them, for there are a good many families on a holiday flight)
const MORE = {
  holiday: {
    couple: [
      "going to see whales",
      "off to eat their way round the market",
      "going to do nothing at all",
      "on a honeymoon",
      "going diving for the first time",
      "going to look at a small house by the beach",
      "trying a hotel somebody at work recommended",
      "going to {to} because it was raining at home",
    ],
    family: [
      "going to learn to snorkel",
      "having saved up for this for two years",
      "off to stay with an aunt by the sea",
      "going somewhere warm at last",
      "on the trip the children were promised",
      "going to a campsite by the beach",
      "taking a grandmother to the sea",
      "going to see turtles",
      "on a holiday that was a surprise until the airport",
      "going back to where they went last year, by popular demand",
    ],
    friends: [
      "going surfing",
      "on a diving course together",
      "going to walk along the coast",
      "meeting up from four different cities",
      "off to dance every night",
      "going to celebrate the end of exams",
    ],
    alone: [
      "going to read six books by a pool",
      "joining friends who are already there",
      "going to learn to surf",
      "off to walk along the coast",
      "meeting a sister at the hotel",
      "going to paint the sea",
    ],
  },
  home: {
    couple: [
      "going home after a honeymoon",
      "going home with far too much olive oil",
      "wishing it had been two weeks",
      "going home, and wondering about the cat",
      "going home after a walk along the coast",
    ],
    family: [
      "going home with a suitcase full of shells",
      "going home after a fortnight by a pool",
      "going home, one hat short",
      "going home to an empty fridge",
      "going home after two weeks with an aunt",
      "going home with new friends' addresses",
      "going home, and back to school on Monday",
      "going home with everything in the wash",
    ],
    friends: [
      "going home after a week of surfing",
      "going home, and not speaking much",
      "going home after a diving course",
      "sorting out who owes what",
    ],
    alone: [
      "going home after six books by a pool",
      "going home after a week of walking",
      "going home with a sketchbook full",
      "going home after seeing an old friend",
      "going home, and already missing the food",
    ],
  },
  ski: {
    couple: ["meeting friends at a chalet", "going to learn to snowboard", "going for the fondue, mostly"],
    family: ["going to build a very large snowman", "with everybody's helmets in one bag", "going to see snow for the first time"],
    friends: ["going to ski down the long one at last", "on a trip somebody won in a raffle"],
    alone: ["going to teach beginners for the season", "going to take photographs of mountains"],
  },
  weekend: {
    couple: [
      "going to see a show",
      "going to look at wedding venues",
      "on a trip to eat one particular cake",
      "going to a friend's wedding",
      "going to see an exhibition before it closes",
    ],
    family: ["going to a cousin's birthday", "going to see a museum with dinosaurs", "going to a christening"],
    friends: [
      "going to a music festival",
      "going to run a half marathon",
      "on a stag weekend",
      "going to help a friend move",
      "going to see who cooks best",
    ],
    alone: [
      "going to an away match",
      "going to a friend's fiftieth",
      "going to see an exhibition before it closes",
      "going to run a half marathon",
      "off to hear a choir sing",
    ],
  },
  festive: {
    couple: [
      "with the dog's present in the hand luggage",
      "going to his parents this year",
      "going to her parents this year",
      "going somewhere without any relatives",
    ],
    family: [
      "taking a very large teddy bear to a cousin",
      "hoping the presents have not been seen",
      "going to a house with a proper chimney",
      "meeting a new cousin",
    ],
    friends: ["going to cook for twelve", "on the way to a house full of people"],
    alone: [
      "bringing the pudding",
      "home for the first time in two years",
      "going to sing in the village choir",
      "going home with a suitcase of cheese",
    ],
  },
};
for (const k in MORE) for (const who in MORE[k]) TRIPS_[k].trips[who].push(...MORE[k][who]);
// A flight like any other: busy is how much of it is for work, from 0 to 1, by the day, the hour and how far it goes. More of those in front are
const NONE = {};
const blend = (a, b, k) => a + (b - a) * k;
export function mixOf(S, cls) {
  const T = tripOf(S),
    busy = S.cfg?.busy;
  if (T.size || busy == null) return T;
  const k = Math.min(1, busy * (["first", "biz"].includes(cls) ? 1.5 : 1) + (["first", "biz"].includes(cls) ? 0.15 : 0));
  return {
    size: [
      [0.3, 0.68],
      [0.68, 0.9],
      [0.82, 0.95],
      [0.95, 0.985],
    ].map(([a, b]) => blend(a, b, k)),
    work: blend(0.12, 0.88, k),
    family: blend(0.8, 0.5, k),
    team: blend(0.02, 0.55, k),
    bag: blend(0.7, 0.88, k),
  };
}
// How many bags go in the hold for each grown-up: few on a short hop, where most have what they need with them, and about one each on a long one.
// Fewer where a bag costs extra. (Without knowing how long the flight is, as it has always been)
export function checkedOf(S) {
  const m = S.cfg?.mins,
    T = tripOf(S);
  if (!m) return T.checked ?? 0.72;
  const far =
    m < 75
      ? 0.34
      : m < 150
        ? 0.34 + ((m - 75) / 75) * 0.2
        : m < 300
          ? 0.54 + ((m - 150) / 150) * 0.26
          : m < 600
            ? 0.8 + ((m - 300) / 300) * 0.25
            : 1.05;
  return (
    (T.checked == null ? far * (1 - (S.cfg.busy || 0) * (m < 240 ? 0.3 : 0.1)) : Math.max(T.checked, m > 300 && T.checked > 0.5 ? far : 0)) *
    (S.cfg.service == "budget" ? 0.7 : 1)
  );
}
export const tripOf = (S) => TRIPS_[S.cfg?.trip] || NONE;
// through the night people settle early, and do less of everything else
const NIGHT = { sleep: 1.35, film: 0.75, talk: 0.7, laptop: 0.6, game: 0.7 };
export const tripLikes = (S, k) => (tripOf(S).likes?.[k] ?? 1) * (S.cfg?.night ? (NIGHT[k] ?? 1) : 1);
// what is said of it in the log, or nothing of one like any other
export const tripSays = (S) => [tripOf(S).says, S.cfg.night && "It flies through the night, so many have come to sleep"].filter(Boolean);
// dep and arr are letters, ms the time by X-Plane's clock, lon where it leaves from, and mins how long it is in the air
export function tripFor({ dep, arr, ms, lon = 0, mins = 0 }) {
  const d = new Date(ms + lon * 24e4),
    hour = d.getUTCHours() + d.getUTCMinutes() / 60,
    day = d.getUTCDay(),
    m = d.getUTCMonth() + 1,
    n = d.getUTCDate(),
    holidays = (m == 12 && n > 19) || (m == 1 && n < 4) || m == 7 || m == 8 || (m == 4 && n < 18),
    snow = m < 4 || (m == 12 && n > 12);
  const night = mins >= 300 && (hour >= 19 || hour < 3),
    off = (m == 12 && n > 24) || (m == 1 && n < 3),
    both = WORK.has(dep) && WORK.has(arr),
    week = day > 0 && day < 6;
  const busy =
    (off ? 0.04 : day == 6 ? 0.08 : day == 0 ? (hour >= 15 ? 0.3 : 0.1) : 0.5) *
    (both ? 1.3 : WORK.has(dep) || WORK.has(arr) ? 1 : 0.7) *
    (week && ((hour >= 5 && hour < 10) || (hour >= 15.5 && hour < 21)) ? 1.25 : 1) *
    (mins > 300 ? 0.7 : 1) *
    (holidays ? 0.6 : 1);
  const out = (trip) => ({ trip, night, term: !holidays, busy: SUN.has(arr) ? 0 : Math.round(Math.min(1, busy) * 100) / 100 });
  if (m == 12 && n > 19 && n < 25 && !SUN.has(arr) && !SNOW.has(arr)) return out("festive");
  if (snow && SNOW.has(arr) && !SNOW.has(dep)) return out("ski");
  if (SUN.has(arr) != SUN.has(dep)) return out(SUN.has(arr) ? "holiday" : "home");
  if (SUN.has(arr)) return out("");
  if (both && week && !off && mins < 190 && ((hour >= 5 && hour < 10) || (hour >= 15.5 && hour < 21 && day < 5))) return out("business");
  if (mins < 240 && ((day == 5 && hour >= 14) || (day == 6 && hour < 15))) return out("weekend");
  return out("");
}
