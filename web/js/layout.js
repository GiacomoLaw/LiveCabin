// The cabin of the A320 seen from above, in centimetres: x runs aft from the cockpit door, y across from the right-hand
// side (seat F, at the top) to the left (seat A, at the bottom), so the nose is to the left as in PilotCentre.
// Every layout has a toilet and a galley ahead of the forward doors with a cupboard and a second galley behind them. At the back there are
// two kinds: "flex", with the toilets and the galley all behind the aft doors, and "classic", with a toilet on each side ahead of them and a
// galley right across behind.
import { build, CABINS, ease, stations } from "./fleet.js";
import { b777 } from "./layout777.js";

const LEN = 2751;
export const W = 370;
export const AISLE = 185;
const SIX = { A: 337, B: 287, C: 237, D: 133, E: 83, F: 33 };
const FOUR = { A: 322, C: 259, D: 111, F: 48 };
const from = (a, b, but = []) => Array.from({ length: b - a + 1 }, (_, i) => a + i).filter((n) => !but.includes(n));
// The layouts to choose from. To add an airline, add it here. Each part of its cabin, from the front: its rows, how far apart they are (cm),
// "eco" six across, "club" the same with the middle seats kept free, or "biz" four across in wider seats; and gap, before its first row.
export const LAYOUTS = {
  // every aircraft has one called Standard, which is what it opens with: here the usual 12 in business and 138 in economy
  a320: {
    name: "Standard",
    front: "business",
    back: "classic",
    exits: [10, 11],
    extra: 11,
    parts: [
      { cls: "biz", rows: from(1, 3), pitch: 92 },
      { cls: "eco", rows: from(4, 26), pitch: 78.7, gap: 20 },
    ],
  },
  // from British Airways' seat map: 30 rows, Club in 1 to 12, overwing exits ahead of 11 and 12
  ba: {
    name: "British Airways",
    front: "Club",
    back: "flex",
    exits: [11, 12],
    extra: 11,
    parts: [
      { cls: "club", rows: from(1, 12), pitch: 72.6 },
      { cls: "eco", rows: from(13, 30), pitch: 72.6 },
    ],
  },
  // from South African Airways' seat map: 24 in business at 39 inches and 114 in economy at 31, with no rows 7 to 10 or 13
  saa: {
    name: "South African Airways",
    front: "business",
    back: "classic",
    exits: [12, 14],
    extra: 0,
    parts: [
      { cls: "biz", rows: from(1, 6), pitch: 99 },
      { cls: "eco", rows: from(11, 30, [13]), pitch: 78.7, gap: 46 },
    ],
  },
  eco: { name: "Full economy", back: "flex", exits: [11, 12], extra: 11, parts: [{ cls: "eco", rows: from(1, 30), pitch: 72.6 }] },
  // the A319 with 143 seats and the A321 with 218, in the rows British Airways has them: on the A319 the last two are on the left only, and on the
  // A321 the doors take the window seats of rows 9 and 23
  ba319: {
    aircraft: "a319",
    name: "British Airways",
    front: "Club",
    back: "flex",
    exits: [10],
    extra: 11,
    only: { 24: "ABC", 25: "BC" },
    parts: [
      { cls: "club", rows: from(1, 8), pitch: 72.6 },
      { cls: "eco", rows: from(9, 25), pitch: 72.6 },
    ],
  },
  a319: {
    aircraft: "a319",
    name: "Standard",
    front: "business",
    back: "classic",
    exits: [8],
    extra: 11,
    only: { 22: "BC" },
    parts: [
      { cls: "biz", rows: from(1, 2), pitch: 92 },
      { cls: "eco", rows: from(3, 22), pitch: 79, gap: 20 },
    ],
  },
  a319eco: { aircraft: "a319", name: "Full economy", back: "flex", exits: [10], extra: 11, parts: [{ cls: "eco", rows: from(1, 25), pitch: 72.6 }] },
  ba321: {
    aircraft: "a321",
    name: "British Airways",
    front: "Club",
    back: "flex",
    exits: [],
    extra: 0,
    only: { 9: "BCDE", 23: "BCDE" },
    gaps: { 10: 100, 24: 100 },
    parts: [
      { cls: "club", rows: from(1, 11), pitch: 72.6 },
      { cls: "eco", rows: from(12, 37), pitch: 72.6 },
    ],
  },
  a321: {
    aircraft: "a321",
    name: "Standard",
    front: "business",
    back: "classic",
    exits: [],
    extra: 0,
    gaps: { 9: 100, 22: 100 },
    parts: [
      { cls: "biz", rows: from(1, 4), pitch: 94 },
      { cls: "eco", rows: from(5, 32), pitch: 79, gap: 20 },
    ],
  },
  // from three maps of Cathay Pacific's A321neo that agree seat by seat, of the cabin 16 of its 17 have: 12 in business at 47 inches and 190 in
  // economy at 29 to 30. The neo has exits over the wing ahead of row 35, and its one pair of doors in the middle ahead of 55, where row 45 has no
  // window seats. There are no rows 13 to 21, 33 and 34 or 46 to 54
  cx321: {
    aircraft: "a321",
    name: "Cathay Pacific (A321neo)",
    front: "business",
    back: "flex",
    exits: [35],
    extra: 22,
    only: { 45: "BCDE" },
    gaps: { 55: 100 },
    letters: { D: "H", E: "J", F: "K" },
    cloth: { biz: ["#8b857b", "#59554d"], eco: ["#2f625e", "#1c4442"] },
    parts: [
      { cls: "biz", rows: from(10, 12), pitch: 119 },
      { cls: "eco", rows: from(22, 64, [33, 34, ...from(46, 54)]), pitch: 74.8, gap: 30 },
    ],
  },
  a321eco: {
    aircraft: "a321",
    name: "Full economy",
    back: "flex",
    exits: [],
    extra: 0,
    only: { 23: "BCDE" },
    gaps: { 10: 100, 24: 100 },
    parts: [{ cls: "eco", rows: from(1, 37), pitch: 72.6 }],
  },
  ...Object.fromEntries(Object.entries(CABINS).map(([k, c]) => [k, { aircraft: c.aircraft, name: c.name, built: true }])),
  // three classes in the same aircraft without the lounge: 17 in First, 88 in Business, 16 of them upstairs, and 264 in Economy. Boeing gives 366
  b747: { aircraft: "b747", name: "Standard" },
  // the Executive Express of 1983, Tokyo to New York: 44 in First, 128 in Business and 114 in Economy behind the fourth doors. Which rows they
  // were in is worked out, and so is how many of those in Business are upstairs, here 16
  jal747: { aircraft: "b747", name: "Japan Airlines, Executive Express" },
  // from United's seat map of its Royal Pacific Service, with the rows for smoking that it prints. It has 20 of the Business seats upstairs, in
  // rows 10 to 14; here that is the lounge and bar of First instead
  rp747: { aircraft: "b747", name: "Retro with lounge" },
  // from British Airways' seat maps: see layout777.js
  ba77w: { aircraft: "b77w", name: "British Airways" },
  ba772: { aircraft: "b772", name: "British Airways" },
};
const FIRST = "ba";
// what there is for an aircraft, its standard cabin first
const of = (id) => LAYOUTS[id]?.aircraft || "a320";
export const choices = (aircraft) => {
  const all = Object.keys(LAYOUTS).filter((k) => of(k) == aircraft),
    std = all.find((k) => LAYOUTS[k].name == "Standard");
  return [std, ...all.filter((k) => k != std)];
};
// The other two of the family are the same but for the length: how much longer in all, and ahead of the wing
const FAMILY = {
  a320: { name: "Airbus A320", more: 0, wing: 0 },
  a319: {
    name: "Airbus A319",
    more: -373,
    wing: -160,
    holds: [
      ["fwd", "Forward hold", "1", 384, 712, 480, 182],
      ["aft", "Aft hold", "4", 1276, 1807, 1460, 182],
      ["bulk", "Bulk hold", "5", 1827, 2103, 2019, 95],
    ],
  },
  a321: {
    name: "Airbus A321",
    more: 694,
    wing: 427,
    holds: [
      ["fwd", "Forward hold", "1 and 2", 384, 1299, 560, 182],
      ["aft", "Aft hold", "3 and 4", 1863, 2874, 2300, 182],
      ["bulk", "Bulk hold", "5", 2894, 3170, 3086, 95],
    ],
  },
};
const moved = (b, d) => {
  const at = (o) => Object.fromEntries(Object.entries(o).map(([k, p]) => [k, { ...p, x: p.x + d }]));
  return {
    end: b.end + d,
    queue: b.queue + d,
    lavs: b.lavs.map((l) => ({
      ...l,
      x: l.x + d,
      way: l.way.map(([x, y]) => [x + d, y]),
      gap: [l.gap[0] + d, ...l.gap.slice(1)],
      mark: [l.mark[0] + d, l.mark[1]],
    })),
    posts: at(b.posts),
    jumps: at(b.jumps),
  };
};
const BACK = {
  flex: {
    end: 2470,
    queue: 2556,
    lavs: [
      {
        id: "aftL",
        name: "aft left",
        x: 2612,
        y: 252,
        w: 134,
        h: 114,
        way: [
          [2586, 306],
          [2650, 306],
        ],
        gap: [2609.5, 282, 5, 48],
        mark: [2612, 340],
      },
      {
        id: "aftR",
        name: "aft centre",
        x: 2612,
        y: 134,
        w: 134,
        h: 114,
        way: [
          [2586, 191],
          [2650, 191],
        ],
        gap: [2609.5, 167, 5, 48],
        mark: [2612, 225],
      },
    ],
    posts: { cc3: { x: 2584, y: 96, rot: 0 }, cc4: { x: 2584, y: 44, rot: 0 } },
    jumps: { cc3: { x: 2596, y: 250, rot: 180 }, cc4: { x: 2596, y: 132, rot: 180 } },
  },
  classic: {
    end: 2386,
    queue: 2380,
    lavs: [
      {
        id: "aftL",
        name: "aft left",
        x: 2390,
        y: 262,
        w: 92,
        h: 104,
        way: [
          [2436, 235],
          [2436, 312],
        ],
        gap: [2412, 259.5, 48, 5],
        mark: [2472, 262],
      },
      {
        id: "aftR",
        name: "aft right",
        x: 2390,
        y: 4,
        w: 92,
        h: 104,
        way: [
          [2436, 135],
          [2436, 58],
        ],
        gap: [2412, 105.5, 48, 5],
        mark: [2472, 108],
      },
    ],
    posts: { cc3: { x: 2604, y: 232, rot: 0 }, cc4: { x: 2604, y: 138, rot: 0 } },
    jumps: { cc3: { x: 2500, y: 318, rot: 0 }, cc4: { x: 2500, y: 52, rot: 0 } },
  },
};
function a320(id) {
  const plan = LAYOUTS[id],
    kind = plan.aircraft || "a320",
    F = FAMILY[kind],
    more = F.more,
    LEN_ = LEN + more,
    back = moved(BACK[plan.back], more),
    rows = [],
    seats = [],
    blocked = [],
    mids = [];
  let x = 292 - plan.parts[0].pitch;
  for (const part of plan.parts)
    part.rows.forEach((n, i) => {
      const exit = plan.exits.includes(n);
      x += part.pitch + (i ? 0 : part.gap || 0) + (exit ? plan.extra : 0) + (plan.gaps?.[n] || 0);
      // (a door in the middle of the cabin, in the space ahead of this row)
      if (plan.gaps?.[n]) mids.push(x - 34 - plan.gaps[n] / 2);
      rows.push({ n, x, exit, cls: part.cls });
      for (const [l0, y] of Object.entries(part.cls == "biz" ? FOUR : SIX)) {
        if (plan.only?.[n] && !plan.only[n].includes(l0)) continue;
        const l = plan.letters?.[l0] || l0;
        const middle = l0 == "B" || l0 == "E",
          s = { id: n + l, row: n, l, x, y, cls: part.cls, exit, window: l0 == "A" || l0 == "F", aisle: l0 == "C" || l0 == "D", middle };
        (middle && part.cls == "club" ? blocked : seats).push(s);
      }
    });
  // seats that do not go back: the last row, and those with an exit behind them
  rows.forEach((r, i) => {
    r.fixed = i == rows.length - 1 || rows[i + 1].exit;
  });
  for (const s of seats) s.fixed = rows.find((r) => r.n == s.row).fixed;
  const ahead = rows.filter((r) => r.cls != "eco"),
    last = ahead[ahead.length - 1],
    five = kind == "a321";
  const AY = 185,
    classic = plan.back == "classic",
    mid = rows[15].x,
    half = Math.ceil(rows.length / 2),
    at = (k) => rows[Math.floor(k * (rows.length - 1))].x - 28,
    middle = rows[Math.floor(rows.length / 2)].x,
    by4 = (classic ? 2574 : 2478) + more;
  for (const s of seats) Object.assign(s, { a: 0, side: s.y > AY ? 1 : -1, blk: s.y > AY ? "L" : "R", bank: [] });
  const L = {
    id,
    name: F.name,
    kin: "a320",
    dye: plan.cloth,
    more,
    shift: F.wing,
    mids,
    back: plan.back,
    end: back.end,
    queue: back.queue,
    rows,
    seats,
    blocked,
    byId: Object.fromEntries(seats.map((s) => [s.id, s])),
    // who uses the toilet at the front, and where the curtain hangs
    ahead: last ? last.n : 0,
    front: Math.max(ahead.length, plan.back == "flex" ? 9 : 6),
    curtain: last ? last.x + (last.cls == "biz" ? 52 : 38) : null,
    // boxes, and the way in from the aisle; mark is where the sign beside the door is
    lavs: [
      {
        id: "fwd",
        name: "forward",
        x: 6,
        y: 262,
        w: 88,
        h: 104,
        way: [
          [50, 235],
          [50, 312],
        ],
        gap: [26, 259.5, 48, 5],
        mark: [84, 262],
      },
      ...back.lavs,
    ],
    doors: [
      { id: "1L", x: 142, y: W, w: 82 },
      { id: "1R", x: 142, y: 0, w: 82 },
      ...mids.flatMap((x, i) => [
        { id: i + 2 + "L", x, y: W, w: 76 },
        { id: i + 2 + "R", x, y: 0, w: 76 },
      ]),
      { id: "4L", x: 2526 + more, y: W, w: 82 },
      { id: "4R", x: 2526 + more, y: 0, w: 82 },
    ],
    // where each works in the galley: two by the forward doors, two at the aft one
    posts: ease({
      cc1: { x: 166, y: 74, rot: 0 },
      cc2: { x: 52, y: 140, rot: 270 },
      ...back.posts,
      ...(five
        ? Object.fromEntries(
            [
              ["cc3", classic ? 236 : 126],
              ["cc4", classic ? 134 : 34],
              ["cc5", classic ? 185 : 80],
            ].map(([k, y]) => [k, { x: (classic ? 2604 : 2584) + more, y, rot: 0 }]),
          )
        : {}),
    }),
    // and where they sit for takeoff and landing
    jumps: {
      cc1: { x: 118, y: 346, rot: 0 },
      cc2: { x: 118, y: 308, rot: 0 },
      ...back.jumps,
      ...(five ? { cc5: { x: mids[0] + 22, y: 344, rot: 180 } } : {}),
    },
    bulk: five ? [[mids[0] + 50, 344]] : [],
    firstX: rows[0].x,
    lastX: rows[rows.length - 1].x,
  };
  const post = (id) => [L.posts[id].x, L.posts[id].y];
  Object.assign(L, {
    aircraft: kind,
    W,
    LEN: LEN_,
    view: [-336, -40, 3370 + more, 450],
    wing: [905, 1000, 1140, 1500, 1520, 330].map((x, i) => (i < 5 ? x + F.wing : x)),
    ...(F.holds ? { holds: F.holds.map(([hid, name, no, x0, x1, door, w]) => ({ id: hid, name, no, x0, x1, door, w })) } : {}),
    frontName: { ba: "Club", ba319: "Club", ba321: "Club" }[id] || "Business",
    backName: "economy",
    finest: 2.6,
    pilots: [
      [-92, 117],
      [-92, 253],
    ],
    lane: 34,
    aisles: 1,
    ay: () => AY,
    cross: [],
    bounds: { x0: -334, x1: LEN_ + 270, y0: -30, y1: W + 30 },
    // the doors people use, and who goes to the second when that is open too
    board: ["1L", "4L"],
    second: (x) => x > mid,
    banks: { fwd: { x: 60, spot: (i) => [104 + i * 46, AY], rot: 180 }, aft: { x: 2560 + more, spot: (i) => [L.queue - i * 46, AY], rot: 0 } },
    bankOf: (s) => [rows.findIndex((r) => r.n == s.row) < L.front ? "fwd" : "aft"],
    // the crew: what they are, where they begin, the part of the cabin they walk, whose calls they answer, and where they are for each thing
    team: [
      {
        id: "cc1",
        role: "Purser",
        zone: "front door",
        start: [100, 215],
        area: [at(0), at(0.24)],
        calls: [-1e9, middle],
        lav: "fwd",
        lavRot: 90,
        demo: [200, null],
        board: () => [[100, 218], "Welcoming everyone at the door", 90],
        bye: () => [[96, 225], "Saying goodbye at the door", "", 90],
      },
      {
        id: "cc2",
        role: "Cabin crew",
        zone: "front",
        start: [rows[4].x, AY],
        area: [at(0.25), at(0.49)],
        calls: [-1e9, middle],
        lav: "fwd",
        lavRot: 90,
        demo: [rows[Math.floor(rows.length * 0.36)].x - 30, null],
        board: () => [post("cc2"), "Getting the galley ready", 270],
        bye: () => [[52, 140], "Tidying the front galley", "galley", 270],
      },
      {
        id: "cc3",
        role: "Cabin crew",
        zone: "middle",
        start: [rows[17].x, AY],
        area: [at(0.5), at(0.74)],
        calls: [middle, 1e9],
        lav: "aftL",
        lavRot: classic ? 90 : 0,
        demo: [rows[Math.floor(rows.length * 0.68)].x - 30, null],
        board: () => [[rows[11].x - 30, 165], "Helping people find their seats", 180],
        bye: () => [[2572 + more, 185], "Waiting for the cabin to empty", "", 180],
      },
      {
        id: "cc4",
        role: "Cabin crew",
        zone: "aft galley",
        start: post("cc4"),
        area: [at(0.75), at(1)],
        calls: [middle, 1e9],
        lav: "aftL",
        lavRot: classic ? 90 : 0,
        demo: null,
        announce: [2556 + more, 200],
        board: (both) => (both ? [[by4, 225], "Welcoming everyone at the aft door", 90] : [post("cc4"), "Getting the aft galley ready", 0]),
        bye: (both) => (both ? [[by4, 228], "Saying goodbye at the aft door", "", 90] : [post("cc4"), "Tidying the aft galley", "", 0]),
      },
      ...(five
        ? [
            {
              id: "cc5",
              role: "Cabin crew",
              zone: "middle",
              start: [middle, AY],
              area: [at(0.35), at(0.7)],
              calls: [middle, 1e9],
              lav: null,
              demo: [rows[Math.floor(rows.length * 0.52)].x - 30, null],
              board: () => [[middle, 165], "Helping people find their seats", 180],
              bye: () => [post("cc5"), "Tidying the aft galley", "galley", 0],
            },
          ]
        : []),
    ],
    cockpit: [0, AY],
    toClean: { 0: ["fwd"], 2: ["aftR"], 3: ["aftL"] },
    // the trolleys of a service: whose they are, where they are kept, and the rows each goes along
    runs: five
      ? [
          { id: "front", a: 0, home: 176, rows: rows.slice(0, 13).map((r) => r.n), crew: ["cc1", "cc2"] },
          { id: "mid", a: 0, home: 2500 + more, rows: rows.slice(13, 25).map((r) => r.n), crew: ["cc3", "cc5"] },
          { id: "aft", a: 0, home: 2500 + more, rows: rows.slice(25).map((r) => r.n), crew: ["cc4"] },
        ]
      : [
          { id: "front", a: 0, home: 176, rows: rows.slice(0, half).map((r) => r.n), crew: ["cc1", "cc2"] },
          {
            id: "aft",
            a: 0,
            home: 2500 + more,
            rows: rows
              .slice(half)
              .map((r) => r.n)
              .reverse(),
            crew: ["cc4", "cc3"],
          },
        ],
    // With food included the front has trays brought by hand, by the two in the front galley; the other two take a trolley each from the back
    ...(last
      ? {
          hand: ["front"],
          handRuns: [{ id: "front", a: 0, rows: ahead.map((r) => r.n), crew: ["cc1", "cc2"] }],
          cartRuns: ((eco, n) =>
            Array.from({ length: n }, (_, i) => ({
              id: "cart" + i,
              a: 0,
              home: 2500 + more,
              rows: eco.slice(Math.round((i * eco.length) / n), Math.round(((i + 1) * eco.length) / n)),
              crew: [
                ["cc3", "cc5", "cc4"],
                ["cc3", "cc4"],
              ][n == 3 ? 0 : 1].slice(i, i + 1),
            })))(
            rows.filter((r) => r.cls == "eco").map((r) => r.n),
            five ? 3 : 2,
          ),
        }
      : {}),
    // where to stretch the legs, given a number from 0 to 1 twice
    stretch: (x, r, q) =>
      x > 1000
        ? { to: [2505 + more + r * 45, q < 0.5 ? 150 : 222], face: 180, door: "aft" }
        : { to: [132 + r * 28, q < 0.5 ? 160 : 215], face: 0, door: "forward" },
    cater: [
      { door: "1R", name: "forward", n: 4, few: 1, at: [118, 104], rot: 180 },
      { door: "4R", name: "aft", n: 7, few: 4, at: classic ? [2606 + more, 110] : [2586 + more, 78], rot: 0 },
    ],
  });
  return ways(L);
}
// Where there are seats upstairs, that deck is a stretch of its own further along: the same places, but this much further aft. The stairs join it
// to the main deck, and everything else, from boarding to the trolleys, is as it is anywhere
export const ABOVE = 7000;
export const above = (x) => x > 6500;
// The main deck of a 747-200 in the same way, 610 cm wide with two aisles; x from the front of the cabin in the nose. Rows are set 36 inches
// apart throughout, though in the middle they were 38. The numbers have gaps, as United's had
// The Royal Pacific 747-200: 35 in First, 80 in Business on this deck and 212 in Economy
function b747(id, smoking) {
  const jal = id == "jal747",
    std = id == "b747",
    plain = std || jal,
    W = 610,
    LEN = 5760,
    rows = [],
    seats = [],
    nose = (x) => (x < 800 ? 110 * ((800 - x) / 470) ** 2.48 : 0),
    // the aisles, which are not in the same place in each cabin: they shift by the doors between them
    AT = [
      [1700, 445, 165],
      [1820, 447, 163],
      [jal ? 3940 : std ? 2512 : 3030, 447, 163],
      [jal ? 4010 : std ? 2574 : 3135, 424, 185],
    ],
    ay = (a, x) => {
      if (above(x)) return 305;
      const k = a ? 2 : 1;
      if (x <= 1700) return AT[0][k] + (a ? nose(x) : -nose(x));
      if (x >= AT[3][0]) return AT[3][k];
      const i = AT.findIndex((q) => x < q[0]),
        p = AT[i - 1],
        q = AT[i];
      return p[k] + ((q[k] - p[k]) * (x - p[0])) / (q[0] - p[0]);
    }, // (all of First goes back, the last of its rows too: there is room behind each)
    fixed = jal ? [18, 23, 53, 84] : std ? [16, 23, 36, 51, 53, 84] : [25, 36, 40, 51, 53];
  const smokes = jal
      ? { first: [7, 8], biz: [20, 23], eco: [50, 53] }
      : std
        ? { first: [4, 4], biz: [14, 16], eco: [47, 53] }
        : { first: [6, 7], biz: [23, 25], eco: [47, 53] },
    add = (n, x, cls, list) => {
      const [s0, s1] = smokes[cls];
      rows.push({ n, x, cls, exit: false, fixed: fixed.includes(n) });
      for (const [l, y0, a, blk] of list) {
        const y = y0 + (blk == "L" ? -nose(x) : blk == "R" ? nose(x) : 0) * (cls == "first" ? 1 : 0);
        seats.push({
          id: n + l,
          row: n,
          l,
          x,
          y,
          cls,
          exit: false,
          fixed: fixed.includes(n),
          a,
          side: y > ay(a, x) ? 1 : -1,
          blk,
          smoke: Boolean(smoking) && n >= s0 && n <= s1,
          window: l == "A" || l == (cls == "first" ? "F" : cls == "biz" ? "H" : "K"),
          aisle: false,
          middle: false,
          bank: [],
        });
      }
    };
  const F = (mid) => [
      ["A", 566, 0, "L"],
      ["B", 504, 0, "L"],
      ...(mid == 1
        ? [["C", 305, 0, "M0"]]
        : mid
          ? [
              ["C", 340, 0, "M0"],
              ["D", 270, 1, "M1"],
            ]
          : []),
      ["E", 106, 1, "R"],
      ["F", 44, 1, "R"],
    ],
    B = (mid) => [
      ["A", 562, 0, "L"],
      ["B", 505, 0, "L"],
      ...(mid
        ? [
            ["C", 389, 0, "M0"],
            ["D", 333, 0, "M0"],
            ["E", 277, 1, "M1"],
            ["F", 221, 1, "M1"],
          ]
        : []),
      ["G", 105, 1, "R"],
      ["H", 48, 1, "R"],
    ],
    E = (left, mid, right) => [
      ...[
        ["A", 568, 0, "L"],
        ["B", 520, 0, "L"],
        ["C", 472, 0, "L"],
      ].filter((s) => left.includes(s[0])),
      ...(mid
        ? [
            ["D", 376, 0, "M0"],
            ["E", 328, 0, "M0"],
            ["F", 280, 1, "M1"],
            ["G", 232, 1, "M1"],
          ]
        : []),
      ...[
        ["H", 138, 1, "R"],
        ["J", 90, 1, "R"],
        ["K", 42, 1, "R"],
      ].filter((s) => right.includes(s[0])),
    ];
  for (let n = 1; n <= 4; n++) add(n, n == 1 ? 356 : 330 + (n - 1) * 140, "first", F(jal && n > 1 ? 2 : n == 4 ? 1 : 0));
  if (jal) {
    for (let n = 5; n <= 7; n++) add(n, 1290 + (n - 5) * 140, "first", F(2));
    add(8, 1895, "first", F(0));
    for (let n = 10; n <= 18; n++) add(n, 2012 + (n - 10) * 102, "biz", B(true));
    for (let n = 19; n <= 23; n++) add(n, 3290 + (n - 19) * 112, "biz", B(true));
    for (let n = 41; n <= 53; n++) add(n, 4140 + (n - 41) * 90, "eco", E(n > 51 ? "BC" : "ABC", n > 43, n > 51 ? "HJ" : "HJK"));
  } else if (std) {
    for (let n = 5; n <= 7; n++) add(n, 1320 + (n - 5) * 112, "biz", B(true));
    for (let n = 10; n <= 16; n++) add(n, 1870 + (n - 10) * 101.6, "biz", B(n > 11));
    for (let n = 20; n <= 23; n++) add(n, 2620 + (n - 20) * 84, "eco", E("ABC", true, "HJK"));
  } else {
    for (let n = 5; n <= 7; n++) add(n, 1290 + (n - 5) * 140, "first", F(2));
    for (let n = 15; n <= 25; n++) add(n, 1870 + (n - 15) * 101.6, "biz", B(n > 16));
  }
  if (!jal) {
    for (let n = 27; n <= 36; n++) add(n, 3185 + (n - 27) * 84, "eco", E("ABC", n > 28 && n < 36, "HJK"));
    for (let n = 37; n <= 40; n++) add(n, 4130 + (n - 37) * 84, "eco", E("ABC", false, std ? "HJK" : ""));
    for (let n = 41; n <= 48; n++) add(n, 4466 + (n - 41) * 84, "eco", E("ABC", true, "HJK"));
    for (let n = 49; n <= 51; n++) add(n, 5138 + (n - 49) * 84, "eco", E("BC", true, "HJ"));
    for (let n = 52; n <= 53; n++) add(n, 5390 + (n - 52) * 84, "eco", E("", true, ""));
  }
  // 16 in Business upstairs, two by two
  const lastX = rows[rows.length - 1].x;
  if (plain)
    for (let n = 81; n <= 84; n++)
      add(n, ABOVE + 1010 + (n - 81) * 102, "biz", [
        ["A", 430, 0, "L"],
        ["B", 370, 0, "L"],
        ["G", 240, 0, "R"],
        ["H", 180, 0, "R"],
      ]);
  for (const s of seats)
    s.aisle = !seats.some((o) => o.row == s.row && o.blk == s.blk && Math.abs(o.y - ay(o.a, o.x)) < Math.abs(s.y - ay(s.a, s.x)));
  if (plain) for (const s of seats) s.cloth = { first: "umber", biz: "slate", eco: "ink" }[s.cls];
  const D = [925, 1760, 3082, 4035, 5400],
    sideLav = (id, bank, name, x, y, up) => ({
      id,
      bank,
      name,
      x,
      y,
      w: 84,
      h: 104,
      up,
      way: [
        [x + 42, up ? ay(1, x + 42) : ay(0, x + 42)],
        [x + 42, y + 52],
      ],
      gap: [x + 18, up ? y + 101.5 : y - 2.5, 48, 5],
      mark: [x + 74, up ? y + 104 : y],
    }),
    mid = (id, bank, name, x, left) => ({
      id,
      bank,
      name,
      x,
      y: left ? 306 : 212,
      w: 92,
      h: 92,
      up: left,
      way: [
        [x + 46, ay(left ? 0 : 1, x + 46)],
        [x + 46, left ? 352 : 258],
      ],
      gap: [x + 22, left ? 395.5 : 209.5, 48, 5],
      mark: [x + 82, left ? 398 : 212],
    });
  const lavs = [
    sideLav("fwdL", "fwd", "forward left", 982, 490, false),
    sideLav("fwdM", "fwd", "forward left", 1070, 490, false),
    sideLav("fwdR", "fwd", "forward right", 1070, 16, true),
    mid("midA", "mid", "centre left", 2936, true),
    mid("midB", "mid", "centre right", 2936, false),
    mid("midC", "mid", "centre left", 3136, true),
    mid("midD", "mid", "centre right", 3136, false),
    mid("aftA", "afl", "aft left", 5520, true),
    mid("aftB", "aft", "aft right", 5520, false),
    mid("aftC", "afl", "aft left", 5616, true),
    mid("aftD", "aft", "aft right", 5616, false),
  ];
  if (plain)
    lavs.push({
      id: "upA",
      bank: "up",
      name: "upstairs",
      x: ABOVE + 794,
      y: 352,
      w: 88,
      h: 98,
      up: false,
      way: [
        [ABOVE + 910, 396],
        [ABOVE + 846, 402],
      ],
      gap: [ABOVE + 879.5, 372, 5, 48],
      mark: [ABOVE + 882, 430],
    });
  const posts = {},
    jumps = {},
    put = (o, k, x, y, rot) => (o[k] = { x, y, rot });
  [
    [948, 340, 0],
    [948, 270, 0],
    [1752, 330, 180],
    [1752, 280, 180],
    [1790, 305, 0],
    [3060, 305, 180],
    [4058, 330, 0],
    [4058, 280, 0],
    [4030, 360, 0],
    [4030, 250, 0],
    [1752, 230, 180],
    [948, 305, 0],
  ].forEach((p, i) => put(posts, "cc" + (i + 1), ...p));
  // (against the toilet, the partitions and the cupboards by each door, or a partition of their own)
  [
    [958, 570, 180],
    [884, 50, 0],
    [1751, 560, 0],
    [1751, 50, 0],
    [3065, 565, 0],
    [3065, 45, 0],
    [4017, 566, 0],
    [4017, 44, 0],
    [5488, 455, 180],
    [5488, 155, 180],
    [1751, 522, 0],
    [958, 532, 180],
  ].forEach((p, i) => put(jumps, "cc" + (i + 1), ...p));
  const bulk = [
    [855, 50],
    ...(jal
      ? []
      : [
          [3988, 566],
          [3988, 44],
        ]),
  ];
  if (plain) {
    put(posts, "cc13", ABOVE + 908, 214, 180);
    put(jumps, "cc13", ABOVE + 1402, 238, 180);
  }
  const galleys = [
      [984, 215, 112, 180],
      [984, 16, 82, 104],
      [1836, 200, 124, 212],
      [3905, 212, 76, 186],
      [4096, 212, 210, 186],
    ],
    { cc13, ...main } = posts;
  stations(main, galleys, D);
  if (cc13) ease({ cc13 });
  const rowsAt = (a, from, to) => rows.filter((r) => r.n >= from && r.n <= to && seats.some((s) => s.row == r.n && s.a == a)).map((r) => r.n),
    X = (n) => rows.find((r) => r.n == n).x - 29;
  const who = jal
    ? [
        ["Purser", "First", 0, 1, 8, 1],
        ["Cabin crew", "First", 1, 1, 8, 5],
        ["Cabin crew", "Business", 0, 10, 18, 10],
        ["Cabin crew", "Business", 1, 10, 18, 10],
        ["Cabin crew", "aft Business", 0, 19, 23, 19],
        ["Cabin crew", "aft Business", 1, 19, 23, 19],
        ["Cabin crew", "Economy", 0, 41, 47, 42],
        ["Cabin crew", "Economy", 1, 41, 47, 42],
        ["Cabin crew", "Economy", 0, 47, 53, 48],
        ["Cabin crew", "Economy", 1, 47, 53, 48],
        ["Cabin crew", "Business", 0, 10, 18, 15],
        ["Cabin crew", "Business", 1, 10, 18, 15],
      ]
    : std
      ? [
          ["Purser", "First", 0, 1, 7, 1],
          ["Cabin crew", "First", 1, 1, 7, 5],
          ["Cabin crew", "Business", 0, 10, 16, 10],
          ["Cabin crew", "Business", 1, 10, 16, 10],
          ["Cabin crew", "forward Economy", 0, 20, 36, 27],
          ["Cabin crew", "forward Economy", 1, 20, 36, 27],
          ["Cabin crew", "aft Economy", 0, 37, 44, 38],
          ["Cabin crew", "aft Economy", 1, 37, 44, 38],
          ["Cabin crew", "aft Economy", 0, 45, 53, 47],
          ["Cabin crew", "aft Economy", 1, 45, 53, 47],
          ["Cabin crew", "Business", 0, 10, 16, 14],
          ["Cabin crew", "Business", 1, 10, 16, 14],
        ]
      : [
          ["Purser", "First", 0, 1, 7, 1],
          ["Cabin crew", "First", 1, 1, 7, 5],
          ["Cabin crew", "Business", 0, 15, 25, 15],
          ["Cabin crew", "Business", 1, 15, 25, 15],
          ["Cabin crew", "forward Economy", 0, 27, 36, 27],
          ["Cabin crew", "forward Economy", 1, 27, 36, 27],
          ["Cabin crew", "aft Economy", 0, 37, 44, 38],
          ["Cabin crew", "aft Economy", 1, 41, 46, 41],
          ["Cabin crew", "aft Economy", 0, 45, 53, 47],
          ["Cabin crew", "aft Economy", 1, 47, 53, 47],
          ["Cabin crew", "Business", 0, 18, 25, 20],
          ["Cabin crew", "lounge and bar", 1, 1, 7, 20],
        ];
  if (plain) who.push(["Cabin crew", "upper deck", 0, 81, 84, 82]);
  const L = {
    id,
    aircraft: "b747",
    name: "Boeing 747-200",
    W,
    LEN,
    lane: 22,
    aisles: 2,
    ay,
    bend: 800,
    turns: AT.map((q) => q[0]),
    nose,
    cross: D.slice(0, 4),
    bounds: { x0: 60, x1: LEN + 570, y0: -34, y1: W + 34 },
    smoking,
    view: [50, -34, 6270, 678],
    wing: [1900, 2080, 2680, 3240, 3420, 640],
    finest: 1.8,
    end: 5500,
    rows,
    seats,
    blocked: [],
    byId: Object.fromEntries(seats.map((s) => [s.id, s])),
    ahead: jal ? 23 : std ? 16 : 7,
    front: jal ? 8 : 7,
    lavs,
    doors: D.flatMap((x, i) => [
      { id: i + 1 + "L", x, y: W, w: 107 },
      { id: i + 1 + "R", x, y: 0, w: 107 },
    ]),
    posts,
    galleys,
    jumps,
    bulk,
    firstX: rows[0].x,
    lastX,
    board: ["1L", "2L"],
    second: (x) => x > 1720 && !above(x),
    banks: {
      fwd: { x: 1024, spot: (i) => [1190 + i * 46, 445], rot: 180 },
      mid: { x: 2982, spot: (i) => [2900 - i * 46, 447], rot: 0 },
      aft: { x: 5566, spot: (i) => [5484 - i * 46, 185], rot: 0 },
      afl: { x: 5566, spot: (i) => [5484 - i * 46, 424], rot: 0 },
      ...(plain ? { up: { x: ABOVE + 840, spot: (i) => [ABOVE + 936 + i * 46, 305], rot: 180 } } : {}),
    },
    bankOf: (s) => (above(s.x) ? ["up"] : s.x < 1700 ? ["fwd"] : s.cls == "biz" || s.x < 3600 ? ["mid"] : [s.a ? "aft" : "afl", "mid"]),
    team: who.map(([role, zone, a, r0, r1, rd], i) => {
      const c = "cc" + (i + 1),
        at = [posts[c].x, posts[c].y],
        door = [
          [925, W - 76],
          [925, 90],
          [1760, W - 70],
          [1760, 90],
        ][i];
      return {
        id: c,
        role,
        zone,
        a,
        start: [X(r0), ay(a, X(r0))],
        area: [X(r0), X(r1)],
        calls: r0 > 80 ? [6500, 1e9] : r1 <= 8 ? [-1e9, jal ? 1940 : 1720] : r1 <= (jal ? 18 : std ? 16 : 25) ? [1720, 3082] : [3082, 6500],
        lav: { 0: "fwdL", 4: "midA", 8: "aftA" }[i],
        lavRot: i ? 270 : 90,
        demo: [X(rd), null],
        announce: null,
        board: (both) =>
          i == 0 || (i == 2 && both)
            ? [door, i ? "Welcoming everyone at door two" : "Welcoming everyone at the door", 90]
            : i < 11 || i == 12
              ? [[X(rd), ay(a, X(rd)) + (a ? -7 : 7)], "Helping people find their seats", 180]
              : [at, "Getting the galley ready", 0],
        bye: (both) =>
          i == 0 || (i == 2 && both)
            ? [door, "Saying goodbye at the door", "", 90]
            : [at, i > 9 ? "Tidying the galley" : "Waiting for the cabin to empty", i > 9 ? "galley" : "", posts[c].rot],
      };
    }),
    cockpit: [846, 368],
    toClean: {
      0: ["fwdL", "fwdM"],
      1: ["fwdR"],
      2: ["midA"],
      3: ["midB"],
      4: ["midC"],
      5: ["midD"],
      6: ["aftA", "aftC"],
      7: ["aftB", "aftD"],
      ...(plain ? { 12: ["upA"] } : {}),
    },
    runs: [
      { id: "f0", a: 0, home: 925, rows: rowsAt(0, 1, 8), crew: ["cc1"] },
      { id: "f1", a: 1, home: 925, rows: rowsAt(1, 1, 8), crew: ["cc2"] },
      { id: "b0", a: 0, home: 1760, rows: rowsAt(0, plain ? 10 : 15, jal ? 18 : std ? 16 : 25), crew: ["cc3", "cc11"] },
      { id: "b1", a: 1, home: 1760, rows: rowsAt(1, plain ? 10 : 15, jal ? 18 : std ? 16 : 25), crew: ["cc4", "cc12"] },
      { id: "m0", a: 0, home: 4035, rows: rowsAt(0, jal ? 19 : std ? 20 : 27, 36).reverse(), crew: ["cc5"] },
      { id: "m1", a: 1, home: 4035, rows: rowsAt(1, jal ? 19 : std ? 20 : 27, 36).reverse(), crew: ["cc6"] },
      { id: "a0", a: 0, home: 4035, rows: rowsAt(0, 37, 53), crew: ["cc7", "cc9"] },
      { id: "a1", a: 1, home: 4035, rows: rowsAt(1, 37, 53), crew: ["cc8", "cc10"] },
      ...(plain ? [{ id: "u0", a: 0, home: ABOVE + 908, rows: [81, 82, 83, 84], crew: ["cc13"] }] : []),
    ],
    // First is served by hand; and there are seats kept for the crew to rest in
    ...(plain
      ? {
          hand: ["f0", "f1", "b0", "b1", "u0", ...(jal ? ["m0", "m1"] : [])],
          welcome: true,
          names: { first: "First", biz: "Business", eco: "Economy" },
          frontName: "First and Business",
          backName: "Economy",
        }
      : {
          hand: ["f0", "f1"],
          welcome: true,
          restSeats: [
            [4130, 138],
            [4130, 90],
            [4130, 42],
            [4214, 138],
            [4214, 90],
            [4214, 42],
          ],
        }),
    stretch: (x, r, q) => {
      const d = D.reduce((b, v) => (Math.abs(v - x) < Math.abs(b - x) ? v : b));
      return { to: [d - 18 + r * 36, q < 0.5 ? 70 + r * 40 : W - 110 + r * 40], face: q < 0.5 ? 270 : 90, door: "nearest" };
    },
    cater: [
      { door: "2R", name: "forward", n: 9, few: 4, at: [1752, 250], rot: 180 },
      { door: "4R", name: "aft", n: 14, few: 6, at: [4050, 260], rot: 0 },
    ],
    upper: plain
      ? { stairs: [846, 305], foot: [846, 368], head: [905, 305], cockpit: [600, 305], seats: [], ahead: [ABOVE + 905, 305] }
      : { ...UPPER, stairs: [846, 305], foot: [846, 368] },
  };
  return ways(L);
}
// Upstairs, over the same x: the flight deck, the spiral stairs, and the lounge and bar with its eight swivel chairs, for First
const UPPER = {
  y0: 140,
  y1: 470,
  x0: 250,
  x1: 1420,
  stairs: [850, 305],
  foot: [850, 372],
  head: [905, 305],
  cockpit: [600, 305],
  seats: [
    [985, 420, 235],
    [1105, 432, 270],
    [1225, 420, 300],
    [1335, 395, 200],
    [985, 190, 125],
    [1105, 178, 90],
    [1225, 190, 60],
    [1335, 215, 160],
  ].map(([x, y, rot]) => ({ x, y, rot })),
  bar: [1150, 305],
};
// Ways through the cabin, by its aisles and the places where one can cross between them
function ways(L) {
  const { ay, aisles, cross } = L;
  // the aisle nearest to a place
  L.near = (x, y) => (aisles == 1 || above(x) || Math.abs(y - ay(0, x)) <= Math.abs(y - ay(1, x)) ? 0 : 1);
  L.inAisle = (p) => Math.abs(p.y - ay(L.near(p.x, p.y), p.x)) < L.lane;
  // along one aisle, which bends where the aircraft narrows
  const along = (a, x0, x1) => {
    const out = [],
      bend = L.bend || -1e9,
      dir = Math.sign(x1 - x0);
    if (L.turns) for (const x of dir > 0 ? L.turns : [...L.turns].reverse()) if ((x - x0) * dir > 4 && (x1 - x) * dir > 4) out.push([x, ay(a, x)]);
    if (Math.min(x0, x1) < bend) for (let x = x0 + dir * 70; (x1 - x) * dir > 20; x += dir * 70) if (x < bend + 70) out.push([x, ay(a, x)]);
    return [...out, [x1, ay(a, x1)]];
  };
  // from one place in an aisle to another, crossing over if it is the other aisle
  L.go = (a0, x0, a1, x1) => {
    // (by the stairs: a point with a third number is on the other deck, and one is there at once)
    if (above(x0) != above(x1)) {
      const { foot, ahead } = L.upper;
      return above(x1)
        ? [...L.go(a0, x0, 0, foot[0]), [...foot], [...ahead, 1], ...along(0, ahead[0], x1)]
        : [...along(0, x0, ahead[0]), [...foot, 1], [foot[0], ay(0, foot[0])], ...L.go(0, foot[0], a1, x1)];
    }
    if (a0 == a1) return along(a1, x0, x1);
    const c = cross.reduce((b, x) => (Math.abs(x0 - x) + Math.abs(x1 - x) < Math.abs(x0 - b) + Math.abs(x1 - b) ? x : b), cross[0]);
    return [...along(a0, x0, c), [c, ay(a1, c)], ...along(a1, c, x1)];
  };
  // from anywhere to anywhere; a is the aisle to come by
  L.to = (p, x, y, a = L.near(x, y)) => {
    const a0 = L.near(p.x, p.y),
      off = Math.abs(p.y - ay(a0, p.x)) > 2,
      there = Math.abs(y - ay(a, x)) <= 2;
    if (aisles == 1)
      return [...(off && Math.abs(p.x - x) > 30 ? [[p.x, ay(0, p.x)]] : []), ...(!there && Math.abs(p.x - x) > 2 ? [[x, ay(0, x)]] : []), [x, y]];
    if (Math.abs(p.x - x) < 30 && a0 == a && !there) return [[x, y]];
    return [...(off ? [[p.x, ay(a0, p.x)]] : []), ...L.go(a0, p.x, a, x), ...(there ? [] : [[x, y]])];
  };
  // to a seat, from the aisle beside it
  L.home = (p, s) => {
    const a0 = L.near(p.x, p.y);
    return [...(L.inAisle(p) ? [] : [[p.x, ay(a0, p.x)]]), ...L.go(a0, p.x, s.a, s.x - 29), [s.x - 29, s.y], [s.x, s.y]];
  };
  return L;
}
// The aircraft people smoked on, and how much of each class at the back of it. In the 767-200 it is what TWA printed on its seat map: one row of three in
// First, 11 to 14 of the nine numbers in Ambassador Class, and 30 to 37 of the twenty in Coach. For the A320 British Airways' map of March 1992 only says
// that it "will generally be permitted in seat rows at the rear of each cabin": here the last third
const SMOKED = {
  b747: () => 0,
  cv990: (cls) => (cls == "eco" ? 0.4 : 0.34),
  b762: (cls, n) => (cls == "eco" ? 0.4 : n < 4 ? 0.34 : 0.45),
  a320: () => 0.34,
};
export const smokable = (id) => (LAYOUTS[id]?.aircraft || "a320") in SMOKED;
export function layout(id = FIRST, smoking = false) {
  if (!LAYOUTS[id]) id = FIRST;
  const kind = LAYOUTS[id].aircraft || "a320",
    L = LAYOUTS[id].built ? ways(build(id)) : kind == "b747" ? b747(id, smoking) : FAMILY[kind] ? a320(id) : ways(b777(id, kind));
  if (smoking && smokable(id) && kind != "b747") {
    L.smoking = true;
    for (const cls of new Set(L.rows.map((r) => r.cls))) {
      const rows = L.rows.filter((r) => r.cls == cls),
        last = new Set(rows.slice(-Math.max(1, Math.round(rows.length * SMOKED[kind](cls, rows.length)))).map((r) => r.n));
      for (const s of L.seats) if (last.has(s.row)) s.smoke = true;
    }
  }
  // (and a film for everybody, where there was one)
  L.screens = kind == "b747" || (kind == "b762" && smoking) ? screensOf(L) : [];
  return L;
}
// Where the screens hang: ahead of the first row of each part of the cabin that has rows of its own. [{ x, lamp, to }], lamp being where the projector is
function screensOf(L) {
  const rows = L.rows
      .filter((r) => r.x < 6500)
      .map((r) => ({ x: r.x, cls: r.cls }))
      .sort((a, b) => a.x - b.x),
    out = [];
  let part = null;
  const pitch = {};
  rows.forEach((r, i) => {
    const q = rows[i - 1];
    if (q?.cls == r.cls) pitch[r.cls] = Math.min(pitch[r.cls] || 999, r.x - q.x);
  });
  for (const r of rows) {
    if (!part || r.cls != part.cls || r.x - part.to > pitch[r.cls] * 1.5) out.push((part = { x: r.x - 62, cls: r.cls, to: r.x }));
    else part.to = r.x;
  }
  // (on the wall ahead of the seats in the middle, which is behind the galley or the toilets where those come first)
  return out
    .filter((q) => q.to - q.x > 130)
    .map((q) => {
      const mid = L.seats.filter((s) => Math.abs(s.y - L.W / 2) < 62 && s.x > q.x && s.x <= q.to).map((s) => s.x),
        x = mid.length ? Math.min(...mid) - 62 : q.x;
      return { ...q, x, lamp: x + Math.max(190, Math.min(480, (q.to - x) * 0.6)) };
    });
}
