// The aircraft that are built from a short description of their cabin, from the front to the back: doors, what stands between the rows, and
// the rows themselves. Everything else follows from it: where the aisles run, who works where, where one queues, and how it is drawn.
//   { d: 1 }                a pair of doors, with the way across between them
//   { m: { L, C, R } }      what stands on the left, in the centre and on the right: "lav", "lav2" (two, back to back), "gal" and "clo", with its length
//   { w: 1 }                a partition, and { g: 56 } room to stretch out behind it
//   { r: [from, to], cls, p, s }   rows, how far apart in cm, and the seats across, with a dash for each aisle; at has the rows that differ

const from = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const SPACE = { first: 84, biz: 60, plus: 56, eco: 48 };
// what they have in common by aircraft: how wide and long, where the cabin begins, how far the nose and the tail narrow, the wing, and the hold
const FRAMES = {
  // (the 145 with 3.54 m less of it: 2.02 ahead of the wing and the rest behind)
  e135: {
    name: "Embraer 135",
    W: 210,
    LEN: 1606,
    start: 262,
    nose: 430,
    tail: [360, 34],
    wing: [798, 878, 1088, 1278, 1298, 420],
    crewed: 1,
    holds: [["aft", "Baggage hold", "1", 1200, 1526, 1352, 104]],
    gear: 1128,
    finest: 2.6,
  },
  e145: {
    name: "Embraer 145",
    W: 210,
    LEN: 1960,
    start: 262,
    nose: 430,
    tail: [360, 34],
    wing: [1000, 1080, 1290, 1480, 1500, 420],
    crewed: 1,
    holds: [["aft", "Baggage hold", "1", 1540, 1880, 1700, 104]],
    gear: 1330,
    finest: 2.6,
  },
  e170: {
    name: "Embraer 170",
    W: 274,
    LEN: 2130,
    start: 300,
    nose: 500,
    tail: [420, 42],
    wing: [820, 930, 1090, 1330, 1370, 460],
    holds: [
      ["fwd", "Forward hold", "1", 470, 790, 620, 110],
      ["aft", "Aft hold", "2", 1400, 1820, 1660, 110],
    ],
    gear: 1290,
    finest: 2.6,
  },
  e175: {
    name: "Embraer 175",
    W: 274,
    LEN: 2308,
    start: 300,
    nose: 500,
    tail: [420, 42],
    wing: [900, 1010, 1170, 1410, 1450, 460],
    holds: [
      ["fwd", "Forward hold", "1", 470, 870, 660, 110],
      ["aft", "Aft hold", "2", 1480, 1990, 1820, 110],
    ],
    gear: 1370,
    finest: 2.6,
  },
  e190: {
    name: "Embraer 190",
    W: 274,
    LEN: 2770,
    start: 300,
    nose: 500,
    tail: [440, 42],
    wing: [1080, 1200, 1400, 1680, 1720, 500],
    holds: [
      ["fwd", "Forward hold", "1", 470, 1050, 720, 110],
      ["aft", "Aft hold", "2", 1760, 2440, 2230, 110],
    ],
    gear: 1640,
    finest: 2.6,
  },
  e195: {
    name: "Embraer 195",
    W: 274,
    LEN: 3011,
    start: 300,
    nose: 500,
    tail: [440, 42],
    wing: [1200, 1320, 1520, 1800, 1840, 500],
    holds: [
      ["fwd", "Forward hold", "1", 470, 1170, 780, 110],
      ["aft", "Aft hold", "2", 1880, 2680, 2440, 110],
    ],
    gear: 1760,
    finest: 2.6,
  },
  // (Convair's figures: a cabin of 30.10 m by 3.25 m, two pairs of doors, and a wing with a root of 10.26 m and pods behind it. engineer: a third at the controls)
  cv990: {
    name: "Convair 990A",
    W: 325,
    LEN: 3356,
    start: 330,
    nose: 580,
    tail: [560, 46],
    wing: [1290, 1420, 1720, 2420, 2450, 460],
    pods: true,
    engineer: true,
    holds: [
      ["fwd", "Forward hold", "1", 560, 1230, 800, 130],
      ["aft", "Aft hold", "2", 2390, 3020, 2620, 130],
    ],
    gear: 2170,
    finest: 2.6,
  },
  b763: {
    name: "Boeing 767-300",
    W: 472,
    LEN: 4560,
    start: 420,
    nose: 700,
    tail: [760, 84],
    wing: [1720, 1900, 2350, 2760, 2900, 600],
    can: [160, 186, 176, "DPE"],
    holds: [
      ["fwd", "Forward hold", "1 and 2", 860, 1660, 1040, 178],
      ["aft", "Aft hold", "3 and 4", 2960, 3780, 3620, 178],
      ["bulk", "Bulk hold", "5", 3810, 4120, 3980, 100],
    ],
    gear: 2690,
    finest: 1.8,
  },
  // (the 300 with 6.43 m less of it: 3.07 ahead of the wing and the rest behind)
  b762: {
    name: "Boeing 767-200",
    W: 472,
    LEN: 3917,
    start: 420,
    nose: 700,
    tail: [760, 84],
    wing: [1413, 1593, 2043, 2453, 2593, 600],
    can: [160, 186, 176, "DPE"],
    holds: [
      ["fwd", "Forward hold", "1 and 2", 860, 1400, 1040, 178],
      ["aft", "Aft hold", "3 and 4", 2640, 3160, 3000, 178],
      ["bulk", "Bulk hold", "5", 3190, 3480, 3340, 100],
    ],
    gear: 2383,
    finest: 1.8,
  },
  a346: {
    name: "Airbus A340-600",
    W: 528,
    LEN: 6420,
    start: 430,
    nose: 760,
    tail: [900, 96],
    wing: [2560, 2740, 3300, 3780, 3940, 640],
    can: [160, 210, 202, "AKE"],
    holds: [
      ["fwd", "Forward hold", "1 and 2", 900, 2500, 1080, 270],
      ["aft", "Aft hold", "3 and 4", 4020, 5360, 5200, 270],
      ["bulk", "Bulk hold", "5", 5400, 5800, 5560, 112],
    ],
    gear: 3680,
    finest: 1.8,
  },
  // (the A340-600 with 11.67 m less of it: 5.87 ahead of the wing, 1.60 where the wing is, and the rest behind; and four pairs of doors)
  a339: {
    name: "Airbus A330-900",
    W: 528,
    LEN: 5253,
    start: 430,
    nose: 760,
    tail: [900, 96],
    wing: [1973, 2140, 2640, 3040, 3190, 700],
    can: [160, 210, 202, "AKE"],
    holds: [
      ["fwd", "Forward hold", "1 and 2", 900, 1910, 1080, 270],
      ["aft", "Aft hold", "3 and 4", 3270, 4200, 4040, 270],
      ["bulk", "Bulk hold", "5", 4240, 4640, 4400, 112],
    ],
    gear: 2930,
    finest: 1.8,
  },
  b772: {
    name: "Boeing 777-200",
    W: 590,
    LEN: 5300,
    start: 440,
    nose: 800,
    tail: [900, 102],
    wing: [2060, 2240, 2800, 3260, 3430, 640],
    can: [160, 246, 236, "AKE"],
    finest: 1.8,
  },
  b77w: {
    name: "Boeing 777-300",
    W: 590,
    LEN: 6300,
    start: 440,
    nose: 800,
    tail: [900, 102],
    wing: [2500, 2680, 3280, 3760, 3975, 640],
    can: [160, 246, 236, "AKE"],
    finest: 1.8,
  },
};
const BUSINESS = { biz: "Business" };
const SMALL = [
  { m: { L: ["clo:40"], R: ["gal:62"] } },
  { d: 1 },
  { r: [1, 13], cls: "eco", p: 79, s: "A-BC", at: { 1: "A-" }, exit: [9] },
  { m: { L: ["clo:60"], R: ["lav:96"] } },
];
// The cabins. name is what it is called in the list, cloth what the seats are covered in, runs who serves which rows: [id, first and last row,
// the door they come from, by hand or not], for each aisle
export const CABINS = {
  // 37 seats: one by itself at the front, and then twelve rows with one on the left and two on the right
  e135: { aircraft: "e135", name: "Standard", cloth: { eco: "ink" }, parts: SMALL, runs: [["all", 1, 13, 1]] },
  // South Africa's Airlink has the same 37, with packets of things to eat and a drink instead of trays. What its seats look like is a guess
  link135: {
    aircraft: "e135",
    name: "Airlink",
    cloth: { eco: "coal" },
    packets: ["a bag of crisps", "a bag of nuts", "a bag of dried fruit"],
    parts: SMALL,
    runs: [["all", 1, 13, 1]],
  },
  // 50 seats with one on the left and two on the right, a galley at the front and the toilet at the back; and one cabin crew
  e145: {
    aircraft: "e145",
    name: "Standard",
    cloth: { eco: "ink" },
    parts: [
      { m: { L: ["clo:40"], R: ["gal:62"] } },
      { d: 1 },
      { r: [1, 17], cls: "eco", p: 79, s: "A-BC", at: { 1: "A-B" }, exit: [11] },
      { m: { L: ["clo:60"], R: ["lav:96"] } },
    ],
    runs: [["all", 1, 17, 1]],
  },
  // Embraer's own standard cabins: one class at 32 inches
  e170: {
    aircraft: "e170",
    name: "Standard",
    cloth: { eco: "ink" },
    parts: [
      { m: { L: ["lav:88"], R: ["gal:88"] } },
      { d: 1 },
      { r: [1, 18], cls: "eco", p: 81, s: "AB-CD" },
      { m: { L: ["lav:92"], R: [] } },
      { d: 2 },
      { m: { L: ["gal:86"], R: ["gal:86"] } },
    ],
    runs: [
      ["fwd", 1, 9, 1],
      ["aft", 10, 18, 2],
    ],
  },
  e175: {
    aircraft: "e175",
    name: "Standard",
    cloth: { eco: "ink" },
    parts: [
      { m: { L: ["lav:88"], R: ["gal:88"] } },
      { d: 1 },
      { r: [1, 20], cls: "eco", p: 81, s: "AB-CD", at: { 20: "-CD" } },
      { m: { L: ["lav:92"], R: [] }, back: 60 },
      { d: 2 },
      { m: { L: ["gal:86"], R: ["gal:86"] } },
    ],
    runs: [
      ["fwd", 1, 10, 1],
      ["aft", 11, 20, 2],
    ],
  },
  e175two: {
    aircraft: "e175",
    name: "Two classes",
    names: { biz: "First" },
    cloth: { biz: "pale", eco: "ink" },
    parts: [
      { m: { L: ["lav:88"], R: ["gal:88"] } },
      { d: 1 },
      { r: [1, 4], cls: "biz", p: 92, s: "A-CD" },
      { r: [6, 21], cls: "eco", p: 79, s: "AB-CD" },
      { m: { L: ["lav:92"], R: [] } },
      { d: 2 },
      { m: { L: ["gal:86"], R: ["gal:86"] } },
    ],
    runs: [
      ["fwd", 1, 4, 1, "hand"],
      ["aft", 6, 21, 2],
    ],
  },
  e190: {
    aircraft: "e190",
    name: "Standard",
    cloth: { eco: "ink" },
    parts: [
      { m: { L: ["lav:88"], R: ["gal:88"] } },
      { d: 1 },
      { r: [1, 25], cls: "eco", p: 81, s: "AB-CD", at: { 25: "-CD" }, exit: [12] },
      { m: { L: ["lav:92"], R: [] }, back: 60 },
      { d: 2 },
      { m: { L: ["gal:86"], R: ["gal:86"] } },
    ],
    runs: [
      ["fwd", 1, 12, 1],
      ["aft", 13, 25, 2],
    ],
  },
  e195: {
    aircraft: "e195",
    name: "Standard",
    cloth: { eco: "ink" },
    parts: [
      { m: { L: ["lav:88"], R: ["gal:88"] } },
      { d: 1 },
      { r: [1, 29], cls: "eco", p: 80, s: "AB-CD", exit: [13] },
      { m: { L: ["lav:92"], R: [] } },
      { d: 2 },
      { m: { L: ["gal:86"], R: ["gal:86"] } },
    ],
    runs: [
      ["fwd", 1, 14, 1],
      ["aft", 15, 29, 2],
      ["aft2", 0, 0, 2],
    ],
  },
  // The narrow four-engined one of 1962, with two on the left and three on the right. carried: the aisle was too narrow for trolleys, and the trays were
  // brought from the galley by hand, a row at a time. Here all in one class, 121 of them, 34 inches apart
  cv990: {
    aircraft: "cv990",
    name: "Standard",
    cloth: { eco: "ink" },
    carried: true,
    parts: [
      { m: { L: ["lav:104", "clo:90"], R: ["gal:194"] } },
      { d: 1 },
      { m: { L: ["clo:100"], R: ["clo:100"] } },
      { r: [1, 25], cls: "eco", p: 86, s: "AB-CDE", sp: 53, at: { 1: "-CDE", 25: "-CDE" }, exit: [12, 14] },
      { m: { L: ["lav:110"], R: ["lav:110"] } },
      { d: 2 },
      { m: { L: ["gal:180"], R: ["gal:180"] } },
    ],
    runs: [
      ["fwd", 1, 12, 1, "", 2],
      ["aft", 13, 25, 2, "", 2],
      ["aft2", 0, 0, 2],
    ],
  },
  // Swissair's Coronado, as the one in the museum in Lucerne is: three rows of First and a lounge for four behind the door, one toilet at each end and the
  // main galley at the back. How many rows of Economy there are is worked out from "just over 100" in all
  sr990: {
    aircraft: "cv990",
    name: "Swissair",
    names: { first: "First" },
    cloth: { first: "wine", eco: "navy" },
    carried: true,
    welcome: true,
    parts: [
      { m: { L: ["lav:110"], R: ["gal:150"] } },
      { d: 1 },
      { m: { L: ["sofa:176"], R: ["clo:110"] } },
      { r: [1, 3], cls: "first", p: 102, s: "AB-CD", sp: 65 },
      { w: 1 },
      { m: { L: ["clo:70"], R: ["clo:70"] } },
      { r: [4, 22], cls: "eco", p: 86, s: "AB-CDE", sp: 53, exit: [9, 11] },
      { m: { L: ["lav:112"], R: ["clo:112"] } },
      { d: 2 },
      { m: { L: ["gal:180"], R: ["gal:180"] } },
    ],
    runs: [
      ["first", 1, 3, 1, "hand"],
      ["fwd", 4, 12, 1, "", 2],
      ["aft", 13, 22, 2, "", 2],
    ],
  },
  // American's Astrojet: 42 in First and 57 in Coach, and a lounge for four
  aa990: {
    aircraft: "cv990",
    name: "American Airlines, Astrojet",
    names: { first: "First", eco: "Coach" },
    cloth: { first: "slate", eco: "coal" },
    carried: true,
    welcome: true,
    parts: [
      { m: { L: ["lav:110"], R: ["gal:150"] } },
      { d: 1 },
      { m: { L: ["sofa:176"], R: ["clo:110"] } },
      { r: [1, 11], cls: "first", p: 100, s: "AB-CD", sp: 65, at: { 11: "-CD" }, exit: [9] },
      { w: 1 },
      { r: [12, 23], cls: "eco", p: 86, s: "AB-CDE", sp: 53, at: { 23: "AB-" }, exit: [12] },
      { m: { L: ["lav:112"], R: ["lav:112"] } },
      { d: 2 },
      { m: { L: ["gal:180"], R: ["gal:180"] } },
    ],
    runs: [
      ["fwd", 1, 11, 1, "hand", 2],
      ["aft", 12, 23, 2, "", 2],
      ["aft2", 0, 0, 2],
    ],
  },
  b763: {
    aircraft: "b763",
    name: "Standard",
    names: BUSINESS,
    cloth: { biz: "slate", eco: "ink" },
    crew: 10,
    bunk: true,
    welcome: true,
    parts: [
      { m: { L: ["lav:100"], C: ["gal:90"], R: ["gal:100"] } },
      { d: 1 },
      { w: 1 },
      { r: [1, 5], cls: "biz", p: 150, s: "AC-DG-HK", sp: 62 },
      { m: { L: ["lav:100"], C: ["gal:100"], R: ["lav:100"] } },
      { d: 2 },
      { r: [15, 28], cls: "eco", p: 81, s: "AC-DEG-HK" },
      { m: { L: ["lav:100"], C: ["clo:60"], R: ["lav:100"] } },
      { r: [30, 45], cls: "eco", p: 81, s: "AC-DEG-HK", at: { 45: "-DEG-" } },
      { d: 3 },
      { m: { L: ["lav:100"], C: ["gal:150"], R: ["lav:100"] } },
    ],
    runs: [
      ["biz", 1, 5, 1, "hand"],
      ["mid", 15, 28, 3],
      ["aft", 30, 45, 3],
    ],
  },
  // Boeing's own two classes: 18 at the front, six across, and 198 behind them
  b762: {
    aircraft: "b762",
    name: "Standard",
    names: BUSINESS,
    cloth: { biz: "slate", eco: "ink" },
    crew: 8,
    welcome: true,
    parts: [
      { m: { L: ["lav:100"], C: ["gal:90"], R: ["gal:100"] } },
      { d: 1 },
      { w: 1 },
      { r: [1, 3], cls: "biz", p: 97, s: "AC-DG-HK", sp: 62 },
      { w: 1 },
      { r: [10, 23], cls: "eco", p: 81, s: "AC-DEG-HK", exit: [20] },
      { m: { L: ["lav:100"], C: ["lav2:100"], R: ["lav:100"] } },
      { r: [25, 39], cls: "eco", p: 81, s: "AC-DEG-HK", at: { 39: "-DG-" } },
      { d: 2 },
      { m: { L: ["gal:100"], C: ["gal:150"], R: ["gal:100"] } },
    ],
    runs: [
      ["biz", 1, 3, 1, "hand"],
      ["mid", 10, 23, 2],
      ["aft", 25, 39, 2],
    ],
  },
  // El Al's, by the seat map there is of it: 22 in Business and 167 in Economy. 10A and C were made into a place for the crew to lie down, and two
  // more in row 11 kept for them. Where the toilets and the galley in the middle are is from what the map says about the seats beside them
  ly762: {
    aircraft: "b762",
    name: "El Al",
    names: BUSINESS,
    cloth: { biz: "navy", eco: "navy" },
    crew: 8,
    bunk: true,
    welcome: true,
    parts: [
      { m: { L: ["lav:100"], C: ["gal:90"], R: ["gal:100"] } },
      { d: 1 },
      { w: 1 },
      { m: { L: ["clo:118"] }, over: true },
      { r: [10, 13], cls: "biz", p: 152, s: "AC-DG-HK", sp: 62, at: { 10: "-DG-HK" } },
      { w: 1 },
      { r: [21, 26], cls: "eco", p: 84, s: "AC-DFG-HK" },
      { m: { L: ["lav:100"], C: ["gal:100"], R: ["lav:100"], behind: true } },
      { r: [45, 64], cls: "eco", p: 84, s: "AC-DFG-HK", exit: [45], at: { 45: "AC--HK", 62: "-DFG-", 63: "-DFG-", 64: "-DFG-" } },
      { d: 2 },
      { m: { L: ["lav:100"], C: ["gal:150"], R: ["lav:100"] } },
    ],
    runs: [
      ["biz", 10, 13, 1, "hand"],
      ["mid", 21, 26, 2],
      ["aft", 45, 64, 2],
    ],
  },
  // 42 in Business and 275 in Economy, as South African Airways had it
  a346: {
    aircraft: "a346",
    name: "Standard",
    names: BUSINESS,
    cloth: { biz: "slate", eco: "ink" },
    beds: ["biz"],
    bunk: true,
    welcome: true,
    parts: [
      { m: { L: ["lav:100"], C: ["gal:100"], R: ["gal:100"] } },
      { d: 1 },
      { w: 1 },
      { r: [1, 7], cls: "biz", p: 185, s: "AC-DG-HK", sp: 66 },
      { m: { L: ["lav:104"], C: ["gal:120"], R: ["lav:104"] } },
      { d: 2 },
      { m: { C: ["gal:100"] } },
      { r: [15, 28], cls: "eco", p: 84, s: "AC-DEFG-HK" },
      { m: { C: ["gal:90"] } },
      { d: 3 },
      { m: { L: ["lav:104"], C: ["lav2:104"], R: ["lav:104"] } },
      { r: [30, 40], cls: "eco", p: 84, s: "AC-DEFG-HK" },
      { m: { C: ["gal:90"] } },
      { d: 4 },
      { r: [41, 50], cls: "eco", p: 84, s: "AC-DEFG-HK", at: { 50: "-DEF-" } },
      { d: 5 },
      { m: { L: ["lav:104"], C: ["gal:110", "gal:104"], R: ["lav:104"] } },
    ],
    runs: [
      ["biz", 1, 7, 2, "hand", 2],
      ["mid", 15, 28, 5],
      ["ctr", 30, 40, 5],
      ["aft", 41, 50, 5],
    ],
  },
  // Iberia's, seat by seat from its map: 46 in Business Plus, where one row is by the windows and in the middle and the next along the aisles, so
  // that everyone gets out without climbing over anybody, and 300 in Economy
  ib346: {
    aircraft: "a346",
    name: "Iberia",
    names: { biz: "Business Plus", eco: "Turista" },
    cloth: { biz: "slate", eco: "coal" },
    beds: ["biz"],
    bunk: true,
    welcome: true,
    parts: [
      { m: { L: ["lav:100"], C: ["gal:100"], R: ["gal:100"] } },
      { d: 1 },
      { w: 1 },
      { g: 56 },
      { r: [1, 12], cls: "biz", p: 100, stag: true, s: "AC-EDHG-JL", at: { 1: "A--L" } },
      { m: { L: ["lav:104"], C: ["gal:120"], R: ["lav:104"] } },
      { d: 2 },
      { r: [14, 24], cls: "eco", p: 79, s: "AC-DEGH-JL", at: { 14: "AC--JL" } },
      { d: 3 },
      { r: [25, 39], cls: "eco", p: 79, s: "AC-DEGH-JL", at: { 39: "-DEGH-" } },
      { m: { L: ["lav:104"], C: ["lav2:104"], R: ["lav:104"] } },
      { d: 4 },
      { m: { C: ["gal:90"] } },
      { r: [40, 53], cls: "eco", p: 79, s: "AC-DEGH-JL", at: { 40: "AC--JL", 51: "AC-DH-JL", 52: "AC-DEH-JL", 53: "-DEH-" } },
      { d: 5 },
      { m: { L: ["lav:104"], C: ["gal:110", "gal:104"], R: ["lav:104"] } },
    ],
    runs: [
      ["biz", 1, 12, 2, "hand", 2],
      ["mid", 14, 26, 5],
      ["ctr", 27, 39, 5],
      ["aft", 40, 53, 5],
    ],
  },
  // 287 in three classes, which is what Airbus gives as typical: here 30 in Business, 21 in Premium Economy and 236 in Economy
  a339: {
    aircraft: "a339",
    name: "Standard",
    names: { biz: "Business", plus: "Premium Economy", eco: "Economy" },
    cloth: { biz: "slate", plus: "coal", eco: "ink" },
    beds: ["biz"],
    bunk: true,
    welcome: true,
    parts: [
      { m: { L: ["lav:100"], C: ["gal:90"], R: ["gal:100"] } },
      { d: 1 },
      { w: 1 },
      { r: [1, 8], cls: "biz", p: 122, s: "A-DG-K", sp: 84, solo: 1, at: { 8: "-DG-" } },
      { m: { L: ["lav:104"], C: ["gal:110"], R: ["lav:104"] } },
      { d: 2 },
      { m: { C: ["gal:70"] } },
      { r: [10, 12], cls: "plus", p: 97, s: "AC-DEG-HK" },
      { w: 1 },
      { g: 26 },
      { r: [15, 28], cls: "eco", p: 79, s: "AC-DEFG-HK" },
      { m: { L: ["lav:104"], C: ["lav2:104"], R: ["lav:104"] } },
      { d: 3 },
      { r: [30, 45], cls: "eco", p: 79, s: "AC-DEFG-HK", at: { 45: "-DEFG-" } },
      { d: 4 },
      { m: { L: ["lav:104"], C: ["gal:110", "gal:90"], R: ["lav:104"] } },
    ],
    runs: [
      ["biz", 1, 8, 1, "hand"],
      ["fwd", 10, 20, 2],
      ["mid", 21, 33, 4],
      ["aft", 34, 45, 4],
    ],
  },
  // Aircalin's, from its own plan of it, seat by seat: 26 in Hibiscus Business, where every seat is by an aisle and the next row is half a seat to the
  // side, 21 in Premium Economy and 244 in Economy. There is no row 4, 9 or 13. The doors and toilets are where the plan has them; the galleys ahead and
  // in the middle, and the colours, are a guess
  sb339: {
    aircraft: "a339",
    name: "Aircalin",
    cots: { 1: "AH", 10: "AH", 14: "ACDEFH", 28: "CDEF" },
    names: { biz: "Hibiscus Business", plus: "Premium Economy", eco: "Economy" },
    cloth: { biz: "umber", plus: "slate", eco: "royal" },
    beds: ["biz"],
    bunk: true,
    welcome: true,
    parts: [
      { m: { L: ["lav:100"], C: ["gal:90"], R: ["gal:100"] } },
      { d: 1 },
      { w: 1 },
      { r: [1, 3], cls: "biz", p: 127, s: "A-DE-H", sp: 84, solo: 1 },
      { r: [5, 8], cls: "biz", p: 127, s: "A-DE-H", sp: 84, solo: 2, at: { 8: "-DE-" } },
      { m: { L: ["clo:36", "lav:104"], C: ["gal:120"], R: ["clo:36", "lav:104"] } },
      { d: 2 },
      { g: 30 },
      { r: [10, 12], cls: "plus", p: 97, s: "AB-DEF-GH" },
      { w: 1 },
      { g: 26 },
      { r: [14, 27], cls: "eco", p: 79, s: "AB-CDEF-GH" },
      { m: { L: ["lav:104"], C: ["lav2:104"], R: ["lav:104"] } },
      { d: 3 },
      { r: [28, 40], cls: "eco", p: 79, s: "AB-CDEF-GH" },
      { r: [41, 44], cls: "eco", p: 79, s: "AB-DEF-GH" },
      { d: 4 },
      { m: { L: ["lav:104", "lav:104"], C: ["gal:110", "gal:90"], R: ["gal:104"] } },
    ],
    runs: [
      ["biz", 1, 8, 1, "hand"],
      ["fwd", 10, 19, 2],
      ["mid", 20, 31, 4],
      ["aft", 32, 44, 4],
    ],
  },
  // Boeing's own three classes, with as many in each as it gives: 24, 54 and 227 in the 777-200, and 30, 84 and 254 in the 777-300
  b772: {
    aircraft: "b772",
    name: "Standard",
    names: { first: "First", biz: "Business", eco: "Economy" },
    cloth: { first: "umber", biz: "slate", eco: "ink" },
    bunk: true,
    welcome: true,
    parts: [
      { m: { L: ["lav:100"], C: ["gal:90"], R: ["gal:104"] } },
      { d: 1 },
      { w: 1 },
      { r: [1, 4], cls: "first", p: 152, s: "AC-DG-HK", sp: 72 },
      { w: 1 },
      { r: [10, 11], cls: "biz", p: 97, s: "AC-DEG-HK" },
      { m: { L: ["lav:104"], C: ["gal:110"], R: ["lav:104"] } },
      { d: 2 },
      { m: { C: ["gal:80"] } },
      { r: [12, 17], cls: "biz", p: 97, s: "AC-DEG-HK", at: { 17: "AC-DEG-" } },
      { w: 1 },
      { r: [20, 33], cls: "eco", p: 81, s: "ABC-DEG-HJK" },
      { m: { L: ["lav:104"], C: ["lav2:104"], R: ["lav:104"] } },
      { d: 3 },
      { m: { C: ["gal:70"] } },
      { r: [34, 45], cls: "eco", p: 81, s: "ABC-DEG-HJK", at: { 34: "ABC--HJK", 44: "AC-DEG-HK", 45: "AC-DEG-HK" } },
      { d: 4 },
      { m: { L: ["lav:110"], C: ["gal:130"], R: ["lav:110"] } },
    ],
    runs: [
      ["f", 1, 11, 1, "hand"],
      ["c", 12, 17, 2, "hand"],
      ["w", 20, 31, 4],
      ["t", 32, 45, 4],
    ],
  },
  b77w: {
    aircraft: "b77w",
    name: "Standard",
    names: { first: "First", biz: "Business", eco: "Economy" },
    cloth: { first: "umber", biz: "slate", eco: "ink" },
    bunk: true,
    welcome: true,
    parts: [
      { m: { L: ["lav:100"], C: ["gal:90"], R: ["gal:104"] } },
      { d: 1 },
      { w: 1 },
      { r: [1, 5], cls: "first", p: 152, s: "AC-DG-HK", sp: 72 },
      { w: 1 },
      { r: [10, 11], cls: "biz", p: 97, s: "AC-DEG-HK" },
      { m: { L: ["lav:104"], C: ["gal:110"], R: ["lav:104"] } },
      { d: 2 },
      { m: { C: ["gal:90"] } },
      { r: [12, 21], cls: "biz", p: 97, s: "AC-DEG-HK" },
      { w: 1 },
      { r: [25, 28], cls: "eco", p: 81, s: "ABC-DEG-HJK" },
      { d: 3 },
      { m: { L: ["lav:104"], C: ["clo:60"], R: ["lav:104"] } },
      { r: [29, 41], cls: "eco", p: 81, s: "ABC-DEG-HJK" },
      { m: { C: ["lav2:104"] } },
      { d: 4 },
      { m: { C: ["gal:70"] } },
      { r: [42, 53], cls: "eco", p: 81, s: "ABC-DEG-HJK", at: { 42: "ABC--HJK", 52: "AC-DEG-HK", 53: "AC-DEG-HK" } },
      { d: 5 },
      { m: { L: ["lav:110"], C: ["gal:130"], R: ["lav:110"] } },
    ],
    runs: [
      ["f", 1, 11, 1, "hand"],
      ["c", 12, 21, 2, "hand", 2],
      ["w", 25, 34, 5],
      ["e", 35, 43, 5],
      ["t", 44, 53, 5],
    ],
  },
  // Cathay Pacific's three-class A340-600, flown from 2002 to 2008, from a map kept of it: 8 in First, 60 in Business and 220 in Economy. Only First
  // lay flat: Business sloped
  cx346: {
    aircraft: "a346",
    name: "Cathay Pacific",
    names: { first: "First", biz: "Business", eco: "Economy" },
    cloth: { first: "umber", biz: "slate", eco: "jade" },
    beds: ["first"],
    bunk: true,
    welcome: true,
    parts: [
      { m: { L: ["lav:100"], C: ["clo:50"], R: ["gal:100"] } },
      { d: 1 },
      { w: 1 },
      { r: [1, 2], cls: "first", p: 201, s: "A-DG-K", sp: 84 },
      { w: 1 },
      { r: [11, 12], cls: "biz", p: 152, s: "AC-DG-HK", sp: 64 },
      { r: [14, 17], cls: "biz", p: 152, s: "AC-DG-HK", sp: 64 },
      { m: { L: ["lav:104"], C: ["gal:120"], R: ["lav:104"] } },
      { d: 2 },
      { m: { C: ["gal:90"] } },
      { r: [18, 21], cls: "biz", p: 152, s: "AC-DG-HK", sp: 64 },
      { w: 1 },
      { d: 3 },
      { r: [30, 44], cls: "eco", p: 81, s: "AC-DEFG-HK", at: { 44: "AC--HK" } },
      { m: { L: ["lav:104"], C: ["lav2:104"], R: ["lav:104"] } },
      { d: 4 },
      { m: { C: ["gal:70"] } },
      { r: [54, 63], cls: "eco", p: 81, s: "AC-DEFG-HK", at: { 54: "AC--HK" } },
      { r: [64, 67], cls: "eco", p: 81, s: "AC-DFG-HK" },
      { d: 5 },
      { m: { L: ["lav:104"], C: ["gal:110", "gal:104"], R: ["lav:104"] } },
    ],
    runs: [
      ["f", 1, 12, 1, "hand"],
      ["c", 14, 21, 2, "hand", 2],
      ["mid", 30, 44, 5],
      ["aft", 54, 67, 5],
    ],
  },
  // and its 777-300ER with First, on which two maps agree seat by seat: 6 in First, 53 in Business at an angle, each by an aisle, 34 in Premium
  // Economy and 201 in Economy
  cx77w: {
    aircraft: "b77w",
    name: "Cathay Pacific",
    names: { first: "First", biz: "Business", plus: "Premium Economy", eco: "Economy" },
    cloth: { first: "umber", biz: "jade", plus: "coal", eco: "jade" },
    beds: ["first", "biz"],
    bunk: true,
    welcome: true,
    parts: [
      { m: { L: ["lav:100"], C: ["gal:90"], R: ["lav:100"] } },
      { d: 1 },
      { w: 1 },
      { r: [1, 2], cls: "first", p: 206, s: "A-D-K", sp: 96 },
      { w: 1 },
      { g: 34 },
      { r: [11, 12], cls: "biz", p: 110, turn: 30, s: "A-DG-K" },
      { g: 44 },
      { m: { L: ["lav:104"], C: ["gal:104"], R: ["lav:104"] } },
      { d: 2 },
      { m: { C: ["gal:90"], R: ["lav:104"] } },
      { g: 24 },
      { r: [15, 26], cls: "biz", p: 110, turn: 30, s: "A-DG-K", at: { 15: "A--" } },
      { g: 44 },
      { w: 1 },
      { d: 3 },
      { m: { R: ["lav:104"] }, over: 160 },
      { r: [30, 34], cls: "plus", p: 97, s: "AC-DEFG-HK", at: { 30: "-DEFG-", 31: "AC-DEFG-" } },
      { w: 1 },
      { r: [39, 46], cls: "eco", p: 81, s: "ABC-DEFG-HJK", at: { 39: "AC-DEFG-", 46: "-DEFG-HJK" } },
      { m: { L: ["lav:104"], C: ["gal:70"] }, back: 74 },
      { d: 4 },
      { m: { C: ["gal:70"] } },
      { r: [59, 68], cls: "eco", p: 81, s: "ABC-DEFG-HJK", at: { 59: "ABC--HJK" } },
      { r: [69, 72], cls: "eco", p: 81, s: "ABC-DEG-HJK", at: { 72: "AC-DEG-" } },
      { d: 5 },
      { m: { L: ["lav:110"], C: ["gal:120", "lav2:104"], R: ["lav:110"] } },
    ],
    runs: [
      ["f", 1, 12, 1, "hand"],
      ["c", 15, 26, 2, "hand", 2],
      ["w", 30, 43, 5],
      ["e", 44, 63, 5],
      ["t", 64, 72, 5],
    ],
  },
  // Singapore Airlines' 777-300ER, on which three maps agree seat by seat: one row of 4 in First, 48 in Business, 28 in Premium Economy and 184
  // in Economy. There is no row 13
  sq77w: {
    aircraft: "b77w",
    name: "Singapore Airlines",
    names: { first: "First", biz: "Business", plus: "Premium Economy", eco: "Economy" },
    cloth: { first: "umber", biz: "umber", plus: "slate", eco: "navy" },
    beds: ["first", "biz"],
    bunk: true,
    welcome: true,
    parts: [
      { m: { L: ["lav:104"], C: ["gal:100"], R: ["lav:104"] } },
      { d: 1 },
      { w: 1 },
      { r: [1, 1], cls: "first", p: 230, s: "A-CD-F", sp: 98, wide: 1.2 },
      { w: 1 },
      { r: [11, 12], cls: "biz", p: 140, s: "A-DF-K", sp: 84, wide: 1.3 },
      { r: [14, 14], cls: "biz", p: 140, s: "A-DF-K", sp: 84, wide: 1.3 },
      { m: { L: ["lav:104"], C: ["gal:110"], R: ["lav:104"] } },
      { d: 2 },
      { m: { C: ["gal:100"] } },
      { r: [15, 23], cls: "biz", p: 140, s: "A-DF-K", sp: 84, wide: 1.3 },
      { w: 1 },
      { d: 3 },
      { w: 1 },
      { r: [31, 34], cls: "plus", p: 97, s: "AC-DEFG-HK", at: { 34: "-DEFG-" } },
      { m: { C: ["gal:80"] } },
      { r: [41, 48], cls: "eco", p: 81, s: "ABC-DEG-HJK", at: { 48: "AC--HK" } },
      { m: { L: ["lav:104"], C: ["gal:104"], R: ["lav:104"] } },
      { d: 4 },
      { m: { C: ["lav2:104"] } },
      { r: [49, 62], cls: "eco", p: 81, s: "ABC-DEG-HJK", at: { 61: "AC-DEG-HK", 62: "--HK" } },
      { d: 5 },
      { m: { L: ["lav:110"], C: ["gal:130"], R: ["lav:110"] } },
    ],
    runs: [
      ["f", 1, 14, 1, "hand"],
      ["c", 15, 23, 2, "hand", 2],
      ["w", 31, 45, 4],
      ["e", 46, 54, 5],
      ["t", 55, 62, 5],
    ],
  },
  // from ANA's own description of it, row by row: 8 in First, 64 in Business where every other row faces backwards, 24 in Premium Economy and 116
  ana77w: {
    aircraft: "b77w",
    name: "ANA, standard",
    names: { first: "First", biz: "Business", plus: "Premium Economy", eco: "Economy" },
    cloth: { first: "slate", biz: "navy", plus: "royal", eco: "royal" },
    beds: ["first", "biz"],
    bunk: true,
    welcome: true,
    parts: [
      { m: { L: ["lav:100"], C: ["clo:40"], R: ["gal:104"] } },
      { d: 1 },
      { m: { C: ["gal:70"] } },
      { r: [1, 2], cls: "first", p: 225, s: "A-DG-K", sp: 92 },
      { w: 1 },
      { r: [5, 6], cls: "biz", p: 150, room: true, s: "AC-DEFG-HK" },
      { m: { L: ["lav:104"], R: ["lav:104"], C: ["gal:104"] } },
      { d: 2 },
      { m: { C: ["gal:100"] } },
      { r: [7, 16], cls: "biz", p: 150, room: true, s: "AC-DEFG-HK" },
      { m: { C: ["gal:80"] } },
      { d: 3 },
      { m: { L: ["lav:104"], R: ["lav:104"], C: ["clo:104"] } },
      { r: [17, 20], cls: "biz", p: 150, room: true, s: "AC-DEFG-HK" },
      { w: 1 },
      { r: [25, 27], cls: "plus", p: 97, s: "AC-DEFG-HK" },
      { m: { C: ["gal:100"], L: ["lav:104"] } },
      { d: 4 },
      {
        r: [30, 42],
        cls: "eco",
        p: 86,
        s: "ABC-DEFG-HJK",
        at: { 30: "ABC--HJK", 39: "AC-DEFG-HK", 40: "AC-DEFG-HK", 41: "AC-DEFG-HK", 42: "AC-DEFG-" },
      },
      { m: { C: ["lav2:104"] } },
      { d: 5 },
      { m: { L: ["lav:110"], C: ["gal:130"], R: ["lav:110"] } },
    ],
    runs: [
      ["f", 1, 6, 1, "hand"],
      ["c", 7, 20, 2, "hand", 2],
      ["w", 25, 30, 5],
      ["e", 31, 36, 5],
      ["t", 37, 42, 5],
    ],
  },
  // ANA's for flights within Japan: 21 in Premium Class and 493 in Economy
  ana773: {
    aircraft: "b77w",
    name: "ANA, high density",
    brisk: true,
    names: { biz: "Premium Class", eco: "Economy" },
    cloth: { biz: "slate", eco: "royal" },
    parts: [
      { m: { L: ["lav:100"], C: ["gal:90"], R: ["gal:104"] } },
      { d: 1 },
      { r: [1, 3], cls: "biz", p: 122, s: "AC-DFG-HK", sp: 62 },
      { r: [5, 10], cls: "eco", p: 78, s: "ABC-DEFG-HJK", at: { 10: "-DEFG-" } },
      { d: 2 },
      { m: { C: ["gal:80"], R: ["lav:104"] }, over: 160 },
      { r: [11, 28], cls: "eco", p: 78, s: "ABC-DEFG-HJK", at: { 11: "ABC--", 12: "ABC--", 13: "ABC-DEFG-" } },
      { d: 3 },
      { r: [29, 42], cls: "eco", p: 78, s: "ABC-DEFG-HJK", at: { 29: "ABC-::-HJK" } },
      { m: { C: ["gal:90"] } },
      { d: 4 },
      {
        r: [43, 58],
        cls: "eco",
        p: 78,
        s: "ABC-DEFG-HJK",
        at: { 43: "ABC--HJK", 53: "AC-DEFG-HK", 54: "AC-DEFG-HK", 55: "AC-DEFG-HK", 56: "AC-DEFG-HK", 57: "AC-DEFG-HK", 58: "-DEFG-" },
      },
      { d: 5 },
      { m: { L: ["lav:110"], C: ["gal:120"], R: ["lav:110"] } },
    ],
    runs: [
      ["f", 1, 3, 1, "hand"],
      ["a", 5, 19, 5],
      ["b", 20, 32, 5],
      ["c", 33, 45, 5],
      ["d", 46, 58, 5],
    ],
  },
  // JAL's: 8 in First, 49 in Business, 40 in Premium Economy and 147 in Economy, three by three by three
  jal77w: {
    aircraft: "b77w",
    name: "JAL, standard",
    names: { first: "First", biz: "Business", plus: "Premium Economy", eco: "Economy" },
    cloth: { first: "umber", biz: "umber", plus: "coal", eco: "coal" },
    beds: ["first", "biz"],
    bunk: true,
    welcome: true,
    parts: [
      { m: { L: ["lav:100"], C: ["clo:40"], R: ["gal:104"] } },
      { d: 1 },
      { m: { C: ["gal:70"] } },
      { r: [1, 2], cls: "first", p: 225, s: "A-DG-K", sp: 92 },
      { w: 1 },
      { r: [5, 5], cls: "biz", p: 205, s: "AC-DEG-HK", sp: 66 },
      { m: { L: ["lav:104"], R: ["lav:104"], C: ["gal:104"] } },
      { d: 2 },
      { m: { C: ["gal:100"] } },
      { r: [7, 12], cls: "biz", p: 205, s: "AC-DEG-HK", sp: 66 },
      { m: { C: ["gal:80"] } },
      { d: 3 },
      { m: { L: ["lav:104"], R: ["lav:104"], C: ["clo:60"] } },
      { r: [17, 21], cls: "plus", p: 105, s: "AC-DEFG-HK" },
      { w: 1 },
      { r: [23, 27], cls: "eco", p: 87, s: "ABC-DEG-HJK", at: { 23: "ABC-:EG-HJK", 27: "ABC--HJK" }, sp: 50 },
      { m: { C: ["lav2:104"] } },
      { d: 4 },
      { r: [45, 57], cls: "eco", p: 87, s: "ABC-DEG-HJK", at: { 45: "ABC--HJK", 56: "AC-DEG-HK", 57: "-DEG-" }, sp: 50 },
      { d: 5 },
      { m: { L: ["lav:110"], C: ["gal:130"], R: ["lav:110"] } },
    ],
    runs: [
      ["f", 1, 5, 1, "hand"],
      ["c", 7, 12, 2, "hand", 2],
      ["w", 17, 21, 5],
      ["e", 23, 49, 5],
      ["t", 50, 57, 5],
    ],
  },
  // and JAL's for flights within Japan: 78 in Class J and 422 in Economy. Its rows are not published seat by seat: these add up to the same
  jal773: {
    aircraft: "b77w",
    name: "JAL, high density",
    brisk: true,
    names: { biz: "Class J", eco: "Economy" },
    cloth: { biz: "umber", eco: "coal" },
    parts: [
      { m: { L: ["lav:100"], C: ["gal:90"], R: ["gal:104"] } },
      { d: 1 },
      { r: [1, 8], cls: "biz", p: 96, s: "AC-DEFG-HK", sp: 55 },
      { m: { L: ["lav:104"], R: ["lav:104"], C: ["gal:104"] } },
      { d: 2 },
      { r: [11, 12], cls: "biz", p: 96, s: "AC-DEFG-HK", sp: 55, at: { 11: "AC-:EF:-HK" } },
      { r: [16, 31], cls: "eco", p: 78, s: "ABC-DEFG-HJK" },
      { d: 3 },
      { r: [32, 44], cls: "eco", p: 78, s: "ABC-DEFG-HJK", at: { 32: "ABC--HJK" } },
      { m: { C: ["lav2:100"] } },
      { d: 4 },
      {
        r: [45, 60],
        cls: "eco",
        p: 78,
        s: "ABC-DEFG-HJK",
        at: {
          45: "ABC--HJK",
          53: "AC-DEFG-HK",
          54: "AC-DEFG-HK",
          55: "AC-DEFG-HK",
          56: "AC-DEFG-HK",
          57: "AC-DEFG-HK",
          58: "AC-DEFG-HK",
          59: "AC-DEFG-HK",
          60: "-DEFG-",
        },
      },
      { d: 5 },
      { m: { L: ["lav:110"], C: ["gal:120"], R: ["lav:110"] } },
    ],
    runs: [
      ["j", 1, 12, 1, "hand"],
      ["a", 16, 28, 5],
      ["b", 29, 41, 5],
      ["c", 42, 50, 5],
      ["d", 51, 60, 5],
    ],
  },
};
// how far the sides have come in towards the tail, and half as wide as the aircraft is at x, from the middle to its skin
// Where the crew stand in the galleys: along the side of a galley that is open to the space by a door, at arm's length from the counter
// and facing it, each at the nearest place that is free. A galley is [x, y, w, h]; open says which of its sides the counter is drawn on
export function stations(posts, galleys, doors) {
  const places = [],
    taken = [],
    pairs = [];
  for (const g of galleys) {
    const [x, y, w, h] = g,
      by = (v) =>
        doors.some((d) => Math.abs(d - v) < 95) &&
        !galleys.some((o) => o != g && v > o[0] - 12 && v < o[0] + o[2] + 12 && o[1] < y + h && o[1] + o[3] > y),
      n = Math.max(1, Math.floor((h + 8) / 46));
    const sides = [
      [x - 27, 0],
      [x + w + 27, 180],
    ].filter(([v]) => by(v));
    g.open = sides.length ? sides[0][1] : 0;
    for (const [v, rot] of sides) for (let k = 0; k < n; k++) places.push({ x: v, y: y + (h * (k + 0.5)) / n, rot, low: y + 18, high: y + h - 18 });
  }
  for (const id in posts) for (const q of places) pairs.push([Math.abs(posts[id].x - q.x) + Math.abs(posts[id].y - q.y) * 0.4, id, q]);
  pairs.sort((a, b) => a[0] - b[0]);
  const done = {};
  for (const [, id, q] of pairs)
    if (!done[id] && !taken.some((o) => Math.hypot(o.x - q.x, o.y - q.y) < 45)) {
      taken.push(q);
      done[id] = q;
    }
  for (const id in posts)
    if (done[id]) Object.assign(posts[id], done[id]);
    else posts[id].idle = true;
  return ease(posts, galleys);
}
// how far each can step to either side, and whether there is room behind them to stand a trolley between them and the counter
export function ease(posts, galleys = []) {
  const list = Object.values(posts);
  for (const p of list) {
    const beside = Math.min(...list.filter((q) => q != p && Math.abs(q.x - p.x) < 44).map((q) => Math.abs(q.y - p.y)), 90),
      back = p.rot == 180 ? 1 : -1;
    p.free = Math.max(0, Math.min(20, (beside - 42) / 2, ...(p.low ? [p.y - p.low, p.high - p.y] : [])));
    p.deep =
      p.rot % 180 == 0 &&
      !galleys.some(([x, y, w, h]) => p.x + back * 60 > x && p.x + back * 60 < x + w && p.y > y - 20 && p.y < y + h + 20) &&
      !list.some((q) => q != p && (q.x - p.x) * back > 20 && (q.x - p.x) * back < 100 && Math.abs(q.y - p.y) < 62);
  }
  return posts;
}
// Where the crew sit for takeoff and landing: on folding seats against something that stands beside their door, facing the door, the first
// ones nearest the side of the aircraft. solids are [x0, y0, x1, y1]; want is [the crew's id, their door's x, whether on the left]. Whoever
// finds nothing has a partition of their own (bulk)
function crewSeats(solids, doors, want, clear) {
  const slots = [],
    jumps = {},
    bulk = [];
  for (const [x0, y0, x1, y1, mid] of solids)
    for (const d of doors)
      for (const [x, rot, off] of [
        [x0 - 24, 180, x0 - d],
        [x1 + 24, 0, d - x1],
      ])
        if (off > 30 && off < 92) {
          const n = Math.floor((y1 - y0 + 3) / 38);
          for (let k = 0; k < n; k++) {
            const left = (y0 + y1) / 2 > clear.mid,
              y = mid ? (y0 + y1) / 2 + (k - (n - 1) / 2) * 38 : left ? y1 - 19 - k * 38 : y0 + 19 + k * 38;
            if (clear.at(x, y)) slots.push({ x, y, rot, d, left, cost: k * 30 + (mid ? 70 : 0) + off * 0.3 });
          }
        }
  const pairs = want
    .flatMap(([id, d, left]) => slots.map((s) => [Math.abs(s.d - d) + s.cost + (s.left == left ? 0 : 24), id, s]))
    .sort((a, b) => a[0] - b[0]);
  for (const [cost, id, s] of pairs)
    if (!jumps[id] && cost < 500 && !Object.values(jumps).some((o) => Math.abs(o.x - s.x) < 40 && Math.abs(o.y - s.y) < 36))
      jumps[id] = { x: s.x, y: s.y, rot: s.rot };
  for (const [id, d, left] of want)
    if (!jumps[id]) {
      const fore = d == doors[0],
        x = d + (fore ? 34 : -34);
      for (let k = 0; k < 5; k++) {
        const y = clear.edge(x, left) + (left ? -1 : 1) * (19 + k * 38);
        if (!Object.values(jumps).some((o) => Math.abs(o.x - x) < 40 && Math.abs(o.y - y) < 36)) {
          jumps[id] = { x, y, rot: fore ? 180 : 0 };
          bulk.push([x + (fore ? 29 : -29), y]);
          break;
        }
      }
    }
  return { jumps, bulk };
}
export const taperOf = (F) => (x) => {
  const [long, much] = F.tail,
    u = (x - F.LEN + long) / long;
  return u > 0 ? much * u ** 2.6 : 0;
};
export const halfOf = (F) => {
  const t = taperOf(F),
    h = F.W / 2 + 14,
    N = F.nose;
  return (x) => h * (x < N ? Math.max(0, 1 - ((N - x) / (N + 20)) ** 1.9) ** 0.75 : 1) - t(x);
};
export function build(id) {
  const C = CABINS[id],
    F = FRAMES[C.aircraft],
    { W, LEN } = F,
    twin = C.parts.some((p) => p.s?.split("-").length == 3),
    MID = W / 2,
    taper = taperOf(F),
    DOOR = twin ? 112 : 92;
  const long = (list) => (list || []).reduce((a, t) => a + +t.split(":")[1], 0),
    size = (p) =>
      p.d
        ? DOOR
        : p.w
          ? 16
          : p.g
            ? p.g
            : p.m
              ? p.over != null
                ? long(p.m.C) - 0
                : Math.max(long(p.m.L), long(p.m.C), long(p.m.R)) - (p.back || 0)
              : 0;
  // the rows are spread so that it all comes out at the length of the aircraft
  const fixed = C.parts.reduce((a, p) => a + size(p), 0),
    rowsLong = C.parts.reduce((a, p) => a + (p.r ? (p.r[1] - p.r[0] + 1) * p.p : 0), 0),
    k = (LEN - 16 - F.start - fixed) / rowsLong;
  const rows = [],
    seats = [],
    doors = [],
    boxes = [],
    walls = [],
    floor = [],
    zones = [],
    path = [],
    EDGE = twin ? 8 : 6;
  // across: where each seat of a row is, from the left; and the middle of the aisles
  const across = (p) => {
    const sp = p.sp || (twin ? SPACE[p.cls] : { biz: 58, eco: 48 }[p.cls]),
      B = p.s.split("-"),
      at = {},
      side = (list, left) => {
        const n = list.length;
        [...list].forEach((l, i) => {
          at[l] = left ? W - EDGE - sp * (i + 0.5) : EDGE + sp * (n - i - 0.5);
        });
        return EDGE + sp * n;
      };
    // (half sideways: to the window along the sides, and towards each other in the middle)
    if (p.turn) return { sp, at: { A: 508, D: 358, G: 232, K: 82 }, ay: [435, 155] };
    if (p.stag) {
      const e = W - 33,
        c = W - 76;
      Object.assign(at, { A: e, C: c, E: MID + 69, D: MID + 27, H: MID - 27, G: MID - 69, J: W - c, L: W - e });
      const y = (c + MID + 69) / 2;
      return { sp, at, ay: [y, W - y] };
    }
    if (p.room) {
      Object.assign(at, { A: 548, C: 498, D: 377, E: 327, F: 263, G: 213, H: 92, K: 42 });
      return { sp, at, ay: [437, 153] };
    }
    const a = side(B[0], true),
      z = side(B.at(-1), false);
    if (!twin) {
      const y = (W - a + z) / 2;
      return { sp, at, ay: [y] };
    }
    const n = B[1].length;
    [...B[1]].forEach((l, i) => {
      at[l] = MID + sp * ((n - 1) / 2 - i);
    });
    const half = (sp * n) / 2;
    return { sp, at, ay: [(W - a + MID + half) / 2, (z + MID - half) / 2] };
  };
  let x = F.start,
    near = null;
  const cabinOf = C.parts.filter((p) => p.r),
    first = across(cabinOf[0]);
  C.parts.forEach((p, i) => {
    const long_ = size(p),
      next = C.parts.slice(i).find((q) => q.r) || [...C.parts.slice(0, i)].reverse().find((q) => q.r),
      ay = across(next).ay;
    if (p.d) {
      doors.push({ n: p.d, x: x + DOOR / 2 });
      floor.push([x, DOOR]);
      path.push([x, ay], [x + DOOR, ay]);
    } else if (p.w) walls.push(x + 8);
    else if (p.g) path.push([x, ay]);
    else if (p.m) {
      zones.push({ x, w: long_, m: p.m, ay, i, back: p.back || 0 });
      floor.push([x, long_]);
      path.push([x, ay], [x + long_, ay]);
    } else {
      const A = across(p),
        pitch = p.p * k,
        x0 = x;
      from(...p.r).forEach((n, j) => {
        const s = p.at?.[n] || p.s,
          B = s.split("-"),
          base = p.s.split("-"),
          cx = x + (j + 1) * pitch - 42,
          list = [];
        B.forEach((b, q) => {
          const letters = [...b].filter((l) => l != ":"),
            last = q == B.length - 1,
            short = !p.stag && !p.turn && (q == 0 || last) && letters.length < base[q]?.length && !b.includes(":");
          // (solo: each seat has its own table beside it. By the windows it is on the aisle in one row and at the window in the next, and the two in
          // the middle are together when those by the windows are on the aisle, and apart when they are not)
          const aside = p.solo ? (n % 2 == p.solo % 2 ? 15 : -15) : 0;
          letters.forEach((l, i2) => {
            let y = A.at[l] + (q == 0 || (q == 1 && !i2) ? -aside : aside);
            if (short) y = q == 0 ? W - EDGE - 4 - A.sp * (i2 + 0.5) : EDGE + 4 + A.sp * (letters.length - i2 - 0.5);
            list.push([l, y, q, last]);
          });
        });
        const facing = { A: 180 - p.turn, D: 180 + p.turn, G: 180 - p.turn, K: 180 + p.turn },
          back = p.room && n % 2 == 1,
          here = p.stag
            ? list.filter(([l]) => (n % 2 ? "ADHL" : "CEGJ").includes(l))
            : p.room
              ? list.filter(([l]) => (back ? "AEFK" : "CDGH").includes(l))
              : list;
        rows.push({
          n,
          x: cx,
          cls: p.cls,
          exit: Boolean(p.exit?.includes(n)),
          fixed: j == p.r[1] - p.r[0] && p.cls != "first" && !C.beds?.includes(p.cls),
        });
        for (const [l, y0, q, last] of here) {
          const left = q == 0,
            right = last,
            a = twin ? (left ? 0 : right ? 1 : y0 >= MID - 1 ? 0 : 1) : 0,
            y = y0 - (left ? 1 : right ? -1 : 0) * taper(cx);
          seats.push({
            id: n + l,
            row: n,
            l,
            x: cx + (p.turn && (left || right) ? 42 : 0),
            y,
            cls: p.cls,
            exit: rows.at(-1).exit,
            fixed: rows.at(-1).fixed,
            a,
            side: y > A.ay[a] ? 1 : -1,
            blk: left ? "L" : right ? "R" : "M" + a,
            rot: p.turn ? facing[l] : back ? 0 : 180,
            suite: Boolean(C.beds?.includes(p.cls)),
            ...(p.solo ? { shelf: (q == 0 || (q == 1 && y0 > MID) ? 1 : -1) * (n % 2 == p.solo % 2 ? 1 : -1) } : {}),
            slim: p.stag ? 0.8 : p.wide || 1,
            sp: A.sp,
            window: l == base[0][0] || l == base.at(-1).at(-1),
            aisle: false,
            middle: false,
            bank: [],
          });
        }
      });
      x += pitch * (p.r[1] - p.r[0] + 1);
      path.push([x0 + 30, A.ay], [x - 20, A.ay]);
      near = A;
      return;
    }
    x += long_;
  });
  const ay = (a, v) => {
    if (v <= path[0][0]) return path[0][1][a] ?? path[0][1][0];
    for (let i = 1; i < path.length; i++)
      if (v <= path[i][0]) {
        const p = path[i - 1],
          q = path[i],
          w = q[0] - p[0];
        return w < 1 ? q[1][a] : p[1][a] + ((q[1][a] - p[1][a]) * (v - p[0])) / w;
      }
    return path.at(-1)[1][a];
  };
  for (const s of seats)
    s.aisle = !seats.some((o) => o.row == s.row && o.blk == s.blk && Math.abs(o.y - ay(o.a, o.x)) < Math.abs(s.y - ay(s.a, s.x)));

  // what stands between the rows
  let lounge = null;
  const lavs = [],
    clear = twin ? 31 : 28,
    skin = halfOf(F);
  for (const z of zones)
    for (const side of ["L", "C", "R"]) {
      let v = side == "L" && z.back ? z.x - z.back : z.x;
      for (const t of z.m[side] || []) {
        // (as far as the side of the aircraft, which comes in at the nose and the tail; and behind the last door the aisles are over)
        const [what, len] = t.split(":"),
          w = +len,
          thin = Math.max(0, W / 2 + 14 - Math.min(skin(v), skin(v + w))),
          over = v > doors.at(-1).x ? 24 : 0,
          y0 = z.ay[0] - over,
          y1 = (z.ay[1] ?? z.ay[0]) + over,
          [a, b] = side == "L" ? [y0 + clear, W - 6 - thin] : side == "R" ? [6 + thin, y1 - clear] : [y1 + clear + 4, y0 - clear - 4];
        const lav = (left, a, b) => {
          const h = Math.min(b - a, 112),
            y = side == "R" ? b - h : side == "L" ? a : left ? b - h : a,
            open = left && side == "C" ? y + h : side == "L" ? y : side == "C" && !left ? y : y + h,
            lane = side == "L" || (side == "C" && left) ? 0 : twin ? 1 : 0;
          lavs.push({
            id: "",
            x: v,
            y,
            w,
            h,
            up: open > y,
            a: lane,
            z,
            way: [
              [v + w / 2, ay(lane, v + w / 2)],
              [v + w / 2, y + h / 2],
            ],
            gap: [v + w / 2 - 24, open - 2.5, 48, 5],
            mark: [v + w - 10, open],
          });
        };
        // (two and two across a table, and nothing else there: they come and go from the aisle beside it)
        if (what == "sofa") {
          const mid = v + w / 2,
            ys = [W - EDGE - 33, W - EDGE - 97];
          lounge = {
            x: v,
            w,
            y: ys[1] - 33,
            h: 130,
            foot: [mid, ay(0, mid)],
            head: [mid, ay(0, mid)],
            seats: [
              [v + 34, 0],
              [v + w - 34, 180],
            ].flatMap(([q, rot]) => ys.map((u) => ({ x: q, y: u, rot }))),
          };
        } else if (what == "lav") lav(true, a, b);
        else if (what == "lav2") {
          lav(true, MID + 1, b);
          lav(false, a, MID - 1);
        } else boxes.push([what, v, a, w - 4, b - a]);
        v += w;
      }
    }
  const bankIds = [...new Set(lavs.map((l) => l.z))],
    banks = {};
  // (where there is no way across beside them, each aisle has its own and its own line)
  const apart = (z) =>
    twin && lavs.some((l) => l.z == z && l.a) && lavs.some((l) => l.z == z && !l.a) && !doors.some((d) => d.x > z.x - 230 && d.x < z.x + z.w + 230);
  bankIds
    .flatMap((z, i) =>
      apart(z)
        ? [
            [z, i, 0],
            [z, i, 1],
          ]
        : [[z, i, null]],
    )
    .forEach(([z, i, lane]) => {
      const id = "b" + i + (lane == null ? "" : lane ? "r" : "l"),
        mine = lavs.filter((l) => l.z == z && (lane == null || l.a == lane)),
        ahead = z.x < doors[0].x,
        tail = z.x > doors.at(-1).x || i == bankIds.length - 1,
        x0 = Math.min(...mine.map((l) => l.x)),
        x1 = Math.max(...mine.map((l) => l.x + l.w));
      mine.forEach((l, j) =>
        Object.assign(l, {
          id: `b${i}${"abcdef"[lavs.filter((q) => q.z == z).indexOf(l)]}`,
          bank: id,
          name: `${ahead ? "forward" : tail ? "aft" : "centre"}${mine.length > 1 ? (l.y + l.h / 2 > MID ? " left" : " right") : ""}`,
        }),
      );
      const back = tail && !ahead;
      banks[id] = {
        x: (x0 + x1) / 2,
        spot: (n) => {
          const v = back ? x0 - 24 - n * 46 : x1 + 26 + n * 46;
          return [v, ay(lane || 0, v)];
        },
        rot: back ? 0 : 180,
        ahead,
        lane,
      };
    });
  for (const l of lavs) delete l.z;

  // who works where: each run has one of the crew for an aisle, or more
  const D = doors.map((d) => d.x),
    top = D[0],
    end = D.at(-1),
    runs = [],
    team = [],
    named = (cls) => C.names?.[cls] || { eco: "Economy" }[cls] || cls;
  const X = (n) => (rows.find((r) => r.n >= n) || rows.at(-1)).x - 29,
    rowsAt = (a, r0, r1) => rows.filter((r) => r.n >= r0 && r.n <= r1 && seats.some((s) => s.row == r.n && s.a == a)).map((r) => r.n);
  for (const [name, r0, r1, door, hand, more = 1] of C.runs)
    for (const a of twin ? [0, 1] : [0]) {
      if (!r1) {
        team.push({ a, r0: C.runs[1][1], r1: C.runs[1][2], door, spare: true });
        runs.find((r) => r.id == "aft0").crew.push("cc" + team.length);
        continue;
      }
      const crew = [];
      for (let i = 0; i < more; i++) {
        team.push({ a, r0, r1, door, hand });
        crew.push("cc" + team.length);
      }
      const list = rowsAt(a, r0, r1),
        home = D[door - 1] ?? end;
      if (list.length)
        runs.push({
          id: name + a,
          a,
          home: door == doors.length && doors.length > 1 ? home + (twin ? 14 : 0) : home,
          rows: !twin && home > X(r1) ? list : list,
          crew,
          hand: Boolean(hand),
        });
    }
  const posts = {},
    count = {},
    sat = [];
  const names = team.map((T, i) => {
    const d = D[T.door - 1] ?? end,
      n = (count[T.door] = (count[T.door] ?? -1) + 1),
      c = "cc" + (i + 1),
      all = team.filter((q) => q.door == T.door).length;
    const y0 = twin ? ay(1, d) + 40 : 0,
      y1 = twin ? ay(0, d) - 40 : 0;
    posts[c] = twin
      ? { x: d + (T.door == 1 ? -30 : 30), y: all < 2 ? MID : y0 + ((y1 - y0) * n) / (all - 1), rot: T.door == 1 || T.door == 2 ? 180 : 0 }
      : { x: d + (T.door == 1 ? -26 : 26), y: ay(0, d) + (n % 2 ? 50 : -50), rot: T.door == 1 ? 180 : 0 };
    sat.push([c, d, n % 2 == 0]);
    return named(rows.find((r) => r.n >= T.r0)?.cls || "eco");
  });
  // (somebody beside every door where there are enough of them, and those left over at the last doors; each the nearest to where they work)
  if (twin && sat.length >= 2 * D.length) {
    const at = D.flatMap((d) => [
      [d, true],
      [d, false],
    ]);
    for (let i = 0; at.length < sat.length; i++) at.push([D.at(-1 - (i >> 1)), i % 2 == 0]);
    at.sort((a, b) => a[0] - b[0]);
    [...sat]
      .sort((a, b) => a[1] - b[1] || +a[0].slice(2) - +b[0].slice(2))
      .forEach((q, i) => {
        [q[1], q[2]] = at[i];
      });
  }
  // (what there is to sit against: toilets, cupboards, and the partitions between the cabins)
  const side = (v) => skin(v) - 17,
    solids = [
      ...lavs.map((l) => [l.x, l.y, l.x + l.w, l.y + l.h, twin && l.y > ay(1, l.x) && l.y + l.h < ay(0, l.x)]),
      ...boxes.filter((b) => b[0] == "clo").map(([, v, y, w, h]) => [v, y, v + w, y + h, twin && y > ay(1, v) && y + h < ay(0, v)]),
      ...walls.flatMap((v) => {
        const g = twin ? [ay(1, v), ay(0, v)] : [ay(0, v)],
          h = side(v);
        return [
          [v - 5, MID - h, v + 5, g[0] - 27],
          ...(twin ? [[v - 5, g[0] + 27, v + 5, g[1] - 27, true]] : []),
          [v - 5, g.at(-1) + 27, v + 5, MID + h],
        ];
      }),
    ];
  const { jumps, bulk } = crewSeats(solids, D, sat, {
    mid: MID,
    edge: (v, left) => MID + (left ? 1 : -1) * side(v),
    at: (v, y) =>
      Math.abs(y - MID) < side(v) - 15 &&
      !(twin ? [0, 1] : [0]).some((q) => Math.abs(y - ay(q, v)) < 40) &&
      !seats.some((q) => Math.abs(q.x - v) < 58 && Math.abs(q.y - y) < 40) &&
      !boxes.some((b) => v + 14 > b[1] && v - 14 < b[1] + b[3] && y + 16 > b[2] && y - 16 < b[2] + b[4]),
  });
  stations(
    posts,
    boxes.filter((b) => b[0] == "gal").map((b) => (b.at = b.slice(1))),
    [...D, ...zones.filter((z) => z.m.behind).map((z) => z.x + long(z.m.C) + 30)],
  );
  const two = twin ? D[1] : D.at(-1),
    half = rows[Math.floor(rows.length / 2)].x,
    board = doors.length > 1 ? ["1L", (twin ? 2 : doors.length) + "L"] : ["1L"];
  const span = (T) => {
    const same = team.filter((q) => q.a == T.a),
      i = same.findIndex((q) => q.r0 == T.r0),
      lo = i ? X(T.r0) - 60 : -1e9,
      after = same.find((q) => q.r0 > T.r1);
    return [lo, after ? X(after.r0) - 60 : 1e9];
  };
  if (C.carried) for (const c in posts) posts[c].deep = false;
  const L = {
    id,
    aircraft: C.aircraft,
    name: F.name,
    built: true,
    names: C.names || {},
    cloth: C.cloth,
    frame: F,
    W,
    LEN,
    lane: 22,
    aisles: twin ? 2 : 1,
    ay: (a, v) => ay(twin ? a : 0, v),
    turns: path
      .filter((p, i) => i && Math.abs(p[1][0] - path[i - 1][1][0]) > 2)
      .flatMap((p) => {
        const i = path.indexOf(p);
        return [path[i - 1][0], p[0]];
      })
      .filter((v, i, l) => l.indexOf(v) == i)
      .sort((a, b) => a - b),
    cross: twin ? D : [],
    bounds: { x0: -30, x1: LEN + (twin ? 640 : 330), y0: -34, y1: W + 34 },
    smoking: false,
    view: [-60, -34, LEN + (twin ? 740 : 420), W + 68],
    wing: F.wing,
    finest: F.finest,
    suites: false,
    beds: Boolean(C.beds),
    cotRows: C.cots,
    pilots: twin
      ? [
          [285, MID + Math.min(57, W * 0.11)],
          [285, MID - Math.min(57, W * 0.11)],
        ]
      : [
          [F.start - 108, MID + Math.min(46, W * 0.2)],
          [F.start - 108, MID - Math.min(46, W * 0.2)],
        ],
    end: Math.max(end - 60, rows.at(-1).x + 42),
    rows,
    seats,
    blocked: [],
    byId: Object.fromEntries(seats.map((s) => [s.id, s])),
    ahead: Math.max(0, ...rows.filter((r) => ["first", "biz"].includes(r.cls)).map((r) => r.n)),
    front: 1,
    lavs,
    boxes,
    walls,
    floor,
    doors: doors.flatMap(({ n, x: v }) => {
      const k2 = taper(v);
      return [
        { id: n + "L", x: v, y: W - k2, w: twin ? 107 : 78, in: k2 },
        { id: n + "R", x: v, y: 0, w: twin ? 107 : 78, in: k2 },
      ];
    }),
    posts,
    jumps,
    bulk,
    firstX: rows[0].x,
    lastX: rows.at(-1).x,
    board,
    second: (v) => v > (twin ? two : half),
    banks,
    bankOf: (s) => {
      const ids = Object.keys(banks)
          .filter((b) => banks[b].lane == null || banks[b].lane == s.a)
          .sort((p, q) => Math.abs(banks[p].x - s.x) - Math.abs(banks[q].x - s.x)),
        ahead = ids.find((b) => banks[b].ahead),
        only = twin && ahead && ids.length > 2;
      if (only && s.cls == "first") return [ahead];
      const open = only && s.cls != "biz" ? ids.filter((b) => b != ahead) : ids;
      return open.slice(0, twin ? 3 : 2);
    },
    team: team.map((T, i) => {
      const c = "cc" + (i + 1),
        at = [posts[c].x, posts[c].y],
        hello = i == 0 ? top : twin && i == 2 ? two : 0,
        low = X(T.r0),
        high = X(T.r1),
        mid = X(Math.round((T.r0 + T.r1) / 2)),
        greet = (both) => hello && (i == 0 || both),
        door = [hello, W - (twin ? 74 : 62)],
        aft = !twin && T.door == doors.length && doors.length > 1 && !T.spare;
      return {
        id: c,
        role: i ? "Cabin crew" : twin ? "Cabin manager" : "Purser",
        zone: names[i] + (T.door == doors.length && doors.length > 1 && names[i] == "Economy" ? ", aft" : ""),
        a: T.a,
        start: [mid, ay(T.a, mid)],
        area: [low, high],
        calls: span(T),
        lav: i < lavs.length ? lavs[lavs.length - 1 - i].id : null,
        lavRot: 270,
        demo: [mid, null],
        announce: null,
        board: (both) =>
          greet(both)
            ? [door, "Welcoming everyone at the door", 90]
            : aft && both
              ? [[end, W - 62], "Welcoming everyone at the aft door", 90]
              : i % 2 || i > 7
                ? [at, "Getting the galley ready", posts[c].rot]
                : [[mid, ay(T.a, mid) + (T.a ? -7 : 7)], "Helping people find their seats", 180],
        bye: (both) =>
          greet(both)
            ? [door, "Saying goodbye at the door", "", 90]
            : aft && both
              ? [[end, W - 62], "Saying goodbye at the aft door", "", 90]
              : [at, i % 3 ? "Waiting for the cabin to empty" : "Tidying the galley", i % 3 ? "" : "galley", posts[c].rot],
      };
    }),
    cockpit: [F.start - 24, MID],
    toClean: lavs.reduce((o, l, i) => {
      const j = twin ? ((i * 2) % 8) + l.a : i % 4;
      (o[j] ||= []).push(l.id);
      return o;
    }, {}),
    runs,
    ...(runs.some((r) => r.hand) ? { hand: runs.filter((r) => r.hand).map((r) => r.id) } : {}),
    welcome: Boolean(C.welcome),
    brisk: Boolean(C.brisk),
    packets: C.packets,
    carried: Boolean(C.carried),
    engineer: Boolean(F.engineer),
    lounge,
    ...(C.bunk ? { bunk: [end + 20, MID] } : {}),
    stretch: (v, r, q) => {
      const d = D.reduce((b, u) => (Math.abs(u - v) < Math.abs(b - v) ? u : b));
      return twin
        ? { to: [d - 18 + r * 36, q < 0.5 ? 74 + r * 36 : W - 110 + r * 36], face: q < 0.5 ? 270 : 90, door: "nearest" }
        : { to: [d - 14 + r * 28, ay(0, d) + (q < 0.5 ? -34 : 34)], face: q < 0.5 ? 0 : 180, door: "nearest" };
    },
    cater:
      doors.length > 1
        ? [
            { door: (twin ? 2 : 1) + "R", name: "forward", n: twin ? 9 : 2, few: twin ? 4 : 1, at: twin ? [two, MID - 40] : [top, 70], rot: 180 },
            { door: doors.length + "R", name: "aft", n: twin ? 14 : 4, few: twin ? 6 : 2, at: twin ? [end + 20, MID - 40] : [end, 70], rot: 0 },
          ]
        : [{ door: "1R", name: "forward", n: 2, few: 1, at: [top, 70], rot: 180 }],
    holds: F.holds?.map(([hid, name, no, x0, x1, door, w]) => ({ id: hid, name, no, x0, x1, door, w })),
    can: F.can,
    sides: [Math.min(48, W * 0.17), W - Math.min(48, W * 0.17)],
    spread: k,
  };
  L.windows = null;
  const hands = L.hand ? [...new Set(rows.filter((r) => runs.some((q) => q.hand && q.rows.includes(r.n))).map((r) => named(r.cls)))] : [],
    carts = [...new Set(rows.filter((r) => !runs.some((q) => q.hand && q.rows.includes(r.n))).map((r) => named(r.cls)))];
  L.frontName = hands.join(" and ");
  L.backName = carts.join(" and ");
  return L;
}
