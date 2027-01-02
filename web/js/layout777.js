// British Airways' 777s from its seat maps, in centimetres like the others: 590 wide with two aisles, x from the nose. Both have the same
// parts, further apart in the longer one: First, Club Suites that face half sideways with a door to each, World Traveller Plus, World Traveller
import { stations } from "./fleet.js";

const W = 590;
const between = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const PLAN = {
  // 8 in First, 76 in Club, 40 in World Traveller Plus and 132 in World Traveller, with nine toilets and five doors a side
  b77w: {
    name: "Boeing 777-300",
    LEN: 6300,
    doors: [640, 1705, 3290, 4640, 5975],
    cross: [605, 1705, 3290, 4697, 5990],
    club: [
      [5, 7, 1265, 7, 7],
      [8, 18, 2068, 17, 17],
      [19, 24, 3425, 23, 23],
    ],
    plus: [30, 34, 4125],
    eco: [40, 53, 4775, [40, 49], [50, 53]],
    lavs: { mid: 1866, sides: [1866, 1866], door: 4555, aft: 6045 },
    wing: [2500, 2680, 3280, 3760, 3975, 640],
    split: { fwd: [1, 7], club: [8, 24], plus: [30, 34], eco: [40, 46], aft: [47, 53] },
    crew: 14,
    floor: [
      [440, 325],
      [1600, 370],
      [3238, 104],
      [4552, 164],
      [5838, 470],
    ],
    walls: [1165, 3232, 3348, 4050],
    galleys: [
      [1552, 197, 98, 196],
      [1762, 197, 100, 196],
      [1772, 470, 90, 112],
      [1772, 8, 90, 112],
      [5845, 197, 100, 196],
    ],
    closets: [
      [1560, 480, 36, 104],
      [1560, 6, 36, 104],
    ],
  },
  // 8 in First, 49 in Club, 40 in World Traveller Plus and 140 in World Traveller, with eight toilets and four doors a side
  b772: {
    name: "Boeing 777-200",
    LEN: 5300,
    doors: [640, 1725, 3540, 4975],
    cross: [605, 1725, 3597, 4990],
    club: [
      [5, 8, 1265, 7, 8, 7],
      [9, 17, 1985, 17, 17],
    ],
    plus: [20, 24, 3025],
    eco: [25, 40, 3675, [26, 35], [36, 39]],
    lavs: { mid: 1785, sides: [1785, null], door: 3455, aft: 5045 },
    wing: [2060, 2240, 2800, 3260, 3430, 640],
    split: { fwd: [1, 8], club: [9, 17], plus: [20, 24], eco: [25, 32], aft: [33, 40] },
    crew: 12,
    floor: [
      [440, 325],
      [1660, 230],
      [3452, 164],
      [4905, 400],
    ],
    walls: [1165, 2950],
    galleys: [
      [1570, 197, 95, 196],
      [1562, 474, 92, 108],
      [1785, 8, 100, 112],
    ],
    closets: [[4908, 215, 26, 160]],
  },
};
// how far the sides have come in towards the tail at x
export const taper = (LEN, x) => (x > LEN - 900 ? 32 * ((x - LEN + 900) / 575) ** 2.6 : 0);
export function b777(id, kind) {
  const P = PLAN[kind],
    { LEN, doors: D } = P,
    rows = [],
    seats = [],
    first = P.eco[2],
    turn = [P.lavs.door + 20, first - 78];
  const ay = (a, x) => {
    const k = Math.max(0, Math.min(1, (x - turn[0]) / (turn[1] - turn[0]))),
      y = 435 - 21.5 * k;
    return a ? W - y : y;
  };
  // the last row of each part does not go all the way back; a suite is a bed
  const fixed = [P.eco[1], P.eco[4][1]];
  const add = (n, x, cls, list) => {
    rows.push({ n, x, cls, exit: false, fixed: fixed.includes(n) });
    for (const [l, y0, a, blk, dx = 0, rot = 180] of list) {
      const side = blk == "L" ? 1 : blk == "R" ? -1 : 0,
        y = y0 - side * taper(LEN, x);
      seats.push({
        id: n + l,
        row: n,
        l,
        x: x + dx,
        y,
        cls,
        exit: false,
        fixed: fixed.includes(n),
        a,
        side: y > ay(a, x) ? 1 : -1,
        blk,
        rot,
        suite: rot != 180,
        window: l == "A" || l == "K",
        aisle: false,
        middle: false,
        bank: [],
      });
    }
  };
  const pod = (t, dx, all = "AEFK") =>
    [
      ["A", 508, 0, "L", dx, 180 - t],
      ["E", 358, 0, "M0", 0, 180 + t],
      ["F", 232, 1, "M1", 0, 180 - t],
      ["K", 82, 1, "R", dx, 180 + t],
    ].filter((s) => all.includes(s[0]));
  add(1, 878, "first", pod(12, 0));
  add(2, 1084, "first", pod(12, 0));
  for (const [n0, n1, x, lastA, lastK, lastE = n1] of P.club)
    for (const n of between(n0, n1))
      add(
        n,
        x + (n - n0) * (n0 == 5 ? 112 : 110),
        "biz",
        pod(30, n0 == 5 ? 0 : n0 == 19 ? 55 : 42, (n <= lastA ? "A" : "") + (n <= lastE ? "EF" : "") + (n <= lastK ? "K" : "")),
      );
  for (const n of between(P.plus[0], P.plus[1]))
    add(n, P.plus[2] + (n - P.plus[0]) * 97, "plus", [
      ["A", 550, 0, "L"],
      ["B", 494, 0, "L"],
      ["D", 379, 0, "M0"],
      ["E", 323, 0, "M0"],
      ["F", 267, 1, "M1"],
      ["G", 211, 1, "M1"],
      ["J", 96, 1, "R"],
      ["K", 40, 1, "R"],
    ]);
  const [e0, e1, ex, three, two] = P.eco,
    is = (n, [a, b]) => n >= a && n <= b;
  for (const n of between(e0, e1))
    add(n, ex + (n - e0) * 78.7, "eco", [
      ...(is(n, three)
        ? [
            ["A", 556, 0, "L"],
            ["B", 508, 0, "L"],
            ["C", 460, 0, "L"],
          ]
        : is(n, two)
          ? [
              ["A", 549, 0, "L"],
              ["B", 501, 0, "L"],
            ]
          : []),
      ["D", 367, 0, "M0"],
      ["E", 319, 0, "M0"],
      ["F", 271, 1, "M1"],
      ["G", 223, 1, "M1"],
      ...(is(n, three)
        ? [
            ["H", 130, 1, "R"],
            ["J", 82, 1, "R"],
            ["K", 34, 1, "R"],
          ]
        : is(n, two)
          ? [
              ["J", 89, 1, "R"],
              ["K", 41, 1, "R"],
            ]
          : []),
    ]);
  for (const s of seats)
    s.aisle = !seats.some((o) => o.row == s.row && o.blk == s.blk && Math.abs(o.y - ay(o.a, o.x)) < Math.abs(s.y - ay(s.a, s.x)));

  // the toilets: by the first door, each side of the centre and against the sides behind the second, by the door ahead of World Traveller, and in the tail
  const V = P.lavs,
    centre = (id, bank, x, left) => ({
      id,
      bank,
      name: `centre ${left ? "left" : "right"}`,
      x,
      y: left ? 296 : 197,
      w: 104,
      h: 97,
      up: left,
      way: [
        [x + 52, ay(left ? 0 : 1, x + 52)],
        [x + 52, left ? 344 : 246],
      ],
      gap: [x + 28, left ? 390.5 : 194.5, 48, 5],
      mark: [x + 92, left ? 393 : 197],
    }),
    edge = (id, bank, x, left) => ({
      id,
      bank,
      name: left ? "left" : "right",
      x,
      y: left ? 470 : 8,
      w: 104,
      h: 112,
      up: !left,
      way: [
        [x + 52, ay(left ? 0 : 1, x + 52)],
        [x + 52, left ? 526 : 64],
      ],
      gap: [x + 28, left ? 467.5 : 117.5, 48, 5],
      mark: [x + 92, left ? 470 : 120],
    }),
    tail = (id, left) => ({
      id,
      bank: "aft",
      name: `aft ${left ? "left" : "right"}`,
      x: V.aft,
      y: left ? 440 : 68,
      w: 110,
      h: 82,
      up: !left,
      way: [
        [V.aft - 34, left ? 478 : 112],
        [V.aft + 52, left ? 478 : 112],
      ],
      gap: [V.aft - 2.5, left ? 454 : 88, 5, 48],
      mark: [V.aft, left ? 510 : 80],
    });
  const lavs = [
    {
      id: "fwd",
      bank: "fwd",
      name: "forward",
      x: 451,
      y: 398,
      w: 104,
      h: 112,
      ahead: true,
      way: [
        [596, 455],
        [505, 455],
      ],
      gap: [552.5, 431, 5, 48],
      mark: [555, 487],
    },
    centre("midA", "mid", V.mid, true),
    centre("midB", "mid", V.mid, false),
    ...(V.sides[0] ? [edge("midL", "mid", V.sides[0], true)] : []),
    ...(V.sides[1] ? [edge("midR", "mid", V.sides[1], false)] : []),
    centre("doorA", "door", V.door, true),
    centre("doorB", "door", V.door, false),
    tail("aftL", true),
    tail("aftR", false),
  ];

  const posts = {},
    jumps = {},
    put = (o, list) => list.slice(0, P.crew).forEach(([x, y, rot], i) => (o["cc" + (i + 1)] = { x, y, rot })),
    g2 = D[1],
    end = D.at(-1),
    wt = D.at(-2);
  put(posts, [
    [596, 220, 180],
    [596, 266, 180],
    [g2 - 25, 335, 180],
    [g2 - 25, 255, 180],
    [g2 + 27, 335, 0],
    [g2 + 27, 255, 0],
    [end - 2, 330, 180],
    [end - 2, 260, 180],
    ...[398, 357, 234, 193, 316, 275].map((y) => [end + 38, y, 0]),
  ]);
  const galleys = [
    [451, 60, 104, 128],
    [451, 190, 74, 92],
    [662, 236, 40, 118],
    ...P.galleys.map((g) => g.slice(0, 4)),
    [P.lavs.aft - 6, 346, 236, 90],
    [P.lavs.aft - 6, 154, 236, 90],
  ];
  stations(posts, galleys, D);
  // (against the cupboards and partitions by each door, or a partition of their own: bulk)
  const five = D.length > 4;
  put(jumps, [
    [700, 545, 180],
    [700, 45, 180],
    ...(five
      ? [
          [g2 - 85, 560, 0],
          [g2 - 85, 30, 0],
        ]
      : [
          [g2 - 47, 556, 0],
          [g2 - 47, 34, 0],
        ]),
    [wt - 58, 560, 0],
    [wt - 58, 30, 0],
    [end - 66, 530, 0],
    [end - 66, 60, 0],
    [end - 66, 490, 0],
    [end - 66, 100, 0],
    ...(five
      ? [
          [3261, 562, 0],
          [3261, 28, 0],
          [3319, 520, 180],
          [3319, 70, 180],
        ]
      : [
          [700, 507, 180],
          [700, 83, 180],
        ]),
  ]);
  const bulk = [
    [729, 545],
    [729, 45],
    ...(five
      ? []
      : [
          [g2 - 76, 34],
          [729, 507],
          [729, 83],
        ]),
    [wt - 87, 560],
    [wt - 87, 30],
    ...[530, 60, 490, 100].map((y) => [end - 95, y]),
  ];
  // (the trolleys all come from the galleys in the tail, and work their way back to them)
  const X = (n) => rows.find((r) => r.n >= n).x - 29,
    rowsAt = (a, [from, to]) => rows.filter((r) => r.n >= from && r.n <= to && seats.some((s) => s.row == r.n && s.a == a)).map((r) => r.n),
    Q = P.split,
    half = ([a, b]) => Math.round((a + b) / 2);
  const parts = [
    ["First", Q.fwd, 0],
    ["First and Club", Q.fwd, 1],
    ["Club", Q.club, 0],
    ["Club", Q.club, 1],
    ["Club", [half(Q.club), Q.club[1]], 0],
    ["Club", [half(Q.club), Q.club[1]], 1],
    ["World Traveller Plus", Q.plus, 0],
    ["World Traveller Plus", Q.plus, 1],
    ["World Traveller", Q.eco, 0],
    ["World Traveller", Q.eco, 1],
    ["aft World Traveller", Q.aft, 0],
    ["aft World Traveller", Q.aft, 1],
    ["aft World Traveller", [half(Q.aft), Q.aft[1]], 0],
    ["aft World Traveller", [half(Q.aft), Q.aft[1]], 1],
  ].slice(0, P.crew);
  const r3 = P.cross.at(-1),
    run = (id, a, home, part, crew, turned) => ({
      id: id + a,
      a,
      home,
      rows: turned ? rowsAt(a, part).reverse() : rowsAt(a, part),
      crew: crew.filter((c) => +c.slice(2) <= P.crew),
    });
  return {
    id,
    aircraft: kind,
    name: P.name,
    W,
    LEN,
    lane: 22,
    aisles: 2,
    ay,
    turns: turn,
    cross: P.cross,
    bounds: { x0: -30, x1: LEN + 640, y0: -34, y1: W + 34 },
    smoking: false,
    view: [-60, -34, LEN + 740, W + 68],
    wing: P.wing,
    finest: 1.8,
    suites: true,
    fit: P,
    pilots: [
      [285, 352],
      [285, 238],
    ],
    end: end - 60,
    rows,
    seats,
    blocked: [],
    byId: Object.fromEntries(seats.map((s) => [s.id, s])),
    ahead: Q.club[1],
    front: 2,
    lavs,
    doors: D.flatMap((x, i) => {
      const k = taper(LEN, x);
      return [
        { id: i + 1 + "L", x, y: W - k, w: 107, in: k },
        { id: i + 1 + "R", x, y: 0, w: 107, in: k },
      ];
    }),
    posts,
    galleys,
    jumps,
    bulk,
    firstX: rows[0].x,
    lastX: rows.at(-1).x,
    board: ["1L", "2L"],
    second: (x) => x > g2,
    banks: {
      fwd: { x: 505, spot: (i) => [690 + i * 46, 435], rot: 180 },
      mid: { x: V.mid + 52, spot: (i) => [V.mid + 142 + i * 46, 435], rot: 180 },
      door: { x: V.door + 52, spot: (i) => [V.door - 24 - i * 46, 435], rot: 0 },
      aft: { x: V.aft + 50, spot: (i) => [end - 28 - i * 46, 413.5], rot: 0 },
    },
    bankOf: (s) =>
      s.cls == "first" ? ["fwd"] : s.cls == "biz" ? ["mid"] : s.cls == "plus" ? ["door"] : s.x < first + 420 ? ["door", "aft"] : ["aft", "door"],
    team: parts.map(([zone, [n0, n1], a], i) => {
      const c = "cc" + (i + 1),
        at = [posts[c].x, posts[c].y],
        hello = { 0: D[0], 2: g2 }[i],
        mid = X(half([n0, n1])),
        helps = i < 12 && i != 1;
      return {
        id: c,
        role: i ? "Cabin crew" : "Cabin manager",
        zone,
        a,
        start: [mid, ay(a, mid)],
        area: [X(n0), X(n1)],
        calls: i < 2 ? [-1e9, g2] : i < 6 ? [g2, X(Q.plus[0]) - 40] : i < 8 ? [X(Q.plus[0]) - 40, wt] : [wt, 1e9],
        lav: { 0: "fwd", 2: "midA", 6: "doorA", 8: "aftL" }[i],
        lavRot: i == 0 ? 180 : i == 8 ? 0 : 270,
        demo: [mid, null],
        announce: null,
        board: (both) =>
          hello && (i == 0 || both)
            ? [[hello, W - 74], i ? "Welcoming everyone at door two" : "Welcoming everyone at the door", 90]
            : helps
              ? [[mid, ay(a, mid) + (a ? -7 : 7)], "Helping people find their seats", 180]
              : [at, "Getting the galley ready", posts[c].rot],
        bye: (both) =>
          hello && (i == 0 || both)
            ? [[hello, W - 74], "Saying goodbye at the door", "", 90]
            : [at, i % 3 ? "Waiting for the cabin to empty" : "Tidying the galley", i % 3 ? "" : "galley", posts[c].rot],
      };
    }),
    cockpit: [430, 310],
    toClean: {
      0: ["fwd"],
      1: ["midB", ...(V.sides[1] ? ["midR"] : [])],
      2: ["midA", ...(V.sides[0] ? ["midL"] : [])],
      3: ["doorB"],
      4: ["doorA"],
      6: ["aftL"],
      7: ["aftR"],
    },
    runs: [0, 1].flatMap((a) => [
      run("f", a, 640, Q.fwd, ["cc" + (1 + a)]),
      run("c", a, g2, Q.club, ["cc" + (3 + a), "cc" + (5 + a)]),
      run("w", a, r3, Q.plus, ["cc" + (7 + a)]),
      run("e", a, r3, Q.eco, ["cc" + (9 + a)]),
      run("t", a, r3, Q.aft, ["cc" + (11 + a), "cc" + (13 + a)]),
    ]),
    hand: ["f0", "f1", "c0", "c1"],
    bunk: [end + 34, 295],
    welcome: true,
    stretch: (x, r, q) => {
      const d = D.reduce((b, v) => (Math.abs(v - x) < Math.abs(b - x) ? v : b));
      return { to: [d - 18 + r * 36, q < 0.5 ? 74 + r * 36 : W - 110 + r * 36], face: q < 0.5 ? 270 : 90, door: "nearest" };
    },
    cater: [
      { door: "2R", name: "forward", n: 9, few: 4, at: [g2, 250], rot: 180 },
      { door: D.length + "R", name: "aft", n: kind == "b77w" ? 14 : 12, few: 6, at: [end + 30, 250], rot: 0 },
    ],
  };
}
